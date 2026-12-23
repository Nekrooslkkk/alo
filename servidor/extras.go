package main

// Lo propio de Aló! que no es Matrix: los stickers de todos tus chats, los registros para «Reportar un error»
// y los reportes guardados (para que Claude y Gemini los lean después).

import (
	"crypto/rand"
	"encoding/json"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

func (s *Servidor) rutasExtra(m *http.ServeMux) {
	m.HandleFunc("GET /_alo/stickers", s.auth(s.stickers))
	m.HandleFunc("GET /_alo/historias/medio", s.auth(s.medioHistoria))
	m.HandleFunc("GET /_alo/registros", s.auth(s.registros))
	m.HandleFunc("POST /_alo/reporte", s.auth(s.reporte))
	m.HandleFunc("POST /_alo/errores", s.auth(s.erroresApp))
	m.HandleFunc("GET /_alo/errores", s.auth(s.verErrores))
	s.rutasVincular(m)
	if s.correo != nil {
		s.correo.rutas(m)
	}
	if s.llamadas != nil {
		s.llamadas.rutas(m)
	}
	m.HandleFunc("GET /_alo/yo", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		responder(w, 200, map[string]any{"usuario": ses.Usuario, "dueno": s.esDueno(ses, r)})
	}))
}

/*
---------- el registro de errores (solo, sin apretar nada) ----------
errores.jsonl junta, en una línea por error: lo que falla en la app de cada persona (la app lo manda sola), lo que
el servidor anota como problema y los errores de cada puente. Lo lee el dueño en Aló! y lo leen las IA.
*/
var (
	erroresMu     sync.Mutex
	erroresRuta   string
	erroresVistos = map[string]time.Time{} // lo mismo repetido no se anota de nuevo antes de 10 minutos
	erroresCupo   = map[string][]time.Time{}
)

func anotarErrorEn(origen, usuario, equipo, version, texto string) {
	texto = strings.TrimSpace(taparSecretos(texto))
	if texto == "" || erroresRuta == "" {
		return
	}
	if len(texto) > 2000 {
		texto = texto[:2000]
	}
	erroresMu.Lock()
	defer erroresMu.Unlock()
	clave := origen + "|" + usuario + "|" + texto
	if t, ok := erroresVistos[clave]; ok && time.Since(t) < 10*time.Minute {
		return
	}
	erroresVistos[clave] = time.Now()
	if len(erroresVistos) > 2000 {
		erroresVistos = map[string]time.Time{}
	}
	if fi, err := os.Stat(erroresRuta); err == nil && fi.Size() > 2<<20 {
		_ = os.Rename(erroresRuta, erroresRuta+".1")
	}
	linea, _ := json.Marshal(map[string]any{"fecha": time.Now().Format(time.RFC3339), "origen": origen, "usuario": usuario,
		"equipo": equipo, "version": version, "texto": texto})
	f, err := os.OpenFile(erroresRuta, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return
	}
	_, _ = f.Write(append(linea, '\n'))
	f.Close()
}

/* el registro del servidor: lo que suena a problema también va a errores.jsonl */
type vigiaLog struct{}

var pareceError = regexp.MustCompile(`(?i)\b(error|errores|falló|fallo|no se pudo|panic|no partió|se cayó|rechaz)`)

func (vigiaLog) Write(b []byte) (int, error) {
	for _, l := range strings.Split(strings.TrimSpace(string(b)), "\n") {
		if pareceError.MatchString(l) {
			if len(l) > 20 && l[4] == '/' { // sin la fecha de log (la línea ya lleva la suya)
				l = l[20:]
			}
			anotarErrorEn("servidor", "", "", VERSION, l)
		}
	}
	return len(b), nil
}

/* cada minuto: los errores nuevos de cada puente (su puente.log) */
func (s *Servidor) vigilarErroresPuentes() {
	vistos := map[string]int64{}
	for {
		if s.gestor != nil {
			for _, d := range defPuentes {
				ruta := filepath.Join(s.gestor.carpeta, d.ID, "puente.log")
				fi, err := os.Stat(ruta)
				if err != nil {
					continue
				}
				desde, ok := vistos[ruta]
				if !ok || fi.Size() < desde {
					desde = max(0, fi.Size()-20000) // la primera vez: solo lo reciente
				}
				vistos[ruta] = fi.Size()
				f, err := os.Open(ruta)
				if err != nil {
					continue
				}
				_, _ = f.Seek(desde, 0)
				b := make([]byte, min(fi.Size()-desde, 1<<20))
				n, _ := io.ReadFull(f, b)
				f.Close()
				for _, l := range strings.Split(string(b[:n]), "\n") {
					var e map[string]any
					if json.Unmarshal([]byte(l), &e) != nil {
						continue
					}
					if nivel, _ := e["level"].(string); nivel == "error" || nivel == "fatal" || nivel == "panic" {
						anotarErrorEn(d.ID, "", "", "", legible(l, 1))
					}
				}
			}
		}
		time.Sleep(time.Minute)
	}
}

