// Aló! llamadas — las llamadas de WhatsApp DENTRO de Aló! (sin instalar WhatsApp en el PC).
//
// Es un programa chico que corre al lado del servidor de Aló! (lo enciende y lo apaga el servidor) y se vincula a
// tu WhatsApp como OTRO dispositivo (escaneas un QR una sola vez, como WhatsApp Web). Usa meowcaller
// (github.com/purpshell/meowcaller, MIT): la pila de llamadas de WhatsApp Web hecha en Go puro, con su códec MLow.
//
// Por ahora: llamadas de VOZ 1 a 1 (entrantes y salientes). El video que llega todavía no está validado en
// meowcaller: queda para después.
//
// API local (solo 127.0.0.1, con la clave que le pasa el servidor en -clave):
//
//	GET  /estado            vinculado, conectado, qr (si falta vincular), llamada {id, estado, con, entrante, desde}
//	POST /llamar {numero}   llama a ese número (solo dígitos, con código de país)
//	POST /contestar         contesta la que está sonando
//	POST /colgar            cuelga o rechaza
//	POST /silencio {on}     micrófono apagado/prendido
//	POST /desvincular       sale de WhatsApp (borra este dispositivo)
//	GET  /audio             WebSocket: entra y sale audio 16 kHz mono, de a 960 muestras float32 (60 ms)
package main

import (
	"context"
	"database/sql"
	"encoding/binary"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"math"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/polymorfa/hypermeow"
	"github.com/polymorfa/hypermeow/store"
	"github.com/polymorfa/hypermeow/store/sqlstore"
	"github.com/polymorfa/hypermeow/types/events"
	waLog "github.com/polymorfa/hypermeow/util/log"
	"github.com/purpshell/meowcaller"
	"google.golang.org/protobuf/proto"
	"modernc.org/sqlite"
)

var VERSION = "0.7.7"

func init() { sql.Register("sqlite3", &sqlite.Driver{}) }

/* el micrófono de Aló!: lo que llega por el WebSocket se encola; si no hay nada, silencio (la llamada no se corta) */
type micro struct {
	mu    sync.Mutex
	cola  [][]float32
	mudo  bool
	vacio []float32
}

func (m *micro) ReadFrame() ([]float32, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if len(m.cola) == 0 || m.mudo {
		if len(m.cola) > 0 {
			m.cola = m.cola[1:]
		}
		return m.vacio, nil
	}
	f := m.cola[0]
	m.cola = m.cola[1:]
	return f, nil
}
func (m *micro) Close() error { return nil }
func (m *micro) poner(f []float32) {
	m.mu.Lock()
	if len(m.cola) > 8 { // más de medio segundo atrasado: se bota lo viejo (mejor cortar que retrasar)
		m.cola = m.cola[len(m.cola)-4:]
	}
	m.cola = append(m.cola, f)
	m.mu.Unlock()
}

type Llamadas struct {
	mu      sync.Mutex
	wa      *whatsmeow.Client
	meow    *meowcaller.Client
	qr      string
	llamada *meowcaller.Call
	info    map[string]any
	mic     *micro
	oidos   map[*websocket.Conn]bool
	ojos    map[*websocket.Conn]bool // los que ven el video (H.264 Annex B, un cuadro por mensaje)
	clave   string
	carpeta string
	tg      *Telegram
	prueba  bool // ALO_LLAMADAS_PRUEBA=1: una llamada de mentira que devuelve tu voz (para las pruebas de Aló!)
}

/* ¿hay una llamada de WhatsApp andando? (para no juntar dos llamadas) */
func (l *Llamadas) ocupado() bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.llamada != nil
}

/* la llamada de prueba: suena, se contesta y devuelve lo que entra por el micrófono (eco) */
func (l *Llamadas) pruebaActiva() bool {
	return l.prueba && l.llamada == nil && l.info != nil && l.info["prueba"] == true && l.info["estado"] != "terminada"
}

func (l *Llamadas) estado() map[string]any {
	l.mu.Lock()
	defer l.mu.Unlock()
	out := map[string]any{"version": VERSION, "vinculado": l.wa.Store.ID != nil || l.prueba, "conectado": l.wa.IsConnected() || l.prueba}
	if l.qr != "" && l.wa.Store.ID == nil {
		out["qr"] = l.qr
	}
	if l.info != nil {
		out["llamada"] = l.info
	}
	if l.wa.Store.ID != nil {
		out["numero"] = l.wa.Store.ID.User
	}
	return out
}

