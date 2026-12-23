// Servidor de Aló! · tunel.go — tu iPhone (o cualquier navegador) conectado DIRECTO a este PC, desde cualquier lado y sin pagar (0.9.1).
//
// Apple no deja instalar apps de afuera sin pagar, pero sí deja poner una app web en la pantalla de inicio. Esa app vive en una página
// https, y desde ahí no se le puede hablar por http al PC de la casa. La salida: los dos se conectan directo por WebRTC (lo mismo que usan
// las videollamadas), y por ese cable viajan los pedidos de siempre. Nada de cuentas, puertos abiertos ni programas aparte.
//
//  1. El PC da un código de 12 letras (60 bits al azar, 10 minutos, una sola vez).
//  2. Del código sale una llave. Con ella los dos se dejan UN recado cifrado en un buzón público (ntfy, software libre) para saber dónde
//     encontrarse. El buzón ve letras sin sentido: ni quién eres, ni tus chats, ni siquiera que es Aló!.
//  3. Desde ahí hablan directo, cifrados de punta a punta (DTLS), y el celu recibe su propia llave para las próximas veces.
//
// Lo que entra por el túnel NO cuenta como «este PC» ni como «la casa»: no puede administrar nada.
package main

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/pion/datachannel"
	"github.com/pion/ice/v4"
	"github.com/pion/webrtc/v4"
)

var (
	buzones      = []string{"https://ntfy.sh", "https://ntfy.envs.net", "https://ntfy.adminforge.de"} // los mismos de js/tunel.js
	estrellas    = []string{"stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"}          // solo dicen «cuál es mi dirección»
	abecedario   = "ABCDEFGHJKMNPQRSTUVWXYZ23456789X"                                                 // sin I, L, O, 0 ni 1: no se confunden al leer
	duraPareo    = 10 * time.Minute
	tunelDePrueb = os.Getenv("ALO_BUZON") // las pruebas ponen su propio buzón
)

type EquipoTunel struct {
	ID          string `json:"id"`
	Clave       []byte `json:"clave"`
	Usuario     string `json:"usuario"`
	Dispositivo string `json:"dispositivo"`
	Nombre      string `json:"nombre"`
	Creado      int64  `json:"creado"`
	Visto       int64  `json:"visto,omitempty"`
	/* solo mientras se está vinculando */
	codigo  string
	vence   time.Time
	usado   bool
	entrado chan struct{}
	/* 0.9.6: un amigo invitado: con este código se crea SU cuenta (invitar.go) */
	invitado *Invitado
}

type Tunel struct {
	s         *Servidor
	api       http.Handler
	ruta      string
	mu        sync.Mutex
	equipos   map[string]*EquipoTunel
	pareos    map[string]*EquipoTunel // código → pareo
	vistos    map[string]time.Time    // recados ya atendidos (llegan por varios buzones)
	vivas     map[string][]*webrtc.PeerConnection
	cambio    chan struct{}
	invitados []*Invitado
}

func nuevoTunel(s *Servidor, carpeta string) *Tunel {
	t := &Tunel{s: s, ruta: filepath.Join(carpeta, "tunel.json"), equipos: map[string]*EquipoTunel{}, pareos: map[string]*EquipoTunel{},
		vistos: map[string]time.Time{}, vivas: map[string][]*webrtc.PeerConnection{}, cambio: make(chan struct{})}
	if tunelDePrueb != "" {
		buzones = []string{tunelDePrueb}
	}
	if b, err := os.ReadFile(t.ruta); err == nil {
		var l []*EquipoTunel
		if json.Unmarshal(b, &l) == nil {
			for _, e := range l {
				t.equipos[e.ID] = e
			}
		}
	}
	t.leerInvitados()
	return t
}

