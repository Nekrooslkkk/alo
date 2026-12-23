package main

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/pion/webrtc/v4"
)

/* un buzón de mentira, como ntfy: POST /tema deja, GET /t1,t2/json escucha */
func buzonDeMentira(t *testing.T) *httptest.Server {
	var mu sync.Mutex
	oyen := map[chan [2]string]map[string]bool{}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == "POST" {
			b, _ := io.ReadAll(r.Body)
			mu.Lock()
			for c, temas := range oyen {
				if temas[r.URL.Path[1:]] {
					c <- [2]string{r.URL.Path[1:], string(b)}
				}
			}
			mu.Unlock()
			return
		}
		c, temas := make(chan [2]string, 20), map[string]bool{}
		for _, x := range strings.Split(strings.TrimSuffix(r.URL.Path[1:], "/json"), ",") {
			temas[x] = true
		}
		mu.Lock()
		oyen[c] = temas
		mu.Unlock()
		defer func() { mu.Lock(); delete(oyen, c); mu.Unlock() }()
		fmt.Fprintln(w, `{"event":"open"}`)
		w.(http.Flusher).Flush()
		for {
			select {
			case m := <-c:
				j, _ := json.Marshal(map[string]string{"event": "message", "topic": m[0], "message": m[1]})
				fmt.Fprintln(w, string(j))
				w.(http.Flusher).Flush()
			case <-r.Context().Done():
				return
			}
		}
	}))
	t.Cleanup(srv.CloseClientConnections)
	return srv
}

/* el celu, hecho con la misma librería: se conecta con una llave y hace pedidos por el cable */
func celuDeMentira(t *testing.T, buzon string, clave []byte) *webrtc.PeerConnection {
	t.Helper()
	aj := webrtc.SettingEngine{}
	aj.SetIncludeLoopbackCandidate(true)
	pc, _ := webrtc.NewAPI(webrtc.WithSettingEngine(aj)).NewPeerConnection(webrtc.Configuration{})
	t.Cleanup(func() { pc.Close() })
	listo := make(chan bool, 1)
	d, _ := pc.CreateDataChannel("vivo", nil)
	d.OnOpen(func() { listo <- true })
	of, _ := pc.CreateOffer(nil)
	g := webrtc.GatheringCompletePromise(pc)
	_ = pc.SetLocalDescription(of)
	<-g
	resp, err := http.Get(buzon + "/" + buzonDe(clave, "celu") + "/json")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	dec := json.NewDecoder(resp.Body)
	var m struct{ Event, Message string }
	_ = dec.Decode(&m) // open
	rec := &recado{N: aleatorio(16), T: ahoraMs(), SDP: pc.LocalDescription().SDP}
	txt := cerrarRecado(clave, "pc", rec)
	if len(txt) > 4000 {
		t.Fatalf("el recado no cabe en el buzón: %d", len(txt))
	}
	_ = dejar(buzon, buzonDe(clave, "pc"), txt)
	_ = dejar(buzon, buzonDe(clave, "pc"), txt) // repetido: se atiende una sola vez
	if err := dec.Decode(&m); err != nil {
		t.Fatal(err)
	}
	r, err := abrirRecado(clave, "celu", m.Message)
	if err != nil || r.N != rec.N {
		t.Fatalf("la respuesta no se pudo abrir: %v", err)
	}
	if err := pc.SetRemoteDescription(webrtc.SessionDescription{Type: webrtc.SDPTypeAnswer, SDP: r.SDP}); err != nil {
		t.Fatal(err)
	}
	select {
	case <-listo:
	case <-time.After(15 * time.Second):
		t.Fatal("no se conectaron")
	}
	return pc
}

func porElCable(t *testing.T, pc *webrtc.PeerConnection, metodo, ruta, token string, cuerpo []byte) (int, []byte) {
	t.Helper()
	d, _ := pc.CreateDataChannel("p", nil)
	var b bytes.Buffer
	cod, fin := 0, make(chan bool, 1)
	d.OnMessage(func(m webrtc.DataChannelMessage) {
		if !m.IsString {
			b.Write(m.Data)
		} else if string(m.Data) == "fin" {
			fin <- true
		} else {
			var c struct{ S int }
			_ = json.Unmarshal(m.Data, &c)
			cod = c.S
		}
	})
	d.OnOpen(func() {
		j, _ := json.Marshal(cabezaPedido{M: metodo, U: ruta, C: cuerpo != nil, H: map[string]string{"Authorization": "Bearer " + token, "Content-Type": "application/json", "X-Alo-Admin": "x"}})
		_ = d.SendText(string(j))
		for i := 0; i < len(cuerpo); i += pedazo {
			_ = d.Send(cuerpo[i:min(i+pedazo, len(cuerpo))])
		}
		_ = d.SendText("fin")
	})
	select {
	case <-fin:
	case <-time.After(20 * time.Second):
		t.Fatalf("%s %s no contestó por el cable", metodo, ruta)
	}
	return cod, b.Bytes()
}

