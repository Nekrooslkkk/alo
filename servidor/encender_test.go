package main

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

/* un registro de mentira parecido al real: chats con sus mensajes, recibos y una línea cortada al final */
func registroDePrueba(t testing.TB, dir string, chats, porChat int) int {
	f, err := os.Create(filepath.Join(dir, "registro.jsonl"))
	if err != nil {
		t.Fatal(err)
	}
	enc, n := json.NewEncoder(f), 0
	poner := func(r *Registro) { n++; r.Pos = int64(n); _ = enc.Encode(r) }
	poner(&Registro{K: "usuario", U: &Usuario{ID: "@vicente:alo", Local: "vicente", Nombre: "Vicente"}})
	relleno := strings.Repeat("hola que tal ", 40)
	for i := 0; i < porChat; i++ {
		for c := 0; c < chats; c++ {
			sala := fmt.Sprintf("!s%d:alo", c)
			cont, _ := json.Marshal(map[string]any{"msgtype": "m.text", "body": fmt.Sprintf("%d %s", i, relleno), "com.beeper.linkpreviews": []any{}})
			poner(&Registro{K: "evento", E: &Evento{ID: fmt.Sprintf("$%d_%d", c, i), Tipo: "m.room.message", Sala: sala, De: "@vicente:alo", TS: int64(i), Contenido: cont, Pos: int64(n + 1)}})
		}
	}
	_, _ = f.WriteString(`{"k":"evento","pos":99,"e":{"event_id":"$cor`) // se cortó la luz
	f.Close()
	return n
}

func TestLeerRegistroEnParalelo(t *testing.T) {
	dir := t.TempDir()
	registroDePrueba(t, dir, 30, 120)
	p := &puerta{}
	s, err := nuevoServidorCon(Config{Nombre: "alo"}, dir, p)
	if err != nil {
		t.Fatal(err)
	}
	for c := 0; c < 30; c++ {
		sala := s.salas[fmt.Sprintf("!s%d:alo", c)]
		if sala == nil || len(sala.Eventos) != 120 {
			t.Fatalf("sala %d incompleta", c)
		}
		for i, e := range sala.Eventos {
			if e.ID != fmt.Sprintf("$%d_%d", c, i) {
				t.Fatalf("desordenado: sala %d lugar %d es %s", c, i, e.ID)
			}
		}
	}
	if p.avance() < .999 {
		t.Errorf("avance %v, esperaba 1", p.avance())
	}
	/* después de una línea cortada, lo nuevo no se pierde */
	s.mu.Lock()
	s.nuevaSesion("@vicente:alo", "prueba")
	s.mu.Unlock()
	s.archivo.Close()
	otra, err := nuevoServidor(Config{Nombre: "alo"}, dir)
	if err != nil || len(otra.sesiones) != 1 {
		t.Fatalf("la sesión guardada después del corte se perdió (%v, %d)", err, len(otra.sesiones))
	}
}

func TestPuerta(t *testing.T) {
	p := &puerta{}
	p.total.Store(200)
	p.leido.Store(50)
	w := httptest.NewRecorder()
	p.ServeHTTP(w, httptest.NewRequest("GET", "/_matrix/client/versions", nil))
	var r struct {
		Errcode string
		Avance  float64
	}
	_ = json.Unmarshal(w.Body.Bytes(), &r)
	if w.Code != 503 || r.Errcode != "ALO_ENCENDIENDO" || r.Avance != .25 || w.Header().Get("Access-Control-Allow-Origin") != "*" {
		t.Errorf("encendiendo: %d %+v", w.Code, r)
	}
	p.abrir(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(200) }))
	w = httptest.NewRecorder()
	p.ServeHTTP(w, httptest.NewRequest("GET", "/", nil))
	if w.Code != 200 {
		t.Errorf("listo: %d", w.Code)
	}
}

/* ALO_MEDIR=1 go test -run Medir -v: cuánto se demora en leer un servidor con muchos chats */
func TestMedirLectura(t *testing.T) {
	if os.Getenv("ALO_MEDIR") == "" {
		t.Skip("solo con ALO_MEDIR=1")
	}
	dir := t.TempDir()
	n := registroDePrueba(t, dir, 500, 400)
	fi, _ := os.Stat(filepath.Join(dir, "registro.jsonl"))
	ini := time.Now()
	if _, err := nuevoServidor(Config{Nombre: "alo"}, dir); err != nil {
		t.Fatal(err)
	}
	t.Logf("%d cambios, %d MB: %s", n, fi.Size()>>20, time.Since(ini).Round(time.Millisecond))
}
