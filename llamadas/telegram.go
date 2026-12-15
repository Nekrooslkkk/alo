package main

// Llamadas de TELEGRAM dentro de Aló!: una sesión propia de Telegram (se vincula con un QR, como «Vincular un
// dispositivo de escritorio») y el paquete calls de gotd (github.com/gotd/td, MIT), que habla el protocolo de
// llamadas 1 a 1 de Telegram (tgcalls v2) con WebRTC en Go puro (pion).
//
// El audio va en Opus (48 kHz) y el video en VP8, que el navegador codifica y decodifica solo (WebCodecs): por el
// WebSocket viajan paquetes Opus y cuadros VP8, y aquí se envuelven/desenvuelven en RTP.

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"sync"
	"time"

	"github.com/coder/websocket"
	"github.com/gotd/td/session"
	"github.com/gotd/td/telegram"
	"github.com/gotd/td/telegram/auth/qrlogin"
	"github.com/gotd/td/telegram/calls"
	"github.com/gotd/td/tg"
	"github.com/pion/rtp"
	"github.com/pion/rtp/codecs"
	"github.com/pion/webrtc/v4"
	"github.com/pion/webrtc/v4/pkg/media/samplebuilder"
)

type Telegram struct {
	mu        sync.Mutex
	l         *Llamadas
	appID     int
	appHash   string
	api       *tg.Client
	calls     *calls.Client
	qr        string
	pideClave bool
	clave     chan string
	vinculado bool
	yo        string
	conn      *calls.Conn
	entrante  *calls.IncomingCall
	info      map[string]any
	oidos     map[*websocket.Conn]bool // Opus
	ojos      map[*websocket.Conn]bool // VP8
	seqA      uint16
	tsA       uint32
	seqV      uint16
	tsV       uint32
	falla     string
}

func nuevoTelegram(l *Llamadas, dir string) *Telegram {
	t := &Telegram{l: l, clave: make(chan string, 1), oidos: map[*websocket.Conn]bool{}, ojos: map[*websocket.Conn]bool{}}
	if l.prueba { // pruebas: Telegram «vinculado» de mentira (las llamadas devuelven tu voz y tu video)
		t.vinculado = true
		return t
	}
	t.appID, _ = strconv.Atoi(os.Getenv("ALO_TELEGRAM_API_ID"))
	t.appHash = os.Getenv("ALO_TELEGRAM_API_HASH")
	if t.appID == 0 || t.appHash == "" {
		t.falla = "Falta la clave de Telegram (api_id y api_hash): la pone el dueño en Cuentas conectadas ▸ Telegram"
		return t
	}
	go t.andar(dir)
	return t
}

func (t *Telegram) andar(dir string) {
	for {
		err := t.sesion(dir)
		t.mu.Lock()
		if err != nil {
			t.falla = err.Error()
		}
		t.vinculado = false
		t.mu.Unlock()
		log.Printf("telegram: la sesión terminó: %v", err)
		time.Sleep(10 * time.Second)
	}
}

func (t *Telegram) sesion(dir string) error {
	disp := tg.NewUpdateDispatcher()
	listo := qrlogin.OnLoginToken(disp)
	cl := telegram.NewClient(t.appID, t.appHash, telegram.Options{
		SessionStorage: &session.FileStorage{Path: filepath.Join(dir, "telegram-sesion.json")},
		UpdateHandler:  disp,
		Device:         telegram.DeviceConfig{DeviceModel: "Aló! llamadas", SystemVersion: "Windows", AppVersion: VERSION},
	})
	return cl.Run(context.Background(), func(ctx context.Context) error {
		api := cl.API()
		c := calls.NewClient(api, calls.Options{})
		c.Register(disp)
		c.OnIncoming(t.alSonar)
		t.mu.Lock()
		t.api, t.calls, t.falla = api, c, ""
		t.mu.Unlock()
		st, err := cl.Auth().Status(ctx)
		if err != nil {
			return err
		}
		if !st.Authorized {
			q := qrlogin.NewQR(api, t.appID, t.appHash, qrlogin.Options{Migrate: cl.MigrateTo, Password: func(ctx context.Context) (string, error) {
				t.mu.Lock()
				t.pideClave = true
				t.mu.Unlock()
				select {
				case p := <-t.clave:
					return p, nil
				case <-ctx.Done():
					return "", ctx.Err()
				}
			}})
			if _, err := q.Auth(ctx, listo, func(ctx context.Context, tok qrlogin.Token) error {
				t.mu.Lock()
				t.qr = tok.URL()
				t.mu.Unlock()
				return nil
			}); err != nil {
				return err
			}
		}
		self, err := cl.Self(ctx)
		if err != nil {
			return err
		}
		t.mu.Lock()
		t.vinculado, t.qr, t.pideClave, t.yo = true, "", false, self.Phone
		t.mu.Unlock()
		log.Printf("telegram: vinculado")
		<-ctx.Done()
		return ctx.Err()
	})
}