var fases = map[meowcaller.CallPhase]string{meowcaller.CallPhaseIdle: "nada", meowcaller.CallPhaseCalling: "llamando",
	meowcaller.CallPhaseRinging: "sonando", meowcaller.CallPhaseConnecting: "conectando", meowcaller.CallPhaseActive: "en-llamada",
	meowcaller.CallPhaseEnded: "terminada", meowcaller.CallPhaseWaitingRoom: "esperando"}

/* engancha una llamada (entrante o saliente): estados, audio de vuelta y micrófono */
func (l *Llamadas) enganchar(c *meowcaller.Call, entrante bool) {
	l.mu.Lock()
	if l.llamada != nil && l.llamada != c {
		l.mu.Unlock()
		_ = c.Reject() // ya estás en otra
		return
	}
	l.llamada = c
	l.mic = &micro{vacio: make([]float32, meowcaller.FrameSamples)}
	l.info = map[string]any{"id": c.ID(), "estado": map[bool]string{true: "sonando", false: "llamando"}[entrante], "con": c.Peer().User, "entrante": entrante, "desde": time.Now().UnixMilli()}
	l.mu.Unlock()
	c.OnStateChange(func(f meowcaller.CallPhase) {
		l.mu.Lock()
		if l.llamada == c && l.info != nil {
			l.info["estado"] = fases[f]
			if f == meowcaller.CallPhaseActive && l.info["activa"] == nil {
				l.info["activa"] = time.Now().UnixMilli()
			}
		}
		l.mu.Unlock()
	})
	c.OnEnd(func(motivo string) {
		l.mu.Lock()
		if l.llamada == c {
			l.info["estado"], l.info["motivo"], l.info["fin"] = "terminada", motivo, time.Now().UnixMilli()
			l.llamada = nil
			go func(info map[string]any) { // el «terminada» se ve 8 s y se limpia
				time.Sleep(8 * time.Second)
				l.mu.Lock()
				if l.llamada == nil && l.info != nil && l.info["id"] == info["id"] {
					l.info = nil
				}
				l.mu.Unlock()
			}(l.info)
		}
		l.mu.Unlock()
	})
	c.Receive(meowcaller.SinkFunc(func(pcm []float32) { l.alOido(pcm) }))
	c.Play(l.mic)
	/* video: lo que llega se reparte a los que miran; WhatsApp avisa cuando quiere un cuadro completo */
	l.mu.Lock()
	l.info["video"] = c.IsVideo()
	l.mu.Unlock()
	c.ReceiveVideo(meowcaller.VideoSinkFunc(func(au []byte) { l.alOjo(websocket.MessageBinary, au) }))
	c.OnVideoState(func(v meowcaller.VideoState) {
		l.mu.Lock()
		if l.llamada == c && l.info != nil {
			l.info["video_suyo"], l.info["orientacion"], l.info["video"] = v.Active, v.Orientation, true
			if v.Upgrade {
				l.info["quiere_video"] = true
			}
		}
		l.mu.Unlock()
	})
	c.OnVideoKeyframeRequest(func() { l.alOjo(websocket.MessageText, []byte(`{"keyframe":true}`)) })
}

func (l *Llamadas) alOjo(tipo websocket.MessageType, b []byte) {
	l.mu.Lock()
	ojos := make([]*websocket.Conn, 0, len(l.ojos))
	for o := range l.ojos {
		ojos = append(ojos, o)
	}
	l.mu.Unlock()
	for _, o := range ojos {
		ctx, listo := context.WithTimeout(context.Background(), 300*time.Millisecond)
		_ = o.Write(ctx, tipo, b)
		listo()
	}
}