func TestTunel(t *testing.T) {
	bz := buzonDeMentira(t)
	antes := buzones
	buzones, tunelDePrueb, estrellas = []string{bz.URL}, bz.URL, nil
	defer func() { buzones = antes }()
	dir := t.TempDir()
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8172, Admin: "x"}, dir)
	if err != nil {
		t.Fatal(err)
	}
	s.tunel, s.push = nuevoTunel(s, dir), nuevoPush(s, dir)
	h := s.rutas(http.NotFoundHandler())
	s.tunel.api = h
	s.tunel.andar()
	s.mu.Lock()
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: "@vicente:alo", Nombre: "Vicente"}})
	ses := s.nuevaSesion("@vicente:alo", "PC")
	s.mu.Unlock()
	pide := func(m, r string) map[string]any {
		q := httptest.NewRequest(m, r, strings.NewReader("{}"))
		q.Header.Set("Authorization", "Bearer "+ses.Token)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, q)
		var o map[string]any
		_ = json.Unmarshal(w.Body.Bytes(), &o)
		return o
	}
	cod := pide("POST", "/_alo/tunel/parear")["codigo"].(string)
	if len(cod) != 14 {
		t.Fatalf("código raro: %q", cod)
	}
	time.Sleep(400 * time.Millisecond)
	pc := celuDeMentira(t, bz.URL, claveDeCodigo(strings.ToLower(cod))) // da lo mismo escribirlo en minúsculas y con guiones
	if c, _ := porElCable(t, pc, "GET", "/_matrix/client/v3/account/whoami", ses.Token, nil); c != 403 {
		t.Fatalf("con el código de vincular solo se puede entrar, y dejó pedir otra cosa (%d)", c)
	}
	c, b := porElCable(t, pc, "POST", "/_alo/tunel/entrar", "", []byte(`{"equipo":"iPhone de Beto"}`))
	var r struct {
		Token string `json:"access_token"`
		Disp  string `json:"device_id"`
		Tunel struct{ ID, Clave string }
	}
	if json.Unmarshal(b, &r); c != 200 || r.Token == "" || r.Tunel.Clave == "" {
		t.Fatalf("no entró: %d %s", c, b)
	}
	if e := pide("GET", "/_alo/tunel/parear?codigo="+cod); e["estado"] != "listo" || e["equipo"] != "iPhone de Beto" {
		t.Fatalf("el PC no se enteró: %v", e)
	}
	if c, _ := porElCable(t, pc, "POST", "/_alo/tunel/entrar", "", []byte(`{}`)); c != 403 {
		t.Fatal("el código sirvió dos veces")
	}
	/* la próxima vez, con su propia llave; y sobrevive a que el servidor se reinicie */
	if t2 := nuevoTunel(s, dir); len(t2.equipos) != 1 {
		t.Fatal("no quedó guardado")
	}
	time.Sleep(400 * time.Millisecond)
	k, _ := base64.RawURLEncoding.DecodeString(r.Tunel.Clave)
	pc2 := celuDeMentira(t, bz.URL, k)
	if c, b := porElCable(t, pc2, "GET", "/_matrix/client/v3/account/whoami", r.Token, nil); c != 200 || !strings.Contains(string(b), "@vicente:alo") {
		t.Fatalf("whoami: %d %s", c, b)
	}
	foto := make([]byte, 3<<20)
	for i := range foto {
		foto[i] = byte(i * 7)
	}
	c, b = porElCable(t, pc2, "POST", "/_matrix/media/v3/upload?filename=a.bin", r.Token, foto)
	var u struct {
		URI string `json:"content_uri"`
	}
	if _ = json.Unmarshal(b, &u); c != 200 || u.URI == "" {
		t.Fatalf("subir: %d %s", c, b)
	}
	if c, b = porElCable(t, pc2, "GET", "/_matrix/client/v1/media/download/"+strings.TrimPrefix(u.URI, "mxc://"), r.Token, nil); c != 200 || !bytes.Equal(b, foto) {
		t.Fatalf("bajar 3 MB: %d, %d bytes", c, len(b))
	}
	/* por el túnel no se administra nada, aunque tenga la llave */
	for _, x := range []string{"/_alo/admin/entrar", "/_alo/../_alo/admin/entrar", "/index.html"} {
		if c, _ := porElCable(t, pc2, "POST", x, r.Token, []byte(`{"usuario":"vicente"}`)); c != 403 {
			t.Fatalf("%s por el túnel contestó %d", x, c)
		}
	}
	q := httptest.NewRequest("GET", "/", nil)
	for _, e := range s.tunel.equipos {
		q.RemoteAddr = e.direccion()
	}
	if q.Host = "localhost"; desdeEstePC(q) || desdeLaCasa(q) {
		t.Fatal("lo que llega por el túnel no puede contar como este PC ni como la casa")
	}
	/* el buzón no ve nada: el recado con otra llave no abre */
	if _, err := abrirRecado(claveDeCodigo("AAAABBBBCCCC"), "pc", cerrarRecado(k, "pc", &recado{N: "1"})); err == nil {
		t.Fatal("un recado ajeno se abrió")
	}
	/* cerrar la sesión de ese equipo le quita la llave y corta la conexión que tenía */
	if c, _ := porElCable(t, pc2, "POST", "/_matrix/client/v3/logout", r.Token, []byte("{}")); c != 200 {
		t.Fatalf("cerrar la sesión: %d", c)
	}
	for i := 0; ; i++ {
		s.tunel.mu.Lock()
		n, viva := len(s.tunel.equipos), 0
		for id, l := range s.tunel.vivas {
			if id != "pareo" { // la del código la cierra el celu
				viva += max(1, len(l))
			}
		}
		s.tunel.mu.Unlock()
		if n == 0 && viva == 0 {
			break
		}
		if i > 50 {
			t.Fatalf("la llave sigue ahí después de cerrar la sesión de %s", r.Disp)
		}
		time.Sleep(50 * time.Millisecond)
	}
}

