// ALÓ! · pkg/aloll/llamadas.go (lo pone scripts/parchar_puentes.py dentro del puente de WhatsApp al armarlo)
//
// Las llamadas y videollamadas de WhatsApp DENTRO de Aló!, con la MISMA sesión que ya tienes conectada (0.8.1).
// Hasta la 0.8.0 las hacía un programa aparte que había que vincular con un segundo QR. Ahora van en el puente: si WhatsApp
// está conectado, se puede llamar, y cada persona del servidor llama con SU WhatsApp.
//
// Usa meowcaller (github.com/purpshell/meowcaller, MIT): las llamadas de WhatsApp Web hechas en Go, con su códec MLow.
//
// La app le habla por la puerta de Aló! (alo/llamadas-…), a través del servidor:
//
//	GET  llamadas-estado          conectado, llamada {id, estado, con, telefono, nombre, entrante, video, activa…}, v
//	                              con ?v=N&espera=25000 no contesta hasta que algo cambie: así suena al tiro
//	POST llamadas-llamar          {a: "lid-123…" o "569…", video}
//	POST llamadas-contestar · llamadas-colgar · llamadas-silencio {on}
//	POST llamadas-video-camara {on} · llamadas-video-aceptar
//	GET  llamadas-audio           WebSocket: 16 kHz mono, de a 960 muestras float32 (60 ms), de ida y de vuelta
//	GET  llamadas-video           WebSocket: H.264 Annex B, un cuadro por mensaje, de ida y de vuelta
package aloll

import (
	"context"
	"encoding/binary"
	"encoding/json"
	"math"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/polymorfa/hypermeow"
	"github.com/polymorfa/hypermeow/types"
	"github.com/purpshell/meowcaller"
)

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
	if len(m.cola) == 0 {
		return m.vacio, nil
	}
	f := m.cola[0]
	m.cola = m.cola[1:]
	if m.mudo {
		return m.vacio, nil
	}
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
	quien   func(types.JID) map[string]any // con, telefono, nombre: para que Aló! sepa quién es
	anotar  func(string)
	llamada *meowcaller.Call
	info    map[string]any
	mic     *micro
	oidos   map[*websocket.Conn]bool
	ojos    map[*websocket.Conn]bool
	v       int           // sube con cada cambio
	cambio  chan struct{} // se cierra con cada cambio
	prueba  bool          // la red de prueba: una llamada de mentira que devuelve tu voz y tu video
}

/* hay que llamarla ANTES de que el cliente se conecte: meowcaller se engancha a lo que llega de WhatsApp */
func Nueva(wa *whatsmeow.Client, quien func(types.JID) map[string]any, anotar func(string)) *Llamadas {
	l := &Llamadas{wa: wa, quien: quien, anotar: anotar, oidos: map[*websocket.Conn]bool{}, ojos: map[*websocket.Conn]bool{}, cambio: make(chan struct{}), v: 1, prueba: wa == nil}
	if wa != nil {
		l.meow = meowcaller.NewClient(wa)
		l.meow.OnIncomingCall(func(c *meowcaller.Call) { l.enganchar(c, true) })
	}
	return l
}

/* algo cambió: se le avisa a quien esté esperando. Siempre con l.mu tomado */
func (l *Llamadas) avisar() {
	l.v++
	close(l.cambio)
	l.cambio = make(chan struct{})
}

/* espera a que algo cambie desde la versión v (o a que se acabe el tiempo) */
func (l *Llamadas) esperar(ctx context.Context, v int, tope time.Duration) {
	l.mu.Lock()
	ch, igual := l.cambio, l.v == v
	l.mu.Unlock()
	if !igual || tope <= 0 {
		return
	}
	select {
	case <-ch:
	case <-time.After(min(tope, 30*time.Second)):
	case <-ctx.Done():
	}
}

func (l *Llamadas) pruebaActiva() bool {
	return l.prueba && l.info != nil && l.info["estado"] != "terminada"
}

func copia(m map[string]any) map[string]any {
	c := make(map[string]any, len(m))
	for k, v := range m {
		c[k] = v
	}
	return c
}

