// Servidor de Aló! · web.go — sirve la app web (la misma de GitHub Pages) desde el propio servidor.
// La carpeta web/ se llena al empaquetar (scripts/empaquetar.sh copia la app). Si el servidor bajó una app más
// nueva (actualizar.go), se sirve esa. Si no hay ninguna, muestra una página simple.
package main

import (
	"embed"
	"fmt"
	"net/http"
	"strings"
)

//go:embed all:web
var webFS embed.FS

const paginaSimple = `<!doctype html><meta charset="utf-8"><title>Servidor de Aló!</title>
<body style="font-family:Tahoma,sans-serif;background:#140709;color:#eee;padding:40px">
<h1>Servidor de Aló! ✓</h1><p>Está encendido. Abre Aló! y en «Servidor» escribe la dirección de este PC.</p></body>`

func (s *Servidor) manejadorWeb() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		version, archivos, hayApp := s.web.leer()
		if r.URL.Path == "/alo-config.js" {
			/* la app que sirve este servidor se conecta sola a este mismo servidor */
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			fmt.Fprintf(w, `"use strict";window.ALO_CONFIG=Object.assign(window.ALO_CONFIG||{},{servidor:location.origin,servidorFijo:true,versionApp:%q});`, version)
			return
		}
		if !hayApp {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			fmt.Fprint(w, paginaSimple)
			return
		}
		if strings.HasSuffix(r.URL.Path, "/") || strings.HasSuffix(r.URL.Path, ".html") || strings.HasSuffix(r.URL.Path, "sw.js") {
			w.Header().Set("Cache-Control", "no-cache")
		} else {
			/* los js y css llevan ?v=versión: se pueden guardar, y una versión nueva trae otro ?v= */
			w.Header().Set("Cache-Control", "no-cache")
		}
		archivos.ServeHTTP(w, r)
	})
}