/* con t.mu tomado */
func (t *Tunel) guardar() {
	l := []*EquipoTunel{}
	for _, e := range t.equipos {
		l = append(l, e)
	}
	b, _ := json.Marshal(l)
	if os.WriteFile(t.ruta+".tmp", b, 0o600) == nil {
		_ = os.Rename(t.ruta+".tmp", t.ruta)
	}
}

func (t *Tunel) avisarCambio() { close(t.cambio); t.cambio = make(chan struct{}) }

/* ---------- las llaves: de una clave salen el buzón de ida, el de vuelta y el cifrado ---------- */
func claveDeCodigo(codigo string) []byte {
	c := strings.Map(func(r rune) rune {
		if r >= 'a' && r <= 'z' {
			r -= 32
		}
		if strings.ContainsRune(abecedario, r) {
			return r
		}
		return -1
	}, codigo)
	k, _ := pbkdf2.Key(sha256.New, c, []byte("alo-tunel-1"), 100000, 32)
	return k
}

func derivar(clave []byte, que string) []byte {
	m := hmac.New(sha256.New, clave)
	m.Write([]byte(que))
	return m.Sum(nil)
}

func buzonDe(clave []byte, lado string) string {
	return "a" + base64.RawURLEncoding.EncodeToString(derivar(clave, "buzon-"+lado))[:30]
}

type recado struct {
	N   string `json:"n"`
	T   int64  `json:"t"`
	SDP string `json:"sdp"`
}

func cerrarRecado(clave []byte, lado string, r *recado) string {
	j, _ := json.Marshal(r)
	var b bytes.Buffer
	z, _ := gzip.NewWriterLevel(&b, 9)
	_, _ = z.Write(j)
	_ = z.Close()
	bl, _ := aes.NewCipher(derivar(clave, "cifra-"+lado))
	g, _ := cipher.NewGCM(bl)
	n := make([]byte, 12)
	_, _ = rand.Read(n)
	return base64.RawURLEncoding.EncodeToString(g.Seal(n, n, b.Bytes(), nil))
}

func abrirRecado(clave []byte, lado, txt string) (*recado, error) {
	b, err := base64.RawURLEncoding.DecodeString(txt)
	if err != nil || len(b) < 40 {
		return nil, errors.New("recado raro")
	}
	bl, _ := aes.NewCipher(derivar(clave, "cifra-"+lado))
	g, _ := cipher.NewGCM(bl)
	p, err := g.Open(nil, b[:12], b[12:], nil)
	if err != nil {
		return nil, err
	}
	z, err := gzip.NewReader(bytes.NewReader(p))
	if err != nil {
		return nil, err
	}
	j, err := io.ReadAll(io.LimitReader(z, 64<<10))
	if err != nil {
		return nil, err
	}
	r := &recado{}
	return r, json.Unmarshal(j, r)
}

/* ---------- escuchar los buzones ---------- */
func (t *Tunel) andar() {
	for _, b := range buzones {
		go t.escuchar(b)
	}
}

func (t *Tunel) escuchar(buzon string) {
	falla := 0
	for {
		t.mu.Lock()
		cambio, temas := t.cambio, []string{}
		for c, p := range t.pareos {
			if time.Now().After(p.vence) {
				delete(t.pareos, c)
				continue
			}
			temas = append(temas, buzonDe(p.Clave, "pc"))
		}
		for _, e := range t.equipos {
			temas = append(temas, buzonDe(e.Clave, "pc"))
		}
		t.mu.Unlock()
		if len(temas) == 0 { // nadie vinculado: ni se conecta
			<-cambio
			continue
		}
		ctx, cancelar := context.WithCancel(context.Background())
		go func() {
			select {
			case <-cambio:
				cancelar()
			case <-ctx.Done():
			}
		}()
		empezo := time.Now()
		err := t.leerBuzon(ctx, buzon, temas)
		cambiado := ctx.Err() != nil
		cancelar()
		if cambiado {
			continue
		}
		if time.Since(empezo) > 2*time.Minute {
			falla = 0
		}
		falla++
		if falla == 3 {
			log.Printf("túnel: el buzón %s no contesta (%v): se sigue probando", buzon, err)
		}
		select {
		case <-time.After(min(time.Duration(falla*falla)*2*time.Second, 3*time.Minute)):
		case <-cambio:
		}
	}
}

