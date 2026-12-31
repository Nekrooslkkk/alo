// Servidor de Aló! · api.go — las rutas de la API (lo básico de Matrix que usa Aló!, y que entienden otras apps Matrix).
package main

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

const cv3 = "/_matrix/client/v3"

func (s *Servidor) rutas(web http.Handler) http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("GET /_matrix/client/versions", func(w http.ResponseWriter, r *http.Request) {
		responder(w, 200, map[string]any{"versions": []string{"v1.1", "v1.2", "v1.3", "v1.4", "v1.5", "v1.6", "v1.7", "v1.8", "v1.9", "v1.10", "v1.11"},
			"unstable_features": map[string]bool{"com.beeper.account_data_mute": true}, "cl.alo.servidor": VERSION})
	})
	m.HandleFunc("GET "+cv3+"/login", func(w http.ResponseWriter, r *http.Request) {
		responder(w, 200, map[string]any{"flows": []any{map[string]string{"type": "m.login.password"}}})
	})
	m.HandleFunc("POST "+cv3+"/login", s.entrar)
	m.HandleFunc("POST "+cv3+"/register", s.registrar)
	m.HandleFunc("GET "+cv3+"/register/available", s.disponible)
	m.HandleFunc("GET /_matrix/client/v1/register/m.login.registration_token/validity", func(w http.ResponseWriter, r *http.Request) {
		responder(w, 200, map[string]bool{"valid": s.invitacionValida(r.URL.Query().Get("token"))})
	})
	m.HandleFunc("GET "+cv3+"/account/whoami", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		responder(w, 200, map[string]any{"user_id": ses.Usuario, "device_id": ses.Dispositivo, "is_guest": false})
	}))
	m.HandleFunc("POST "+cv3+"/account/password", s.auth(s.cambiarClave))
	m.HandleFunc("POST "+cv3+"/logout", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		s.mu.Lock()
		s.guardar(&Registro{K: "fin_sesion", Tok: ses.Token})
		s.mu.Unlock()
		responder(w, 200, map[string]any{})
	}))
	m.HandleFunc("POST "+cv3+"/logout/all", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		s.mu.Lock()
		s.guardar(&Registro{K: "fin_todas", Usr: ses.Usuario})
		s.mu.Unlock()
		responder(w, 200, map[string]any{})
	}))
	m.HandleFunc("GET "+cv3+"/sync", s.auth(s.sincro))
	m.HandleFunc("POST "+cv3+"/createRoom", s.auth(s.crearSala))
	m.HandleFunc("POST "+cv3+"/join/{sala}", s.auth(s.unirse))
	m.HandleFunc("POST "+cv3+"/rooms/{sala}/join", s.auth(s.unirse))
	m.HandleFunc("POST "+cv3+"/rooms/{sala}/invite", s.auth(s.invitar))
	m.HandleFunc("POST "+cv3+"/rooms/{sala}/leave", s.auth(s.salir))
	m.HandleFunc("PUT "+cv3+"/rooms/{sala}/send/{tipo}/{txn}", s.auth(s.enviar))
	m.HandleFunc("PUT "+cv3+"/rooms/{sala}/state/{tipo}", s.auth(s.ponerEstado))
	m.HandleFunc("PUT "+cv3+"/rooms/{sala}/state/{tipo}/{clave...}", s.auth(s.ponerEstado))
	m.HandleFunc("GET "+cv3+"/rooms/{sala}/state", s.auth(s.verEstado))
	m.HandleFunc("GET "+cv3+"/rooms/{sala}/messages", s.auth(s.mensajes))
	m.HandleFunc("GET "+cv3+"/rooms/{sala}/joined_members", s.auth(s.miembros))
	m.HandleFunc("GET "+cv3+"/joined_rooms", s.auth(s.misSalas))
	m.HandleFunc("PUT "+cv3+"/rooms/{sala}/typing/{usuario}", s.auth(s.teclear))
	m.HandleFunc("POST "+cv3+"/rooms/{sala}/receipt/{tipo}/{evento}", s.auth(s.recibo))
	m.HandleFunc("POST "+cv3+"/rooms/{sala}/read_markers", s.auth(s.marcas))
	m.HandleFunc("GET "+cv3+"/user/{usuario}/account_data/{tipo}", s.auth(s.verDato))
	m.HandleFunc("PUT "+cv3+"/user/{usuario}/account_data/{tipo}", s.auth(s.ponerDato))
	m.HandleFunc("GET "+cv3+"/profile/{usuario}", s.perfil)
	m.HandleFunc("GET "+cv3+"/profile/{usuario}/{campo}", s.perfil)
	m.HandleFunc("PUT "+cv3+"/profile/{usuario}/{campo}", s.auth(s.ponerPerfil))
	m.HandleFunc("PUT "+cv3+"/presence/{usuario}/status", s.auth(s.ponerPresencia))
	m.HandleFunc("GET "+cv3+"/presence/{usuario}/status", s.auth(s.verPresencia))
	m.HandleFunc("PUT /_alo/historias/mias", s.auth(s.ponerHistorias))
	m.HandleFunc("POST "+cv3+"/user_directory/search", s.auth(s.buscar))
	m.HandleFunc("GET "+cv3+"/capabilities", func(w http.ResponseWriter, r *http.Request) {
		responder(w, 200, map[string]any{"capabilities": map[string]any{"m.change_password": map[string]bool{"enabled": true},
			"m.room_versions": map[string]any{"default": "10", "available": map[string]string{"10": "stable"}}}})
	})
	m.HandleFunc("GET "+cv3+"/pushrules/", s.auth(s.verReglas))
	m.HandleFunc("POST "+cv3+"/user/{usuario}/filter", func(w http.ResponseWriter, r *http.Request) {
		responder(w, 200, map[string]string{"filter_id": "0"})
	})
	m.HandleFunc("POST /_matrix/media/v3/upload", s.auth(s.subir))
	m.HandleFunc("GET /_matrix/client/v1/media/download/{srv}/{id}", s.auth(s.bajar))
	m.HandleFunc("GET /_matrix/client/v1/media/download/{srv}/{id}/{nombre}", s.auth(s.bajar))
	m.HandleFunc("GET /_matrix/client/v1/media/thumbnail/{srv}/{id}", s.auth(s.bajar))
	m.HandleFunc("GET /_matrix/media/v3/download/{srv}/{id}", s.bajarSinToken)
	m.HandleFunc("GET /_matrix/media/v3/thumbnail/{srv}/{id}", s.bajarSinToken)
	m.HandleFunc("GET /_matrix/client/v1/media/config", func(w http.ResponseWriter, r *http.Request) {
		responder(w, 200, map[string]int64{"m.upload.size": maxMedio})
	})
	m.HandleFunc("GET /_matrix/media/v3/config", func(w http.ResponseWriter, r *http.Request) {
		responder(w, 200, map[string]int64{"m.upload.size": maxMedio})
	})
	/* lo que piden los puentes (puentes.go) */
	m.HandleFunc("POST /_matrix/client/v1/appservice/{id}/ping", s.auth(s.pingPuente))
	m.HandleFunc("PUT "+cv3+"/rooms/{sala}/redact/{evento}/{txn}", s.auth(s.borrar))
	m.HandleFunc("POST "+cv3+"/rooms/{sala}/redact/{evento}", s.auth(s.borrar))
	m.HandleFunc("GET "+cv3+"/rooms/{sala}/event/{evento}", s.auth(s.verEvento))
	m.HandleFunc("GET "+cv3+"/rooms/{sala}/state/{tipo}/{clave...}", s.auth(s.verUnEstado))
	m.HandleFunc("GET "+cv3+"/rooms/{sala}/members", s.auth(s.verMiembros))
	m.HandleFunc("POST "+cv3+"/rooms/{sala}/kick", s.auth(s.echar("leave")))
	m.HandleFunc("POST "+cv3+"/rooms/{sala}/ban", s.auth(s.echar("ban")))
	m.HandleFunc("POST "+cv3+"/rooms/{sala}/unban", s.auth(s.echar("leave")))
	m.HandleFunc("GET "+cv3+"/user/{usuario}/rooms/{sala}/account_data/{tipo}", s.auth(s.datoDeSala))
	m.HandleFunc("PUT "+cv3+"/user/{usuario}/rooms/{sala}/account_data/{tipo}", s.auth(s.datoDeSala))
	m.HandleFunc("GET "+cv3+"/user/{usuario}/rooms/{sala}/tags", s.auth(s.etiquetas))
	m.HandleFunc("PUT "+cv3+"/user/{usuario}/rooms/{sala}/tags/{tag}", s.auth(s.etiquetas))
	m.HandleFunc("DELETE "+cv3+"/user/{usuario}/rooms/{sala}/tags/{tag}", s.auth(s.etiquetas))
	m.HandleFunc("PUT "+cv3+"/pushrules/global/{tipo}/{regla}", s.auth(s.reglaPush))
	m.HandleFunc("DELETE "+cv3+"/pushrules/global/{tipo}/{regla}", s.auth(s.reglaPush))
	m.HandleFunc("GET "+cv3+"/pushrules/global/{tipo}/{regla}", s.auth(s.reglaPush))
	m.HandleFunc("/_matrix/", func(w http.ResponseWriter, r *http.Request) {
		fallo(w, 404, "M_UNRECOGNIZED", "Esta parte de Matrix todavía no está en el servidor de Aló!")
	})
	m.HandleFunc("GET /_alo/estado", func(w http.ResponseWriter, r *http.Request) {
		s.mu.Lock()
		defer s.mu.Unlock()
		personas := 0
		for id := range s.usuarios {
			if !s.esFantasma(id) {
				personas++
			}
		}
		e := map[string]any{"version": VERSION, "nombre": s.cfg.Nombre, "personas": personas, "salas": len(s.salas),
			"pide_invitacion": s.cfg.Invitacion != "", "puentes": s.gestor != nil, "app": s.versionWeb(), "revision": s.revision, "id": s.cfg.ID}
		if desdeLaCasa(r) { // en el WiFi de la casa: «El Aló! de Vicente» (hacia internet no se dice de quién es)
			if u := s.usuarios[s.cfg.Dueno]; u != nil {
				e["de"] = u.Nombre
			}
		}
		responder(w, 200, e)
	})
	/* "Buscar actualizaciones ahora" (solo el dueño): el servidor revisa al tiro en vez de esperar la hora */
	m.HandleFunc("POST /_alo/actualizar", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if !s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Solo quien maneja el servidor puede buscar actualizaciones")
			return
		}
		s.pedirRevision()
		responder(w, 200, map[string]any{"pedido": true, "version": VERSION, "app": s.versionWeb()})
	}))
	/* el dueño del servidor ve el código de invitación y las direcciones (para invitar amigos desde la app) */
	m.HandleFunc("GET /_alo/invitacion", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		s.mu.Lock()
		dueno, codigo, afuera, puerto := s.cfg.Dueno, s.cfg.Invitacion, s.direccionAfuera(), s.cfg.Puerto
		s.mu.Unlock()
		_ = dueno
		if !s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Solo el dueño del servidor ve el código de invitación")
			return
		}
		dirs := []string{}
		for _, d := range direcciones() {
			dirs = append(dirs, "http://"+d[0]+":"+strconv.Itoa(puerto))
		}
		responder(w, 200, map[string]any{"codigo": codigo, "direccion_afuera": afuera, "direcciones": dirs})
	}))
	m.HandleFunc("POST /_alo/admin/clave", s.admin(s.adminClave))
	m.HandleFunc("POST /_alo/admin/invitacion", s.admin(s.adminInvitacion))
	s.rutasExtra(m)
	s.rutasEntrada(m)
	s.rutasCandado(m)
	s.rutasCopia(m)
	s.rutasTraer(m, func() { reiniciarEste() })
	s.rutasEnlace(m)
	s.rutasTunel(m)
	s.rutasPush(m)
	s.rutasDisco(m)
	s.rutasObservatorio(m)
	s.rutasBajador(m)
	s.rutasMicros(m)
	s.rutasInvitar(m)
	m.HandleFunc("GET /_alo/avisos", s.auth(s.avisos))
	m.HandleFunc("GET /_alo/mapa/{z}/{x}/{y}", s.auth(s.cuadritoMapa))
	if s.gestor != nil {
		s.gestor.rutas(m)
	}
	m.Handle("/", web)
	return conCors(m)
}

