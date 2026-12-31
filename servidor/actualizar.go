// Servidor de Aló! · actualizar.go — el servidor se pone al día solo (lee descargas/version.json cada hora):
//   - la app web: baja la nueva, la sirve al tiro y los equipos conectados ven "Aló! se actualizó";
//   - los puentes: baja el programa nuevo y reinicia ese puente (unos segundos);
//   - el propio servidor: baja el nuevo a <datos>/bin y se reinicia con él (la próxima vez parte directo con ese).
//
// Nada se usa si su huella (sha256) no calza con la de la ficha.
package main

import (
	"context"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"alo/comun"
)

/* la app web que se está sirviendo: la que viene adentro del .exe, o una más nueva bajada después */
type WebActual struct {
	mu      sync.RWMutex
	version string
	carpeta string // "" = la de adentro
	h       http.Handler
	hayApp  bool
}

func (w *WebActual) poner(version, carpeta string, h http.Handler, hayApp bool) {
	w.mu.Lock()
	w.version, w.carpeta, w.h, w.hayApp = version, carpeta, h, hayApp
	w.mu.Unlock()
}

func (w *WebActual) leer() (string, http.Handler, bool) {
	w.mu.RLock()
	defer w.mu.RUnlock()
	return w.version, w.h, w.hayApp
}

func (s *Servidor) versionWeb() string {
	if s.web == nil {
		return VERSION
	}
	v, _, _ := s.web.leer()
	return v
}

func (s *Servidor) carpetaApp() string { return filepath.Join(s.carpeta, "app") }

/* al encender: si ya se había bajado una app más nueva que la de adentro, se usa esa */
func (s *Servidor) prepararWeb() {
	s.web = &WebActual{}
	sub, _ := fs.Sub(webFS, "web")
	_, err := fs.Stat(sub, "index.html")
	s.web.poner(VERSION, "", http.FileServer(http.FS(sub)), err == nil)
	if v, dir := comun.AppInstalada(s.carpetaApp()); v != "" && comun.Mayor(v, VERSION) {
		s.web.poner(v, dir, http.FileServer(http.Dir(dir)), true)
		log.Printf("app web %s (bajada) en vez de la %s de adentro", v, VERSION)
	}
}

/*
0.9.12.4 · cambiar un puente o el servidor corta tus chats un rato. El 31 de diciembre Vicente abrió Aló! en su PC recién prendido, y a los 6 segundos Aló! se
puso a cambiarse entero: pasaron 8 minutos hasta tener WhatsApp e Instagram. Primero se conectan tus chats; recién a los 10 minutos, y con todo tranquilo,
se cambia lo demás. La pantalla (que no corta nada) se pone al día al tiro, y «Buscar actualizaciones ahora» no espera.
*/
func (s *Servidor) puedeCambiarse(aMano bool) bool {
	if aMano || os.Getenv("ALO_ACTUALIZAR_ESPERA") != "" { // lo pidieron, o es una prueba
		return true
	}
	lleva := time.Since(partio)
	return lleva > 10*time.Minute && (s.gestor == nil || s.gestor.tranquilo() || lleva > time.Hour)
}

var partio = time.Now()

/* ¿todas las apps ya están conectadas, o apagadas? */
func (g *Gestor) tranquilo() bool {
	g.mu.Lock()
	defer g.mu.Unlock()
	for _, p := range g.vivos {
		if p.estado == "bajando" || p.estado == "encendiendo" || p.estado == "listo" && (p.conex.Estado == "" || p.conex.Estado == "reconectando") || time.Since(p.entrando) < 10*time.Minute {
			return false
		}
	}
	return true
}

func (s *Servidor) actualizarSolo(reiniciar func(string)) {
	espera := 6 * time.Second
	if v, err := strconv.Atoi(os.Getenv("ALO_ACTUALIZAR_ESPERA")); err == nil && v >= 0 {
		espera = time.Duration(v) * time.Second // para las pruebas
	}
	cada := 5 * time.Minute // la ficha pesa 3 KB: cuando sale una versión nueva, llega al tiro
	if v, err := strconv.Atoi(os.Getenv("ALO_ACTUALIZAR_CADA")); err == nil && v > 0 {
		cada = time.Duration(v) * time.Second // para las pruebas
	}
	for {
		aMano := false
		select {
		case <-time.After(espera):
		case <-s.revisarYa: // alguien apretó "Buscar actualizaciones ahora"
			aMano = true
		}
		s.revisarVersiones(reiniciar, aMano)
		espera = cada
	}
}

/* pedir una revisión al tiro (el dueño, desde Opciones) */
func (s *Servidor) pedirRevision() {
	select {
	case s.revisarYa <- struct{}{}:
	default: // ya había una pedida
	}
}

func (s *Servidor) anotarRevision(revisando bool, resultado string) {
	s.mu.Lock()
	s.revision = Revision{Cuando: ahoraMs(), Revisando: revisando, Resultado: resultado}
	s.avanzar()
	s.mu.Unlock()
}

