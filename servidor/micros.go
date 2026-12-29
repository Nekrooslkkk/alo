// Servidor de Aló! · micros.go — las micros en vivo (0.9.9, pedido de Vicente).
//
// Es el mismo servicio público de red.cl ▸ «¿Cuándo llega?»: por paradero dice qué micros vienen, a cuántos metros y su patente. Su página le da a cada visita
// una llave que dura unos minutos; aquí se pide igual que cualquier visita, y se le pregunta lo justo: cada paradero se recuerda 12 segundos, así diez personas
// mirando el mismo paradero son una sola pregunta. No es una API con documentación: si red.cl la cambia, el mapa sigue con las frecuencias oficiales.
// A red.cl solo le llega el código del paradero: ni quién pregunta, ni para dónde va.
//
//	GET /_alo/micros?p=PA433,PB1 → {paraderos: {PA433: {nombre, hora, servicios: [{n, hacia, color, aviso, micros: [{m, min, max, pat}]}]}}}
package main

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

var (
	urlRed     = "https://www.red.cl"
	reLlaveRed = regexp.MustCompile(`\$jwt\s*=\s*'([A-Za-z0-9+/=]+)'`)
	reParadero = regexp.MustCompile(`^P[A-J][0-9]{1,4}$`)
	reNumero   = regexp.MustCompile(`\d+`)
)

const microsFresco = 12 * time.Second
const microsFallo = 2500 * time.Millisecond // lo que falló se vuelve a intentar pronto

type Micro struct {
	M   int    `json:"m"`             // a cuántos metros viene
	Min int    `json:"min"`           // llega entre min…
	Max int    `json:"max,omitempty"` // …y max minutos (0: «más de min»)
	Pat string `json:"pat"`
}

type ServicioMicro struct {
	N      string  `json:"n"`
	Hacia  string  `json:"hacia"`
	Color  string  `json:"color,omitempty"`
	Aviso  string  `json:"aviso,omitempty"` // «Parada inhabilitada, favor dirigirse al paradero PA434»
	Micros []Micro `json:"micros"`
}

type ParaderoVivo struct {
	Nombre    string          `json:"nombre"`
	Hora      string          `json:"hora"`
	Servicios []ServicioMicro `json:"servicios"`
	Falla     string          `json:"falla,omitempty"`
}

type Micros struct {
	mu     sync.Mutex
	llave  string
	vence  time.Time
	cajon  map[string]*microGuardada
	turnos chan struct{}
}

type microGuardada struct {
	mu     sync.Mutex
	cuando time.Time
	p      ParaderoVivo
}

func nuevasMicros() *Micros {
	return &Micros{cajon: map[string]*microGuardada{}, turnos: make(chan struct{}, 4)}
}

func pedirRed(ctx context.Context, ruta string) ([]byte, int, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", urlRed+ruta, nil)
	if err != nil {
		return nil, 0, err
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (compatible; Alo/"+VERSION+")")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, 0, errors.New("red.cl no contesta")
	}
	defer resp.Body.Close()
	x, err := io.ReadAll(io.LimitReader(resp.Body, 2<<20))
	return x, resp.StatusCode, err
}

/* la llave que red.cl le da a cada visita */
func (m *Micros) pase(ctx context.Context, nueva bool) (string, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if !nueva && m.llave != "" && time.Now().Before(m.vence) {
		return m.llave, nil
	}
	x, est, err := pedirRed(ctx, "/planifica-tu-viaje/cuando-llega/?codsimt=PA433")
	if err != nil {
		return "", err
	}
	g := reLlaveRed.FindSubmatch(x)
	if est != 200 || g == nil {
		return "", errors.New("red.cl cambió su página")
	}
	b, err := base64.StdEncoding.DecodeString(string(g[1]))
	if err != nil {
		return "", errors.New("red.cl cambió su página")
	}
	m.llave, m.vence = string(b), time.Now().Add(4*time.Minute)
	if p := strings.Split(m.llave, "."); len(p) == 3 {
		var c struct{ Exp int64 }
		if d, e := base64.RawURLEncoding.DecodeString(p[1]); e == nil && json.Unmarshal(d, &c) == nil && c.Exp > 0 {
			m.vence = time.Unix(c.Exp, 0).Add(-20 * time.Second)
		}
	}
	return m.llave, nil
}

/* «En menos de 2 min» → 0–2 · «Entre 13 Y 17 min» → 13–17 · «Mas de 32 min» → 32–? */
func minutosRed(t string) (int, int) {
	n := reNumero.FindAllString(t, 2)
	l := strings.ToLower(t)
	a, b := 0, 0
	if len(n) > 0 {
		a, _ = strconv.Atoi(n[0])
	}
	if len(n) > 1 {
		b, _ = strconv.Atoi(n[1])
	}
	switch {
	case len(n) == 0:
		return 0, 1 // «Llegando»
	case strings.Contains(l, "menos"):
		return 0, a
	case strings.Contains(l, "mas de") || strings.Contains(l, "más de"):
		return a, 0
	case b == 0:
		return a, a
	}
	return a, b
}