func (l *Llamadas) estado() map[string]any {
	l.mu.Lock()
	defer l.mu.Unlock()
	out := map[string]any{"activo": true, "v": l.v, "conectado": l.prueba || (l.wa.IsConnected() && l.wa.IsLoggedIn())}
	if l.info != nil {
		out["llamada"] = copia(l.info)
	}
	return out
}

var fases = map[meowcaller.CallPhase]string{meowcaller.CallPhaseIdle: "nada", meowcaller.CallPhaseCalling: "llamando",
	meowcaller.CallPhaseRinging: "sonando", meowcaller.CallPhaseConnecting: "conectando", meowcaller.CallPhaseActive: "en-llamada",
	meowcaller.CallPhaseEnded: "terminada", meowcaller.CallPhaseWaitingRoom: "esperando"}

/* engancha una llamada (entrante o saliente): estados, audio de vuelta, micrófono y video */
func (l *Llamadas) enganchar(c *meowcaller.Call, entrante bool) {
	info := map[string]any{"con": c.Peer().User}
	if l.quien != nil {
		info = l.quien(c.Peer())
	}
	l.mu.Lock()
	if l.llamada != nil && l.llamada != c {
		l.mu.Unlock()
		if entrante {
			_ = c.Reject() // ya estás en otra
		} else {
			_ = c.Hangup()
		}
		return
	}
	info["id"], info["entrante"], info["desde"], info["video"] = c.ID(), entrante, time.Now().UnixMilli(), c.IsVideo()
	info["estado"] = map[bool]string{true: "sonando", false: "llamando"}[entrante]
	l.llamada, l.info, l.mic = c, info, &micro{vacio: make([]float32, meowcaller.FrameSamples)}
	mic := l.mic
	l.avisar()
	l.mu.Unlock()
	mia := func(f func()) { // solo si sigue siendo la llamada de ahora
		l.mu.Lock()
		defer l.mu.Unlock()
		if l.llamada == c && l.info != nil {
			f()
			l.avisar()
		}
	}
	c.OnStateChange(func(f meowcaller.CallPhase) {
		mia(func() {
			l.info["estado"] = fases[f]
			if f == meowcaller.CallPhaseActive && l.info["activa"] == nil {
				l.info["activa"] = time.Now().UnixMilli()
			}
		})
	})
	c.OnEnd(func(motivo string) {
		mia(func() {
			l.info["estado"], l.info["motivo"], l.info["fin"] = "terminada", motivo, time.Now().UnixMilli()
			l.llamada = nil
			id := l.info["id"]
			time.AfterFunc(8*time.Second, func() { // el «terminada» se ve 8 s y se limpia
				l.mu.Lock()
				if l.llamada == nil && l.info != nil && l.info["id"] == id {
					l.info = nil
					l.avisar()
				}
				l.mu.Unlock()
			})
		})
		if l.anotar != nil {
			l.anotar("llamada terminada: " + motivo)
		}
	})
	c.OnVideoState(func(v meowcaller.VideoState) {
		mia(func() {
			l.info["video_suyo"], l.info["orientacion"], l.info["video"] = v.Active, v.Orientation, true
			if v.Upgrade {
				l.info["quiere_video"] = true
			}
		})
	})
	c.Receive(meowcaller.SinkFunc(func(pcm []float32) { l.alOido(pcm) }))
	c.Play(mic)
	c.ReceiveVideo(meowcaller.VideoSinkFunc(func(au []byte) { l.repartir(l.ojos, websocket.MessageBinary, au) }))
	c.OnVideoKeyframeRequest(func() { l.repartir(l.ojos, websocket.MessageText, []byte(`{"keyframe":true}`)) })
}

/* lo que llega se manda a cada Aló! que esté escuchando o mirando */
func (l *Llamadas) repartir(a map[*websocket.Conn]bool, tipo websocket.MessageType, b []byte) {
	l.mu.Lock()
	vivos := make([]*websocket.Conn, 0, len(a))
	for w := range a {
		vivos = append(vivos, w)
	}
	l.mu.Unlock()
	for _, w := range vivos {
		ctx, listo := context.WithTimeout(context.Background(), 250*time.Millisecond)
		_ = w.Write(ctx, tipo, b)
		listo()
	}
}