func (t *Tunel) leerBuzon(ctx context.Context, buzon string, temas []string) error {
	req, err := http.NewRequestWithContext(ctx, "GET", buzon+"/"+strings.Join(temas, ",")+"/json?since=20s", nil)
	if err != nil {
		return err
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("contestó %d", resp.StatusCode)
	}
	/* cada 45 s el buzón manda un latido; si pasan 2 minutos sin nada, la conexión se murió callada */
	vivo := time.AfterFunc(2*time.Minute, func() { resp.Body.Close() })
	defer vivo.Stop()
	d := json.NewDecoder(resp.Body)
	for {
		var m struct{ Event, Topic, Message string }
		if err := d.Decode(&m); err != nil {
			return err
		}
		vivo.Reset(2 * time.Minute)
		if m.Event == "message" && len(m.Message) < 5000 {
			go t.atender(buzon, m.Topic, m.Message)
		}
	}
}

func dejar(buzon, tema, txt string) error {
	ctx, c := context.WithTimeout(context.Background(), 10*time.Second)
	defer c()
	req, _ := http.NewRequestWithContext(ctx, "POST", buzon+"/"+tema, strings.NewReader(txt))
	req.Header.Set("Cache", "no") // que no quede guardado
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	resp.Body.Close()
	if resp.StatusCode/100 != 2 {
		return fmt.Errorf("contestó %d", resp.StatusCode)
	}
	return nil
}

/* ---------- llega un recado: el celu quiere conectarse ---------- */
func (t *Tunel) atender(buzon, tema, txt string) {
	t.mu.Lock()
	var e *EquipoTunel
	for _, x := range t.equipos {
		if buzonDe(x.Clave, "pc") == tema {
			e = x
		}
	}
	for _, x := range t.pareos {
		if e == nil && buzonDe(x.Clave, "pc") == tema && time.Now().Before(x.vence) {
			e = x
		}
	}
	t.mu.Unlock()
	if e == nil {
		return
	}
	r, err := abrirRecado(e.Clave, "pc", txt)
	if err != nil || r.N == "" || len(r.N) > 64 || time.Since(time.UnixMilli(r.T)).Abs() > 15*time.Minute {
		return
	}
	t.mu.Lock()
	for k, v := range t.vistos {
		if time.Since(v) > 31*time.Minute { // más que la ventana de arriba: un recado viejo no se puede repetir
			delete(t.vistos, k)
		}
	}
	_, ya := t.vistos[r.N]
	t.vistos[r.N] = time.Now()
	t.mu.Unlock()
	if ya {
		return
	}
	resp, err := t.contestar(e, r.SDP)
	if err != nil {
		log.Printf("túnel: no se pudo contestar a %s: %v", e.Nombre, err)
		return
	}
	if err := dejar(buzon, buzonDe(e.Clave, "celu"), cerrarRecado(e.Clave, "celu", &recado{N: r.N, T: ahoraMs(), SDP: resp})); err != nil {
		log.Printf("túnel: no se pudo dejar la respuesta: %v", err)
	}
}

/* se conectó. Si mientras se conectaba le cerraron la sesión, no entra (los que recién se vinculan, con código, todavía no están en la lista) */
func (t *Tunel) entro(e *EquipoTunel, pc *webrtc.PeerConnection) bool {
	t.mu.Lock()
	defer t.mu.Unlock()
	if e.codigo == "" && t.equipos[e.ID] == nil {
		return false
	}
	e.Visto = ahoraMs()
	l := append(t.vivas[e.ID], pc)
	if len(l) > 4 { // uno que se quedó pegado
		go l[0].Close()
		l = l[1:]
	}
	t.vivas[e.ID] = l
	return true
}