func (t *Telegram) estado() map[string]any {
	t.mu.Lock()
	defer t.mu.Unlock()
	out := map[string]any{"vinculado": t.vinculado}
	if t.qr != "" && !t.vinculado {
		out["qr"] = t.qr
	}
	if t.pideClave {
		out["pide_clave"] = true
	}
	if t.falla != "" {
		out["falla"] = t.falla
	}
	if t.info != nil {
		out["llamada"] = t.info
	}
	return out
}

/* el que te llama por Telegram */
func (t *Telegram) alSonar(in *calls.IncomingCall) {
	t.mu.Lock()
	defer t.mu.Unlock()
	if t.conn != nil || t.entrante != nil || t.l.ocupado() {
		go func() { _ = in.Reject(context.Background()) }()
		return
	}
	t.entrante = in
	t.info = map[string]any{"id": "tg" + strconv.FormatInt(time.Now().UnixNano(), 36), "red": "tg", "estado": "sonando", "con": strconv.FormatInt(in.UserID(), 10),
		"entrante": true, "video": in.Video(), "desde": time.Now().UnixMilli()}
}

/* el usuario de Telegram (con su access_hash) a partir de su número de usuario: de tus contactos o de tus chats */
func (t *Telegram) usuario(ctx context.Context, id int64) (tg.InputUserClass, error) {
	busca := func(us []tg.UserClass) tg.InputUserClass {
		for _, u := range us {
			if x, ok := u.(*tg.User); ok && x.ID == id {
				return &tg.InputUser{UserID: x.ID, AccessHash: x.AccessHash}
			}
		}
		return nil
	}
	if r, err := t.api.ContactsGetContacts(ctx, 0); err == nil {
		if c, ok := r.(*tg.ContactsContacts); ok {
			if u := busca(c.Users); u != nil {
				return u, nil
			}
		}
	}
	if r, err := t.api.MessagesGetDialogs(ctx, &tg.MessagesGetDialogsRequest{OffsetPeer: &tg.InputPeerEmpty{}, Limit: 100}); err == nil {
		switch d := r.(type) {
		case *tg.MessagesDialogs:
			if u := busca(d.Users); u != nil {
				return u, nil
			}
		case *tg.MessagesDialogsSlice:
			if u := busca(d.Users); u != nil {
				return u, nil
			}
		}
	}
	return nil, errors.New("Telegram no encontró a esa persona en tus contactos ni en tus chats")
}

/* engancha la conexión: estados, y lo que llega (Opus y VP8) al navegador */
func (t *Telegram) enganchar(c *calls.Conn) {
	t.mu.Lock()
	t.conn = c
	t.mu.Unlock()
	c.OnConnected(func() {
		t.mu.Lock()
		if t.info != nil {
			t.info["estado"], t.info["activa"] = "en-llamada", time.Now().UnixMilli()
		}
		t.mu.Unlock()
	})
	c.OnDisconnected(func() { t.terminar("se cortó") })
	c.OnTrack(func(r *webrtc.TrackRemote, _ *webrtc.RTPReceiver) {
		if r.Kind() == webrtc.RTPCodecTypeAudio {
			for {
				p, _, err := r.ReadRTP()
				if err != nil {
					return
				}
				t.repartir(t.oidos, websocket.MessageBinary, p.Payload)
			}
		}
		/* video: se arman los cuadros VP8 con los paquetes RTP */
		sb := samplebuilder.New(128, &codecs.VP8Packet{}, 90000)
		for {
			p, _, err := r.ReadRTP()
			if err != nil {
				return
			}
			sb.Push(p)
			for s := sb.Pop(); s != nil; s = sb.Pop() {
				t.repartir(t.ojos, websocket.MessageBinary, s.Data)
			}
		}
	})
}