/* administración: solo desde este mismo PC y con la clave secreta de config.json (la leen los programas de este PC) */
func (s *Servidor) admin(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		clave := r.Header.Get("X-Alo-Admin")
		if !desdeEstePC(r) || s.cfg.Admin == "" || subtle.ConstantTimeCompare([]byte(clave), []byte(s.cfg.Admin)) != 1 {
			fallo(w, 403, "M_FORBIDDEN", "Solo se administra desde el PC del servidor")
			return
		}
		h(w, r)
	}
}

func (s *Servidor) adminClave(w http.ResponseWriter, r *http.Request) {
	var c struct{ Usuario, Clave, Candado string }
	if leerJSON(r, &c) != nil || len(c.Clave) < 6 {
		fallo(w, 400, "M_WEAK_PASSWORD", "La contraseña nueva necesita al menos 6 caracteres")
		return
	}
	s.mu.Lock()
	u := s.usuarioPorNombre(c.Usuario)
	s.mu.Unlock()
	if u == nil {
		fallo(w, 404, "M_NOT_FOUND", "No existe la cuenta "+c.Usuario)
		return
	}
	/* desde la ventana de Aló! hay que abrir el candado; el de rescate (Inicio ▸ Cambiar una contraseña) lo saca */
	rescate := r.Header.Get("X-Alo-Rescate") == "1"
	if !rescate && !s.abreCandado(w, u.ID, c.Candado) {
		return
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte(c.Clave), bcrypt.DefaultCost)
	s.mu.Lock()
	defer s.mu.Unlock()
	if rescate && s.candados[u.ID] != nil {
		s.guardar(&Registro{K: "candado", Usr: u.ID, Cand: &Candado{Puesto: ahoraMs()}})
	}
	s.guardar(&Registro{K: "clave", Usr: u.ID, Clave: string(hash)})
	log.Printf("contraseña nueva para %s (desde este PC)", u.ID)
	responder(w, 200, map[string]string{"usuario": u.ID})
}