func (l *Llamadas) alOido(pcm []float32) {
	b := make([]byte, 4*len(pcm))
	for i, v := range pcm {
		binary.LittleEndian.PutUint32(b[4*i:], math.Float32bits(v))
	}
	l.repartir(l.oidos, websocket.MessageBinary, b)
}

func (l *Llamadas) socket(w http.ResponseWriter, r *http.Request, a map[*websocket.Conn]bool, tope int64, llego func([]byte)) {
	ws, err := websocket.Accept(w, r, &websocket.AcceptOptions{InsecureSkipVerify: true}) // el origen lo revisa el servidor de Aló!
	if err != nil {
		return
	}
	ws.SetReadLimit(tope)
	l.mu.Lock()
	a[ws] = true
	l.mu.Unlock()
	defer func() {
		l.mu.Lock()
		delete(a, ws)
		l.mu.Unlock()
		_ = ws.CloseNow()
	}()
	for {
		tipo, b, err := ws.Read(context.Background())
		if err != nil {
			return
		}
		if tipo == websocket.MessageBinary {
			llego(b)
		}
	}
}

func (l *Llamadas) audio(w http.ResponseWriter, r *http.Request) {
	l.socket(w, r, l.oidos, 1<<16, func(b []byte) {
		if len(b) != 4*meowcaller.FrameSamples {
			return
		}
		l.mu.Lock()
		m, eco := l.mic, l.pruebaActiva() && l.info["estado"] == "en-llamada"
		l.mu.Unlock()
		if eco {
			go l.repartir(l.oidos, websocket.MessageBinary, b)
			return
		}
		if m == nil {
			return
		}
		f := make([]float32, meowcaller.FrameSamples)
		for i := range f {
			f[i] = math.Float32frombits(binary.LittleEndian.Uint32(b[4*i:]))
		}
		m.poner(f)
	})
}

func (l *Llamadas) video(w http.ResponseWriter, r *http.Request) {
	l.socket(w, r, l.ojos, 4<<20, func(b []byte) {
		if len(b) < 5 {
			return
		}
		l.mu.Lock()
		c, eco := l.llamada, l.pruebaActiva() && l.info["estado"] == "en-llamada"
		l.mu.Unlock()
		if eco {
			go l.repartir(l.ojos, websocket.MessageBinary, b)
		} else if c != nil {
			_ = c.SendVideo(b)
		}
	})
}

/* a quién: como lo nombra el puente («lid-123…», lo de ahora; «569…», lo de antes) → como lo entiende WhatsApp */
var reDestino = regexp.MustCompile(`^(lid-)?(\d{5,20})$`)

func Destino(a string) string {
	p := reDestino.FindStringSubmatch(strings.TrimPrefix(strings.TrimSpace(a), "+"))
	if p == nil {
		return ""
	}
	if p[1] != "" {
		return p[2] + "@lid"
	}
	return "+" + p[2]
}

func responder(w http.ResponseWriter, cod int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(cod)
	_ = json.NewEncoder(w).Encode(v)
}

func fallo(w http.ResponseWriter, cod int, t string) {
	responder(w, cod, map[string]string{"errcode": "ALO_LLAMADAS", "error": t})
}