func (t *Telegram) repartir(a map[*websocket.Conn]bool, tipo websocket.MessageType, b []byte) {
	t.mu.Lock()
	l := make([]*websocket.Conn, 0, len(a))
	for o := range a {
		l = append(l, o)
	}
	t.mu.Unlock()
	for _, o := range l {
		ctx, listo := context.WithTimeout(context.Background(), 300*time.Millisecond)
		_ = o.Write(ctx, tipo, b)
		listo()
	}
}

func (t *Telegram) terminar(motivo string) {
	t.mu.Lock()
	if t.info != nil && t.info["estado"] != "terminada" {
		t.info["estado"], t.info["motivo"], t.info["fin"] = "terminada", motivo, time.Now().UnixMilli()
		info := t.info
		go func() {
			time.Sleep(8 * time.Second)
			t.mu.Lock()
			if t.info != nil && t.info["id"] == info["id"] {
				t.info = nil
			}
			t.mu.Unlock()
		}()
	}
	c := t.conn
	t.conn, t.entrante = nil, nil
	t.mu.Unlock()
	if c != nil {
		_ = c.Close()
	}
}

/* el navegador manda: Opus (audio) o VP8 (video) ya codificados */
func (t *Telegram) ws(a map[*websocket.Conn]bool, video bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ws, err := websocket.Accept(w, r, &websocket.AcceptOptions{InsecureSkipVerify: true})
		if err != nil {
			return
		}
		ws.SetReadLimit(4 << 20)
		t.mu.Lock()
		a[ws] = true
		t.mu.Unlock()
		defer func() {
			t.mu.Lock()
			delete(a, ws)
			t.mu.Unlock()
			ws.CloseNow()
		}()
		vp8 := &codecs.VP8Payloader{EnablePictureID: true}
		for {
			tipo, b, err := ws.Read(r.Context())
			if err != nil {
				return
			}
			if tipo != websocket.MessageBinary || len(b) == 0 {
				continue
			}
			t.mu.Lock()
			c, eco := t.conn, t.l.prueba && t.info != nil && t.info["estado"] == "en-llamada"
			t.mu.Unlock()
			if eco { // la llamada de prueba devuelve lo que mandas
				go t.repartir(a, websocket.MessageBinary, b)
				continue
			}
			if c == nil {
				continue
			}
			if !video {
				t.mu.Lock()
				p := &rtp.Packet{Header: rtp.Header{Version: 2, PayloadType: 111, SequenceNumber: t.seqA, Timestamp: t.tsA, SSRC: c.AudioSSRC()}, Payload: b}
				t.seqA++
				t.tsA += 960 // 20 ms a 48 kHz
				t.mu.Unlock()
				_ = c.AudioTrack().WriteRTP(p)
				continue
			}
			t.mu.Lock()
			partes := vp8.Payload(1100, b)
			ts := t.tsV
			t.tsV += 6000 // 15 cuadros por segundo a 90 kHz
			for i, pl := range partes {
				p := &rtp.Packet{Header: rtp.Header{Version: 2, PayloadType: 100, SequenceNumber: t.seqV, Timestamp: ts, SSRC: c.VideoSSRC(), Marker: i == len(partes)-1}, Payload: pl}
				t.seqV++
				t.mu.Unlock()
				_ = c.VideoTrack().WriteRTP(p)
				t.mu.Lock()
			}
			t.mu.Unlock()
		}
	}
}

