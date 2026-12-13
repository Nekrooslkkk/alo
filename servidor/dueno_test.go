package main

import (
	"net/http/httptest"
	"testing"
)

/* dueño desde este PC: sí con 127.0.0.1/localhost; no desde la red de la casa ni por Funnel */
func TestDesdeEstePC(t *testing.T) {
	casos := []struct {
		remoto, host, reenvio string
		quiero                bool
	}{
		{"127.0.0.1:5000", "localhost:8008", "", true},
		{"127.0.0.1:5000", "127.0.0.1:8008", "", true},
		{"[::1]:5000", "localhost:8008", "", true},
		{"192.168.1.20:5000", "192.168.1.5:8008", "", false},     // el celu en el WiFi
		{"127.0.0.1:5000", "mi-pc.tail1234.ts.net", "", false},   // Funnel: nombre público
		{"127.0.0.1:5000", "localhost:8008", "200.1.2.3", false}, // reenviado por un proxy
	}
	for _, c := range casos {
		r := httptest.NewRequest("GET", "/_alo/puentes", nil)
		r.RemoteAddr, r.Host = c.remoto, c.host
		if c.reenvio != "" {
			r.Header.Set("X-Forwarded-For", c.reenvio)
		}
		if desdeEstePC(r) != c.quiero {
			t.Errorf("%s con Host %s (reenvío %q): quería %v", c.remoto, c.host, c.reenvio, c.quiero)
		}
	}
}
