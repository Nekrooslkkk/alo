// Servidor de Aló! · vigia.go — que tus apps no se queden desconectadas sin que nadie se entere (0.8).
//
// Cada 30 segundos mira cada puente encendido y cada cuenta conectada:
//   - el puente no contesta → se reinicia;
//   - la cuenta lleva rato «reconectando» → se reinicia el puente (con calma: nunca más de una vez cada 5 minutos);
//   - el PC estuvo suspendido → se revisa al tiro al despertar, sin esperar a que se note;
//   - el PC despertó, volvió internet o cambió la red → apenas hay señal, cada app se reconecta de inmediato (0.9.14.1);
//   - la app te cerró la sesión de verdad (WhatsApp lo hace si no abres el celu en unos 14 días) → te avisa para volver a
//     conectarla: eso no lo puede arreglar nadie más que tú, con el QR.
package main

import (
	"encoding/json"
	"log"
	"net"
	"runtime"
	"strings"
	"sync/atomic"
	"time"
)

/* cómo va la cuenta conectada a un puente, para mostrarlo en Aló! y decidir si hay que reiniciar */
type conexion struct {
	Estado   string `json:"estado"`          // conectada | reconectando | vencida | sin-cuenta | ""
	Desde    int64  `json:"desde,omitempty"` // desde cuándo está así (ms)
	Motivo   string `json:"motivo,omitempty"`
	mudo     int    // cuántas veces seguidas no contestó el puente
	reinicio time.Time
}

const (
	cadaCuantoMira     = 30 * time.Second
	paciencia          = 2 * time.Minute // reconectar solo es normal: se le da este rato
	entreReinicios     = 5 * time.Minute
	mudoParaReiniciar  = 3
	saltoPorSuspension = 90 * time.Second
)

/* lo peor manda: si una de tus cuentas está vencida, eso es lo que hay que saber */
func leerConexion(cuerpo []byte) (estado, motivo string) {
	var w struct {
		Logins []struct {
			Evento string `json:"state_event"`
			State  struct {
				Evento string `json:"state_event"`
				Error  string `json:"error"`
				Msj    string `json:"message"`
			} `json:"state"`
		} `json:"logins"`
	}
	if json.Unmarshal(cuerpo, &w) != nil || len(w.Logins) == 0 {
		return "sin-cuenta", ""
	}
	peso := map[string]int{"conectada": 1, "reconectando": 2, "vencida": 3}
	for _, l := range w.Logins {
		e := l.State.Evento
		if e == "" {
			e = l.Evento
		}
		x := "conectada"
		switch e {
		case "BAD_CREDENTIALS", "LOGGED_OUT":
			x = "vencida"
		case "TRANSIENT_DISCONNECT", "UNKNOWN_ERROR", "CONNECTING", "UNREACHABLE", "BRIDGE_UNREACHABLE":
			x = "reconectando"
		}
		if peso[x] > peso[estado] {
			estado = x
			motivo = strings.TrimSpace(l.State.Msj)
			if motivo == "" {
				motivo = l.State.Error
			}
		}
	}
	return estado, limitar(motivo, 200)
}

/* qué hacer con lo que se vio. Separado de lo demás para poder probarlo (vigia_test.go) */
func (c *conexion) anotar(ahora time.Time, contesta bool, estado, motivo string) (reiniciar string, cambio bool) {
	puede := ahora.Sub(c.reinicio) >= entreReinicios
	if !contesta {
		c.mudo++
		if c.mudo >= mudoParaReiniciar && puede {
			c.mudo, c.reinicio = 0, ahora
			return "no contesta", false
		}
		return "", false
	}
	c.mudo = 0
	if estado != c.Estado {
		c.Estado, c.Motivo, c.Desde, cambio = estado, motivo, ahora.UnixMilli(), true
	}
	if estado == "reconectando" && puede && ahora.UnixMilli()-c.Desde >= paciencia.Milliseconds() {
		c.reinicio, c.Desde = ahora, ahora.UnixMilli()
		return "llevaba rato sin reconectarse", cambio
	}
	return "", cambio
}

/* ---------------- volver al tiro (0.9.14.1) ----------------

Después de dormir, o al cambiar de WiFi, la conexión de antes está muerta, pero la app no lo sabe: WhatsApp se demora hasta 3 minutos en notarlo. Y si
estuvo horas sin internet, va espaciando los intentos y puede quedarse más de 5 minutos sin probar. Aquí se mira cada 3 segundos por dónde sale este
equipo a internet y si el reloj pegó un salto; apenas hay señal, se le dice a cada puente que se reconecte ya. */

/* por qué dirección saldría este equipo. No manda nada a nadie: solo le pregunta al sistema (la de destino es de las reservadas para ejemplos). "" = sin red */
func miSalida() string {
	c, err := net.Dial("udp4", "198.51.100.1:9")
	if err != nil {
		return ""
	}
	defer c.Close()
	if a, ok := c.LocalAddr().(*net.UDPAddr); ok && !a.IP.IsLoopback() && !a.IP.IsUnspecified() {
		return a.IP.String()
	}
	return ""
}