/* POST /_alo/errores: la app manda sola sus errores (de a tandas) */
func (s *Servidor) erroresApp(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c struct {
		Errores []string `json:"errores"`
		Equipo  string   `json:"equipo"`
		Version string   `json:"version"`
	}
	if err := leerJSON(r, &c); err != nil {
		fallo(w, 400, "M_BAD_JSON", "No se entendió")
		return
	}
	erroresMu.Lock()
	l := erroresCupo[ses.Usuario]
	hace := time.Now().Add(-time.Hour)
	for len(l) > 0 && l[0].Before(hace) {
		l = l[1:]
	}
	cupo := 300 - len(l)
	for i := 0; i < len(c.Errores) && i < cupo; i++ {
		l = append(l, time.Now())
	}
	erroresCupo[ses.Usuario] = l
	erroresMu.Unlock()
	for i, t := range c.Errores {
		if i >= cupo || i >= 50 {
			break
		}
		anotarErrorEn("app", ses.Usuario, limitar(c.Equipo, 60), limitar(c.Version, 20), t)
	}
	responder(w, 200, map[string]any{"anotados": min(len(c.Errores), max(cupo, 0), 50)})
}

func limitar(t string, n int) string {
	if len(t) > n {
		return t[:n]
	}
	return t
}

/* GET /_alo/errores: el dueño ve el registro (lo automático y lo que le contaron sus amigos) */
func (s *Servidor) verErrores(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	if !s.esDueno(ses, r) {
		fallo(w, 403, "M_FORBIDDEN", "El registro lo ve solo quien maneja el servidor")
		return
	}
	leer := func(ruta string, n int) []json.RawMessage {
		out := []json.RawMessage{}
		b, err := os.ReadFile(ruta)
		if err != nil {
			return out
		}
		lineas := strings.Split(strings.TrimSpace(string(b)), "\n")
		if len(lineas) > n {
			lineas = lineas[len(lineas)-n:]
		}
		for i := len(lineas) - 1; i >= 0; i-- { // lo más nuevo primero
			if json.Valid([]byte(lineas[i])) {
				out = append(out, json.RawMessage(lineas[i]))
			}
		}
		return out
	}
	responder(w, 200, map[string]any{"errores": leer(erroresRuta, 300), "reportes": leer(filepath.Join(s.carpetaCfg, "reportes.jsonl"), 100),
		"archivo": erroresRuta})
}

/* hasta 240 stickers distintos de todos tus chats, del más nuevo al más viejo (el panel de stickers los muestra) */
const maxStickers = 240

func (s *Servidor) stickers(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	type sticker struct {
		Mxc    string `json:"mxc"`
		W      int    `json:"w,omitempty"`
		H      int    `json:"h,omitempty"`
		Mime   string `json:"mime,omitempty"`
		Tam    int    `json:"tam,omitempty"`
		Nombre string `json:"nombre,omitempty"`
		ts     int64
	}
	s.mu.Lock()
	vistos := map[string]bool{}
	todos := []sticker{}
	for _, sala := range s.salas {
		if sala.Miembro[ses.Usuario] != "join" {
			continue
		}
		for i := len(sala.Eventos) - 1; i >= 0; i-- {
			e := sala.Eventos[i]
			if e.Tipo != "m.sticker" || e.Redactado != "" {
				continue
			}
			var c struct {
				URL  string `json:"url"`
				Body string `json:"body"`
				Info struct {
					W     int    `json:"w"`
					H     int    `json:"h"`
					Mime  string `json:"mimetype"`
					Tam   int    `json:"size"`
					Copia bool   `json:"cl.alo.copia"` // la versión que se convirtió para otra app: el bueno ya está guardado
				} `json:"info"`
			}
			if json.Unmarshal(e.Contenido, &c) != nil || c.Info.Copia || !strings.HasPrefix(c.URL, "mxc://") || vistos[c.URL] {
				continue
			}
			vistos[c.URL] = true
			todos = append(todos, sticker{Mxc: c.URL, W: c.Info.W, H: c.Info.H, Mime: c.Info.Mime, Tam: c.Info.Tam, Nombre: c.Body, ts: e.TS})
		}
	}
	s.mu.Unlock()
	sort.Slice(todos, func(i, j int) bool { return todos[i].ts > todos[j].ts })
	if len(todos) > maxStickers {
		todos = todos[:maxStickers]
	}
	responder(w, 200, map[string]any{"stickers": todos})
}