func leerRed(x []byte) (ParaderoVivo, error) {
	var d struct {
		Nomett, Horaprediccion, RespuestaParadero string
		Servicios                                 struct{ Item json.RawMessage }
	}
	p := ParaderoVivo{Servicios: []ServicioMicro{}}
	if json.Unmarshal(x, &d) != nil {
		return p, errors.New("red.cl contestó algo raro")
	}
	if d.Nomett == "" {
		return p, errors.New("red.cl no conoce ese paradero")
	}
	p.Nombre, p.Hora = d.Nomett, d.Horaprediccion
	type item struct{ Codigorespuesta, Distanciabus1, Distanciabus2, Horaprediccionbus1, Horaprediccionbus2, Ppubus1, Ppubus2, RespuestaServicio, Servicio, Color, Destino string }
	var l []item
	if json.Unmarshal(d.Servicios.Item, &l) != nil { // con un solo servicio viene suelto, sin lista
		var u item
		if json.Unmarshal(d.Servicios.Item, &u) == nil && u.Servicio != "" {
			l = []item{u}
		}
	}
	for _, i := range l {
		s := ServicioMicro{N: i.Servicio, Hacia: i.Destino, Color: i.Color, Micros: []Micro{}}
		for _, b := range [][3]string{{i.Distanciabus1, i.Horaprediccionbus1, i.Ppubus1}, {i.Distanciabus2, i.Horaprediccionbus2, i.Ppubus2}} {
			if m, e := strconv.Atoi(strings.TrimSpace(b[0])); e == nil && b[2] != "" {
				a, z := minutosRed(b[1])
				s.Micros = append(s.Micros, Micro{m, a, z, b[2]})
			}
		}
		if len(s.Micros) == 0 && i.Codigorespuesta != "10" && i.Codigorespuesta != "11" {
			s.Aviso = limitar(i.RespuestaServicio, 160)
		}
		p.Servicios = append(p.Servicios, s)
	}
	return p, nil
}

func (m *Micros) paradero(ctx context.Context, cod string) ParaderoVivo {
	m.mu.Lock()
	g := m.cajon[cod]
	if g == nil {
		if len(m.cajon) > 3000 {
			m.cajon = map[string]*microGuardada{}
		}
		g = &microGuardada{}
		m.cajon[cod] = g
	}
	m.mu.Unlock()
	g.mu.Lock() // los que preguntan por el mismo paradero esperan la misma respuesta
	defer g.mu.Unlock()
	if t := time.Since(g.cuando); t < microsFallo || (t < microsFresco && g.p.Falla == "") {
		return g.p
	}
	select {
	case m.turnos <- struct{}{}:
		defer func() { <-m.turnos }()
	case <-ctx.Done():
		return ParaderoVivo{Falla: "se demoró mucho"}
	}
	var p ParaderoVivo
	var err error
	for i := range 2 { // si la llave venció, se pide otra
		var llave string
		if llave, err = m.pase(ctx, i > 0); err != nil {
			break
		}
		x, est, e := pedirRed(ctx, "/predictorPlus/prediccion?"+url.Values{"t": {llave}, "codsimt": {cod}}.Encode())
		if err = e; err != nil {
			break
		}
		if est == 200 {
			if p, err = leerRed(x); err == nil {
				break
			}
		} else {
			err = errors.New("red.cl no está dando los datos ahora")
		}
	}
	if err != nil {
		p = ParaderoVivo{Falla: err.Error(), Servicios: []ServicioMicro{}}
	}
	if ctx.Err() == nil {
		g.p, g.cuando = p, time.Now()
	}
	return p
}

func (s *Servidor) rutasMicros(mux *http.ServeMux) {
	m := nuevasMicros()
	s.micros = m
	s.rutasViajeMicro(mux)
	mux.HandleFunc("GET /_alo/micros", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if ses.Puente != "" || s.esFantasma(ses.Usuario) {
			fallo(w, 403, "M_FORBIDDEN", "Solo personas")
			return
		}
		cods := []string{}
		for _, c := range strings.Split(strings.ToUpper(r.URL.Query().Get("p")), ",") {
			if reParadero.MatchString(c) && len(cods) < 8 {
				cods = append(cods, c)
			}
		}
		ctx, listo := context.WithTimeout(r.Context(), 15*time.Second)
		defer listo()
		o, mu, wg := map[string]ParaderoVivo{}, sync.Mutex{}, sync.WaitGroup{}
		for _, c := range cods {
			wg.Go(func() {
				p := m.paradero(ctx, c)
				mu.Lock()
				o[c] = p
				mu.Unlock()
			})
		}
		wg.Wait()
		responder(w, 200, map[string]any{"paraderos": o})
	}))
}
