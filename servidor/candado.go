// Servidor de Aló! · candado.go — el candado de tu cuenta (patrón, contraseña, PIN o melodía) y los equipos que tienes conectados (0.8).
//
// Entrar sin contraseña es cómodo, pero quien se sienta en tu PC no eres necesariamente tú. Con el candado puesto:
//   - en el PC del servidor hay que ponerlo para entrar con un clic, para cambiar la contraseña y para dejar entrar un celu;
//   - la app se bloquea sola cuando dejas de usarla (js/candado.js).
//
// Se guarda como la contraseña: solo su huella (bcrypt). Con 5 errores seguidos hay que esperar, y cada vez más.
// Si lo olvidas: se saca con la contraseña de tu cuenta, o en el PC con Inicio ▸ Aló! ▸ Cambiar una contraseña.
package main

import (
	"log"
	"net/http"
	"regexp"
	"sort"
	"sync"
	"time"

	"golang.org/x/crypto/bcrypt"
)

type Candado struct {
	Tipo   string `json:"tipo"`   // patron | clave | pin | melodia
	Huella string `json:"huella"` // bcrypt
	Puesto int64  `json:"puesto"` // cuándo: los otros equipos notan que cambió
}

var formaCandado = map[string]*regexp.Regexp{
	"patron":  regexp.MustCompile(`^[1-9]{4,9}$`),
	"pin":     regexp.MustCompile(`^[0-9]{4,12}$`),
	"melodia": regexp.MustCompile(`^[1-8]{5,16}$`),
	"clave":   regexp.MustCompile(`^.{4,40}$`), // 0.9.13: una contraseña común y corriente
}

/* los intentos fallidos de cada cuenta: 5 gratis y después 30 s, 1 min, 2 min… hasta 30 min */
type intentos struct {
	fallas int
	hasta  time.Time
}

var (
	intentosMu   sync.Mutex
	intentosCand = map[string]*intentos{}
)

func esperaCandado(u string) time.Duration {
	intentosMu.Lock()
	defer intentosMu.Unlock()
	if i := intentosCand[u]; i != nil {
		return max(0, time.Until(i.hasta))
	}
	return 0
}

func anotarIntento(u string, bien bool) {
	intentosMu.Lock()
	defer intentosMu.Unlock()
	if bien {
		delete(intentosCand, u)
		return
	}
	i := intentosCand[u]
	if i == nil {
		i = &intentos{}
		intentosCand[u] = i
	}
	i.fallas++
	if n := i.fallas - 5; n >= 0 {
		i.hasta = time.Now().Add(min(30*time.Second<<min(n, 6), 30*time.Minute))
	}
}

func (s *Servidor) candadoDe(u string) *Candado {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.candados[u]
}

/* ¿abre? Sirve el candado o la contraseña de la cuenta. Contesta él mismo si no (403, o 429 si hay que esperar) */
func (s *Servidor) abreCandado(w http.ResponseWriter, u, clave string) bool {
	c := s.candadoDe(u)
	if c == nil {
		return true
	}
	if clave == "" {
		responder(w, 403, map[string]any{"errcode": "ALO_CANDADO", "error": "Falta tu candado", "tipo": c.Tipo})
		return false
	}
	if e := esperaCandado(u); e > 0 {
		responder(w, 429, map[string]any{"errcode": "ALO_CANDADO_ESPERA", "error": "Demasiados intentos", "tipo": c.Tipo, "segundos": int(e.Seconds()) + 1})
		return false
	}
	bien := bcrypt.CompareHashAndPassword([]byte(c.Huella), []byte(clave)) == nil
	if !bien {
		s.mu.Lock()
		h := ""
		if x := s.usuarios[u]; x != nil {
			h = x.Clave
		}
		s.mu.Unlock()
		bien = h != "" && bcrypt.CompareHashAndPassword([]byte(h), []byte(clave)) == nil
	}
	anotarIntento(u, bien)
	if !bien {
		responder(w, 403, map[string]any{"errcode": "ALO_CANDADO_MAL", "error": "No es ese", "tipo": c.Tipo, "segundos": int(esperaCandado(u).Seconds())})
	}
	return bien
}

