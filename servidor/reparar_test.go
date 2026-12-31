package main

import (
	"bytes"
	"compress/gzip"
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

/* 0.9.12.4 · un servidor de celu con un chat de WhatsApp ya copiado, y un PC de mentira */
func celuDePrueba(t *testing.T) *Servidor {
	t.Helper()
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 1}, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.archivo.Close() })
	s.mu.Lock()
	defer s.mu.Unlock()
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: "@v:alo", Local: "v", Nombre: "V"}})
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: "@whatsapp_569:alo", Local: "whatsapp_569", Nombre: "Ana"}})
	for i, x := range []struct{ tipo, clave, de, c string }{
		{"m.room.create", "", "@whatsappbot:alo", `{}`}, {"m.room.member", "@whatsapp_569:alo", "@whatsapp_569:alo", `{"membership":"join"}`}, {"m.room.member", "@v:alo", "@v:alo", `{"membership":"join"}`},
	} {
		k := x.clave
		s.guardar(&Registro{K: "evento", E: &Evento{ID: fmt.Sprintf("$e%d", i), Tipo: x.tipo, Sala: "!wa:alo", De: x.de, TS: 1000 + int64(i), Contenido: json.RawMessage(x.c), Clave: &k}})
	}
	s.guardar(&Registro{K: "evento", E: &Evento{ID: "$viejo", Tipo: "m.room.message", Sala: "!wa:alo", De: "@v:alo", TS: 2000, Contenido: json.RawMessage(`{"body":"hola"}`)}})
	return s
}

func TestReparaLoQueNoAlcanzoACopiarse(t *testing.T) {
	s := celuDePrueba(t)
	/* lo que entrega el PC: el mensaje que ya estaba, dos nuevos (uno MÍO, escrito allá) y otro de un chat que no es de WhatsApp */
	var b bytes.Buffer
	z := gzip.NewWriter(&b)
	enc := json.NewEncoder(z)
	k := "@whatsapp_569:alo"
	for _, e := range []*Evento{
		{ID: "$e1", Tipo: "m.room.member", Sala: "!wa:alo", De: k, TS: 1001, Contenido: json.RawMessage(`{"membership":"join"}`), Clave: &k, Pos: 9},
		{ID: "$viejo", Tipo: "m.room.message", Sala: "!wa:alo", De: "@v:alo", TS: 2000, Contenido: json.RawMessage(`{"body":"hola"}`), Pos: 10},
		{ID: "$mio", Tipo: "m.room.message", Sala: "!wa:alo", De: "@v:alo", TS: 3000, Contenido: json.RawMessage(`{"body":"esto lo escribí en el PC"}`), Pos: 11},
		{ID: "$suyo", Tipo: "m.room.message", Sala: "!wa:alo", De: k, TS: 3001, Contenido: json.RawMessage(`{"body":"y esto me contestaron"}`), Pos: 12},
		{ID: "$ajeno", Tipo: "m.room.message", Sala: "!alo:alo", De: "@v:alo", TS: 3002, Contenido: json.RawMessage(`{"body":"de otro chat"}`), Pos: 13},
	} {
		_ = enc.Encode(&Registro{K: "evento", Pos: e.Pos, E: e})
	}
	z.Close()
	intentos := 0
	pc := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch {
		case r.Method == "POST" && r.URL.Path == "/_alo/copia":
			if r.URL.Query().Get("solo") != "whatsapp" {
				t.Errorf("pidió %q", r.URL.RawQuery)
			}
			if intentos++; intentos == 1 { // la primera vez el PC sigue ahogado
				responder(w, 200, fichaCopia{ID: "aaaaaaaaaaaaaaaaaaaaaaaa", Faltan: []string{"whatsapp"}})
				return
			}
			responder(w, 200, fichaCopia{ID: "aaaaaaaaaaaaaaaaaaaaaaaa", Registro: int64(b.Len()), Puentes: []piezaCopia{{"whatsapp", 4}}})
		case strings.HasSuffix(r.URL.Path, "registro.gz"):
			w.Write(b.Bytes())
		case strings.HasSuffix(r.URL.Path, "whatsapp.db"):
			w.Write([]byte("base"))
		default:
			responder(w, 200, map[string]any{})
		}
	}))
	defer pc.Close()
	t.Setenv("ALO_SIN_CALMA", "1")
	e := &Enlace{s: s, ruta: filepath.Join(s.carpeta, "enlace.json"), d: datosEnlace{HS: pc.URL, Token: "t", Usuario: "@v:alo", Livianos: true}}
	fin := make(chan struct{})
	go func() { e.reparar(); close(fin) }()
	select {
	case <-fin:
	case <-time.After(15 * time.Second):
		t.Fatal("no terminó")
	}
	if intentos < 2 {
		t.Fatal("no lo volvió a intentar")
	}
	if x, err := os.ReadFile(filepath.Join(s.carpeta, "puentes", "whatsapp", "puente.db")); err != nil || string(x) != "base" {
		t.Fatalf("no quedó lo del puente: %v", err)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.eventos["$mio"] == nil || s.eventos["$suyo"] == nil || s.eventos["$ajeno"] != nil || len(s.salas["!wa:alo"].Eventos) != 6 {
		t.Fatalf("los mensajes no calzan: %d", len(s.salas["!wa:alo"].Eventos))
	}
	/* lo más importante: el puente se enciende después, y NO recibe esos mensajes. Si los recibiera, los mandaría otra vez a la gente */
	a := &Appservice{ID: "whatsapp", Bot: "whatsappbot", Prefijo: "whatsapp_", hecho: 0}
	s.appservices["whatsapp"] = a
	ev, _, _ := s.pendientes(a, 100)
	for _, x := range ev {
		if x.ID == "$mio" || x.ID == "$suyo" {
			t.Fatalf("se le iba a entregar %s al puente: lo reenviaría", x.ID)
		}
	}
	/* y lo que escribes desde ahora sí sale */
	s.guardar(&Registro{K: "evento", E: &Evento{ID: "$nuevo", Tipo: "m.room.message", Sala: "!wa:alo", De: "@v:alo", TS: 4000, Contenido: json.RawMessage(`{"body":"ahora"}`)}})
	ev, _, _ = s.pendientes(a, 100)
	if len(ev) == 0 || ev[len(ev)-1].ID != "$nuevo" {
		t.Fatal("un mensaje nuevo no saldría")
	}
}

