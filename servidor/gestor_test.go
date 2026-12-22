package main

import (
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

/* cuántos programas del puente de prueba están vivos (de esta prueba: por su carpeta) */
func puentesVivos(t *testing.T, carpeta string) int {
	b, _ := exec.Command("pgrep", "-f", "puente-prueba -c config.yaml").Output()
	n := 0
	for _, pid := range strings.Fields(string(b)) {
		if d, err := os.Readlink("/proc/" + pid + "/cwd"); err == nil && strings.HasPrefix(d, carpeta) {
			n++
		}
	}
	return n
}

func gestorDePrueba(t *testing.T) (*Gestor, string) {
	bins, _ := filepath.Abs("../test/puente-prueba/bin")
	if _, err := os.Stat(filepath.Join(bins, "puente-prueba")); err != nil {
		t.Skip("falta el puente de prueba (bash scripts/puente-prueba.sh)")
	}
	t.Setenv("ALO_PUENTE_PRUEBA", "1")
	conPuenteDePrueba()
	dir := t.TempDir()
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8171, Dueno: "@vicente:alo"}, dir)
	if err != nil {
		t.Fatal(err)
	}
	ln, err := escuchar(8171, false, false)
	if err != nil {
		t.Fatal(err)
	}
	s.gestor = nuevoGestor(s, filepath.Join(dir, "puentes"), bins)
	srv := &http.Server{Handler: s.rutas(http.NotFoundHandler())}
	go srv.Serve(ln)
	t.Cleanup(func() { s.gestor.apagarTodo(); time.Sleep(300 * time.Millisecond); srv.Close() })
	return s.gestor, dir
}

func esperarQue(t *testing.T, seg int, que string, f func() bool) {
	t.Helper()
	for i := 0; i < seg*10; i++ {
		if f() {
			return
		}
		time.Sleep(100 * time.Millisecond)
	}
	t.Fatalf("no pasó en %d s: %s", seg, que)
}

func (g *Gestor) estaListo(id string) bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	p := g.vivos[id]
	return p != nil && p.estado == "listo"
}

/*
0.8 · lo que dejó a Vicente sin mensajes: un puente apagado (para actualizarlo) volvía a encenderse solo a los 5 s,

	y quedaban dos peleándose el puerto y la misma sesión de WhatsApp
*/
func TestPuenteApagadoNoRevive(t *testing.T) {
	g, dir := gestorDePrueba(t)
	_ = g.encender("prueba")
	esperarQue(t, 20, "el puente parte", func() bool { return g.estaListo("prueba") })
	g.apagar("prueba")
	time.Sleep(7 * time.Second)
	if n := puentesVivos(t, dir); n != 0 {
		t.Errorf("apagado, pero hay %d puente(s) vivo(s)", n)
	}
	/* apagar y encender (así se actualiza): uno solo */
	for i := 0; i < 3; i++ {
		_ = g.encender("prueba")
		time.Sleep(400 * time.Millisecond)
		g.apagar("prueba")
	}
	_ = g.encender("prueba")
	time.Sleep(12 * time.Second)
	if n := puentesVivos(t, dir); n != 1 || !g.estaListo("prueba") {
		t.Errorf("después de reiniciarlo hay %d puentes (tiene que ser 1), listo=%v", n, g.estaListo("prueba"))
	}
}
