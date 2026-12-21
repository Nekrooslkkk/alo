package main

// Llamadas de WhatsApp dentro de Aló!: el servidor enciende «alo-llamadas» (llamadas/ en el repo), lo vigila y le
// pasa las órdenes y el audio (WebSocket) de la app. Solo el dueño del servidor lo usa: el programa se vincula a
// SU WhatsApp como otro dispositivo (QR una vez). Se enciende cuando el dueño lo activa y queda encendido.

import (
	"context"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"sync"
	"time"
)

const puertoLlamadas = 29331 // si no se pudiera pedir uno libre

type Llamadas struct {
	s       *Servidor
	mu      sync.Mutex
	vivo    *PuenteVivo
	clave   string
	puerto  int
	activo  bool
	proxy   *httputil.ReverseProxy
	carpeta string
}

func nuevasLlamadas(s *Servidor, carpeta string) *Llamadas {
	l := &Llamadas{s: s, clave: aleatorio(32), puerto: puertoLibre(puertoLlamadas), carpeta: carpeta}
	if p, err := strconv.Atoi(os.Getenv("ALO_LLAMADAS_PUERTO")); err == nil && p > 0 {
		l.puerto = p
	}
	destino, _ := url.Parse("http://127.0.0.1:" + strconv.Itoa(l.puerto))
	l.proxy = httputil.NewSingleHostReverseProxy(destino)
	orig := l.proxy.Director
	l.proxy.Director = func(r *http.Request) {
		orig(r)
		r.Header.Set("Authorization", "Bearer "+l.clave)
		q := r.URL.Query()
		q.Del("access_token") // el token de Aló! no viaja al programa
		r.URL.RawQuery = q.Encode()
		r.Header.Del("Cookie")
	}
	l.proxy.ErrorHandler = func(w http.ResponseWriter, r *http.Request, err error) {
		fallo(w, 503, "ALO_LLAMADAS", "Las llamadas de Aló! se están encendiendo: prueba en unos segundos")
	}
	l.vivo = &PuenteVivo{def: &DefPuente{ID: "llamadas", Nombre: "Llamadas", Programa: "alo-llamadas"}, carpeta: filepath.Join(carpeta, "llamadas"), estado: "apagado"}
	return l
}

/* encender (una vez) y vigilar: si se cae, se vuelve a encender */
func (l *Llamadas) activar() {
	l.mu.Lock()
	if l.activo {
		l.mu.Unlock()
		return
	}
	l.activo = true
	l.mu.Unlock()
	if l.s.carpetaCfg != "" {
		l.s.mu.Lock()
		if l.s.cfg.Puentes == nil {
			l.s.cfg.Puentes = map[string]bool{}
		}
		l.s.cfg.Puentes["llamadas"] = true
		cfg := l.s.cfg
		l.s.mu.Unlock()
		guardarConfig(l.s.carpetaCfg, cfg)
	}
	go l.cuidar()
}

func (l *Llamadas) cuidar() {
	g := l.s.gestor
	espera := 3 * time.Second
	for {
		prog, err := g.programa(l.vivo)
		if err != nil {
			g.poner(l.vivo, "falla", "No se pudo bajar el programa de llamadas: "+err.Error())
			anotarErrorEn("llamadas", "", "", VERSION, "no se pudo bajar alo-llamadas: "+err.Error())
			time.Sleep(time.Minute)
			continue
		}
		_ = os.MkdirAll(l.vivo.carpeta, 0o700)
		g.cerrarHuerfanos(l.vivo)
		cmd := exec.Command(prog, "-datos", l.vivo.carpeta, "-puerto", strconv.Itoa(l.puerto))
		cmd.Env = append(os.Environ(), "ALO_LLAMADAS_CLAVE="+l.clave) // la clave no va en la línea de comandos
		/* Telegram: la misma clave de la app (api_id/api_hash) que usa el puente de Telegram */
		l.s.mu.Lock()
		if l.s.cfg.Telegram.APIID != 0 && l.s.cfg.Telegram.APIHash != "" {
			cmd.Env = append(cmd.Env, "ALO_TELEGRAM_API_ID="+strconv.Itoa(l.s.cfg.Telegram.APIID), "ALO_TELEGRAM_API_HASH="+l.s.cfg.Telegram.APIHash)
		}
		l.s.mu.Unlock()
		cmd.Dir = l.vivo.carpeta
		prepararHijo(cmd)
		g.poner(l.vivo, "encendiendo", "")
		inicio := time.Now()
		if err := cmd.Start(); err != nil {
			g.poner(l.vivo, "falla", err.Error())
			time.Sleep(espera)
			continue
		}
		atarAlServidor(cmd)
		l.mu.Lock()
		l.vivo.cmd = cmd
		l.mu.Unlock()
		g.poner(l.vivo, "listo", "")
		err = cmd.Wait()
		g.poner(l.vivo, "apagado", "")
		if time.Since(inicio) < 30*time.Second {
			anotarErrorEn("llamadas", "", "", VERSION, "alo-llamadas se cerró al tiro: "+errTexto(err)+" · "+ultimasLineas(filepath.Join(l.vivo.carpeta, "llamadas.log"), 600))
			espera = min(espera*2, 2*time.Minute)
		} else {
			espera = 3 * time.Second
		}
		time.Sleep(espera)
	}
}