func (t *Tunel) salio(e *EquipoTunel, pc *webrtc.PeerConnection) {
	t.mu.Lock()
	defer t.mu.Unlock()
	t.vivas[e.ID] = slices.DeleteFunc(t.vivas[e.ID], func(x *webrtc.PeerConnection) bool { return x == pc })
	if len(t.vivas[e.ID]) == 0 { // sin esto, al cerrarse volvía a anotar a un equipo ya olvidado
		delete(t.vivas, e.ID)
	}
}

func (t *Tunel) contestar(e *EquipoTunel, oferta string) (string, error) {
	aj := webrtc.SettingEngine{}
	aj.DetachDataChannels()
	aj.SetICEMulticastDNSMode(ice.MulticastDNSModeQueryOnly) // el iPhone esconde su dirección de la casa detrás de un nombre .local
	aj.SetICETimeouts(8*time.Second, 25*time.Second, 2*time.Second)
	if tunelDePrueb != "" {
		aj.SetIncludeLoopbackCandidate(true)
	}
	pc, err := webrtc.NewAPI(webrtc.WithSettingEngine(aj)).NewPeerConnection(webrtc.Configuration{ICEServers: []webrtc.ICEServer{{URLs: estrellas}}})
	if err != nil {
		return "", err
	}
	ctx, cancelar := context.WithCancel(context.Background())
	pc.OnConnectionStateChange(func(st webrtc.PeerConnectionState) {
		switch st {
		case webrtc.PeerConnectionStateConnected:
			if !t.entro(e, pc) {
				go pc.Close()
			}
		case webrtc.PeerConnectionStateFailed, webrtc.PeerConnectionStateClosed:
			cancelar()
			go pc.Close()
			t.salio(e, pc)
		}
	})
	time.AfterFunc(40*time.Second, func() { // si no se alcanzó a conectar, no queda colgado
		if pc.ConnectionState() != webrtc.PeerConnectionStateConnected && pc.ConnectionState() != webrtc.PeerConnectionStateDisconnected {
			_ = pc.Close()
			cancelar()
		}
	})
	pc.OnDataChannel(func(d *webrtc.DataChannel) {
		d.OnOpen(func() {
			c, err := d.Detach()
			if err != nil {
				return
			}
			if d.Label() == "vivo" { // el cable de prueba: contesta lo mismo que le mandan
				go func() {
					b := make([]byte, 64)
					for {
						n, err := c.Read(b)
						if err != nil {
							return
						}
						if _, err = c.Write(b[:n]); err != nil {
							return
						}
					}
				}()
				return
			}
			go t.pedido(ctx, e, d, c)
		})
	})
	if err = pc.SetRemoteDescription(webrtc.SessionDescription{Type: webrtc.SDPTypeOffer, SDP: oferta}); err != nil {
		_ = pc.Close()
		cancelar()
		return "", err
	}
	r, err := pc.CreateAnswer(nil)
	if err != nil {
		_ = pc.Close()
		cancelar()
		return "", err
	}
	listo := webrtc.GatheringCompletePromise(pc)
	if err = pc.SetLocalDescription(r); err != nil {
		_ = pc.Close()
		cancelar()
		return "", err
	}
	select {
	case <-listo:
	case <-time.After(3 * time.Second):
	}
	return pc.LocalDescription().SDP, nil
}

/* ---------- un pedido por el cable = un canal: va la cabeza en JSON, después el cuerpo en pedazos, y «fin» ---------- */
type cabezaPedido struct {
	M string            `json:"m"`
	U string            `json:"u"`
	H map[string]string `json:"h"`
	C bool              `json:"c"` // trae cuerpo
}

const pedazo = 16 << 10

