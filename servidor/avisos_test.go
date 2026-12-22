package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestAvisosConLaAppCerrada(t *testing.T) {
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8008}, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer s.archivo.Close()
	s.mu.Lock()
	yo, cami := "@vicente:alo", "@cami:alo"
	for _, u := range []string{yo, cami, "@beto:alo"} {
		s.guardar(&Registro{K: "usuario", U: &Usuario{ID: u, Local: u[1:5], Nombre: map[string]string{yo: "Vicente", cami: "Cami", "@beto:alo": "Beto"}[u]}})
	}
	ses := s.nuevaSesion(yo, "celu")
	sala := func(id string, gente ...string) {
		for _, u := range gente {
			u := u
			s.evento(id, u, "m.room.member", &u, map[string]string{"membership": "join"}, "", "")
		}
	}
	sala("!dm:alo", yo, cami)
	sala("!grupo:alo", yo, cami, "@beto:alo")
	sala("!mudo:alo", yo, cami)
	sala("!archivado:alo", yo, cami)
	vacio := ""
	s.evento("!grupo:alo", cami, "m.room.name", &vacio, map[string]string{"name": "Los del curso"}, "", "")
	dato := func(sala, tipo, c string) {
		s.guardar(&Registro{K: "dato_sala", Usr: yo, Sala: sala, Tipo: tipo, Dato: json.RawMessage(c)})
	}
	dato("!mudo:alo", "com.beeper.mute", `{"muted_until":-1}`)
	dato("!archivado:alo", "m.tag", `{"tags":{"m.lowpriority":{}}}`)
	s.evento("!dm:alo", cami, "m.room.message", nil, map[string]string{"msgtype": "m.text", "body": "de antes"}, "", "")
	s.mu.Unlock()

	h := s.rutas(http.NotFoundHandler())
	type resp struct {
		Pos    int64
		Avisos []Aviso
	}
	pedir := func(q string) (int, resp) {
		r := httptest.NewRequest("GET", "/_alo/avisos?"+q, nil)
		r.Header.Set("Authorization", "Bearer "+ses.Token)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		var j resp
		_ = json.Unmarshal(w.Body.Bytes(), &j)
		return w.Code, j
	}
	_, j := pedir("desde=0")
	if j.Pos == 0 || len(j.Avisos) != 0 {
		t.Fatalf("la primera vez no avisa lo viejo: %+v", j)
	}
	desde := j.Pos
	msj := func(sala, de, tipo string, c any) *Evento {
		s.mu.Lock()
		defer s.mu.Unlock()
		return s.evento(sala, de, tipo, nil, c, "", "")
	}
	/* con la conexión abierta: llega algo y suena solo, sin preguntar de nuevo */
	go func() {
		time.Sleep(150 * time.Millisecond)
		msj("!mudo:alo", cami, "m.room.message", map[string]string{"msgtype": "m.text", "body": "silenciado"})
		msj("!archivado:alo", cami, "m.room.message", map[string]string{"msgtype": "m.text", "body": "archivado"})
		msj("!dm:alo", yo, "m.room.message", map[string]string{"msgtype": "m.text", "body": "lo mandé yo"})
		msj("!grupo:alo", "@beto:alo", "m.sticker", map[string]string{"body": "x", "url": "mxc://alo/x"})
	}()
	t0 := time.Now()
	_, j = pedir("desde=" + itoa(int(desde)) + "&espera=20000")
	if len(j.Avisos) != 1 || j.Avisos[0].Titulo != "Los del curso" || j.Avisos[0].Quien != "Beto" || j.Avisos[0].Texto != "🏷️ Sticker" || !j.Avisos[0].Grupo {
		t.Fatalf("solo tenía que sonar el sticker del grupo: %+v", j.Avisos)
	}
	if d := time.Since(t0); d > 4*time.Second {
		t.Errorf("se demoró %v", d)
	}
	desde = j.Pos
	/* lo lees en el PC en ese mismo rato: el celu no suena */
	go func() {
		time.Sleep(100 * time.Millisecond)
		e := msj("!dm:alo", cami, "m.room.message", map[string]string{"msgtype": "m.text", "body": "hola"})
		time.Sleep(400 * time.Millisecond)
		s.mu.Lock()
		s.guardar(&Registro{K: "recibo", Usr: yo, Sala: "!dm:alo", R: &Recibo{Ev: e.ID, TS: ahoraMs(), EvPos: e.Pos}})
		s.mu.Unlock()
	}()
	if _, j = pedir("desde=" + itoa(int(desde)) + "&espera=2500"); len(j.Avisos) != 0 {
		t.Errorf("ya estaba leído en otro equipo: %+v", j.Avisos)
	}
	desde = j.Pos
	msj("!dm:alo", cami, "m.room.message", map[string]string{"msgtype": "m.text", "body": "Incoming video call. Use the WhatsApp app to answer."})
	if _, j = pedir("desde=" + itoa(int(desde)) + "&espera=3000"); len(j.Avisos) != 1 || !j.Avisos[0].Llamada || j.Avisos[0].Titulo != "Cami" {
		t.Errorf("una llamada: %+v", j.Avisos)
	}
	/* cerraron el celu a distancia: la conexión abierta se corta */
	go func() {
		time.Sleep(100 * time.Millisecond)
		s.mu.Lock()
		s.guardar(&Registro{K: "fin_sesion", Tok: ses.Token})
		s.mu.Unlock()
	}()
	if c, _ := pedir("desde=" + itoa(int(j.Pos)) + "&espera=5000"); c != 401 {
		t.Errorf("un equipo cerrado no puede seguir recibiendo avisos: %d", c)
	}
}
