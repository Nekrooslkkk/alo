package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

/* 0.9.5: con el PC apagado se dice al tiro; con dos direcciones, sirve la que contesta */
func TestPCVivo(t *testing.T) {
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(200) }))
	defer ts.Close()
	z := time.Now()
	if d := pcVivo([]string{"http://127.0.0.1:1", "http://10.255.255.1:8008"}, time.Second); d != "" {
		t.Fatal("contestó alguien que no existe: " + d)
	}
	if d := pcVivo([]string{"http://10.255.255.1:8008", ts.URL + "/"}, 3*time.Second); d != ts.URL {
		t.Fatalf("no encontró el que sí contesta: %q", d)
	}
	if time.Since(z) > 4*time.Second {
		t.Fatalf("se demoró %v", time.Since(z))
	}
}

/* 0.9.5: un reel se avisa como reel */
func TestResumenReel(t *testing.T) {
	for _, c := range []struct{ json, espera string }{
		{`{"msgtype":"m.video","body":"@alguien","filename":"a.mp4","cl.alo.ig":{"tipo":"xma_clip"},"external_url":"https://www.instagram.com/reel/ABCDEF12345/"}`, "🎬 Te mandó un reel"},
		{`{"msgtype":"m.image","body":"x","filename":"a.jpg","external_url":"https://www.instagram.com/alguien/reel/ABCDEF12345/"}`, "🎬 Te mandó un reel"},
		{`{"msgtype":"m.text","body":"https://www.instagram.com/reel/ABCDEF12345/?igsh=1"}`, "🎬 Te mandó un reel de Instagram"},
		{`{"msgtype":"m.text","body":"https://youtu.be/dQw4w9WgXcQ"}`, "🎬 Te mandó un video de YouTube"},
		{`{"msgtype":"m.text","body":"https://vm.tiktok.com/ABC/"}`, "🎬 Te mandó un TikTok"},
		{`{"msgtype":"m.text","body":"https://ejemplo.cl/nota"}`, "https://ejemplo.cl/nota"},
		{`{"msgtype":"m.text","body":"mira esto https://youtu.be/dQw4w9WgXcQ"}`, "mira esto https://youtu.be/dQw4w9WgXcQ"},
		{`{"msgtype":"m.video","body":"a.mp4","filename":"a.mp4"}`, "🎬 Video"},
		{`{"msgtype":"m.text","body":"jaja","cl.alo.ig":{"tipo":"xma_reel_share"}}`, "Respondió a tu historia: jaja"},
	} {
		if r, _ := resumenAviso(&Evento{Tipo: "m.room.message", Contenido: []byte(c.json)}); r != c.espera {
			t.Errorf("%s\n  salió  %q\n  y era  %q", c.json, r, c.espera)
		}
	}
}