/* con todo ya copiado, no se le pide nada al PC */
func TestSinNadaQueReparar(t *testing.T) {
	s := celuDePrueba(t)
	_ = os.MkdirAll(filepath.Join(s.carpeta, "puentes", "whatsapp"), 0o755)
	_ = os.WriteFile(filepath.Join(s.carpeta, "puentes", "whatsapp", "puente.db"), []byte("x"), 0o600)
	e := &Enlace{s: s}
	if l := e.faltantes(); len(l) != 0 {
		t.Fatalf("no faltaba nada: %v", l[0].ID)
	}
}

/* las fotos: a Vicente se le estaban bajando 51.830 (46 GB) al celu */
func TestFotosLivianas(t *testing.T) {
	l := []piezaCopia{}
	for i := 0; i < 50000; i++ {
		l = append(l, piezaCopia{fmt.Sprintf("m%05d", i), int64(200<<10 + (i%9)*400<<10)})
	}
	r := livianos(l)
	suma := int64(0)
	for _, id := range r {
		var n int
		fmt.Sscanf(id, "m%d", &n)
		if suma += l[n].Bytes; l[n].Bytes > medioChico {
			t.Fatalf("%s pesa %d", id, l[n].Bytes)
		}
	}
	if len(r) == 0 || len(r) > mediosMuchos || suma > mediosTope || r[0] != "m00000" {
		t.Fatalf("quedaron %d, %d MB", len(r), suma>>20)
	}
	/* un celu que venía de la versión anterior, con miles pendientes */
	dir := t.TempDir()
	ids := make([]string, 50000)
	for i := range ids {
		ids[i] = fmt.Sprintf("m%05d", i)
	}
	b, _ := json.Marshal(datosEnlace{HS: "http://x", Token: "t", Medios: ids})
	_ = os.WriteFile(filepath.Join(dir, "enlace.json"), b, 0o600)
	e := nuevoEnlace(&Servidor{pos: 1}, dir)
	if len(e.d.Medios) != mediosMuchos || !e.d.Livianos || e.d.Medios[0] != "m00000" {
		t.Fatalf("siguen %d pendientes", len(e.d.Medios))
	}
}

