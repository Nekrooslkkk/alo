package main

import (
	"os"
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

func TestAleatorioN(t *testing.T) {
	vistos := map[int]bool{}
	for i := 0; i < 2000; i++ {
		n := aleatorioN(10)
		if n < 0 || n > 9 {
			t.Fatal(n)
		}
		vistos[n] = true
	}
	if len(vistos) != 10 {
		t.Fatalf("no salen todos los dígitos: %v", vistos)
	}
}

func TestVigiaLog(t *testing.T) {
	dir := t.TempDir()
	erroresRuta = dir + "/errores.jsonl"
	defer func() { erroresRuta = "" }()
	_, _ = vigiaLog{}.Write([]byte("2026/12/13 04:12:14 puente prueba: listo\n2026/12/13 04:12:15 no se pudo encender el puente whatsapp: sin red\n"))
	b, _ := os.ReadFile(erroresRuta)
	if !strings.Contains(string(b), "no se pudo encender") || strings.Contains(string(b), "puente prueba: listo") {
		t.Fatal(string(b))
	}
}
