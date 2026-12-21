// Servidor de Aló! · vigia.go — que tus apps no se queden desconectadas sin que nadie se entere (0.8).
//
// Cada 30 segundos mira cada puente encendido y cada cuenta conectada:
//   - el puente no contesta → se reinicia;
//   - la cuenta lleva rato «reconectando» → se reinicia el puente (con calma: nunca más de una vez cada 5 minutos);
//   - el PC estuvo suspendido → se revisa al tiro al despertar, sin esperar a que se note;
//   - la app te cerró la sesión de verdad (WhatsApp lo hace si no abres el celu en unos 14 días) → te avisa para volver a
//     conectarla: eso no lo puede arreglar nadie más que tú, con el QR.
package main

import (
	"encoding/json"
	"log"
	"strings"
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

func (g *Gestor) vigilar() {
	ultima := time.Now().Round(0) // sin el reloj interno: ese se detiene cuando el PC se suspende
	for {
		time.Sleep(cadaCuantoMira)
		ahora := time.Now().Round(0)
		desperto := ahora.Sub(ultima) > cadaCuantoMira+saltoPorSuspension
		ultima = ahora
		if desperto {
			log.Printf("el PC estuvo suspendido: se revisan las conexiones")
			time.Sleep(12 * time.Second) // que vuelva el WiFi
		}
		g.revisarConexiones(desperto)
	}
}

func (g *Gestor) revisarConexiones(desperto bool) {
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
		g.mu.Lock()
		if desperto && contesta && estado == "reconectando" {
			p.conex.Desde = 0 // al despertar no hay que esperar los 2 minutos
			p.conex.Estado = estado
		}
		porque, cambio := p.conex.anotar(time.Now(), contesta || len(personas) == 0, estado, motivo)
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