/* GET /video: entra tu cámara ya codificada (H.264 Annex B) y sale la suya */
func (l *Llamadas) videoWS(w http.ResponseWriter, r *http.Request) {
	ws, err := websocket.Accept(w, r, &websocket.AcceptOptions{InsecureSkipVerify: true})
	if err != nil {
		return
	}
	ws.SetReadLimit(4 << 20)
	l.mu.Lock()
	l.ojos[ws] = true
	l.mu.Unlock()
	defer func() {
		l.mu.Lock()
		delete(l.ojos, ws)
		l.mu.Unlock()
		ws.CloseNow()
	}()
	for {
		tipo, b, err := ws.Read(r.Context())
		if err != nil {
			return
		}
		if tipo != websocket.MessageBinary || len(b) < 5 {
			continue
		}
		l.mu.Lock()
		c, eco := l.llamada, l.pruebaActiva() && l.info["estado"] == "en-llamada"
		l.mu.Unlock()
		if eco {
			go l.alOjo(websocket.MessageBinary, b)
		} else if c != nil {
			_ = c.SendVideo(b)
		}
	}
}

/* el audio del otro → a cada Aló! que esté escuchando (float32 little endian) */
func (l *Llamadas) alOido(pcm []float32) {
	b := make([]byte, 4*len(pcm))
	for i, v := range pcm {
		binary.LittleEndian.PutUint32(b[4*i:], math.Float32bits(v))
	}
	l.mu.Lock()
	oidos := make([]*websocket.Conn, 0, len(l.oidos))
	for o := range l.oidos {
		oidos = append(oidos, o)
	}
	l.mu.Unlock()
	for _, o := range oidos {
		ctx, listo := context.WithTimeout(context.Background(), 200*time.Millisecond)
		_ = o.Write(ctx, websocket.MessageBinary, b)
		listo()
	}
}

func (l *Llamadas) audio(w http.ResponseWriter, r *http.Request) {
	ws, err := websocket.Accept(w, r, &websocket.AcceptOptions{InsecureSkipVerify: true})
	if err != nil {
		return
	}
	ws.SetReadLimit(1 << 16)
	l.mu.Lock()
	l.oidos[ws] = true
	l.mu.Unlock()
	defer func() {
		l.mu.Lock()
		delete(l.oidos, ws)
		l.mu.Unlock()
		ws.CloseNow()
	}()
	for {
		tipo, b, err := ws.Read(r.Context())
		if err != nil {
			return
		}
		if tipo != websocket.MessageBinary || len(b) != 4*meowcaller.FrameSamples {
			continue
		}
		f := make([]float32, meowcaller.FrameSamples)
		for i := range f {
			f[i] = math.Float32frombits(binary.LittleEndian.Uint32(b[4*i:]))
		}
		l.mu.Lock()
		m, eco := l.mic, l.pruebaActiva() && l.info["estado"] == "en-llamada"
		l.mu.Unlock()
		if eco {
			go l.alOido(f)
		} else if m != nil {
			m.poner(f)
		}
	}
}

func responder(w http.ResponseWriter, cod int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(cod)
	_ = json.NewEncoder(w).Encode(v)
}