func (t *Tunel) pedido(ctx context.Context, e *EquipoTunel, d *webrtc.DataChannel, c datachannel.ReadWriteCloser) {
	ctx, cancelar := context.WithCancel(ctx)
	defer cancelar()
	defer c.Close()
	b := make([]byte, 256<<10)
	n, texto, err := c.ReadDataChannel(b)
	var cab cabezaPedido
	if err != nil || !texto || json.Unmarshal(b[:n], &cab) != nil {
		return
	}
	w := &respuestaTunel{d: d, c: c, h: http.Header{}, baja: make(chan struct{}, 1), ctx: ctx}
	d.SetBufferedAmountLowThreshold(256 << 10)
	d.OnBufferedAmountLow(func() {
		select {
		case w.baja <- struct{}{}:
		default:
		}
	})
	u, err := url.Parse(cab.U)
	if err != nil || u.Host != "" || !strings.HasPrefix(u.Path, "/") || !t.permitido(e, u.Path) {
		fallo(w, 403, "M_FORBIDDEN", "Eso no se puede pedir por aquí")
		w.cerrar()
		return
	}
	lee, escribe := io.Pipe()
	go func() { // el cuerpo; y si el celu cuelga, se corta el pedido
		defer cancelar()
		for {
			n, texto, err := c.ReadDataChannel(b)
			if err != nil {
				escribe.CloseWithError(io.ErrUnexpectedEOF)
				return
			}
			if texto {
				escribe.Close() // «fin»
				continue
			}
			if _, err = escribe.Write(b[:n]); err != nil {
				return
			}
		}
	}()
	var cuerpo io.ReadCloser = http.NoBody
	if cab.C {
		cuerpo = lee
	}
	r := (&http.Request{Method: cab.M, URL: u, Proto: "HTTP/1.1", ProtoMajor: 1, ProtoMinor: 1, Header: http.Header{}, Body: cuerpo, Host: "tunel.alo", RemoteAddr: e.direccion(), RequestURI: u.RequestURI(), ContentLength: -1}).WithContext(context.WithValue(ctx, llaveTunel{}, e))
	if !cab.C {
		r.ContentLength = 0
	}
	for k, v := range cab.H {
		switch http.CanonicalHeaderKey(k) {
		case "Authorization", "Content-Type", "Accept", "Range", "If-None-Match", "If-Range":
			r.Header.Set(k, v)
		}
	}
	defer func() {
		if p := recover(); p != nil && p != http.ErrAbortHandler {
			log.Printf("túnel: %s %s: %v", cab.M, u.Path, p)
		}
	}()
	t.api.ServeHTTP(w, r)
	w.cerrar()
}

type llaveTunel struct{}

/* una dirección que no es de nadie (100::/64, para botar): nunca es «este PC» ni «la casa», y cada equipo tiene la suya */
func (e *EquipoTunel) direccion() string {
	h := sha256.Sum256(append([]byte(e.ID), e.Clave...))
	ip := net.ParseIP("100::")
	copy(ip[8:], h[:8])
	return net.JoinHostPort(ip.String(), "9")
}

func (t *Tunel) permitido(e *EquipoTunel, ruta string) bool {
	if e.codigo != "" { // recién vinculando: solo puede entrar
		return ruta == "/_alo/tunel/entrar" || ruta == "/_alo/estado"
	}
	return (strings.HasPrefix(ruta, "/_matrix/") || strings.HasPrefix(ruta, "/_alo/")) && !strings.HasPrefix(ruta, "/_alo/admin") && !strings.Contains(ruta, "..")
}

type respuestaTunel struct {
	d     *webrtc.DataChannel
	c     datachannel.ReadWriteCloser
	h     http.Header
	ctx   context.Context
	baja  chan struct{}
	listo bool
	mal   error
}

