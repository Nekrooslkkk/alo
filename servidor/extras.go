package main

// Lo propio de Aló! que no es Matrix: los stickers de todos tus chats, los registros para «Reportar un error»
// y los reportes guardados (para que Claude y Gemini los lean después).

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"time"
)

func (s *Servidor) rutasExtra(m *http.ServeMux) {
	m.HandleFunc("GET /_alo/stickers", s.auth(s.stickers))
	m.HandleFunc("GET /_alo/registros", s.auth(s.registros))
	m.HandleFunc("POST /_alo/reporte", s.auth(s.reporte))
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
					W    int    `json:"w"`
					H    int    `json:"h"`
					Mime string `json:"mimetype"`
					Tam  int    `json:"size"`
				} `json:"info"`
			}
			if json.Unmarshal(e.Contenido, &c) != nil || !strings.HasPrefix(c.URL, "mxc://") || vistos[c.URL] {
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
	linea, _ := json.Marshal(map[string]any{"fecha": time.Now().Format(time.RFC3339), "usuario": ses.Usuario, "version": VERSION,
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
