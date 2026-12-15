// ALÓ! · servidor/historias.go — 0.7.5: las historias de Instagram en Estados.
// La lista la trae el puente de Instagram (/_alo/puentes/instagram/v3/alo/historias, parche de Aló!). Las fotos y videos
// viven en el CDN de Instagram: pasan por aquí para que la app no le hable directo a Instagram y para poder verlas desde
// el celu aunque esté fuera de casa. Solo deja pasar direcciones del CDN de Instagram/Facebook (nada de usar el servidor
// de puente para pedir cualquier cosa).

package main

import (
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"
)

func hostHistoria(u *url.URL) bool {
	if u == nil {
		return false
	}
	h := strings.ToLower(u.Hostname())
	if u.Scheme == "https" && (strings.HasSuffix(h, ".cdninstagram.com") || strings.HasSuffix(h, ".fbcdn.net")) {
		return true
	}
	/* las pruebas (test/prueba_puentes.js) sirven sus fotos desde esta misma máquina */
	return os.Getenv("ALO_PUENTE_PRUEBA") == "1" && u.Scheme == "http" && (h == "127.0.0.1" || h == "localhost")
}

var clienteHistorias = &http.Client{
	Timeout: 2 * time.Minute,
	CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) > 4 || !hostHistoria(req.URL) {
			return errors.New("la historia redirigió a otro lado")
		}
		return nil
	},
}

func (s *Servidor) medioHistoria(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	u, err := url.Parse(r.URL.Query().Get("u"))
	if err != nil || !hostHistoria(u) {
		fallo(w, 400, "M_INVALID_PARAM", "Esa dirección no es de una historia")
		return
	}
	req, err := http.NewRequestWithContext(r.Context(), http.MethodGet, u.String(), nil)
	if err != nil {
		fallo(w, 400, "M_INVALID_PARAM", err.Error())
		return
	}
	if rg := r.Header.Get("Range"); rg != "" {
		req.Header.Set("Range", rg) // los videos se ven mientras bajan
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36")
	resp, err := clienteHistorias.Do(req)
	if err != nil {
		fallo(w, 502, "ALO_HISTORIA_NO_CONTESTA", "Instagram no entregó la historia")
		return
	}
	defer resp.Body.Close()
	for _, k := range []string{"Content-Type", "Content-Length", "Content-Range", "Accept-Ranges", "Last-Modified", "ETag"} {
		if v := resp.Header.Get(k); v != "" {
			w.Header().Set(k, v)
		}
	}
	w.Header().Set("Cache-Control", "private, max-age=3600")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(resp.StatusCode)
	io.Copy(w, io.LimitReader(resp.Body, 96<<20))
}