/* el avance siempre crece mientras se enciende, nunca llega al final sin estarlo, y avisa si se demora de más */
func TestAvance(t *testing.T) {
	z := time.Now()
	p := &PuenteVivo{estado: "encendiendo", desde: z, dura: 5 * time.Second}
	antes := 0.0
	for s := 0; s <= 400; s++ {
		_, a, lento := p.avance(z.Add(time.Duration(s) * time.Second))
		if a < antes || a >= .87 {
			t.Fatalf("a los %d s: %f (antes %f)", s, a, antes)
		}
		if lento != (s > 32) {
			t.Fatalf("a los %d s: lento=%v", s, lento)
		}
		antes = a
	}
	p.estado = "bajando"
	p.hecho, p.total = 50, 100
	if f, a, _ := p.avance(z); f != "bajando" || a < .2 || a > .4 {
		t.Fatalf("bajando a la mitad: %s %f", f, a)
	}
	p.estado, p.conex.Estado = "listo", "conectada"
	if f, a, _ := p.avance(z); f != "conectada" || a != 1 {
		t.Fatalf("conectada: %s %f", f, a)
	}
}

/* un puente sin ninguna cuenta: se anota, se apaga, y la próxima vez no parte. Al querer conectarlo, vuelve */
func TestSinCuentaNoSeEnciende(t *testing.T) {
	s := &Servidor{carpetaCfg: t.TempDir(), cfg: Config{Puentes: map[string]bool{"messenger": true, "whatsapp": true}}}
	g := &Gestor{s: s, vivos: map[string]*PuenteVivo{}}
	p := &PuenteVivo{def: defPuente("messenger"), estado: "listo", parar: make(chan struct{})}
	g.vivos["messenger"] = p
	p.entrando = time.Now() // alguien está entrando: no se toca
	for i := 0; i < 30; i++ {
		g.verVacio(p, true, "sin-cuenta")
	}
	if s.cfg.SinCuenta["messenger"] || p.parar == nil {
		t.Fatal("se apagó mientras alguien entraba")
	}
	p.entrando = time.Time{}
	for i := 0; i < 5; i++ {
		g.verVacio(p, true, "sin-cuenta")
	}
	if !s.cfg.SinCuenta["messenger"] || p.parar == nil {
		t.Fatal("a los dos minutos tenía que quedar anotado, y seguir encendido")
	}
	if c := leerConfig(s.carpetaCfg); !c.SinCuenta["messenger"] {
		t.Fatal("no quedó guardado")
	}
	for i := 0; i < 20; i++ {
		g.verVacio(p, true, "sin-cuenta")
	}
	if p.parar != nil {
		t.Fatal("no se apagó")
	}
	g.verVacio(p, false, "sin-cuenta") // no contesta: no dice nada
	g.verVacio(p, true, "conectada")
	if s.cfg.SinCuenta["messenger"] {
		t.Fatal("ya tiene cuenta: tiene que partir solo")
	}
}

/* cambiarse a una versión nueva espera a que tus chats estén conectados */
func TestActualizarConCalma(t *testing.T) {
	s := &Servidor{}
	g := &Gestor{s: s, vivos: map[string]*PuenteVivo{"whatsapp": {estado: "encendiendo"}}}
	s.gestor = g
	antes := partio
	defer func() { partio = antes }()
	partio = time.Now()
	if s.puedeCambiarse(false) {
		t.Fatal("recién partió: no puede reiniciarse")
	}
	if !s.puedeCambiarse(true) {
		t.Fatal("lo pidieron a mano: no se espera")
	}
	partio = time.Now().Add(-11 * time.Minute)
	if s.puedeCambiarse(false) {
		t.Fatal("WhatsApp todavía se está encendiendo")
	}
	g.vivos["whatsapp"].estado, g.vivos["whatsapp"].conex.Estado = "listo", "conectada"
	if !s.puedeCambiarse(false) {
		t.Fatal("todo tranquilo: ya puede")
	}
}
