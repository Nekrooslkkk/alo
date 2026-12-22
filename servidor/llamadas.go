package main

// Llamadas dentro de Aló!.
//   - WhatsApp (0.8.1): van en el mismo puente, con la sesión de cada persona (scripts/puentes-alo/llamadas). Aquí solo se
//     pasan las órdenes, el audio y el video (WebSocket).
//   - Telegram: el servidor enciende «alo-llamadas» (llamadas/ en el repo) cuando se activan, y lo vigila.

import (
	"bytes"
	"context"
	"io"
	"net/http"
	"net/http/httputil"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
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

/*
las de WhatsApp van en el puente, con la sesión de cada persona (0.8.1): cada una llama con SU WhatsApp y no hay nada que

	activar. La red de prueba tiene el mismo código en modo de mentira
*/
func (l *Llamadas) alPuente(que string) http.HandlerFunc {
	id := "whatsapp"
	if os.Getenv("ALO_LLAMADAS_PRUEBA") == "1" {
		id = "prueba"
	}
	return l.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if ses.Puente != "" || l.s.esFantasma(ses.Usuario) {
			fallo(w, 403, "M_FORBIDDEN", "Solo personas")
			return
		}
		g := l.s.gestor
		g.mu.Lock()
		p := g.vivos[id]
		listo, puerto, secreto := p != nil && p.estado == "listo", 0, ""
		if p != nil {
			puerto, secreto = p.puerto, p.tok.Secreto
		}
		g.mu.Unlock()
		apagadas := func(w http.ResponseWriter) { responder(w, 200, map[string]any{"activo": false}) }
		if !listo {
			if que == "estado" {
				apagadas(w)
			} else {
				fallo(w, 503, "ALO_LLAMADAS", "WhatsApp se está encendiendo: prueba en unos segundos")
			}
			return
		}
		q := url.Values{"user_id": {ses.Usuario}}
		for _, k := range []string{"v", "espera"} {
			if x := r.URL.Query().Get(k); x != "" {
				q.Set(k, x)
			}
		}
		px := &httputil.ReverseProxy{
			Rewrite: func(pr *httputil.ProxyRequest) {
				pr.Out.URL.Scheme, pr.Out.URL.Host = "http", "127.0.0.1:"+strconv.Itoa(puerto)
				pr.Out.URL.Path, pr.Out.URL.RawPath, pr.Out.URL.RawQuery = "/_matrix/provision/v3/alo/llamadas-"+que, "", q.Encode()
				pr.Out.Host = pr.Out.URL.Host
				pr.Out.Header.Set("Authorization", "Bearer "+secreto) // el token de Aló! no viaja al puente
				pr.Out.Header.Del("Cookie")
				pr.Out.Header.Del("Origin")
			},
			ModifyResponse: func(resp *http.Response) error {
				for k := range resp.Header { // los permisos entre sitios los pone el servidor de Aló!, no el puente
					if strings.HasPrefix(k, "Access-Control-") {
						resp.Header.Del(k)
					}
				}
				return nil
			},
			ErrorHandler: func(w http.ResponseWriter, r *http.Request, err error) {
				if r.Context().Err() != nil {
					return
				}
				if que == "estado" {
					apagadas(w)
				} else {
					fallo(w, 503, "ALO_LLAMADAS", "WhatsApp no contestó: prueba en unos segundos")
				}
			},
		}
		if que == "estado" { // sin WhatsApp conectado el puente contesta un error: para la app es solo «no hay llamadas»
			px.ModifyResponse = func(resp *http.Response) error {
				if resp.StatusCode != 200 {
					resp.Body.Close()
					b := []byte(`{"activo":false}`)
					resp.StatusCode, resp.Status, resp.Body, resp.ContentLength = 200, "200 OK", io.NopCloser(bytes.NewReader(b)), int64(len(b))
					resp.Header = http.Header{"Content-Type": {"application/json"}, "Content-Length": {strconv.Itoa(len(b))}}
				}
				for k := range resp.Header {
					if strings.HasPrefix(k, "Access-Control-") {
						resp.Header.Del(k)
					}
				}
				return nil
			}
		}
		px.ServeHTTP(w, r)
	})
}

func (l *Llamadas) rutas(m *http.ServeMux) {
	for _, que := range []string{"estado", "audio", "video"} {
		m.HandleFunc("GET /_alo/llamadas/"+que, l.alPuente(que))
	}
	for _, que := range []string{"llamar", "contestar", "colgar", "silencio", "video/camara", "video/aceptar", "prueba/entrante"} {
		m.HandleFunc("POST /_alo/llamadas/"+que, l.alPuente(strings.ReplaceAll(que, "/", "-")))
	}

	/* Telegram: su propio programa (alo-llamadas), con una sesión de Telegram aparte. Solo del dueño (es SU Telegram) */
	soloDueno := func(h http.HandlerFunc) http.HandlerFunc {
		return l.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
			l.s.mu.Lock()
			de := l.s.cfg.LlamadasDe
			l.s.mu.Unlock()
			if !l.s.esDueno(ses, r) && (de == "" || ses.Usuario != de || ses.Puente != "") {
				fallo(w, 403, "M_FORBIDDEN", "Las llamadas de Telegram se activan desde el PC del servidor")
				return
			}
			h(w, r)
		})
	}
	/* el estado se pregunta seguido: apagadas o encendiéndose contesta 200 (no 503), para no llenar de errores la consola */
	m.HandleFunc("GET /_alo/llamadas/tg/estado", soloDueno(func(w http.ResponseWriter, r *http.Request) {
		l.mu.Lock()
		activo := l.activo
		l.mu.Unlock()
		if !activo {
			responder(w, 200, map[string]any{"activo": false})
			return
		}
		r.URL.Path = "/tg/estado"
		p := *l.proxy
		p.ErrorHandler = func(w http.ResponseWriter, r *http.Request, err error) {
			responder(w, 200, map[string]any{"activo": true, "encendiendo": true})
		}
		p.ServeHTTP(w, r)
	}))
	m.HandleFunc("POST /_alo/llamadas/activar", l.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if !l.s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Las llamadas de Telegram se activan desde el PC del servidor")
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
	for _, a := range []string{"POST tg/llamar", "POST tg/contestar", "POST tg/colgar", "POST tg/clave", "POST tg/prueba/entrante", "GET tg/audio", "GET tg/video"} {
		metodo, ruta, _ := strings.Cut(a, " ")
		m.HandleFunc(metodo+" /_alo/llamadas/"+ruta, soloDueno(func(w http.ResponseWriter, r *http.Request) {
			r.URL.Path = "/" + ruta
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
