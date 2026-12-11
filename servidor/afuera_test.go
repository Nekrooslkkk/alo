package main

import (
	"encoding/json"
	"testing"
)

func TestDireccionFunnel(t *testing.T) {
	var c struct {
		Web map[string]struct {
			Handlers map[string]struct {
				Proxy string `json:"Proxy"`
			} `json:"Handlers"`
		} `json:"Web"`
		AllowFunnel map[string]bool `json:"AllowFunnel"`
	}
	/* lo que contesta "tailscale funnel status --json" con el servidor publicado */
	j := `{"TCP":{"443":{"HTTPS":true}},"Web":{"mi-pc.tail1234.ts.net:443":{"Handlers":{"/":{"Proxy":"http://127.0.0.1:8008"}}}},"AllowFunnel":{"mi-pc.tail1234.ts.net:443":true}}`
	if err := json.Unmarshal([]byte(j), &c); err != nil {
		t.Fatal(err)
	}
	if d := direccionFunnel(c.Web, c.AllowFunnel, 8008); d != "https://mi-pc.tail1234.ts.net" {
		t.Fatalf("salió %q", d)
	}
	if d := direccionFunnel(c.Web, c.AllowFunnel, 9000); d != "" {
		t.Fatalf("con otro puerto no debía salir nada, salió %q", d)
	}
	c.AllowFunnel = map[string]bool{}
	if d := direccionFunnel(c.Web, c.AllowFunnel, 8008); d != "" {
		t.Fatalf("sin Funnel encendido no debía salir nada, salió %q", d)
	}
}