/* 0.9.10: cerrar la sesión justo cuando el equipo se está conectando (o cerrando). Antes, a veces, quedaba anotado: la prueba de arriba fallaba 1 de cada 3 */
func TestTunelCarrera(t *testing.T) {
	x := &Tunel{s: &Servidor{carpeta: t.TempDir()}, equipos: map[string]*EquipoTunel{}, vivas: map[string][]*webrtc.PeerConnection{}, cambio: make(chan struct{})}
	e, a, b := &EquipoTunel{ID: "1", Dispositivo: "D"}, &webrtc.PeerConnection{}, &webrtc.PeerConnection{}
	x.equipos["1"] = e
	if !x.entro(e, a) || len(x.vivas["1"]) != 1 {
		t.Fatal("un equipo con llave entra")
	}
	delete(x.equipos, "1") // le cerraron la sesión: se olvida la llave y se cortan sus conexiones
	delete(x.vivas, "1")
	x.salio(e, a)
	if _, ya := x.vivas["1"]; ya {
		t.Fatal("al cerrarse volvió a anotarse")
	}
	if x.entro(e, b) || len(x.vivas) != 0 {
		t.Fatal("entró un equipo sin llave")
	}
	if !x.entro(&EquipoTunel{ID: "pareo", codigo: "ABC"}, b) {
		t.Fatal("el que recién se vincula con su código sí entra")
	}
}

/* el ejemplo de la norma (RFC 8291, apéndice A): tiene que dar exactamente lo mismo */
func TestCifrarPush(t *testing.T) {
	d := func(x string) []byte { b, _ := base64.RawURLEncoding.DecodeString(x); return b }
	b, err := cifrarPush("BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", "BTBZMqHH6r4Tts7J_aSIgg",
		[]byte("When I grow up, I want to be a watermelon"), d("yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"), d("DGv6ra1nlYgDCS1FRnbzlw"))
	quiero := "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN"
	if err != nil || base64.RawURLEncoding.EncodeToString(b) != quiero {
		t.Fatalf("no da lo mismo que la norma: %v\n%s", err, base64.RawURLEncoding.EncodeToString(b))
	}
	for h, si := range map[string]bool{"web.push.apple.com": true, "fcm.googleapis.com": true, "updates.push.services.mozilla.com": true, "malapush.apple.com.evil.cl": false, "192.168.1.1": false, "xpush.apple.com": false} {
		if destinoPush(h) != si {
			t.Errorf("destino %s", h)
		}
	}
}