func (t *Telegram) rutas(m *http.ServeMux) {
	m.HandleFunc("GET /tg/estado", func(w http.ResponseWriter, r *http.Request) { responder(w, 200, t.estado()) })
	m.HandleFunc("POST /tg/clave", func(w http.ResponseWriter, r *http.Request) {
		var p struct {
			Clave string `json:"clave"`
		}
		_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&p)
		select {
		case t.clave <- p.Clave:
		default:
		}
		t.mu.Lock()
		t.pideClave = false
		t.mu.Unlock()
		responder(w, 200, t.estado())
	})
	m.HandleFunc("POST /tg/llamar", func(w http.ResponseWriter, r *http.Request) {
		var p struct {
			Usuario string `json:"usuario"`
			Video   bool   `json:"video"`
		}
		_ = json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&p)
		id, _ := strconv.ParseInt(p.Usuario, 10, 64)
		t.mu.Lock()
		vinc, ocup := t.vinculado, t.conn != nil || t.l.ocupado()
		if t.l.prueba { // llamada de mentira: contesta al segundo y devuelve tu voz
			t.info = map[string]any{"id": "tg-prueba", "red": "tg", "estado": "llamando", "con": p.Usuario, "video": p.Video, "prueba": true, "desde": time.Now().UnixMilli()}
			info := t.info
			t.mu.Unlock()
			go func() {
				time.Sleep(time.Second)
				t.mu.Lock()
				if t.info != nil && t.info["id"] == info["id"] && t.info["estado"] == "llamando" {
					t.info["estado"], t.info["activa"] = "en-llamada", time.Now().UnixMilli()
				}
				t.mu.Unlock()
			}()
			responder(w, 200, t.estado())
			return
		}
		t.mu.Unlock()
		if !vinc {
			responder(w, 409, map[string]string{"error": "Las llamadas de Telegram no están vinculadas todavía"})
			return
		}
		if ocup || id == 0 {
			responder(w, 409, map[string]string{"error": "Ya estás en una llamada"})
			return
		}
		ctx, listo := context.WithTimeout(context.Background(), 20*time.Second)
		u, err := t.usuario(ctx, id)
		listo()
		if err != nil {
			responder(w, 404, map[string]string{"error": err.Error()})
			return
		}
		t.mu.Lock()
		t.info = map[string]any{"id": "tg" + strconv.FormatInt(time.Now().UnixNano(), 36), "red": "tg", "estado": "llamando", "con": p.Usuario, "video": p.Video, "desde": time.Now().UnixMilli()}
		t.seqA, t.tsA, t.seqV, t.tsV = 0, 0, 0, 0
		t.mu.Unlock()
		/* la petición espera a que contesten: va aparte (la app mira el estado) */
		go func() {
			ctx, listo := context.WithTimeout(context.Background(), 70*time.Second)
			defer listo()
			c, err := t.calls.Request(ctx, u)
			if err != nil {
				t.terminar("no contestó")
				return
			}
			t.mu.Lock()
			if t.info != nil {
				t.info["estado"] = "conectando"
			}
			t.mu.Unlock()
			t.enganchar(c)
		}()
		responder(w, 200, t.estado())
	})
	m.HandleFunc("POST /tg/contestar", func(w http.ResponseWriter, r *http.Request) {
		t.mu.Lock()
		in := t.entrante
		if t.l.prueba && t.info != nil && t.info["prueba"] == true {
			t.info["estado"], t.info["activa"] = "en-llamada", time.Now().UnixMilli()
			t.mu.Unlock()
			responder(w, 200, t.estado())
			return
		}
		t.mu.Unlock()
		if in == nil {
			responder(w, 404, map[string]string{"error": "No hay ninguna llamada"})
			return
		}
		ctx, listo := context.WithTimeout(context.Background(), 30*time.Second)
		defer listo()
		c, err := in.Accept(ctx)
		if err != nil {
			t.terminar("no se pudo contestar")
			responder(w, 502, map[string]string{"error": err.Error()})
			return
		}
		t.mu.Lock()
		t.entrante = nil
		if t.info != nil {
			t.info["estado"] = "conectando"
		}
		t.seqA, t.tsA, t.seqV, t.tsV = 0, 0, 0, 0
		t.mu.Unlock()
		t.enganchar(c)
		responder(w, 200, t.estado())
	})
	m.HandleFunc("POST /tg/colgar", func(w http.ResponseWriter, r *http.Request) {
		t.mu.Lock()
		in, cl := t.entrante, t.calls
		t.mu.Unlock()
		ctx, listo := context.WithTimeout(context.Background(), 10*time.Second)
		defer listo()
		if in != nil {
			_ = in.Reject(ctx)
		} else if cl != nil {
			_ = cl.Discard(ctx, calls.DiscardHangup)
		}
		t.terminar("colgaste")
		responder(w, 200, t.estado())
	})
	m.HandleFunc("POST /tg/prueba/entrante", func(w http.ResponseWriter, r *http.Request) {
		if !t.l.prueba {
			responder(w, 404, map[string]string{"error": "no"})
			return
		}
		t.mu.Lock()
		t.info = map[string]any{"id": "tg-prueba-entra", "red": "tg", "estado": "sonando", "con": "777000", "entrante": true, "prueba": true, "desde": time.Now().UnixMilli()}
		t.mu.Unlock()
		responder(w, 200, t.estado())
	})
	m.HandleFunc("GET /tg/audio", t.ws(t.oidos, false))
	m.HandleFunc("GET /tg/video", t.ws(t.ojos, true))
}
