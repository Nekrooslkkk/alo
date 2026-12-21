//go:build windows

// El servidor se encuentra aunque Aló! corra desde la carpeta de las actualizaciones (el error de la 0.7.1 a la 0.7.6).
package main

import (
	"os"
	"path/filepath"
	"testing"
)

func TestRutaServidor(t *testing.T) {
	dir := t.TempDir()
	t.Setenv("LOCALAPPDATA", filepath.Join(dir, "Local"))
	t.Setenv("APPDATA", filepath.Join(dir, "Roaming"))
	t.Setenv("ProgramFiles", filepath.Join(dir, "Programas"))
	t.Setenv("ProgramW6432", filepath.Join(dir, "Programas"))
	t.Setenv(envInstalado, "")
	poner := func(r string) string {
		_ = os.MkdirAll(filepath.Dir(r), 0o755)
		if err := os.WriteFile(r, []byte("x"), 0o755); err != nil {
			t.Fatal(err)
		}
		return r
	}
	if r := rutaServidor(); r != "" {
		t.Skipf("este equipo ya tiene un servidor instalado en %s", r)
	}
	if esPCServidor() {
		t.Error("sin servidor ni datos: no es el PC del servidor")
	}
	/* los datos están pero el programa no (lo borró un antivirus): igual es el PC del servidor, y se baja de nuevo */
	poner(filepath.Join(carpetaServidor(), "registro.jsonl"))
	if !esPCServidor() {
		t.Error("con los datos en su lugar, es el PC del servidor")
	}
	for _, r := range []string{rutaServidorRescate(), filepath.Join(carpetaServidor(), "bin", "AloServidor.exe"), filepath.Join(dir, "Programas", "Alo", "AloServidor.exe")} {
		if poner(r); rutaServidor() != r {
			t.Errorf("esperaba %s y encontró %s", r, rutaServidor())
		}
	}
	/* lo que le dice el Aló! instalado al que se bajó solo manda sobre lo demás */
	otra := poner(filepath.Join(dir, "Otra carpeta", "AloServidor.exe"))
	t.Setenv(envInstalado, filepath.Dir(otra))
	if rutaServidor() != otra {
		t.Errorf("con %s: %s", envInstalado, rutaServidor())
	}
}