type oidoRed struct {
	ip, motivo string
	visto, fue time.Time
	seguidas   int
}

/* qué pasó desde la última mirada. Devuelve por qué hay que reconectar, o "": si todavía no hay red, queda pendiente hasta que vuelva */
func (o *oidoRed) mirar(ahora time.Time, ip string, salto time.Duration) string {
	primera := o.visto.IsZero()
	if !primera {
		switch {
		case ahora.Sub(o.visto) > salto:
			o.motivo = "el equipo estuvo dormido"
		case ip != "" && o.ip == "":
			o.motivo = "volvió la red"
		case ip != "" && ip != o.ip:
			o.motivo = "cambió la red"
		}
	}
	o.visto, o.ip = ahora, ip
	if ahora.Sub(o.fue) > 15*time.Minute {
		o.seguidas = 0
	}
	/* que no se ponga a reconectar en cada pestañeo del WiFi: 20 segundos entre una y otra, y cada vez el doble si la señal sigue yendo y viniendo */
	if o.motivo == "" || ip == "" || ahora.Sub(o.fue) < 20*time.Second<<min(max(o.seguidas-1, 0), 4) {
		return ""
	}
	return o.motivo
}

/* se hizo (o no se pudo, y hay que insistir): lo que se demoró en hacerlo no cuenta como haber dormido */
func (o *oidoRed) listo(ahora time.Time, bien bool) {
	o.visto, o.fue = ahora, ahora
	if bien {
		o.motivo = ""
		o.seguidas++
	}
}

var alDespertar atomic.Int64 // cuándo se despertó a los puentes por última vez (ms)

func (g *Gestor) oirRed() {
	cada, salto := 3*time.Second, 45*time.Second
	if runtime.GOOS == "android" { // el celu dormita a cada rato con la pantalla apagada, y ahí las conexiones siguen vivas
		cada, salto = 10*time.Second, 15*time.Minute
	}
	o := &oidoRed{}
	for {
		if m := o.mirar(time.Now().Round(0), miSalida(), salto); m != "" { // Round(0): el reloj interno se detiene mientras duerme
			bien := g.esperarInternet(time.Minute)
			if bien {
				g.despertar(m)
			}
			o.listo(time.Now().Round(0), bien)
		}
		time.Sleep(cada)
	}
}

/* a quién le habla cada puente de todas formas: si contesta, hay internet para él */
var puertaDe = map[string]string{"whatsapp": "web.whatsapp.com:443", "instagram": "www.instagram.com:443", "messenger": "www.messenger.com:443", "telegram": "venus.web.telegram.org:443"}

func (g *Gestor) esperarInternet(tope time.Duration) bool {
	g.mu.Lock()
	l := []string{}
	for id, p := range g.vivos {
		if p.estado == "listo" && puertaDe[id] != "" && p.conex.Estado != "sin-cuenta" {
			l = append(l, puertaDe[id])
		}
	}
	g.mu.Unlock()
	if len(l) == 0 {
		return true
	}
	for fin := time.Now().Add(tope); time.Now().Before(fin); time.Sleep(time.Second) {
		for _, d := range l {
			if c, err := net.DialTimeout("tcp", d, 3*time.Second); err == nil {
				c.Close()
				return true
			}
		}
	}
	return false
}

/* le dice a cada puente encendido que se reconecte ya. Devuelve a cuáles (uno de una versión anterior no sabe, y sigue como siempre) */
func (g *Gestor) despertar(porque string) []string {
	g.mu.Lock()
	vivos := []*PuenteVivo{}
	for _, p := range g.vivos {
		if p.estado == "listo" && p.conex.Estado != "vencida" {
			vivos = append(vivos, p)
		}
	}
	g.mu.Unlock()
	personas, hechos := g.s.personas(), []string{}
	if len(personas) == 0 {
		return hechos
	}
	for _, p := range vivos {
		if _, cod, err := g.pedir(p, "POST", "v3/alo/despertar", personas[0], nil); err == nil && cod == 200 {
			hechos = append(hechos, p.def.ID)
		}
	}
	if len(hechos) > 0 {
		alDespertar.Store(ahoraMs())
		log.Printf("%s: se reconectan al tiro %s", porque, strings.Join(hechos, ", "))
		go func() { // para que se vea cómo va, sin esperar los 30 segundos de siempre
			for _, d := range []time.Duration{3 * time.Second, 5 * time.Second, 10 * time.Second} {
				time.Sleep(d)
				g.mirarConexiones(false, true) // recién despierto, el PC puede estar lento: que demore en contestar no es motivo para reiniciarlo
			}
		}()
	}
	return hechos
}