func (l *Llamadas) rutas() http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("GET /estado", func(w http.ResponseWriter, r *http.Request) { responder(w, 200, l.estado()) })
	m.HandleFunc("POST /llamar", func(w http.ResponseWriter, r *http.Request) {
		var p struct {
			Numero string `json:"numero"`
			Video  bool   `json:"video"`
		}
		_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&p)
		num := strings.Map(func(r rune) rune {
			if r >= '0' && r <= '9' {
				return r
			}
			return -1
		}, p.Numero)
		if len(num) < 6 {
			responder(w, 400, map[string]string{"error": "Falta el número"})
			return
		}
		if l.prueba { // la llamada de prueba: suena 1 s, contesta y devuelve tu voz
			l.mu.Lock()
			l.info = map[string]any{"id": "prueba-sale", "estado": "llamando", "con": num, "entrante": false, "prueba": true, "video": p.Video, "desde": time.Now().UnixMilli()}
			info := l.info
			l.mu.Unlock()
			go func() {
				time.Sleep(time.Second)
				l.mu.Lock()
				if l.info != nil && l.info["id"] == info["id"] && l.info["estado"] == "llamando" {
					l.info["estado"], l.info["activa"] = "en-llamada", time.Now().UnixMilli()
				}
				l.mu.Unlock()
			}()
			responder(w, 200, l.estado())
			return
		}
		if l.wa.Store.ID == nil || !l.wa.IsConnected() {
			responder(w, 409, map[string]string{"error": "Las llamadas de Aló! no están vinculadas a WhatsApp todavía"})
			return
		}
		ctx, listo := context.WithTimeout(r.Context(), 30*time.Second)
		defer listo()
		c, err := l.meow.CallWithOptions(ctx, "+"+num, meowcaller.CallOptions{Video: p.Video})
		if err != nil {
			responder(w, 502, map[string]string{"error": "WhatsApp no dejó llamar: " + err.Error()})
			return
		}
		l.enganchar(c, false)
		responder(w, 200, l.estado())
	})
	m.HandleFunc("POST /prueba/entrante", func(w http.ResponseWriter, r *http.Request) {
		if !l.prueba {
			responder(w, 404, map[string]string{"error": "no"})
			return
		}
		l.mu.Lock()
		l.info = map[string]any{"id": "prueba", "estado": "sonando", "con": "56911111111", "entrante": true, "prueba": true, "desde": time.Now().UnixMilli()}
		l.mu.Unlock()
		responder(w, 200, l.estado())
	})
	m.HandleFunc("POST /contestar", func(w http.ResponseWriter, r *http.Request) {
		l.mu.Lock()
		if l.pruebaActiva() {
			l.info["estado"], l.info["activa"] = "en-llamada", time.Now().UnixMilli()
			l.mu.Unlock()
			responder(w, 200, l.estado())
			return
		}
		c := l.llamada
		l.mu.Unlock()
		if c == nil {
			responder(w, 404, map[string]string{"error": "No hay ninguna llamada"})
			return
		}
		if err := c.Answer(); err != nil {
			responder(w, 502, map[string]string{"error": err.Error()})
			return
		}
		responder(w, 200, l.estado())
	})
	m.HandleFunc("POST /colgar", func(w http.ResponseWriter, r *http.Request) {
		l.mu.Lock()
		if l.pruebaActiva() {
			l.info["estado"], l.info["fin"] = "terminada", time.Now().UnixMilli()
		}
		c, entrante := l.llamada, l.info != nil && l.info["entrante"] == true && l.info["estado"] == "sonando"
		l.mu.Unlock()
		if c != nil {
			if entrante {
				_ = c.Reject()
			} else {
				_ = c.Hangup()
			}
		}
		responder(w, 200, l.estado())
	})
	m.HandleFunc("POST /silencio", func(w http.ResponseWriter, r *http.Request) {
		var p struct {
			On bool `json:"on"`
		}
		_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&p)
		l.mu.Lock()
		if l.mic != nil {
			l.mic.mu.Lock()
			l.mic.mudo = p.On
			l.mic.mu.Unlock()
		}
		c := l.llamada
		l.mu.Unlock()
		if c != nil {
			_ = c.SetMuted(p.On)
		}
		responder(w, 200, map[string]bool{"silencio": p.On})
	})
	m.HandleFunc("POST /desvincular", func(w http.ResponseWriter, r *http.Request) {
		err := l.wa.Logout(r.Context())
		responder(w, 200, map[string]any{"desvinculado": err == nil})
		go func() { time.Sleep(time.Second); os.Exit(0) }() // el servidor lo vuelve a encender (y pide QR nuevo)
	})
	if l.tg != nil {
		l.tg.rutas(m)
	}
	m.HandleFunc("GET /audio", l.audio)
	m.HandleFunc("GET /video", l.videoWS)
	/* prender/apagar tu cámara (si la llamada era de voz, le pide a WhatsApp pasar a video) y aceptar el video del otro */
	m.HandleFunc("POST /video/camara", func(w http.ResponseWriter, r *http.Request) {
		var p struct {
			On bool `json:"on"`
		}
		_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 1024)).Decode(&p)
		l.mu.Lock()
		c := l.llamada
		if l.pruebaActiva() {
			l.info["video"] = true
		}
		l.mu.Unlock()
		var err error
		if c != nil {
			if p.On && !c.IsSendingVideo() {
				err = c.StartVideo()
			} else {
				err = c.SetVideoEnabled(p.On)
			}
		}
		if err != nil {
			responder(w, 502, map[string]string{"error": err.Error()})
			return
		}
		responder(w, 200, l.estado())
	})
	m.HandleFunc("POST /video/aceptar", func(w http.ResponseWriter, r *http.Request) {
		l.mu.Lock()
		c := l.llamada
		if l.info != nil {
			delete(l.info, "quiere_video")
		}
		l.mu.Unlock()
		if c != nil {
			if err := c.AcceptVideo(); err != nil {
				responder(w, 502, map[string]string{"error": err.Error()})
				return
			}
		}
		responder(w, 200, l.estado())
	})
	/* solo el servidor de Aló! (que sabe la clave) le habla */
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer "+l.clave {
			responder(w, 401, map[string]string{"error": "sin clave"})
			return
		}
		m.ServeHTTP(w, r)
	})
}