func (w *respuestaTunel) Header() http.Header { return w.h }
func (w *respuestaTunel) WriteHeader(cod int) {
	if w.listo || cod < 200 {
		return
	}
	w.listo = true
	h := map[string]string{}
	for k, v := range w.h {
		h[k] = strings.Join(v, ", ")
	}
	b, _ := json.Marshal(map[string]any{"s": cod, "h": h})
	_, w.mal = w.c.WriteDataChannel(b, true)
}
func (w *respuestaTunel) Write(b []byte) (int, error) {
	w.WriteHeader(200)
	n := 0
	for len(b) > 0 && w.mal == nil {
		for w.d.BufferedAmount() > 1<<20 { // que el celu alcance a tragar: si no, un video llena la memoria
			select {
			case <-w.baja:
			case <-time.After(400 * time.Millisecond):
			case <-w.ctx.Done():
				return n, w.ctx.Err()
			}
		}
		k := min(len(b), pedazo)
		if _, w.mal = w.c.WriteDataChannel(b[:k], false); w.mal != nil {
			break
		}
		n += k
		b = b[k:]
	}
	return n, w.mal
}
func (w *respuestaTunel) Flush() { w.WriteHeader(200) }
func (w *respuestaTunel) cerrar() {
	w.WriteHeader(200)
	if w.mal == nil {
		_, _ = w.c.WriteDataChannel([]byte("fin"), true)
	}
	for i := 0; i < 600 && w.d.BufferedAmount() > 0 && w.ctx.Err() == nil; i++ { // cerrar antes corta lo que va en camino
		time.Sleep(20 * time.Millisecond)
	}
}

