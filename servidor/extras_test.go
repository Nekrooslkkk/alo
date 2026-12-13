package main

import (
	"strings"
	"testing"
)

func TestTaparSecretos(t *testing.T) {
	en := `as_token: abcdefghij123 hs_token="zzzzzzzzzz" Authorization: Bearer syt_qwertyuiop access_token=alo_1234567890`
	sal := taparSecretos(en)
	for _, secreto := range []string{"abcdefghij123", "zzzzzzzzzz", "qwertyuiop", "alo_1234567890"} {
		if strings.Contains(sal, secreto) {
			t.Fatalf("quedó un secreto (%s): %s", secreto, sal)
		}
	}
}

func TestLegible(t *testing.T) {
	en := `{"level":"info","time":"2026-12-13T03:04:53.4Z","message":"Shutting down bridge"}
{"level":"error","time":"2026-12-13T03:05:00.0Z","message":"Falló","error":"sin red"}
texto suelto`
	sal := legible(en, 10)
	if !strings.Contains(sal, "03:04:53 INFO Shutting down bridge") || !strings.Contains(sal, "ERROR Falló · sin red") || !strings.Contains(sal, "texto suelto") {
		t.Fatal(sal)
	}
	if n := len(strings.Split(legible(en, 2), "\n")); n != 2 {
		t.Fatalf("debía cortar a 2 líneas, quedaron %d", n)
	}
}