/* Atender contesta lo que empiece con «llamadas-». Devuelve false si no es suyo */
func (l *Llamadas) Atender(w http.ResponseWriter, r *http.Request, que string) bool {
	que, ok := strings.CutPrefix(que, "llamadas-")
	if !ok {
		return false
	}
	var p struct {
		A     string `json:"a"`
		Video bool   `json:"video"`
		On    bool   `json:"on"`
	}
	switch {
	case que == "audio":
		l.audio(w, r)
		return true
	case que == "video":
		l.video(w, r)
		return true
	case que == "estado":
		q := r.URL.Query()
		v, _ := strconv.Atoi(q.Get("v"))
		ms, _ := strconv.Atoi(q.Get("espera"))
		l.esperar(r.Context(), v, time.Duration(ms)*time.Millisecond)
		responder(w, 200, l.estado())
		return true
	case r.Method != http.MethodPost:
		fallo(w, 405, "Eso se pide con POST")
		return true
	}
	_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&p)
	l.mu.Lock()
	c, m := l.llamada, l.mic
	entrante := l.info != nil && l.info["entrante"] == true && l.info["estado"] == "sonando"
	l.mu.Unlock()
	var err error
	switch que {
	case "llamar":
		err = l.llamar(r.Context(), p.A, p.Video)
	case "contestar":
		if l.prueba {
			l.fingir("en-llamada")
		} else if c == nil {
			fallo(w, 404, "Ya no hay ninguna llamada")
			return true
		} else {
			err = c.Answer()
		}
	case "colgar":
		if l.prueba {
			l.fingir("terminada")
		} else if c != nil && entrante {
			_ = c.Reject()
		} else if c != nil {
			_ = c.Hangup()
		}
	case "silencio":
		if m != nil {
			m.mu.Lock()
			m.mudo = p.On
			m.mu.Unlock()
		}
		if c != nil {
			_ = c.SetMuted(p.On)
		}
	case "video-camara": // prender o apagar tu cámara (si era de voz, le pide a WhatsApp pasar a video)
		if c != nil && p.On && !c.IsSendingVideo() {
			err = c.StartVideo()
		} else if c != nil {
			err = c.SetVideoEnabled(p.On)
		}
	case "video-aceptar":
		l.mu.Lock()
		if l.info != nil {
			delete(l.info, "quiere_video")
			l.avisar()
		}
		l.mu.Unlock()
		if c != nil {
			err = c.AcceptVideo()
		}
	case "prueba-entrante":
		if !l.prueba {
			fallo(w, 404, "No")
			return true
		}
		l.mu.Lock()
		l.info = map[string]any{"id": "prueba-entra", "estado": "sonando", "con": p.A, "nombre": "Beto Prueba", "entrante": true, "desde": time.Now().UnixMilli()}
		l.avisar()
		l.mu.Unlock()
	default:
		fallo(w, 404, "Las llamadas no tienen eso")
		return true
	}
	if err != nil {
		if l.anotar != nil {
			l.anotar(que + ": " + err.Error())
		}
		fallo(w, 502, "WhatsApp no dejó: "+err.Error())
		return true
	}
	responder(w, 200, l.estado())
	return true
}

func (l *Llamadas) llamar(ctx context.Context, a string, video bool) error {
	destino := Destino(a)
	if destino == "" {
		return errorTexto("no se sabe a quién llamar")
	}
	if l.prueba { // suena 1 s, contesta y devuelve tu voz
		l.mu.Lock()
		l.info = map[string]any{"id": "prueba-sale", "estado": "llamando", "con": a, "destino": destino, "entrante": false, "video": video, "desde": time.Now().UnixMilli()}
		l.avisar()
		l.mu.Unlock()
		time.AfterFunc(time.Second, func() { l.fingir("en-llamada") })
		return nil
	}
	if !l.wa.IsConnected() || !l.wa.IsLoggedIn() {
		return errorTexto("WhatsApp se está reconectando: prueba en unos segundos")
	}
	l.mu.Lock()
	ocupado := l.llamada != nil
	l.mu.Unlock()
	if ocupado {
		return errorTexto("ya estás en otra llamada")
	}
	ctx, listo := context.WithTimeout(ctx, 30*time.Second)
	defer listo()
	c, err := l.meow.CallWithOptions(ctx, destino, meowcaller.CallOptions{Video: video})
	if err != nil {
		return err
	}
	l.enganchar(c, false)
	return nil
}

func (l *Llamadas) fingir(estado string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.info == nil || l.info["estado"] == "terminada" {
		return
	}
	l.info["estado"] = estado
	if estado == "en-llamada" {
		l.info["activa"] = time.Now().UnixMilli()
	}
	l.avisar()
}

type errorTexto string

func (e errorTexto) Error() string { return string(e) }
