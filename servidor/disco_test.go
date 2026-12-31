package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

/* lo repetido de antes se junta, lo nuevo no se repite, y todo se sigue bajando igual */
func TestUnaSolaVez(t *testing.T) {
	t.Setenv("ALO_SIN_COFRE", "1") // con cofre: TestCofrePasaLasFotos
	dir := t.TempDir()
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8174}, dir)
	if err != nil {
		t.Fatal(err)
	}
	defer cerrarServidor(s)
	video, otro := bytes.Repeat([]byte("mismo video del grupo "), 9000), bytes.Repeat([]byte("otro video distinto!! "), 9000) // pesan lo mismo
	for n, b := range map[string][]byte{"aaaaaaaa1": video, "aaaaaaaa2": video, "aaaaaaaa3": video, "bbbbbbbb1": otro, "cccccccc1": []byte("chico"), "cccccccc2": []byte("chico")} {
		_ = os.WriteFile(filepath.Join(dir, "medios", n), b, 0o600)
		_ = os.WriteFile(filepath.Join(dir, "medios", n+".json"), []byte(`{"tipo":"video/mp4"}`), 0o600)
	}
	s.disco = nuevoDisco(s)
	if r := s.disco.juntar(false); r != int64(2*len(video)) {
		t.Fatalf("recuperó %d y eran %d", r, 2*len(video))
	}
	mismo := func(a, b string) bool {
		x, e1 := os.Stat(filepath.Join(dir, "medios", a))
		y, e2 := os.Stat(filepath.Join(dir, "medios", b))
		return e1 == nil && e2 == nil && os.SameFile(x, y)
	}
	if !mismo("aaaaaaaa1", "aaaaaaaa2") || !mismo("aaaaaaaa2", "aaaaaaaa3") || mismo("aaaaaaaa1", "bbbbbbbb1") {
		t.Fatal("juntó mal")
	}
	h := s.rutas(http.NotFoundHandler())
	s.mu.Lock()
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: "@vicente:alo", Nombre: "Vicente"}})
	ses := s.nuevaSesion("@vicente:alo", "PC")
	s.mu.Unlock()
	pide := func(m, r string, b []byte) *httptest.ResponseRecorder {
		q := httptest.NewRequest(m, r, bytes.NewReader(b))
		q.Header.Set("Authorization", "Bearer "+ses.Token)
		q.Header.Set("Content-Type", "video/mp4")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, q)
		return w
	}
	for n, b := range map[string][]byte{"aaaaaaaa1": video, "aaaaaaaa3": video, "bbbbbbbb1": otro} {
		if w := pide("GET", "/_matrix/client/v1/media/download/alo/"+n, nil); w.Code != 200 || !bytes.Equal(w.Body.Bytes(), b) {
			t.Fatalf("%s ya no se baja igual (%d)", n, w.Code)
		}
	}
	var u struct {
		URI string `json:"content_uri"`
	}
	_ = json.Unmarshal(pide("POST", "/_matrix/media/v3/upload", video).Body.Bytes(), &u)
	id := strings.TrimPrefix(u.URI, "mxc://alo/")
	if !mismo(id, "aaaaaaaa1") || s.disco.Ahorrado != int64(len(video)) {
		t.Fatalf("el mismo video se guardó otra vez (ahorrado %d)", s.disco.Ahorrado)
	}
	/* sacar uno no toca a los demás */
	_ = os.Remove(filepath.Join(dir, "medios", "aaaaaaaa1"))
	if w := pide("GET", "/_matrix/client/v1/media/download/alo/"+id, nil); !bytes.Equal(w.Body.Bytes(), video) {
		t.Fatal("al sacar uno se perdieron los otros")
	}
	if d := nuevoDisco(s); !d.Junto || d.Recuperado == 0 || d.juntar(false) != 0 {
		t.Fatal("tenía que hacerse una sola vez")
	}
	if l, tot := espacio(dir); l == 0 || tot < l {
		t.Fatalf("espacio: %d de %d", l, tot)
	}
}

type discoLleno struct {
	archivoReg
	lleno bool
	medio int // alcanza a escribir esto antes de llenarse
}

func (d *discoLleno) WriteAt(b []byte, en int64) (int, error) {
	if !d.lleno {
		return d.archivoReg.WriteAt(b, en)
	}
	n, _ := d.archivoReg.WriteAt(b[:min(d.medio, len(b))], en)
	d.medio = 0
	return n, errors.New("There is not enough space on the disk.")
}

/* se llena a mitad de un renglón, siguen llegando mensajes, aparece espacio: no se pierde ni se rompe nada */
func TestDiscoLlenoNoPierdeMensajes(t *testing.T) {
	antes := discoReintento
	discoReintento = 30 * time.Millisecond
	defer func() { discoReintento = antes }()
	dir := t.TempDir()
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8175}, dir)
	if err != nil {
		t.Fatal(err)
	}
	e := s.escritor.(*escritorReg)
	d := &discoLleno{archivoReg: e.f}
	e.f = d
	pone := func(u string) {
		s.mu.Lock()
		s.guardar(&Registro{K: "usuario", U: &Usuario{ID: u, Nombre: u}})
		s.mu.Unlock()
	}
	pone("@a:alo")
	s.mu.Lock()
	d.lleno, d.medio = true, 25
	s.mu.Unlock()
	for _, u := range []string{"@b:alo", "@c:alo", "@d:alo"} {
		pone(u)
	}
	time.Sleep(120 * time.Millisecond)
	s.mu.Lock()
	if !s.sinDisco || len(s.pendiente) == 0 {
		t.Fatal("no se dio cuenta de que el disco estaba lleno")
	}
	d.lleno = false
	s.mu.Unlock()
	time.Sleep(200 * time.Millisecond)
	s.mu.Lock()
	if s.sinDisco || len(s.pendiente) != 0 {
		t.Fatal("volvió el espacio y no guardó lo pendiente")
	}
	s.mu.Unlock()
	pone("@e:alo")
	cerrarServidor(s)
	s2, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8175}, dir)
	if err != nil {
		t.Fatal(err)
	}
	defer cerrarServidor(s2)
	for _, u := range []string{"@a:alo", "@b:alo", "@c:alo", "@d:alo", "@e:alo"} {
		if s2.usuarios[u] == nil {
			t.Fatalf("se perdió %s", u)
		}
	}
}