func (g *Gestor) vigilar() {
	go g.oirRed()
	ultima := time.Now().Round(0) // sin el reloj interno: ese se detiene cuando el PC se suspende
	for {
		time.Sleep(cadaCuantoMira)
		ahora := time.Now().Round(0)
		desperto := ahora.Sub(ultima) > cadaCuantoMira+saltoPorSuspension
		ultima = ahora
		if desperto {
			log.Printf("el PC estuvo suspendido: se revisan las conexiones")
			time.Sleep(12 * time.Second)                    // que vuelva el WiFi
			desperto = ahoraMs()-alDespertar.Load() > 60000 // si ya se les dijo que se reconecten, se les da su tiempo
		}
		g.revisarConexiones(desperto)
	}
}

func (g *Gestor) revisarConexiones(desperto bool) { g.mirarConexiones(desperto, false) }

/* soloMirar: anota cómo va cada cuenta, y nada más. No cuenta fallas ni reinicia */
func (g *Gestor) mirarConexiones(desperto, soloMirar bool) {
	g.mu.Lock()
	vivos := []*PuenteVivo{}
	for _, p := range g.vivos {
		if p.estado == "listo" {
			vivos = append(vivos, p)
		}
	}
	g.mu.Unlock()
	personas := g.s.personas()
	for _, p := range vivos {
		estado, motivo, contesta := "sin-cuenta", "", false
		peso := map[string]int{"sin-cuenta": 0, "conectada": 1, "reconectando": 2, "vencida": 3}
		for _, u := range personas {
			b, cod, err := g.pedir(p, "GET", "v3/whoami", u, nil)
			if err != nil || cod != 200 {
				continue
			}
			contesta = true
			if e, m := leerConexion(b); peso[e] > peso[estado] {
				estado, motivo = e, m
			}
		}
		if soloMirar && !contesta {
			continue
		}
		if !soloMirar {
			g.verVacio(p, contesta, estado)
		}
		g.mu.Lock()
		if desperto && contesta && estado == "reconectando" {
			p.conex.Desde = 0 // al despertar no hay que esperar los 2 minutos
			p.conex.Estado = estado
		}
		porque, cambio := "", false
		if soloMirar {
			if cambio = estado != p.conex.Estado; cambio {
				p.conex.Estado, p.conex.Motivo, p.conex.Desde = estado, motivo, ahoraMs()
			}
		} else {
			porque, cambio = p.conex.anotar(time.Now(), contesta || len(personas) == 0, estado, motivo)
		}
		g.mu.Unlock()
		if cambio {
			log.Printf("puente %s: cuenta %s %s", p.def.ID, estado, motivo)
			g.s.mu.Lock()
			g.s.avisarAlo()
			g.s.mu.Unlock()
		}
		if porque != "" {
			anotarErrorEn("puente "+p.def.ID, "", "", VERSION, "se reinició solo: "+porque+" "+motivo)
			g.reiniciar(p.def.ID, porque)
		}
	}
}

/*
0.9.12.4 · un puente sin ninguna cuenta gasta memoria y tiempo para nada (a Vicente, Messenger). A los 2 minutos queda anotado para que no parta la

	próxima vez, y a los 10 se apaga. Cuando alguien toca «Conectar» se enciende de nuevo. Mientras alguien esté entrando, no se toca.
*/
func (g *Gestor) verVacio(p *PuenteVivo, contesta bool, estado string) {
	if !contesta {
		return
	}
	g.mu.Lock()
	if estado != "sin-cuenta" || time.Since(p.entrando) < 30*time.Minute {
		p.vacio = 0
	} else {
		p.vacio++
	}
	n := p.vacio
	g.mu.Unlock()
	if estado != "sin-cuenta" {
		g.marcarSinCuenta(p.def.ID, false)
	} else if n >= 4 {
		g.marcarSinCuenta(p.def.ID, true)
	}
	if n >= 20 {
		log.Printf("puente %s: nadie tiene cuenta ahí, se apaga hasta que alguien la conecte", p.def.ID)
		g.apagar(p.def.ID)
	}
}

func (g *Gestor) marcarSinCuenta(id string, vacia bool) {
	s := g.s
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.cfg.SinCuenta[id] == vacia {
		return
	}
	if vacia {
		if s.cfg.SinCuenta == nil {
			s.cfg.SinCuenta = map[string]bool{}
		}
		s.cfg.SinCuenta[id] = true
	} else {
		delete(s.cfg.SinCuenta, id)
	}
	if s.carpetaCfg != "" {
		guardarConfig(s.carpetaCfg, s.cfg)
	}
}

/* las personas de este servidor (sin los contactos que inventan los puentes) */
func (s *Servidor) personas() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	l := []string{}
	for id := range s.usuarios {
		if !s.esFantasma(id) {
			l = append(l, id)
		}
	}
	return l
}