func (s *Servidor) adminInvitacion(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.cfg.Invitacion = codigoInvitacion()
	if s.carpetaCfg != "" {
		guardarConfig(s.carpetaCfg, s.cfg)
	}
	log.Printf("código de invitación nuevo: %s", s.cfg.Invitacion)
	responder(w, 200, map[string]string{"codigo": s.cfg.Invitacion})
}

/* CORS: la app puede venir de GitHub Pages, del .exe o de la APK */
func conCors(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		c := w.Header()
		c.Set("Access-Control-Allow-Origin", "*")
		c.Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Set("Access-Control-Expose-Headers", "X-Alo-Bytes")
		c.Set("Access-Control-Allow-Headers", "X-Requested-With, Content-Type, Authorization, Date")
		if r.Header.Get("Access-Control-Request-Private-Network") == "true" {
			c.Set("Access-Control-Allow-Private-Network", "true")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(204)
			return
		}
		h.ServeHTTP(w, r)
	})
}

/* igual que responder, diciendo cuánto pesa antes de mandarlo: así la app muestra cuánto falta de verdad */
func responderPesado(w http.ResponseWriter, v any) {
	b, err := json.Marshal(v)
	if err != nil {
		fallo(w, 500, "M_UNKNOWN", "No se pudo armar la respuesta")
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Alo-Bytes", strconv.Itoa(len(b)))
	w.WriteHeader(200)
	_, _ = w.Write(b)
}

func responder(w http.ResponseWriter, codigo int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(codigo)
	_ = json.NewEncoder(w).Encode(v)
}

func fallo(w http.ResponseWriter, codigo int, errcode, msj string) {
	responder(w, codigo, map[string]string{"errcode": errcode, "error": msj})
}

func leerJSON(r *http.Request, v any) error {
	return json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(v)
}

type manejador func(http.ResponseWriter, *http.Request, *Sesion)

/*
¿el pedido viene de este mismo PC? (Aló! abierto en el computador del servidor, no por la red ni por Funnel:

	Funnel llega como 127.0.0.1 pero con el nombre público en Host y con X-Forwarded-For)
*/
func desdeEstePC(r *http.Request) bool {
	h, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		h = r.RemoteAddr
	}
	ip := net.ParseIP(h)
	if ip == nil || !ip.IsLoopback() || r.Header.Get("X-Forwarded-For") != "" || r.Header.Get("Forwarded") != "" {
		return false
	}
	host := r.Host
	if hh, _, err := net.SplitHostPort(host); err == nil {
		host = hh
	}
	return host == "localhost" || host == "127.0.0.1" || host == "::1"
}

/* el dueño: la primera cuenta, o quien usa Aló! desde el mismo PC del servidor (tener el PC = ser el dueño) */
func (s *Servidor) esDueno(ses *Sesion, r *http.Request) bool {
	if ses == nil || ses.Puente != "" {
		return false
	}
	s.mu.Lock()
	manda := ses.Usuario == s.cfg.Dueno || s.cfg.Duenos[ses.Usuario]
	s.mu.Unlock()
	return manda || desdeEstePC(r)
}

func (s *Servidor) auth(h manejador) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		tok := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		if tok == "" {
			tok = r.URL.Query().Get("access_token")
		}
		if tok == "" {
			fallo(w, 401, "M_MISSING_TOKEN", "Falta el token de acceso")
			return
		}
		s.mu.Lock()
		ses := s.sesiones[tok]
		if ses == nil {
			if a := s.porToken[tok]; a != nil {
				var cod, msj string
				if ses, cod, msj = s.sesionPuente(a, r); ses == nil {
					s.mu.Unlock()
					fallo(w, 403, cod, msj)
					return
				}
			}
		} else {
			s.vistoSesion[tok] = ahoraMs()
		}
		s.mu.Unlock()
		if ses == nil {
			responder(w, 401, map[string]any{"errcode": "M_UNKNOWN_TOKEN", "error": "La sesión no existe o se cerró", "soft_logout": false})
			return
		}
		h(w, r, ses)
	}
}

/* ---------------- cuentas ---------------- */

var reLocal = regexp.MustCompile(`^[a-z0-9._=\-]{2,32}$`)

/* "alo 7f3k 92qx", "ALO7F3K92QX" y "ALO-7F3K-92QX" valen igual: se comparan solo letras y números */
func normalizarCodigo(t string) string {
	var b strings.Builder
	for _, r := range strings.ToUpper(t) {
		if (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') {
			b.WriteRune(r)
		}
	}
	return b.String()
}

func (s *Servidor) invitacionValida(t string) bool {
	if s.cfg.Invitacion == "" {
		return true
	}
	return subtle.ConstantTimeCompare([]byte(normalizarCodigo(t)), []byte(normalizarCodigo(s.cfg.Invitacion))) == 1
}

func (s *Servidor) disponible(w http.ResponseWriter, r *http.Request) {
	n := strings.ToLower(r.URL.Query().Get("username"))
	if !reLocal.MatchString(n) {
		fallo(w, 400, "M_INVALID_USERNAME", "El nombre de usuario solo puede tener letras minúsculas, números, punto, guion y guion bajo (2 a 32).")
		return
	}
	s.mu.Lock()
	ocupado := s.usuarios[s.idDe(n)] != nil
	s.mu.Unlock()
	if ocupado {
		fallo(w, 400, "M_USER_IN_USE", "Ese nombre de usuario ya existe")
		return
	}
	responder(w, 200, map[string]bool{"available": true})
}