func (s *Servidor) revisarVersiones(reiniciar func(string), aMano bool) {
	s.mu.Lock()
	no := s.cfg.SinActualizar
	s.mu.Unlock()
	if no {
		s.anotarRevision(false, "Las actualizaciones automáticas están apagadas en este servidor (-sin-actualizar).")
		return
	}
	s.anotarRevision(true, "Revisando…")
	ctx, cancelar := context.WithTimeout(context.Background(), 30*time.Minute)
	defer cancelar()
	f, err := comun.LeerFicha(ctx)
	if err != nil {
		log.Printf("no se pudo revisar si hay versiones nuevas: %v", err)
		s.anotarRevision(false, "No se pudo revisar (¿hay internet?): "+err.Error())
		return
	}
	hecho := []string{}
	/* 1. la app web */
	if f.App != nil && comun.Mayor(f.App.Version, s.versionWeb()) {
		if dir, err := comun.InstalarApp(ctx, s.carpetaApp(), f.App); err != nil {
			log.Printf("no se pudo bajar la app %s: %v", f.App.Version, err)
			hecho = append(hecho, "no se pudo bajar la app "+f.App.Version)
		} else {
			s.web.poner(f.App.Version, dir, http.FileServer(http.Dir(dir)), true)
			log.Printf("app web actualizada a la %s", f.App.Version)
			hecho = append(hecho, "app actualizada a la "+f.App.Version)
			s.mu.Lock()
			s.avisarAlo()
			s.mu.Unlock()
		}
	}
	if !s.puedeCambiarse(aMano) {
		s.anotarRevision(false, strings.Join(append(hecho, "primero se conectan tus chats: si hay algo más que cambiar, se hace en unos minutos"), " · "))
		return
	}
	/* 2. los puentes encendidos */
	if s.gestor != nil {
		hecho = append(hecho, s.gestor.actualizarPuentes(ctx, f)...)
	}
	/* 3. el servidor mismo */
	if a := f.Servidor.Mia(); a != nil && comun.Mayor(f.Servidor.Cambio(), VERSION) {
		dest := filepath.Join(s.carpeta, "bin", exe("AloServidor"))
		if err := os.MkdirAll(filepath.Dir(dest), 0o755); err == nil {
			os.Remove(dest + ".viejo")
			_ = os.Rename(dest, dest+".viejo")
			if err := comun.Bajar(ctx, a, dest+".nuevo"); err != nil {
				_ = os.Rename(dest+".viejo", dest)
				log.Printf("no se pudo bajar el servidor %s: %v", f.Servidor.Version, err)
				s.anotarRevision(false, strings.Join(append(hecho, "no se pudo bajar el servidor "+f.Servidor.Version+": "+err.Error()), " · "))
				return
			}
			_ = os.Rename(dest+".nuevo", dest)
			_ = os.Chmod(dest, 0o755)
			_ = os.WriteFile(dest+".version", []byte(f.Servidor.Version), 0o644)
			log.Printf("servidor %s bajado: se reinicia con él", f.Servidor.Version)
			s.anotarRevision(true, strings.Join(append(hecho, "servidor "+f.Servidor.Version+" bajado: se reinicia en unos segundos"), " · "))
			time.Sleep(1500 * time.Millisecond) // que los equipos alcancen a leer el aviso
			reiniciar(dest)
			return
		}
	}
	if len(hecho) == 0 {
		hecho = append(hecho, "Todo al día: servidor "+VERSION+", app "+s.versionWeb())
	}
	s.anotarRevision(false, strings.Join(hecho, " · "))
}

func (g *Gestor) actualizarPuentes(ctx context.Context, f *comun.Ficha) []string {
	g.mu.Lock()
	type cambio struct {
		id, programa, version string
		a                     *comun.Archivo
	}
	cambios := []cambio{}
	for id, p := range g.vivos {
		pieza := f.Puentes[p.def.Programa]
		a := pieza.Mia()
		/* solo los que bajó el servidor (los de una carpeta de pruebas no se tocan) */
		bajado := filepath.Join(g.carpeta, "bin", exe(p.def.Programa))
		if a == nil || p.parar == nil || p.version == "" || !comun.Mayor(pieza.Version, p.version) { // sin versión: recién se está bajando
			continue
		}
		if _, err := os.Stat(bajado); err != nil && g.bins != "" {
			continue
		}
		cambios = append(cambios, cambio{id, p.def.Programa, pieza.Version, a})
	}
	g.mu.Unlock()
	hecho := []string{}
	for _, c := range cambios {
		if err := g.instalarPrograma(ctx, c.programa, c.version, c.a, nil); err != nil { // se baja con el puente andando
			log.Printf("no se pudo actualizar el puente %s: %v", c.id, err)
			hecho = append(hecho, "no se pudo actualizar "+c.id)
			continue
		}
		g.reiniciar(c.id, "versión "+c.version)
		hecho = append(hecho, c.id+" actualizado a la "+c.version)
	}
	return hecho
}

/* al partir: si en <datos>/bin hay un servidor más nuevo que este, se le pasa la posta */
func lanzarMasNuevo(datos string, puerto int) bool {
	if os.Getenv("ALO_SERVIDOR_LANZADO") == "1" || supervisado() { // en el celu, la APK elige cuál parte
		return false
	}
	ruta := filepath.Join(datos, "bin", exe("AloServidor"))
	b, err := os.ReadFile(ruta + ".version")
	if err != nil || !comun.Mayor(strings.TrimSpace(string(b)), VERSION) {
		return false
	}
	if yo, err := miRuta(); err == nil {
		if a, _ := filepath.Abs(yo); a == ruta {
			return false
		}
	}
	cmd := comandoDe(ruta, os.Args[1:]...)
	cmd.Stdin, cmd.Stdout, cmd.Stderr = os.Stdin, os.Stdout, os.Stderr
	sinVentanaNueva(cmd)
	cmd.Env = append(os.Environ(), "ALO_SERVIDOR_LANZADO=1")
	if vivo, _ := contesta(puerto); vivo {
		return false // ya hay uno andando: que lo note el que sigue (el puerto está ocupado) y se vaya
	}
	err = cmd.Start()
	if err == nil && pasarLaPosta(cmd, puerto) {
		return true
	}
	/* el nuevo no partió: se aparta y sigue este */
	log.Printf("el servidor %s no partió (%v): se sigue con el %s", strings.TrimSpace(string(b)), err, VERSION)
	_ = os.Rename(ruta, ruta+".malo")
	_ = os.Remove(ruta + ".version")
	return false
}
