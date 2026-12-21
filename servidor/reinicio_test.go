package main

import (
	"testing"
	"time"
)

/*
21 dic 2026: «de la nada me llegaron un par de mensajes, 1 hora después». La posición del /sync avanza también con cosas

	que no se guardan (escribiendo…, presencias). Al reiniciar el servidor volvía a la última guardada: el equipo conectado
	pedía «desde 1050», el servidor iba en 1040, y los 10 mensajes siguientes no le llegaban nunca.
*/
func TestLoQueLlegaTrasReiniciarNoSePierde(t *testing.T) {
	dir := t.TempDir()
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8008}, dir)
	if err != nil {
		t.Fatal(err)
	}
	s.mu.Lock()
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: "@vicente:alo", Local: "vicente"}})
	ses := s.nuevaSesion("@vicente:alo", "PC")
	for i := 0; i < 40; i++ {
		s.avanzar() // alguien escribe, alguien se conecta…
	}
	visto := s.pos // hasta aquí llegó el equipo
	s.mu.Unlock()
	s.archivo.Close()

	time.Sleep(60 * time.Millisecond) // un reinicio de verdad se demora más que esto
	s2, err := nuevoServidor(s.cfg, dir)
	if err != nil {
		t.Fatal(err)
	}
	defer s2.archivo.Close()
	s2.mu.Lock()
	defer s2.mu.Unlock()
	s2.guardar(&Registro{K: "dato", Usr: "@vicente:alo", Tipo: "cl.alo.prueba", Dato: []byte(`{"llego":true}`)})
	r, hay := s2.armarSincro(ses, visto, 30)
	if !hay || len(r["account_data"].(map[string]any)["events"].([]any)) != 1 {
		t.Fatalf("lo que llegó después de reiniciar no se entrega (el equipo iba en %d, el servidor en %d)", visto, s2.pos)
	}
}