func (s *Servidor) registrar(w http.ResponseWriter, r *http.Request) {
	var c struct {
		Tipo     string `json:"type"`
		Usuario  string `json:"username"`
		Clave    string `json:"password"`
		Nombre   string `json:"initial_device_display_name"`
		SinLogin bool   `json:"inhibit_login"`
		Auth     struct {
			Tipo   string `json:"type"`
			Token  string `json:"token"`
			Sesion string `json:"session"`
		} `json:"auth"`
	}
	if r.URL.Query().Get("kind") == "guest" {
		fallo(w, 403, "M_FORBIDDEN", "Aló! no tiene cuentas de invitado")
		return
	}
	if leerJSON(r, &c) != nil {
		fallo(w, 400, "M_NOT_JSON", "El cuerpo no es JSON")
		return
	}
	if c.Tipo == "m.login.application_service" {
		s.registrarFantasma(w, r, c.Usuario)
		return
	}
	etapa := "m.login.dummy"
	if s.cfg.Invitacion != "" {
		etapa = "m.login.registration_token"
	}
	if c.Auth.Tipo == "" || c.Auth.Tipo != etapa || (etapa == "m.login.registration_token" && !s.invitacionValida(c.Auth.Token)) {
		cuerpo := map[string]any{"flows": []any{map[string]any{"stages": []string{etapa}}}, "params": map[string]any{}, "session": aleatorio(16)}
		if c.Auth.Tipo != "" {
			cuerpo["errcode"], cuerpo["error"] = "M_FORBIDDEN", "El código de invitación no es válido"
		}
		responder(w, 401, cuerpo)
		return
	}
	local := strings.ToLower(strings.TrimSpace(c.Usuario))
	if !reLocal.MatchString(local) {
		fallo(w, 400, "M_INVALID_USERNAME", "El nombre de usuario solo puede tener letras minúsculas, números, punto, guion y guion bajo (2 a 32).")
		return
	}
	if len(c.Clave) < 6 {
		fallo(w, 400, "M_WEAK_PASSWORD", "La contraseña necesita al menos 6 caracteres")
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(c.Clave), bcrypt.DefaultCost)
	if err != nil {
		fallo(w, 500, "M_UNKNOWN", "No se pudo guardar la contraseña")
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	id := s.idDe(local)
	if s.usuarios[id] != nil {
		fallo(w, 400, "M_USER_IN_USE", "Ese nombre de usuario ya existe")
		return
	}
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: id, Local: local, Clave: string(hash), Nombre: local, Creado: ahoraMs()}})
	s.guardar(&Registro{K: "presencia", Usr: id, Pres: &Presencia{Elegida: "online", Alo: "en_linea"}})
	log.Printf("cuenta nueva: %s", id)
	if s.cfg.Dueno == "" {
		s.cfg.Dueno = id
		if s.carpetaCfg != "" {
			guardarConfig(s.carpetaCfg, s.cfg)
		}
	}
	if c.SinLogin {
		responder(w, 200, map[string]any{"user_id": id, "home_server": s.cfg.Nombre})
		return
	}
	ses := s.nuevaSesion(id, c.Nombre)
	responder(w, 200, map[string]any{"user_id": id, "access_token": ses.Token, "device_id": ses.Dispositivo, "home_server": s.cfg.Nombre})
}

func (s *Servidor) nuevaSesion(id, nombre string) *Sesion {
	ses := &Sesion{Token: "alo_" + aleatorio(40), Usuario: id, Dispositivo: strings.ToUpper(aleatorio(10)), Nombre: nombre, Creado: ahoraMs()}
	s.guardar(&Registro{K: "sesion", S: ses})
	return ses
}

func ipDe(r *http.Request) string {
	h, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return h
}

func (s *Servidor) entrar(w http.ResponseWriter, r *http.Request) {
	var c struct {
		Tipo   string                      `json:"type"`
		User   string                      `json:"user"`
		Ident  struct{ Tipo, User string } `json:"identifier"`
		Clave  string                      `json:"password"`
		Nombre string                      `json:"initial_device_display_name"`
	}
	if leerJSON(r, &c) != nil {
		fallo(w, 400, "M_NOT_JSON", "El cuerpo no es JSON")
		return
	}
	if c.Tipo != "m.login.password" {
		fallo(w, 400, "M_UNKNOWN", "Solo se puede entrar con usuario y contraseña")
		return
	}
	quien := c.Ident.User
	if quien == "" {
		quien = c.User
	}
	llave := ipDe(r) + "|" + strings.ToLower(quien)
	s.mu.Lock()
	ahora := time.Now().Unix()
	recientes := []int64{}
	for _, t := range s.fallas[llave] {
		if ahora-t < 60 {
			recientes = append(recientes, t)
		}
	}
	s.fallas[llave] = recientes
	if len(recientes) >= 5 {
		s.mu.Unlock()
		responder(w, 429, map[string]any{"errcode": "M_LIMIT_EXCEEDED", "error": "Demasiados intentos. Espera un minuto.", "retry_after_ms": 60000})
		return
	}
	u := s.usuarioPorNombre(quien)
	var hash string
	if u != nil {
		hash = u.Clave
	}
	s.mu.Unlock()
	if u == nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(c.Clave)) != nil {
		s.mu.Lock()
		s.fallas[llave] = append(s.fallas[llave], ahora)
		s.mu.Unlock()
		fallo(w, 403, "M_FORBIDDEN", "Usuario o contraseña incorrectos")
		return
	}
	s.mu.Lock()
	ses := s.nuevaSesion(u.ID, c.Nombre)
	s.mu.Unlock()
	responder(w, 200, map[string]any{"user_id": u.ID, "access_token": ses.Token, "device_id": ses.Dispositivo, "home_server": s.cfg.Nombre})
}

func (s *Servidor) cambiarClave(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c struct {
		Nueva string `json:"new_password"`
		Auth  struct {
			Clave string `json:"password"`
		} `json:"auth"`
	}
	if leerJSON(r, &c) != nil || len(c.Nueva) < 6 {
		fallo(w, 400, "M_WEAK_PASSWORD", "La contraseña nueva necesita al menos 6 caracteres")
		return
	}
	s.mu.Lock()
	u := s.usuarios[ses.Usuario]
	s.mu.Unlock()
	if bcrypt.CompareHashAndPassword([]byte(u.Clave), []byte(c.Auth.Clave)) != nil {
		responder(w, 401, map[string]any{"flows": []any{map[string]any{"stages": []string{"m.login.password"}}}, "session": aleatorio(16), "errcode": "M_FORBIDDEN", "error": "La contraseña actual no es esa"})
		return
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte(c.Nueva), bcrypt.DefaultCost)
	s.mu.Lock()
	s.guardar(&Registro{K: "clave", Usr: u.ID, Clave: string(hash)})
	s.mu.Unlock()
	responder(w, 200, map[string]any{})
}

