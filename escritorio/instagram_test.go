//go:build windows

package main

import (
	"strings"
	"testing"
)

/* la ventana de Instagram solo abre instagram.com (nada de usarla para abrir cualquier página) */
func TestLlamadaInstagramSoloInstagram(t *testing.T) {
	for _, mal := range []string{``, `{}`, `{"url":"https://evil.example/"}`, `{"url":"http://www.instagram.com/direct/t/1/"}`, `{"url":"https://www.instagram.com.evil.example/"}`} {
		if r := llamadaInstagram(mal); r != "dirección inválida" {
			t.Fatalf("%s: aceptó (%s)", mal, r)
		}
	}
	if r := llamadaInstagram(`{"url":"https://www.instagram.com/direct/t/123/","video":true}`); r != "sin ventana" {
		t.Fatalf("sin ventana principal debería decir «sin ventana»: %s", r)
	}
	if !strings.Contains(scriptIG, "alo_llamar") || !strings.Contains(scriptIG, "aloIgSuena") {
		t.Fatal("el script de Instagram perdió sus partes")
	}
}
