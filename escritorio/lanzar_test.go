//go:build windows

// Aló!.exe se actualiza solo: si en %LOCALAPPDATA%\Alo\bin hay uno más nuevo, se abre ese; si se cae al partir, se
// aparta (.malo) y sigue el de siempre. Corre en Windows o en Wine (ALO_FALSO = un .exe de prueba).
package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestLanzarMasNuevo(t *testing.T) {
	falso := os.Getenv("ALO_FALSO")
	if falso == "" {
		t.Skip("falta ALO_FALSO")
	}
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", dir)
	poner := func(v string) {
		b, _ := os.ReadFile(falso)
		os.MkdirAll(filepath.Dir(rutaExeBajado()), 0o755)
		os.WriteFile(rutaExeBajado(), b, 0o755)
		os.WriteFile(rutaExeBajado()+".version", []byte(v), 0o644)
	}
	/* uno más viejo que este: no se abre */
	poner("0.0.1")
	if lanzarMasNuevo() {
		t.Fatal("no debería abrir uno más viejo")
	}
	/* uno más nuevo: se abre ese (con ALO_LANZADO=1) y este se va */
	poner("99.0.0")
	if !lanzarMasNuevo() {
		t.Fatal("debería abrir el más nuevo")
	}
	b, _ := os.ReadFile(filepath.Join(dir, "abrio.txt"))
	if !strings.HasPrefix(string(b), "1 ") {
		t.Fatalf("el nuevo no partió con ALO_LANZADO=1: %q", b)
	}
	/* el nuevo se cae al partir: se aparta y sigue este */
	t.Setenv("FALLAR", "1")
	if lanzarMasNuevo() {
		t.Fatal("si el nuevo se cae, debería seguir este")
	}
	if _, err := os.Stat(rutaExeBajado() + ".malo"); err != nil {
		t.Fatal("el nuevo que se cayó debería quedar apartado como .malo")
	}
	if exeBajado() != "" {
		t.Fatal("sin el nuevo, no debería quedar versión bajada")
	}
}
