// Servidor de Aló! · observatorio.go — los cuadernos del observatorio de micros (0.9.13.1).
//
// Quien quiere ayudar junta aquí lo que anotó su mapa: micros detenidas, pegadas, fantasmas, desvíos y velocidades (js/mapa/observatorio.js).
// Cada equipo manda su cuaderno entero bajo un número al azar, y el nuevo reemplaza al anterior. No se guarda de qué cuenta vino: ni aquí ni en el registro.
// La app revisa campo por campo lo que recibe; aquí solo se cuida el tamaño, que sea JSON y que nadie llene el disco.
package main

import (
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
)

const (
	cuadernoTope   = 768 << 10 // uno solo
	cuadernosTope  = 200       // en total
	cuadernosJunto = 12 << 20  // lo que se entrega de una vez
)

var reCuaderno = regexp.MustCompile(`^[0-9a-f]{24}$`)

func (s *Servidor) rutasObservatorio(m *http.ServeMux) {
	dir := filepath.Join(s.carpeta, "observatorio")
	persona := func(h http.HandlerFunc) http.HandlerFunc {
		return s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
			if ses.Puente != "" || s.esFantasma(ses.Usuario) {
				fallo(w, 403, "M_FORBIDDEN", "Solo personas")
				return
			}
			if id := r.PathValue("id"); id != "" && !reCuaderno.MatchString(id) {
				fallo(w, 400, "M_INVALID_PARAM", "Ese cuaderno no existe")
				return
			}
			h(w, r)
		})
	}
	m.HandleFunc("PUT /_alo/observatorio/{id}", persona(func(w http.ResponseWriter, r *http.Request) {
		b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, cuadernoTope))
		var c struct {
			Desde float64                    `json:"desde"`
			L     map[string]json.RawMessage `json:"l"`
			Raras []json.RawMessage          `json:"raras"`
		}
		if err != nil || json.Unmarshal(b, &c) != nil || len(c.L) > 1000 || len(c.Raras) > 2500 {
			fallo(w, 400, "M_BAD_JSON", "Ese cuaderno no se entiende")
			return
		}
		ruta := filepath.Join(dir, r.PathValue("id")+".json")
		if _, err := os.Stat(ruta); err != nil {
			if l, _ := os.ReadDir(dir); len(l) >= cuadernosTope {
				fallo(w, 507, "M_LIMIT_EXCEEDED", "Ya no caben más cuadernos en este servidor")
				return
			}
		}
		limpio, _ := json.Marshal(c) // solo lo que se conoce
		if os.MkdirAll(dir, 0o700) != nil || os.WriteFile(ruta+".tmp", limpio, 0o600) != nil || os.Rename(ruta+".tmp", ruta) != nil {
			fallo(w, 500, "M_UNKNOWN", "No se pudo guardar")
			return
		}
		responder(w, 200, map[string]any{})
	}))
	m.HandleFunc("DELETE /_alo/observatorio/{id}", persona(func(w http.ResponseWriter, r *http.Request) {
		_ = os.Remove(filepath.Join(dir, r.PathValue("id")+".json"))
		responder(w, 200, map[string]any{})
	}))
	m.HandleFunc("GET /_alo/observatorio", persona(func(w http.ResponseWriter, r *http.Request) {
		type uno struct {
			ID string          `json:"id"`
			C  json.RawMessage `json:"c"`
		}
		l, _ := os.ReadDir(dir)
		sort.Slice(l, func(i, j int) bool { return l[i].Name() < l[j].Name() })
		out, junto := []uno{}, 0
		for _, x := range l {
			id, ok := strings.CutSuffix(x.Name(), ".json")
			if !ok || !reCuaderno.MatchString(id) {
				continue
			}
			b, err := os.ReadFile(filepath.Join(dir, x.Name()))
			if junto += len(b); err != nil || !json.Valid(b) || junto > cuadernosJunto {
				continue
			}
			out = append(out, uno{id, b})
		}
		responder(w, 200, map[string]any{"cuadernos": out})
	}))
}