func errTexto(err error) string {
	if err == nil {
		return "sin error"
	}
	return err.Error()
}

func (l *Llamadas) apagar() {
	l.mu.Lock()
	cmd := l.vivo.cmd
	l.mu.Unlock()
	if cmd != nil {
		detenerHijo(cmd)
	}
}

func (l *Llamadas) rutas(m *http.ServeMux) {
	soloDueno := func(h http.HandlerFunc) http.HandlerFunc {
		return l.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
			l.s.mu.Lock()
			de := l.s.cfg.LlamadasDe
			l.s.mu.Unlock()
			/* el dueño (desde cualquier equipo con su cuenta: el PC o el celu) o quien las activó */
			if !l.s.esDueno(ses, r) && (de == "" || ses.Usuario != de || ses.Puente != "") {
				fallo(w, 403, "M_FORBIDDEN", "Las llamadas de WhatsApp en Aló! son del dueño del servidor (su WhatsApp)")
				return
			}
			h(w, r)
		})
	}
	/* el estado se pregunta cada 3 s: apagadas o encendiéndose contesta 200 (no 503), para no llenar de errores la consola */
	estado := func(ruta string) http.HandlerFunc {
		return soloDueno(func(w http.ResponseWriter, r *http.Request) {
			l.mu.Lock()
			activo := l.activo
			l.mu.Unlock()
			if !activo {
				responder(w, 200, map[string]any{"activo": false})
				return
			}
			r.URL.Path = ruta
			p := *l.proxy
			p.ErrorHandler = func(w http.ResponseWriter, r *http.Request, err error) {
				responder(w, 200, map[string]any{"activo": true, "encendiendo": true})
			}
			p.ServeHTTP(w, r)
		})
	}
	m.HandleFunc("GET /_alo/llamadas/estado", estado("/estado"))
	m.HandleFunc("POST /_alo/llamadas/activar", l.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if !l.s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Las llamadas las activa el dueño del servidor")
			return
		}
		l.s.mu.Lock()
		l.s.cfg.LlamadasDe = ses.Usuario
		cfg := l.s.cfg
		l.s.mu.Unlock()
		if l.s.carpetaCfg != "" {
			guardarConfig(l.s.carpetaCfg, cfg)
		}
		l.activar()
		responder(w, 200, map[string]any{"activo": true})
	}))
	m.HandleFunc("GET /_alo/llamadas/tg/estado", estado("/tg/estado"))
	for _, a := range []string{"llamar", "contestar", "colgar", "silencio", "desvincular", "prueba/entrante", "video/camara", "video/aceptar",
		"tg/llamar", "tg/contestar", "tg/colgar", "tg/clave", "tg/prueba/entrante"} {
		a := a
		m.HandleFunc("POST /_alo/llamadas/"+a, soloDueno(func(w http.ResponseWriter, r *http.Request) {
			r.URL.Path = "/" + a
			l.proxy.ServeHTTP(w, r)
		}))
	}
	/* el audio: un WebSocket (el token de Aló! viene en ?access_token=, como pide el navegador) */
	m.HandleFunc("GET /_alo/llamadas/audio", soloDueno(func(w http.ResponseWriter, r *http.Request) {
		r.URL.Path = "/audio"
		l.proxy.ServeHTTP(w, r)
	}))
	for _, ws := range []string{"video", "tg/audio", "tg/video"} {
		ws := ws
		m.HandleFunc("GET /_alo/llamadas/"+ws, soloDueno(func(w http.ResponseWriter, r *http.Request) {
			r.URL.Path = "/" + ws
			l.proxy.ServeHTTP(w, r)
		}))
	}
}

/* si el dueño ya las había activado, se encienden solas al partir el servidor */
func (l *Llamadas) arrancar(ctx context.Context) {
	l.s.mu.Lock()
	on := l.s.cfg.Puentes["llamadas"]
	l.s.mu.Unlock()
	if on {
		l.activar()
	}
}