/* lo último que anotaron el servidor y cada app conectada, sin claves ni tokens (solo el dueño: es su PC) */
var tapar = regexp.MustCompile(`(?i)((?:as|hs|access)_token["'=: ]+|bearer |syt_|token=)[A-Za-z0-9._~+/=-]{6,}`)

func taparSecretos(t string) string {
	return tapar.ReplaceAllString(t, "$1•••")
}

func ultimasLineas(ruta string, bytes int) string {
	b, err := os.ReadFile(ruta)
	if err != nil || len(b) == 0 {
		return ""
	}
	if len(b) > bytes {
		b = b[len(b)-bytes:]
		if i := strings.IndexByte(string(b), '\n'); i >= 0 {
			b = b[i+1:]
		}
	}
	return taparSecretos(strings.TrimSpace(string(b)))
}

/* el registro de los puentes viene en JSON (zerolog): se deja en una línea por evento, legible */
func legible(t string, max int) string {
	lineas := strings.Split(t, "\n")
	out := []string{}
	for _, l := range lineas {
		var e map[string]any
		if json.Unmarshal([]byte(l), &e) != nil {
			if strings.TrimSpace(l) != "" {
				out = append(out, l)
			}
			continue
		}
		hora, _ := e["time"].(string)
		if len(hora) >= 19 {
			hora = hora[11:19]
		}
		nivel, _ := e["level"].(string)
		msj, _ := e["message"].(string)
		linea := hora + " " + strings.ToUpper(nivel) + " " + msj
		if er, ok := e["error"].(string); ok && er != "" {
			linea += " · " + er
		}
		out = append(out, linea)
	}
	if len(out) > max {
		out = out[len(out)-max:]
	}
	return strings.Join(out, "\n")
}

func (s *Servidor) registros(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	if !s.esDueno(ses, r) {
		fallo(w, 403, "M_FORBIDDEN", "Los registros los ve solo quien maneja el servidor")
		return
	}
	partes := []string{}
	if s.carpetaCfg != "" {
		if t := ultimasLineas(filepath.Join(s.carpetaCfg, "servidor.log"), 3000); t != "" {
			partes = append(partes, "[servidor]\n"+t)
		}
	}
	if s.gestor != nil {
		for _, d := range defPuentes {
			dir := filepath.Join(s.gestor.carpeta, d.ID)
			t := legible(ultimasLineas(filepath.Join(dir, "puente.log"), 6000), 30)
			if x := ultimasLineas(filepath.Join(dir, "salida.log"), 1500); x != "" {
				t = strings.TrimSpace(t + "\n(salida) " + x)
			}
			if t != "" {
				partes = append(partes, "["+d.ID+"]\n"+t)
			}
		}
	}
	responder(w, 200, map[string]any{"texto": strings.Join(partes, "\n\n")})
}

