// Servidor de Aló! · huerfanos.go — que nunca haya dos puentes (ni dos servidores) usando la misma cuenta (0.8).
//
// Un puente de WhatsApp que quedó vivo de antes pelea con el nuevo por la misma sesión: WhatsApp corta a uno, después al
// otro, y los mensajes llegan a saltos o no llegan. Antes de encender un puente se cierran los que hayan quedado.
// Solo se tocan programas de Aló!: los que están en SU carpeta de puentes, o el que anotó en puente.pid.
package main

import (
	"log"
	"net"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

/* un programa que está corriendo */
type procesoVivo struct {
	pid  int
	ruta string // dónde está el .exe ("" si no se pudo saber)
	cwd  string // en qué carpeta corre (solo Linux)
}

/* un puerto que nadie está usando ahora: lo elige el sistema, así ningún otro programa puede «ganarle» el lugar */
func puertoLibre(preferido int) int {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return preferido
	}
	defer ln.Close()
	return ln.Addr().(*net.TCPAddr).Port
}

func mismaRuta(a, b string) bool {
	return strings.EqualFold(filepath.Clean(a), filepath.Clean(b))
}

/* los que quedaron de este puente: mismo programa y misma carpeta de Aló!, y no es el que tenemos encendido */
func (g *Gestor) huerfanos(p *PuenteVivo, lista []procesoVivo) []procesoVivo {
	base := strings.ToLower(p.def.Programa)
	bin := filepath.Join(g.carpeta, "bin")
	anotado := 0
	if b, err := os.ReadFile(filepath.Join(p.carpeta, "puente.pid")); err == nil {
		anotado, _ = strconv.Atoi(strings.TrimSpace(string(b)))
	}
	g.mu.Lock()
	mio := 0
	if p.cmd != nil && p.cmd.Process != nil {
		mio = p.cmd.Process.Pid
	}
	g.mu.Unlock()
	out := []procesoVivo{}
	for _, x := range lista {
		if x.pid == mio || x.pid == os.Getpid() || !strings.HasPrefix(strings.ToLower(filepath.Base(x.ruta)), base) {
			continue
		}
		if x.pid == anotado || mismaRuta(filepath.Dir(x.ruta), bin) || (x.cwd != "" && mismaRuta(x.cwd, p.carpeta)) {
			out = append(out, x)
		}
	}
	return out
}

/* devuelve cuántos cerró */
func (g *Gestor) cerrarHuerfanos(p *PuenteVivo) int {
	l := g.huerfanos(p, procesosVivos())
	for _, x := range l {
		log.Printf("puente %s: había quedado uno de antes (pid %d): se cierra", p.def.ID, x.pid)
		matarProceso(x.pid)
	}
	for i := 0; i < 50 && len(l) > 0; i++ { // que suelte la base de datos y la sesión antes de partir el nuevo
		time.Sleep(100 * time.Millisecond)
		if len(g.huerfanos(p, procesosVivos())) == 0 {
			break
		}
	}
	return len(l)
}

/*
	otros servidores de Aló! que quedaron de una actualización (hasta la 0.7.6 el viejo se quedaba esperando para siempre y

volvía a encender sus puentes). Se llama con el puerto ya tomado: el que manda es este.
*/
func cerrarServidoresViejos() {
	yo, err := os.Executable()
	if err != nil {
		return
	}
	nombre := strings.ToLower(filepath.Base(yo))
	if !strings.HasPrefix(nombre, "aloservidor") {
		return
	}
	for _, x := range procesosVivos() {
		if x.pid != os.Getpid() && strings.EqualFold(filepath.Base(x.ruta), nombre) {
			log.Printf("había otro servidor de Aló! abierto de antes (pid %d): se cierra", x.pid)
			matarProceso(x.pid)
		}
	}
}
