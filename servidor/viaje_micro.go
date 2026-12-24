// Servidor de Aló! · viaje_micro.go — cuidar tu micro mientras el celu está en el bolsillo (0.9.12, pedido de Vicente).
//
// En Android el mapa sigue guiando solo. El iPhone, en cambio, duerme la app apenas sales de ella: ahí es tu servidor el que mira red.cl y te avisa con un push
// («ya viene tu 507», «prepárate, te bajas en…»). Se cuida un viaje por equipo, dos horas y media a lo más, y no se guarda en ninguna parte: termina y se olvida.
//
//	POST   /_alo/micros/cuidar {n, cod, baja, hasta}   n: la micro · cod: tu paradero · baja: donde te bajas · hasta: su nombre
//	DELETE /_alo/micros/cuidar
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"
)

type viajeMicro struct {
	n, cod, baja, hasta string
	pat                 string // la que tomaste (o la que vas a tomar)
	arriba, aviso       bool
	cerca               int // cuántas vueltas seguidas la vimos encima de tu paradero
}

/* una mirada: qué dice red.cl de tu paradero, o del que te bajas. Devuelve qué avisar, y si ya terminó */
func (v *viajeMicro) mirar(ver func(cod string) ParaderoVivo) (titulo, texto string, fin bool) {
	mia := func(p ParaderoVivo, pat string) *Micro {
		var r *Micro
		for _, s := range p.Servicios {
			if !strings.EqualFold(s.N, v.n) {
				continue
			}
			for i := range s.Micros {
				if m := &s.Micros[i]; (pat == "" || m.Pat == pat) && (r == nil || m.M < r.M) {
					r = m
				}
			}
		}
		return r
	}
	if !v.arriba {
		p := ver(v.cod)
		if p.Falla != "" {
			return
		}
		if v.cerca > 0 && mia(p, v.pat) == nil { // estaba llegando y ya pasó: vas en ella
			v.arriba = true
			return
		}
		m := mia(p, v.pat)
		if m == nil {
			m = mia(p, "")
		}
		if m == nil {
			return
		}
		if m.M <= 350 {
			v.pat, v.cerca = m.Pat, v.cerca+1
		}
		if !v.aviso && m.M <= 1200 {
			v.aviso, v.pat = true, m.Pat
			return "Ya viene tu " + v.n, fmt.Sprintf("Está a %d m · patente %s", (m.M+5)/10*10, m.Pat), false
		}
		return
	}
	if v.baja == "" {
		return "", "", true
	}
	if m := mia(ver(v.baja), v.pat); m != nil && m.M <= 700 {
		return "Prepárate: te bajas en la próxima", v.hasta, true
	}
	return
}

func (s *Servidor) rutasViajeMicro(mux *http.ServeMux) {
	mux.HandleFunc("POST /_alo/micros/cuidar", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct{ N, Cod, Baja, Hasta string }
		if ses.Puente != "" || leerJSON(r, &c) != nil || !reParadero.MatchString(c.Cod) || c.Baja != "" && !reParadero.MatchString(c.Baja) || c.N == "" || len(c.N) > 8 {
			fallo(w, 400, "M_INVALID_PARAM", "Faltan datos del viaje")
			return
		}
		s.push.mu.Lock()
		x := s.push.Subs[ses.Token]
		s.push.mu.Unlock()
		if x == nil {
			responder(w, 200, map[string]any{"cuida": false}) // sin avisos activados no hay por dónde decirle
			return
		}
		ctx := s.cuidarOtro(ses.Token)
		v := &viajeMicro{n: c.N, cod: c.Cod, baja: c.Baja, hasta: limitar(c.Hasta, 120)}
		go func() {
			ctx, listo := context.WithTimeout(ctx, 150*time.Minute)
			defer listo()
			for {
				t, txt, fin := v.mirar(func(cod string) ParaderoVivo { return s.micros.paradero(ctx, cod) })
				if t != "" && ctx.Err() == nil {
					b, _ := json.Marshal(map[string]any{"t": t, "x": txt, "s": "viaje"})
					_ = s.push.enviar(x, b, "viaje")
				}
				if fin {
					return
				}
				select {
				case <-ctx.Done():
					return
				case <-time.After(25 * time.Second):
				}
			}
		}()
		responder(w, 200, map[string]any{"cuida": true})
	}))
	mux.HandleFunc("DELETE /_alo/micros/cuidar", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		s.cuidarOtro(ses.Token)
		responder(w, 200, map[string]any{})
	}))
}

/* uno por equipo: el viaje nuevo termina el anterior */
func (s *Servidor) cuidarOtro(token string) context.Context {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.cuidando == nil {
		s.cuidando = map[string]context.CancelFunc{}
	}
	if f := s.cuidando[token]; f != nil {
		f()
	}
	ctx, f := context.WithCancel(context.Background())
	s.cuidando[token] = f
	return ctx
}