/* cada reporte queda en reportes.jsonl (en la carpeta del servidor): además se abre en GitHub desde la app */
func (s *Servidor) reporte(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c struct {
		Titulo string `json:"titulo"`
		Texto  string `json:"texto"`
	}
	if err := leerJSON(r, &c); err != nil || strings.TrimSpace(c.Texto) == "" {
		fallo(w, 400, "M_BAD_JSON", "Falta lo que pasó")
		return
	}
	if len(c.Texto) > 20000 {
		c.Texto = c.Texto[:20000]
	}
	if len(c.Titulo) > 200 {
		c.Titulo = c.Titulo[:200]
	}
	if s.carpetaCfg == "" {
		responder(w, 200, map[string]any{"guardado": false})
		return
	}
	s.mu.Lock()
	nombre := ""
	if u := s.usuarios[ses.Usuario]; u != nil {
		nombre = u.Nombre
	}
	s.mu.Unlock()
	linea, _ := json.Marshal(map[string]any{"fecha": time.Now().Format(time.RFC3339), "usuario": ses.Usuario, "nombre": nombre, "version": VERSION,
		"titulo": c.Titulo, "texto": taparSecretos(c.Texto)})
	f, err := os.OpenFile(filepath.Join(s.carpetaCfg, "reportes.jsonl"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		fallo(w, 500, "M_UNKNOWN", "No se pudo guardar el reporte")
		return
	}
	defer f.Close()
	_, _ = f.Write(append(linea, '\n'))
	responder(w, 200, map[string]any{"guardado": true})
}

/* la consola (si hay): si no hay, no se corta el registro */
type salidaSegura struct{}

func (salidaSegura) Write(b []byte) (int, error) {
	_, _ = os.Stdout.Write(b)
	return len(b), nil
}

/*
---------- entrar en otro equipo con un código (el celu, sin escribir la contraseña) ----------
El equipo donde ya entraste pide un código de 6 números: dura 5 minutos y sirve una sola vez. En el otro equipo se
escribe el código y queda adentro con la MISMA cuenta (y con su WhatsApp, Instagram… porque los puentes son de la
cuenta, no del equipo). Contra el que quiera adivinar: 6 intentos fallidos por dirección cada 10 minutos.

0.9.5 · el QR de «Conectar mi celu» lleva una LLAVE en vez del código: 32 letras al azar (imposible de adivinar), dura 30 minutos para que alcances
a instalar la app, y también sirve una sola vez. Se escanea y el celu entra solo (celu.html ▸ alo://entrar ▸ js/entrada.js).
*/
type codigoVincular struct {
	usuario string
	vence   time.Time
}

var (
	vincularMu    sync.Mutex
	codigosVinc   = map[string]codigoVincular{}
	intentosVinc  = map[string][]time.Time{}
	digitosVincul = "0123456789"
)

func (s *Servidor) rutasVincular(m *http.ServeMux) {
	m.HandleFunc("POST /_alo/vincular", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if ses.Puente != "" || s.esFantasma(ses.Usuario) {
			fallo(w, 403, "M_FORBIDDEN", "Solo personas")
			return
		}
		codigo := ""
		for i := 0; i < 6; i++ {
			codigo += string(digitosVincul[aleatorioN(10)])
		}
		vincularMu.Lock()
		for k, c := range codigosVinc { // un código vivo por persona, y se barren los vencidos
			if c.usuario == ses.Usuario || time.Now().After(c.vence) {
				delete(codigosVinc, k)
			}
		}
		llave := aleatorio(32)
		codigosVinc[llave] = codigoVincular{usuario: ses.Usuario, vence: time.Now().Add(30 * time.Minute)}
		codigosVinc[codigo] = codigoVincular{usuario: ses.Usuario, vence: time.Now().Add(5 * time.Minute)}
		vincularMu.Unlock()
		dirs := []string{}
		s.mu.Lock()
		puerto, afuera := s.cfg.Puerto, s.direccionAfuera()
		s.mu.Unlock()
		if afuera != "" {
			dirs = append(dirs, afuera)
		}
		for _, d := range direcciones() {
			dirs = append(dirs, "http://"+d[0]+":"+strconv.Itoa(puerto))
		}
		responder(w, 200, map[string]any{"codigo": codigo, "llave": llave, "segundos": 300, "direcciones": dirs})
	}))
	m.HandleFunc("POST /_alo/vincular/entrar", func(w http.ResponseWriter, r *http.Request) {
		var c struct {
			Codigo string `json:"codigo"`
			Equipo string `json:"equipo"`
		}
		_ = leerJSON(r, &c)
		ip := ipDe(r)
		vincularMu.Lock()
		l := intentosVinc[ip]
		hace := time.Now().Add(-10 * time.Minute)
		for len(l) > 0 && l[0].Before(hace) {
			l = l[1:]
		}
		intentosVinc[ip] = l
		if len(l) >= 6 {
			vincularMu.Unlock()
			fallo(w, 429, "M_LIMIT_EXCEEDED", "Demasiados intentos: espera unos minutos y pide un código nuevo")
			return
		}
		codigo := strings.Map(func(r rune) rune {
			if r >= '0' && r <= '9' {
				return r
			}
			return -1
		}, c.Codigo)
		if len(c.Codigo) == 32 { // la llave del QR
			codigo = c.Codigo
		}
		v, ok := codigosVinc[codigo]
		if !ok || time.Now().After(v.vence) {
			intentosVinc[ip] = append(l, time.Now())
			vincularMu.Unlock()
			fallo(w, 403, "M_FORBIDDEN", "Ese código no sirve (o ya venció): pide uno nuevo en el equipo donde ya entraste")
			return
		}
		for k, x := range codigosVinc { // sirve una sola vez, y se lleva a su pareja (el código o la llave del mismo momento)
			if x.usuario == v.usuario {
				delete(codigosVinc, k)
			}
		}
		vincularMu.Unlock()
		equipo := strings.TrimSpace(c.Equipo)
		if equipo == "" {
			equipo = "Equipo con código"
		}
		s.mu.Lock()
		ses := s.nuevaSesion(v.usuario, limitar(equipo, 60))
		s.mu.Unlock()
		log.Printf("entraron con código a la cuenta %s (%s)", v.usuario, limitar(equipo, 60))
		responder(w, 200, map[string]any{"user_id": v.usuario, "access_token": ses.Token, "device_id": ses.Dispositivo, "home_server": s.cfg.Nombre})
	})
}

/* un número al azar en [0, n) con crypto/rand */
func aleatorioN(n int) int {
	var b [1]byte
	for {
		_, _ = rand.Read(b[:])
		if int(b[0]) < 256-256%n {
			return int(b[0]) % n
		}
	}
}