func (s *Servidor) rutasCandado(m *http.ServeMux) {
	persona := func(h manejador) http.HandlerFunc {
		return s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
			if ses.Puente != "" || s.esFantasma(ses.Usuario) {
				fallo(w, 403, "M_FORBIDDEN", "Solo personas")
				return
			}
			h(w, r, ses)
		})
	}
	m.HandleFunc("GET /_alo/candado", persona(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		x := map[string]any{"tipo": "", "puesto": 0}
		if c := s.candadoDe(ses.Usuario); c != nil {
			x["tipo"], x["puesto"] = c.Tipo, c.Puesto
		}
		responder(w, 200, x)
	}))
	m.HandleFunc("POST /_alo/candado/probar", persona(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct{ Clave string }
		_ = leerJSON(r, &c)
		if s.abreCandado(w, ses.Usuario, c.Clave) {
			responder(w, 200, map[string]any{"abre": true})
		}
	}))
	/* poner, cambiar o sacar (tipo ""): si ya hay uno, primero hay que abrirlo */
	m.HandleFunc("POST /_alo/candado", persona(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct{ Tipo, Clave, Actual string }
		if leerJSON(r, &c) != nil || (c.Tipo != "" && (formaCandado[c.Tipo] == nil || !formaCandado[c.Tipo].MatchString(c.Clave) || len(c.Clave) > 72)) { // bcrypt no mira más allá de 72 bytes
			fallo(w, 400, "M_INVALID_PARAM", "Ese candado es muy corto o no sirve")
			return
		}
		if !s.abreCandado(w, ses.Usuario, c.Actual) {
			return
		}
		n := &Candado{Tipo: c.Tipo, Puesto: ahoraMs()}
		if c.Tipo != "" {
			h, err := bcrypt.GenerateFromPassword([]byte(c.Clave), bcrypt.DefaultCost)
			if err != nil {
				fallo(w, 500, "M_UNKNOWN", err.Error())
				return
			}
			n.Huella = string(h)
		}
		s.mu.Lock()
		s.guardar(&Registro{K: "candado", Usr: ses.Usuario, Cand: n})
		s.mu.Unlock()
		log.Printf("candado de %s: %s", ses.Usuario, map[bool]string{true: "sacado", false: c.Tipo}[c.Tipo == ""])
		responder(w, 200, map[string]any{"tipo": n.Tipo, "puesto": n.Puesto})
	}))

	/* tus equipos conectados, y cerrarlos a distancia (¿perdiste el celu?) */
	m.HandleFunc("GET /_alo/equipos", persona(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		type equipo struct {
			ID     string `json:"id"`
			Nombre string `json:"nombre"`
			Creado int64  `json:"creado"`
			Visto  int64  `json:"visto,omitempty"`
			Este   bool   `json:"este,omitempty"`
		}
		l := []equipo{}
		s.mu.Lock()
		for t, x := range s.sesiones {
			if x.Usuario == ses.Usuario {
				l = append(l, equipo{x.Dispositivo, x.Nombre, x.Creado, s.vistoSesion[t], t == ses.Token})
			}
		}
		s.mu.Unlock()
		sort.Slice(l, func(i, j int) bool {
			if l[i].Este != l[j].Este {
				return l[i].Este
			}
			return max(l[i].Visto, l[i].Creado) > max(l[j].Visto, l[j].Creado)
		})
		responder(w, 200, map[string]any{"equipos": l})
	}))
	m.HandleFunc("POST /_alo/equipos/cerrar", persona(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct {
			ID    string `json:"id"`
			Todos bool   `json:"todos"` // todos menos este
		}
		_ = leerJSON(r, &c)
		n := 0
		s.mu.Lock()
		for t, x := range s.sesiones {
			if x.Usuario == ses.Usuario && t != ses.Token && (c.Todos || (c.ID != "" && x.Dispositivo == c.ID)) {
				s.guardar(&Registro{K: "fin_sesion", Tok: t})
				n++
			}
		}
		s.mu.Unlock()
		responder(w, 200, map[string]any{"cerrados": n})
	}))
}
