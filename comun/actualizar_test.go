package comun

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestMayor(t *testing.T) {
	casos := []struct {
		a, b string
		si   bool
	}{
		{"0.6.0", "0.5.0", true}, {"0.6.10", "0.6.9", true}, {"0.6.0", "0.6.0", false},
		{"0.5.9", "0.6.0", false}, {"1.0", "0.9.9", true}, {"v0.6.1", "0.6.0", true}, {"26.11", "26.10", true},
	}
	for _, c := range casos {
		if Mayor(c.a, c.b) != c.si {
			t.Errorf("Mayor(%q, %q) debía ser %v", c.a, c.b, c.si)
		}
	}
}

func zipCon(t *testing.T, archivos map[string]string) []byte {
	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	for n, c := range archivos {
		w, err := z.Create(n)
		if err != nil {
			t.Fatal(err)
		}
		w.Write([]byte(c))
	}
	z.Close()
	return buf.Bytes()
}

func huella(b []byte) string {
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
}

func TestDescomprimirNoSeEscapa(t *testing.T) {
	dir := t.TempDir()
	malo := filepath.Join(dir, "malo.zip")
	os.WriteFile(malo, zipCon(t, map[string]string{"../fuera.txt": "x"}), 0o644)
	if err := Descomprimir(malo, filepath.Join(dir, "app"), 1<<20); err == nil {
		t.Fatal("un zip con ../ tenía que fallar")
	}
	if _, err := os.Stat(filepath.Join(dir, "fuera.txt")); err == nil {
		t.Fatal("el archivo se escapó de la carpeta")
	}
	grande := filepath.Join(dir, "grande.zip")
	os.WriteFile(grande, zipCon(t, map[string]string{"a.txt": string(make([]byte, 5000))}), 0o644)
	if err := Descomprimir(grande, filepath.Join(dir, "app2"), 1000); err == nil {
		t.Fatal("un zip más grande que el máximo tenía que fallar")
	}
}

func TestInstalarApp(t *testing.T) {
	z := zipCon(t, map[string]string{"index.html": "<h1>Aló! nueva</h1>", "js/app.js": "1"})
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.Write(z) }))
	defer srv.Close()
	base := t.TempDir()
	app := &App{Version: "0.6.1", Archivo: Archivo{Archivo: "app.zip", URL: srv.URL + "/app.zip", Bytes: int64(len(z)), SHA256: huella(z)}}
	dir, err := InstalarApp(context.Background(), base, app)
	if err != nil {
		t.Fatal(err)
	}
	if v, d := AppInstalada(base); v != "0.6.1" || d != dir {
		t.Fatalf("AppInstalada = %q %q", v, d)
	}
	/* huella falsa: no se instala y la anterior sigue */
	app2 := &App{Version: "0.6.2", Archivo: Archivo{Archivo: "app.zip", URL: srv.URL + "/app.zip", Bytes: int64(len(z)), SHA256: huella([]byte("otra cosa"))}}
	if _, err := InstalarApp(context.Background(), base, app2); err == nil {
		t.Fatal("con la huella mala tenía que fallar")
	}
	if v, _ := AppInstalada(base); v != "0.6.1" {
		t.Fatalf("después de una bajada mala tenía que seguir la 0.6.1, quedó %q", v)
	}
}