/* ---------- rutas ---------- */
func (s *Servidor) rutasTunel(m *http.ServeMux) {
	/* el PC pide un código para un iPhone (o un navegador). GET: ¿ya entró? */
	m.HandleFunc("POST /_alo/tunel/parear", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if ses.Puente != "" || s.esFantasma(ses.Usuario) || r.Context().Value(llaveTunel{}) != nil {
			fallo(w, 403, "M_FORBIDDEN", "Pídelo desde tu PC")
			return
		}
		var c strings.Builder
		for c.Len() < 12 {
			c.WriteByte(abecedario[aleatorioN(31)]) // 31: la X repetida del final no se usa
		}
		p := &EquipoTunel{ID: "pareo", Clave: claveDeCodigo(c.String()), Usuario: ses.Usuario, codigo: c.String(), vence: time.Now().Add(duraPareo), entrado: make(chan struct{})}
		t := s.tunel
		t.mu.Lock()
		for k, x := range t.pareos { // uno por persona
			if x.Usuario == ses.Usuario && x.invitado == nil {
				delete(t.pareos, k)
			}
		}
		t.pareos[p.codigo] = p
		t.avisarCambio()
		t.mu.Unlock()
		k := p.codigo[:4] + "-" + p.codigo[4:8] + "-" + p.codigo[8:]
		responder(w, 200, map[string]any{"codigo": k, "segundos": int(duraPareo.Seconds())})
	}))
	m.HandleFunc("GET /_alo/tunel/parear", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		t := s.tunel
		t.mu.Lock()
		p := t.pareos[strings.ReplaceAll(r.URL.Query().Get("codigo"), "-", "")]
		t.mu.Unlock()
		if p == nil || p.Usuario != ses.Usuario {
			responder(w, 200, map[string]any{"estado": "vencio"})
			return
		}
		select {
		case <-p.entrado:
			responder(w, 200, map[string]any{"estado": "listo", "equipo": p.Nombre})
		case <-time.After(20 * time.Second):
			responder(w, 200, map[string]any{"estado": "esperando"})
		case <-r.Context().Done():
		}
	}))
	/* el celu, ya adentro del cable del código: recibe su sesión y su llave propia. Solo se contesta por el túnel */
	m.HandleFunc("POST /_alo/tunel/entrar", func(w http.ResponseWriter, r *http.Request) {
		p, _ := r.Context().Value(llaveTunel{}).(*EquipoTunel)
		if p == nil || p.codigo == "" {
			fallo(w, 403, "M_FORBIDDEN", "Por aquí no")
			return
		}
		var c struct{ Equipo, Nombre, Clave string }
		_ = leerJSON(r, &c)
		nombre := limitar(strings.TrimSpace(c.Equipo), 60)
		if nombre == "" {
			nombre = "iPhone"
		}
		t := s.tunel
		t.mu.Lock()
		if p.usado || time.Now().After(p.vence) {
			t.mu.Unlock()
			fallo(w, 403, "M_FORBIDDEN", map[bool]string{false: "Ese código ya se usó o venció: pide otro en el PC", true: "Esta invitación ya se usó o venció: pídele otra a quien te invitó"}[p.invitado != nil])
			return
		}
		p.usado = true
		t.mu.Unlock()
		quien, invito := p.Usuario, ""
		if p.invitado != nil {
			if quien = s.cuentaDeInvitado(w, c.Nombre, c.Clave); quien == "" { // faltó algo: puede probar de nuevo
				t.mu.Lock()
				p.usado = false
				t.mu.Unlock()
				return
			}
			invito = p.Usuario
			t.mu.Lock()
			p.invitado.Usuario = quien
			t.guardarInvitados()
			t.mu.Unlock()
		}
		s.mu.Lock()
		ses := s.nuevaSesion(quien, nombre)
		s.mu.Unlock()
		e := &EquipoTunel{ID: aleatorio(12), Clave: make([]byte, 32), Usuario: quien, Dispositivo: ses.Dispositivo, Nombre: nombre, Creado: ahoraMs()}
		_, _ = rand.Read(e.Clave)
		t.mu.Lock()
		t.equipos[e.ID] = e
		t.guardar()
		p.Nombre = nombre
		close(p.entrado)
		t.avisarCambio()
		t.mu.Unlock()
		time.AfterFunc(time.Minute, func() { // el PC alcanza a ver que entró
			t.mu.Lock()
			delete(t.pareos, p.codigo)
			t.mu.Unlock()
		})
		log.Printf("túnel: %s quedó vinculado a la cuenta %s", nombre, quien)
		responder(w, 200, map[string]any{"user_id": quien, "invito": invito, "access_token": ses.Token, "device_id": ses.Dispositivo, "home_server": s.cfg.Nombre, "tunel": map[string]string{"id": e.ID, "clave": base64.RawURLEncoding.EncodeToString(e.Clave)}})
	})
}

/* cerraron ese equipo a distancia (o salió): su cable se corta y su llave no sirve más */
/* se cerró una sesión (aquí o a distancia): la llave de conexión de ese equipo se va con ella, y si estaba conectado se corta */
func (t *Tunel) limpiar() {
	t.s.mu.Lock()
	vivos := map[string]bool{}
	for _, x := range t.s.sesiones {
		vivos[x.Dispositivo] = true
	}
	t.s.mu.Unlock()
	t.mu.Lock()
	sobran := []string{}
	for _, e := range t.equipos {
		if !vivos[e.Dispositivo] {
			sobran = append(sobran, e.Dispositivo)
		}
	}
	t.mu.Unlock()
	for _, d := range sobran {
		t.olvidar(d)
	}
}

func (t *Tunel) olvidar(dispositivo string) {
	t.mu.Lock()
	defer t.mu.Unlock()
	for id, e := range t.equipos {
		if e.Dispositivo == dispositivo {
			/* la llave ya no sirve desde ahora; el cable se corta un poco después, para que alcance a llegar el «listo» de quien cerró su sesión desde ahí */
			for _, pc := range t.vivas[id] {
				time.AfterFunc(1500*time.Millisecond, func() { _ = pc.Close() })
			}
			delete(t.vivas, id)
			delete(t.equipos, id)
			t.guardar()
			t.avisarCambio()
		}
	}
}