func main() {
	datos := flag.String("datos", ".", "carpeta donde guarda la vinculación")
	puerto := flag.Int("puerto", 29331, "puerto local")
	clave := flag.String("clave", os.Getenv("ALO_LLAMADAS_CLAVE"), "clave que usa el servidor de Aló!")
	flag.Parse()
	_ = os.MkdirAll(*datos, 0o700)
	if f, err := os.OpenFile(filepath.Join(*datos, "llamadas.log"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600); err == nil {
		log.SetOutput(f)
	}
	store.DeviceProps.Os = proto.String("Aló! llamadas")
	ctx := context.Background()
	wlog := waLog.Stdout("Llamadas", "WARN", false)
	cont, err := sqlstore.New(ctx, "sqlite3", "file:"+filepath.Join(*datos, "llamadas.db")+"?_pragma=foreign_keys(1)&_pragma=busy_timeout(5000)", wlog)
	if err != nil {
		log.Fatalf("no se pudo abrir la base: %v", err)
	}
	dev, err := cont.GetFirstDevice(ctx)
	if err != nil {
		log.Fatalf("no se pudo leer el dispositivo: %v", err)
	}
	l := &Llamadas{wa: whatsmeow.NewClient(dev, wlog), oidos: map[*websocket.Conn]bool{}, ojos: map[*websocket.Conn]bool{}, clave: *clave, carpeta: *datos, prueba: os.Getenv("ALO_LLAMADAS_PRUEBA") == "1"}
	l.meow = meowcaller.NewClient(l.wa) // antes de conectar, como pide meowcaller
	l.meow.OnIncomingCall(func(c *meowcaller.Call) { l.enganchar(c, true) })
	l.wa.AddEventHandler(func(e any) {
		switch e.(type) {
		case *events.PairSuccess:
			l.mu.Lock()
			l.qr = ""
			l.mu.Unlock()
			log.Printf("vinculado a WhatsApp")
		case *events.LoggedOut:
			log.Printf("WhatsApp cerró la sesión de las llamadas")
			go func() { time.Sleep(time.Second); os.Exit(0) }()
		}
	})
	/* la versión de WhatsApp Web que pide WhatsApp hoy (si no, responde «cliente desactualizado») */
	if l.prueba {
		/* sin internet */
	} else if v, err := whatsmeow.GetLatestVersion(ctx, &http.Client{Timeout: 20 * time.Second}); err == nil {
		store.SetWAVersion(*v)
	} else {
		log.Printf("no se pudo saber la versión de WhatsApp Web: %v", err)
	}
	if l.wa.Store.ID == nil && !l.prueba {
		qrs, _ := l.wa.GetQRChannel(ctx)
		go func() {
			for q := range qrs {
				l.mu.Lock()
				if q.Event == "code" {
					l.qr = q.Code
				} else {
					l.qr = ""
				}
				l.mu.Unlock()
			}
		}()
	}
	l.tg = nuevoTelegram(l, *datos)
	if l.prueba {
		log.Printf("modo prueba: sin WhatsApp de verdad")
	} else if err := l.wa.Connect(); err != nil {
		log.Printf("no se pudo conectar a WhatsApp: %v", err)
	}
	srv := &http.Server{Addr: fmt.Sprintf("127.0.0.1:%d", *puerto), Handler: l.rutas(), ReadHeaderTimeout: 10 * time.Second}
	log.Printf("Aló! llamadas %s escuchando en %s", VERSION, srv.Addr)
	log.Fatal(srv.ListenAndServe())
}