/* ---------------- salas ---------------- */

func (s *Servidor) crearSala(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c struct {
		Preset  string   `json:"preset"`
		Directo bool     `json:"is_direct"`
		Invitar []string `json:"invite"`
		Nombre  string   `json:"name"`
		Tema    string   `json:"topic"`
		Inicial []struct {
			Tipo      string          `json:"type"`
			Clave     string          `json:"state_key"`
			Contenido json.RawMessage `json:"content"`
		} `json:"initial_state"`
		Creacion map[string]any `json:"creation_content"`
		PL       map[string]any `json:"power_level_content_override"`
		Version  string         `json:"room_version"`
	}
	if leerJSON(r, &c) != nil {
		fallo(w, 400, "M_NOT_JSON", "El cuerpo no es JSON")
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, v := range c.Invitar {
		if s.usuarioPorNombre(v) == nil {
			if a := s.appservices[ses.Puente]; a != nil && a.esSuyo(s, v) {
				s.crearFantasma(v)
				continue
			}
			fallo(w, 404, "M_NOT_FOUND", "No existe la cuenta "+v+" en este servidor")
			return
		}
	}
	u := s.usuarios[ses.Usuario]
	id := "!" + aleatorio(18) + ":" + s.cfg.Nombre
	creacion := map[string]any{}
	for k, v := range c.Creacion {
		creacion[k] = v
	}
	creacion["creator"], creacion["room_version"] = u.ID, "10"
	ts := s.tsPedido(r, ses)
	s.eventoTS(id, u.ID, "m.room.create", ptr(""), creacion, "", "", ts)
	s.eventoTS(id, u.ID, "m.room.member", ptr(u.ID), map[string]any{"membership": "join", "displayname": u.Nombre}, "", "", ts)
	usuariosPL := map[string]any{u.ID: 100}
	if c.Preset == "trusted_private_chat" {
		for _, v := range c.Invitar {
			usuariosPL[s.usuarioPorNombre(v).ID] = 100
		}
	}
	pl := map[string]any{"users": usuariosPL, "users_default": 0, "events_default": 0,
		"state_default": 50, "ban": 50, "kick": 50, "redact": 50, "invite": 0}
	for k, v := range c.PL {
		if k == "users" {
			if m, ok := v.(map[string]any); ok {
				for x, n := range m {
					usuariosPL[x] = n
				}
			}
			continue
		}
		pl[k] = v
	}
	s.eventoTS(id, u.ID, "m.room.power_levels", ptr(""), pl, "", "", ts)
	regla := "invite"
	if c.Preset == "public_chat" {
		regla = "public"
	}
	s.evento(id, u.ID, "m.room.join_rules", ptr(""), map[string]any{"join_rule": regla}, "", "")
	s.evento(id, u.ID, "m.room.history_visibility", ptr(""), map[string]any{"history_visibility": "shared"}, "", "")
	if c.Nombre != "" {
		s.evento(id, u.ID, "m.room.name", ptr(""), map[string]any{"name": c.Nombre}, "", "")
	}
	if c.Tema != "" {
		s.evento(id, u.ID, "m.room.topic", ptr(""), map[string]any{"topic": c.Tema}, "", "")
	}
	for _, e := range c.Inicial {
		s.evento(id, u.ID, e.Tipo, ptr(e.Clave), e.Contenido, "", "")
	}
	for _, v := range c.Invitar {
		x := s.usuarioPorNombre(v)
		s.eventoTS(id, u.ID, "m.room.member", ptr(x.ID), map[string]any{"membership": "invite", "is_direct": c.Directo, "displayname": x.Nombre}, "", "", ts)
	}
	responder(w, 200, map[string]string{"room_id": id})
}

func (s *Servidor) salaDe(w http.ResponseWriter, r *http.Request) *Sala {
	sala := s.salas[r.PathValue("sala")]
	if sala == nil {
		fallo(w, 404, "M_NOT_FOUND", "No existe esa sala")
	}
	return sala
}

func (s *Servidor) unirse(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	u := s.usuarios[ses.Usuario]
	switch sala.Miembro[u.ID] {
	case "join":
	case "invite":
		s.evento(sala.ID, u.ID, "m.room.member", ptr(u.ID), map[string]any{"membership": "join", "displayname": u.Nombre}, "", "")
	default:
		if reglas := sala.contenidoEstado("m.room.join_rules", ""); reglas == nil || reglas["join_rule"] != "public" {
			fallo(w, 403, "M_FORBIDDEN", "Necesitas una invitación para entrar a esa sala")
			return
		}
		s.evento(sala.ID, u.ID, "m.room.member", ptr(u.ID), map[string]any{"membership": "join", "displayname": u.Nombre}, "", "")
	}
	responder(w, 200, map[string]string{"room_id": sala.ID})
}

func (s *Servidor) invitar(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c struct {
		Usuario string `json:"user_id"`
	}
	_ = leerJSON(r, &c)
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	if sala.Miembro[ses.Usuario] != "join" {
		fallo(w, 403, "M_FORBIDDEN", "No estás en esa sala")
		return
	}
	x := s.usuarioPorNombre(c.Usuario)
	if a := s.appservices[ses.Puente]; x == nil && a != nil && a.esSuyo(s, c.Usuario) {
		x = s.crearFantasma(c.Usuario)
	}
	if x == nil {
		fallo(w, 404, "M_NOT_FOUND", "No existe esa cuenta en este servidor")
		return
	}
	if m := sala.Miembro[x.ID]; m != "join" && m != "invite" {
		s.evento(sala.ID, ses.Usuario, "m.room.member", ptr(x.ID), map[string]any{"membership": "invite", "displayname": x.Nombre}, "", "")
	}
	responder(w, 200, map[string]any{})
}

func (s *Servidor) salir(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	if m := sala.Miembro[ses.Usuario]; m == "join" || m == "invite" {
		s.evento(sala.ID, ses.Usuario, "m.room.member", ptr(ses.Usuario), map[string]any{"membership": "leave"}, "", "")
	}
	responder(w, 200, map[string]any{})
}

func (s *Servidor) enviar(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var contenido json.RawMessage
	if leerJSON(r, &contenido) != nil || len(contenido) == 0 || contenido[0] != '{' {
		fallo(w, 400, "M_NOT_JSON", "El mensaje tiene que ser un objeto JSON")
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	if sala.Miembro[ses.Usuario] != "join" {
		fallo(w, 403, "M_FORBIDDEN", "No estás en esa sala")
		return
	}
	txn := r.PathValue("txn")
	if id, ok := s.txns[ses.Dispositivo+"|"+sala.ID+"|"+txn]; ok {
		responder(w, 200, map[string]string{"event_id": id}) // el mismo envío repetido: no se duplica
		return
	}
	e := s.eventoTS(sala.ID, ses.Usuario, r.PathValue("tipo"), nil, contenido, txn, ses.Dispositivo, s.tsPedido(r, ses))
	/* escribir en un chat es haberlo leído */
	s.guardar(&Registro{K: "recibo", Sala: sala.ID, Usr: ses.Usuario, R: &Recibo{Ev: e.ID, TS: e.TS, EvPos: e.Pos}})
	s.pararTeclas(sala.ID, ses.Usuario)
	responder(w, 200, map[string]string{"event_id": e.ID})
}

func (s *Servidor) ponerEstado(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var contenido json.RawMessage
	if leerJSON(r, &contenido) != nil || len(contenido) == 0 || contenido[0] != '{' {
		fallo(w, 400, "M_NOT_JSON", "El estado tiene que ser un objeto JSON")
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	tipo, clave := r.PathValue("tipo"), r.PathValue("clave")
	if !s.puedeEstado(sala, ses, tipo, clave, contenido) {
		fallo(w, 403, "M_FORBIDDEN", "No estás en esa sala")
		return
	}
	e := s.eventoTS(sala.ID, ses.Usuario, tipo, ptr(clave), contenido, "", "", s.tsPedido(r, ses))
	responder(w, 200, map[string]string{"event_id": e.ID})
}

/*
quién puede poner un estado: los que están en la sala; y cada uno su propia membresía

	(entrar con su nombre si lo invitaron, o salir), que es como entran los puentes
*/
func (s *Servidor) puedeEstado(sala *Sala, ses *Sesion, tipo, clave string, contenido json.RawMessage) bool {
	actual := sala.Miembro[ses.Usuario]
	if tipo != "m.room.member" || clave != ses.Usuario {
		return actual == "join"
	}
	var c struct {
		Membership string `json:"membership"`
	}
	_ = json.Unmarshal(contenido, &c)
	switch c.Membership {
	case "join":
		if actual == "join" || actual == "invite" {
			return true
		}
		reglas := sala.contenidoEstado("m.room.join_rules", "")
		return reglas != nil && reglas["join_rule"] == "public"
	case "leave":
		return actual == "join" || actual == "invite"
	}
	return false
}

func (s *Servidor) verEstado(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	if sala.Miembro[ses.Usuario] != "join" {
		fallo(w, 403, "M_FORBIDDEN", "No estás en esa sala")
		return
	}
	out := []any{}
	for _, e := range sala.Estado {
		out = append(out, s.paraCliente(e, ses))
	}
	responder(w, 200, out)
}

func (s *Servidor) mensajes(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	q := r.URL.Query()
	lim, _ := strconv.Atoi(q.Get("limit"))
	if lim <= 0 || lim > 100 {
		lim = 10
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	if sala.Miembro[ses.Usuario] != "join" {
		fallo(w, 403, "M_FORBIDDEN", "No estás en esa sala")
		return
	}
	desde := s.pos
	if f := q.Get("from"); f != "" {
		desde = leerDesde(f)
	}
	trozo := []any{}
	fin := int64(0)
	if q.Get("dir") == "f" {
		for _, e := range sala.despues(desde) {
			if len(trozo) >= lim {
				break
			}
			trozo = append(trozo, s.paraCliente(e, ses))
			fin = e.Pos
		}
	} else {
		for i := len(sala.Eventos) - 1; i >= 0 && len(trozo) < lim; i-- {
			if e := sala.Eventos[i]; e.Pos <= desde {
				trozo = append(trozo, s.paraCliente(e, ses))
				fin = e.Pos - 1
			}
		}
	}
	out := map[string]any{"chunk": trozo, "start": "p" + strconv.FormatInt(desde, 10)}
	if len(trozo) == lim {
		out["end"] = "p" + strconv.FormatInt(fin, 10)
	}
	responder(w, 200, out)
}

func (s *Servidor) miembros(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	out := map[string]any{}
	for v, m := range sala.Miembro {
		if m == "join" {
			u := s.usuarios[v]
			out[v] = map[string]string{"display_name": u.Nombre, "avatar_url": u.Avatar}
		}
	}
	responder(w, 200, map[string]any{"joined": out})
}

func (s *Servidor) misSalas(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []string{}
	for id, sala := range s.salas {
		if sala.Miembro[ses.Usuario] == "join" {
			out = append(out, id)
		}
	}
	responder(w, 200, map[string]any{"joined_rooms": out})
}

/* ---------------- escribiendo…, recibos ---------------- */

func (s *Servidor) teclear(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c struct {
		Escribe bool `json:"typing"`
		Espera  int  `json:"timeout"`
	}
	_ = leerJSON(r, &c)
	if r.PathValue("usuario") != ses.Usuario {
		fallo(w, 403, "M_FORBIDDEN", "Solo puedes avisar que escribes tú")
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	if c.Escribe {
		if c.Espera <= 0 || c.Espera > 30000 {
			c.Espera = 30000
		}
		if s.teclas[sala.ID] == nil {
			s.teclas[sala.ID] = map[string]int64{}
		}
		s.teclas[sala.ID][ses.Usuario] = ahoraMs() + int64(c.Espera)
		s.posTeclas[sala.ID] = s.avanzar()
	} else {
		s.pararTeclas(sala.ID, ses.Usuario)
	}
	responder(w, 200, map[string]any{})
}

func (s *Servidor) pararTeclas(sala, u string) {
	if _, ok := s.teclas[sala][u]; ok {
		delete(s.teclas[sala], u)
		s.posTeclas[sala] = s.avanzar()
	}
}

/* barrendero: borra los "escribiendo…" vencidos y apaga a los equipos que dejaron de dar señales */
func (s *Servidor) barrer() {
	for range time.Tick(time.Second) {
		s.mu.Lock()
		ahora := ahoraMs()
		for sala, m := range s.teclas {
			for u, vence := range m {
				if vence <= ahora {
					delete(m, u)
					s.posTeclas[sala] = s.avanzar()
				}
			}
		}
		for u, p := range s.presencia {
			if p.Ahora != "offline" && ahora-s.visto[u] > 75000 {
				p.Ahora = "offline"
				p.Pos = s.avanzar()
			}
		}
		s.mu.Unlock()
	}
}

func (s *Servidor) recibo(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var extra map[string]any
	_ = leerJSON(r, &extra)
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	s.marcarLeido(sala, ses.Usuario, r.PathValue("evento"), extraPuente(extra))
	responder(w, 200, map[string]any{})
}

func (s *Servidor) marcas(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c map[string]any
	_ = leerJSON(r, &c)
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	if ev, _ := c["m.read"].(string); ev != "" {
		extra, _ := c["com.beeper.read.extra"].(map[string]any)
		s.marcarLeido(sala, ses.Usuario, ev, extraPuente(extra))
	}
	responder(w, 200, map[string]any{})
}

/* de lo que adjunta un puente a una lectura, se guarda solo su marca de origen (y la hora si la trae) */
func extraPuente(m map[string]any) json.RawMessage {
	out := map[string]any{}
	for k, v := range m {
		if k == "fi.mau.double_puppet_source" || k == "ts" {
			out[k] = v
		}
	}
	if len(out) == 0 {
		return nil
	}
	b, _ := json.Marshal(out)
	return b
}

func (s *Servidor) marcarLeido(sala *Sala, u, ev string, extra json.RawMessage) {
	var evento *Evento
	for i := len(sala.Eventos) - 1; i >= 0; i-- {
		if sala.Eventos[i].ID == ev {
			evento = sala.Eventos[i]
			break
		}
	}
	if evento == nil {
		return
	}
	if r := s.recibos[sala.ID][u]; r != nil && r.EvPos >= evento.Pos {
		return
	}
	ts := ahoraMs()
	var conHora struct {
		TS int64 `json:"ts"`
	}
	if json.Unmarshal(extra, &conHora) == nil && conHora.TS > 0 {
		ts = conHora.TS
	}
	s.guardar(&Registro{K: "recibo", Sala: sala.ID, Usr: u, R: &Recibo{Ev: evento.ID, TS: ts, EvPos: evento.Pos, Extra: extra}})
}

/* ---------------- datos de la cuenta, perfil, presencia, búsqueda ---------------- */

func (s *Servidor) verDato(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if d := s.datos[ses.Usuario][r.PathValue("tipo")]; d != nil && r.PathValue("usuario") == ses.Usuario {
		w.Header().Set("Content-Type", "application/json")
		w.Write(d.C)
		return
	}
	fallo(w, 404, "M_NOT_FOUND", "No hay datos de ese tipo")
}

func (s *Servidor) ponerDato(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c json.RawMessage
	if r.PathValue("usuario") != ses.Usuario || leerJSON(r, &c) != nil || len(c) == 0 || c[0] != '{' {
		fallo(w, 400, "M_BAD_JSON", "Datos inválidos")
		return
	}
	s.mu.Lock()
	s.guardar(&Registro{K: "dato", Usr: ses.Usuario, Tipo: r.PathValue("tipo"), Dato: c})
	s.mu.Unlock()
	responder(w, 200, map[string]any{})
}

func (s *Servidor) perfil(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	u := s.usuarioPorNombre(r.PathValue("usuario"))
	if u == nil {
		fallo(w, 404, "M_NOT_FOUND", "No existe esa cuenta")
		return
	}
	todo := map[string]any{"displayname": u.Nombre}
	if u.Avatar != "" {
		todo["avatar_url"] = u.Avatar
	}
	if c := r.PathValue("campo"); c != "" {
		responder(w, 200, map[string]any{c: todo[c]})
		return
	}
	responder(w, 200, todo)
}

func (s *Servidor) ponerPerfil(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	campo := r.PathValue("campo")
	if r.PathValue("usuario") != ses.Usuario || (campo != "displayname" && campo != "avatar_url") {
		fallo(w, 403, "M_FORBIDDEN", "Solo puedes cambiar tu propio nombre o imagen")
		return
	}
	var c map[string]string
	if leerJSON(r, &c) != nil {
		fallo(w, 400, "M_NOT_JSON", "El cuerpo no es JSON")
		return
	}
	valor := strings.TrimSpace(c[campo])
	if len([]rune(valor)) > 64 {
		valor = string([]rune(valor)[:64])
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.guardar(&Registro{K: "perfil", Usr: ses.Usuario, Tipo: campo, Clave: valor})
	u := s.usuarios[ses.Usuario]
	/* como en Matrix: el nombre nuevo se avisa en cada sala */
	for _, sala := range s.salas {
		if sala.Miembro[u.ID] == "join" {
			cont := map[string]any{"membership": "join", "displayname": u.Nombre}
			if u.Avatar != "" {
				cont["avatar_url"] = u.Avatar
			}
			s.evento(sala.ID, u.ID, "m.room.member", ptr(u.ID), cont, "", "")
		}
	}
	responder(w, 200, map[string]any{})
}

func (s *Servidor) ponerPresencia(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c struct {
		Presencia string `json:"presence"`
		Mensaje   string `json:"status_msg"`
		Alo       string `json:"cl.alo.estado"`
		Emoji     string `json:"cl.alo.emoji"`
		Fondo     string `json:"cl.alo.fondo"`
	}
	if r.PathValue("usuario") != ses.Usuario || leerJSON(r, &c) != nil {
		fallo(w, 403, "M_FORBIDDEN", "Solo puedes cambiar tu propio estado")
		return
	}
	if c.Presencia != "online" && c.Presencia != "unavailable" && c.Presencia != "offline" {
		fallo(w, 400, "M_INVALID_PARAM", "presence tiene que ser online, unavailable u offline")
		return
	}
	s.mu.Lock()
	recortar := func(t string, n int) string {
		if r := []rune(t); len(r) > n {
			return string(r[:n])
		}
		return t
	}
	var hist json.RawMessage
	if p := s.presencia[ses.Usuario]; p != nil {
		hist = p.Hist
	}
	s.guardar(&Registro{K: "presencia", Usr: ses.Usuario, Pres: &Presencia{Elegida: c.Presencia, Mensaje: recortar(c.Mensaje, 140),
		Alo: recortar(c.Alo, 20), Emoji: recortar(c.Emoji, 8), Fondo: recortar(c.Fondo, 4), Hist: hist}})
	s.presencia[ses.Usuario].Activo = ahoraMs()
	s.visto[ses.Usuario] = ahoraMs()
	s.mu.Unlock()
	responder(w, 200, map[string]any{})
}

/*
PUT /_alo/historias/mias {historias:[{id,t,mxc,texto,fondo,emoji}]}: tus estados de Aló!. Viajan con tu presencia, así que los ven

	solo las personas con las que tienes un chat, y se borran solos a las 24 horas
*/
func (s *Servidor) ponerHistorias(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	type hist struct {
		ID    string `json:"id"`
		T     int64  `json:"t"`
		Mxc   string `json:"mxc,omitempty"`
		Texto string `json:"texto,omitempty"`
		Fondo string `json:"fondo,omitempty"`
		Emoji string `json:"emoji,omitempty"`
	}
	var c struct{ Historias []hist }
	if leerJSON(r, &c) != nil || len(c.Historias) > 30 {
		fallo(w, 400, "M_BAD_JSON", "Esos estados no se entienden")
		return
	}
	l := []hist{}
	for _, h := range c.Historias {
		if h.ID == "" || len(h.ID) > 80 || len([]rune(h.Texto)) > 300 || len(h.Fondo) > 4 || len([]rune(h.Emoji)) > 12 || (h.Mxc != "" && !strings.HasPrefix(h.Mxc, "mxc://")) || len(h.Mxc) > 200 {
			fallo(w, 400, "M_INVALID_PARAM", "Uno de los estados viene malo")
			return
		}
		if h.T > ahoraMs()-24*3600*1000 && h.T < ahoraMs()+600000 {
			l = append(l, h)
		}
	}
	b, _ := json.Marshal(l)
	s.mu.Lock()
	p := Presencia{Elegida: "online", Alo: "en_linea"}
	if v := s.presencia[ses.Usuario]; v != nil {
		p = Presencia{Elegida: v.Elegida, Mensaje: v.Mensaje, Alo: v.Alo, Emoji: v.Emoji, Fondo: v.Fondo}
	}
	p.Hist = b
	s.guardar(&Registro{K: "presencia", Usr: ses.Usuario, Pres: &p})
	s.presencia[ses.Usuario].Activo = ahoraMs()
	s.visto[ses.Usuario] = ahoraMs()
	s.mu.Unlock()
	responder(w, 200, map[string]any{})
}

func (s *Servidor) verPresencia(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	u := s.usuarioPorNombre(r.PathValue("usuario"))
	if u == nil || s.presencia[u.ID] == nil {
		responder(w, 200, map[string]any{"presence": "offline"})
		return
	}
	p := s.presencia[u.ID]
	responder(w, 200, map[string]any{"presence": p.Ahora, "status_msg": p.Mensaje, "last_active_ago": ahoraMs() - p.Activo,
		"cl.alo.estado": p.Alo, "cl.alo.emoji": p.Emoji, "cl.alo.fondo": p.Fondo})
}

func sinTildes(t string) string {
	r := strings.NewReplacer("á", "a", "é", "e", "í", "i", "ó", "o", "ú", "u", "ü", "u", "ñ", "n", "Á", "a", "É", "e", "Í", "i", "Ó", "o", "Ú", "u", "Ñ", "n")
	return strings.ToLower(r.Replace(t))
}

func (s *Servidor) buscar(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c struct {
		Termino string `json:"search_term"`
		Limite  int    `json:"limit"`
	}
	_ = leerJSON(r, &c)
	if c.Limite <= 0 || c.Limite > 50 {
		c.Limite = 10
	}
	t := sinTildes(strings.TrimPrefix(strings.TrimSpace(c.Termino), "@"))
	if s.enlace != nil {
		s.enlace.buscar(t, c.Limite) // la gente del otro servidor queda conocida y sale en la búsqueda de siempre
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	res := []any{}
	for _, u := range s.usuarios {
		if u.ID == ses.Usuario || s.esFantasma(u.ID) || (t != "" && !strings.Contains(sinTildes(u.Local), t) && !strings.Contains(sinTildes(u.Nombre), t)) {
			continue
		}
		x := map[string]any{"user_id": u.ID, "display_name": u.Nombre}
		if u.Avatar != "" {
			x["avatar_url"] = u.Avatar
		}
		res = append(res, x)
	}
	limitado := len(res) > c.Limite
	if limitado {
		res = res[:c.Limite]
	}
	responder(w, 200, map[string]any{"results": res, "limited": limitado})
}

/* ---------------- fotos y archivos ---------------- */

const maxMedio = 100 << 20

var reMedio = regexp.MustCompile(`^[A-Za-z0-9]{8,64}$`)

func (s *Servidor) subir(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	r.Body = http.MaxBytesReader(w, r.Body, maxMedio)
	id := aleatorio(24)
	tipo := r.Header.Get("Content-Type")
	if tipo == "" {
		tipo = "application/octet-stream"
	}
	base := filepath.Join(s.carpeta, "medios", id)
	f, err := os.OpenFile(base, os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0o600)
	if err != nil {
		fallo(w, 500, "M_UNKNOWN", "No se pudo guardar el archivo")
		return
	}
	h := sha256.New()
	tam, err := io.Copy(io.MultiWriter(f, h), r.Body)
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		os.Remove(base)
		var grande *http.MaxBytesError
		if errors.As(err, &grande) {
			fallo(w, 413, "M_TOO_LARGE", "El archivo pesa más de 100 MB")
		} else {
			fallo(w, 500, "M_UNKNOWN", "No se pudo guardar el archivo")
		}
		return
	}
	meta, _ := json.Marshal(map[string]any{"tipo": tipo, "nombre": r.URL.Query().Get("filename"), "de": ses.Usuario})
	_ = os.WriteFile(base+".json", meta, 0o600)
	s.unaVez(base, h.Sum(nil), tam) // si ese mismo archivo ya estaba, no ocupa de nuevo
	responder(w, 200, map[string]string{"content_uri": "mxc://" + s.cfg.Nombre + "/" + id})
}

func (s *Servidor) bajar(w http.ResponseWriter, r *http.Request, ses *Sesion) { s.bajarSinToken(w, r) }

func (s *Servidor) bajarSinToken(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !reMedio.MatchString(id) {
		fallo(w, 404, "M_NOT_FOUND", "No existe ese archivo")
		return
	}
	base := filepath.Join(s.carpeta, "medios", id)
	var meta struct {
		Tipo string `json:"tipo"`
	}
	if b, err := os.ReadFile(base + ".json"); err == nil {
		_ = json.Unmarshal(b, &meta)
	}
	if meta.Tipo != "" {
		w.Header().Set("Content-Type", meta.Tipo)
	}
	w.Header().Set("Cache-Control", "private, max-age=86400")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Content-Security-Policy", "sandbox")
	if _, err := os.Stat(base); err != nil && s.enlace != nil && s.enlace.traerMedio(id) == nil { // quedó en el PC
		if b, err := os.ReadFile(base + ".json"); err == nil && json.Unmarshal(b, &meta) == nil {
			w.Header().Set("Content-Type", meta.Tipo)
		}
	}
	http.ServeFile(w, r, base)
}
