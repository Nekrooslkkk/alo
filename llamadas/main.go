// Aló! llamadas — las llamadas de TELEGRAM dentro de Aló! (telegram.go).
//
// Es un programa chico que corre al lado del servidor de Aló! (lo enciende y lo apaga el servidor) y abre su propia sesión
// de Telegram, como Telegram para PC. Hasta la 0.8.0 también hacía las de WhatsApp: ahora esas van dentro del puente de
// WhatsApp, con la sesión que ya está conectada (scripts/puentes-alo/llamadas).
//
// API local (solo 127.0.0.1, con la clave que le pasa el servidor en ALO_LLAMADAS_CLAVE): GET /tg/estado, POST /tg/llamar,
// /tg/contestar, /tg/colgar, /tg/clave, y WebSocket en /tg/audio (Opus) y /tg/video (VP8).
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"time"
)

var VERSION = "0.9.0"

type Llamadas struct {
	clave  string
	prueba bool // ALO_LLAMADAS_PRUEBA=1: una llamada de mentira que devuelve tu voz (para las pruebas de Aló!)
	tg     *Telegram
}

func responder(w http.ResponseWriter, cod int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(cod)
	_ = json.NewEncoder(w).Encode(v)
}

func (l *Llamadas) rutas() http.Handler {
	m := http.NewServeMux()
	l.tg.rutas(m)
	/* solo el servidor de Aló! (que sabe la clave) le habla */
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer "+l.clave {
			responder(w, 401, map[string]string{"error": "sin clave"})
			return
		}
		m.ServeHTTP(w, r)
	})
}

func main() {
	datos := flag.String("datos", ".", "carpeta donde guarda la vinculación")
	puerto := flag.Int("puerto", 29331, "puerto local")
	clave := flag.String("clave", os.Getenv("ALO_LLAMADAS_CLAVE"), "clave que usa el servidor de Aló!")
	flag.Parse()
	_ = os.MkdirAll(*datos, 0o700)
	if f, err := os.OpenFile(filepath.Join(*datos, "llamadas.log"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600); err == nil {
		log.SetOutput(f)
	}
	l := &Llamadas{clave: *clave, prueba: os.Getenv("ALO_LLAMADAS_PRUEBA") == "1"}
	l.tg = nuevoTelegram(l, *datos)
	srv := &http.Server{Addr: fmt.Sprintf("127.0.0.1:%d", *puerto), Handler: l.rutas(), ReadHeaderTimeout: 10 * time.Second}
	log.Printf("Aló! llamadas %s escuchando en %s", VERSION, srv.Addr)
	log.Fatal(srv.ListenAndServe())
}
