// Servidor de Aló! · entrada.go — entrar sin escribir direcciones ni contraseñas (0.7.7).
//
//   - En el PC del servidor: Aló!.exe entra con la clave de administración de config.json (solo la leen los programas de
//     este PC; una página web no puede: es un encabezado que CORS no deja pasar). Tener el PC ya era ser el dueño.
//   - En el celu: la app encuentra el servidor en el WiFi, pide entrar y sale un número. En el PC aparece «¿Dejas entrar a
//     este equipo?» con el mismo número: un clic y listo. Solo desde la red de la casa, dura 2 minutos y sirve una vez.
package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"log"
	"net"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"golang.org/x/crypto/bcrypt"
)

type pedidoEntrada struct {
	id, numero, equipo, ip string
	vence                  time.Time
	respondido, si         bool
	usuario                string
}

var reNoLocal = regexp.MustCompile(`[^a-z0-9]`)

const duraPedido = 2 * time.Minute

var (
	pedidosMu sync.Mutex
	pedidos   = map[string]*pedidoEntrada{}
	pidieron  = map[string][]time.Time{} // por IP: para que nadie llene el PC de preguntas
)

/* ¿viene de la red de la casa (o de este PC)? Lo que entra por Funnel llega como 127.0.0.1 pero reenviado: no cuenta */
func desdeLaCasa(r *http.Request) bool {
	if r.Header.Get("X-Forwarded-For") != "" || r.Header.Get("Forwarded") != "" {
		return false
	}
	ip := net.ParseIP(ipDe(r))
	return ip != nil && (ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast())
}

func barrerPedidos() {
	ahora := time.Now()
	for k, p := range pedidos {
		if ahora.After(p.vence) {
			delete(pedidos, k)
		}
	}
	for ip, l := range pidieron {
		for len(l) > 0 && ahora.Sub(l[0]) > 10*time.Minute {
			l = l[1:]
		}
		if len(l) == 0 {
			delete(pidieron, ip)
		} else {
			pidieron[ip] = l
		}
	}
}

func (s *Servidor) direccionesPropias() []string {
	s.mu.Lock()
	puerto, afuera := s.cfg.Puerto, s.direccionAfuera()
	s.mu.Unlock()
	l := []string{}
	for _, d := range direcciones() {
		l = append(l, "http://"+d[0]+":"+strconv.Itoa(puerto))
	}
	if afuera != "" {
		l = append(l, afuera)
	}
	return l
}

func (s *Servidor) rutasEntrada(m *http.ServeMux) {
	/* el equipo nuevo pide entrar */
	m.HandleFunc("POST /_alo/entrar/pedir", func(w http.ResponseWriter, r *http.Request) {
		var c struct {
			Equipo string `json:"equipo"`
		}
		_ = leerJSON(r, &c)
		if !desdeLaCasa(r) {
			fallo(w, 403, "M_FORBIDDEN", "Esto funciona solo en el mismo WiFi que el PC: desde afuera usa el código de 6 números")
			return
		}
		ip := ipDe(r)
		pedidosMu.Lock()
		defer pedidosMu.Unlock()
		barrerPedidos()
		if len(pidieron[ip]) >= 8 || len(pedidos) >= 5 {
			fallo(w, 429, "M_LIMIT_EXCEEDED", "Demasiados intentos: espera unos minutos")
			return
		}
		for k, p := range pedidos { // uno vivo por equipo
			if p.ip == ip {
				delete(pedidos, k)
			}
		}
		equipo := limitar(strings.TrimSpace(c.Equipo), 60)
		if equipo == "" {
			equipo = "Un equipo"
		}
		p := &pedidoEntrada{id: aleatorio(40), numero: fmt.Sprintf("%02d", 10+aleatorioN(90)), equipo: equipo, ip: ip, vence: time.Now().Add(duraPedido)}
		pedidos[p.id] = p
		pidieron[ip] = append(pidieron[ip], time.Now())
		log.Printf("un equipo pide entrar: %s (%s)", equipo, ip)
		responder(w, 200, map[string]any{"id": p.id, "numero": p.numero, "segundos": int(duraPedido.Seconds())})
	})
	/* …y pregunta si ya le dijeron que sí */
	m.HandleFunc("POST /_alo/entrar/esperar", func(w http.ResponseWriter, r *http.Request) {
		var c struct {
			ID string `json:"id"`
		}
		_ = leerJSON(r, &c)
		pedidosMu.Lock()
		barrerPedidos()
		p := pedidos[c.ID]
		if p == nil || !p.respondido {
			pedidosMu.Unlock()
			responder(w, 200, map[string]any{"estado": map[bool]string{true: "vencido", false: "esperando"}[p == nil]})
			return
		}
		delete(pedidos, c.ID) // sirve una sola vez
		pedidosMu.Unlock()
		if !p.si {
			responder(w, 200, map[string]any{"estado": "no"})
			return
		}
		s.mu.Lock()
		ses := s.nuevaSesion(p.usuario, p.equipo)
		s.mu.Unlock()
		log.Printf("entró %s a la cuenta %s (lo dejaron entrar desde el PC)", p.equipo, p.usuario)
		responder(w, 200, map[string]any{"estado": "si", "user_id": ses.Usuario, "access_token": ses.Token, "device_id": ses.Dispositivo, "home_server": s.cfg.Nombre, "direcciones": s.direccionesPropias()})
	})
	/* en el PC del dueño: quién está pidiendo entrar, y la respuesta */
	m.HandleFunc("GET /_alo/entrar/pedidos", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		l := []map[string]any{}
		if s.esDueno(ses, r) {
			pedidosMu.Lock()
			barrerPedidos()
			for _, p := range pedidos {
				if !p.respondido {
					l = append(l, map[string]any{"id": p.id[:12], "numero": p.numero, "equipo": p.equipo, "segundos": int(time.Until(p.vence).Seconds())})
				}
			}
			pedidosMu.Unlock()
		}
		responder(w, 200, map[string]any{"pedidos": l})
	}))
	m.HandleFunc("POST /_alo/entrar/responder", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct {
			ID      string `json:"id"`
			Si      bool   `json:"si"`
			Candado string `json:"candado"`
		}
		if leerJSON(r, &c) != nil || len(c.ID) != 12 || !s.esDueno(ses, r) || s.esFantasma(ses.Usuario) {
			fallo(w, 403, "M_FORBIDDEN", "Solo quien maneja el servidor deja entrar equipos")
			return
		}
		if c.Si && !s.abreCandado(w, ses.Usuario, c.Candado) {
			return // que no cualquiera que pase por tu PC pueda meter su celu en tu cuenta
		}
		pedidosMu.Lock()
		defer pedidosMu.Unlock()
		barrerPedidos()
		for k, p := range pedidos {
			if strings.HasPrefix(k, c.ID) && !p.respondido {
				p.respondido, p.si, p.usuario = true, c.Si, ses.Usuario
				p.vence = time.Now().Add(time.Minute)
				responder(w, 200, map[string]any{"listo": true})
				return
			}
		}
		fallo(w, 404, "M_NOT_FOUND", "Ese pedido ya venció: que lo intente de nuevo")
	}))
	/* por dónde se llega a este servidor (la app las guarda y cambia sola si una deja de servir) */
	m.HandleFunc("GET /_alo/direcciones", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		responder(w, 200, map[string]any{"id": s.cfg.ID, "direcciones": s.direccionesPropias()})
	}))
	/* «demuéstrame que eres mi servidor»: firma un número al azar con la clave de la sesión, sin decirla (matrix.js ▸ esElMio) */
	m.HandleFunc("POST /_alo/soy-yo", func(w http.ResponseWriter, r *http.Request) {
		var c struct{ Dispositivo, Reto string }
		if leerJSON(r, &c) != nil || c.Dispositivo == "" || len(c.Reto) < 32 || len(c.Reto) > 128 {
			fallo(w, 400, "M_BAD_JSON", "Falta el reto")
			return
		}
		s.mu.Lock()
		token := ""
		for t, x := range s.sesiones {
			if x.Dispositivo == c.Dispositivo {
				token = t
				break
			}
		}
		s.mu.Unlock()
		if token == "" {
			fallo(w, 404, "M_NOT_FOUND", "No conozco ese equipo")
			return
		}
		h := hmac.New(sha256.New, []byte(token))
		h.Write([]byte("alo:" + c.Reto))
		responder(w, 200, map[string]string{"firma": hex.EncodeToString(h.Sum(nil))})
	})
	/* desde este mismo PC, sin contraseña: qué cuentas hay y entrar a una */
	m.HandleFunc("POST /_alo/admin/cuentas", s.admin(func(w http.ResponseWriter, r *http.Request) {
		s.mu.Lock()
		defer s.mu.Unlock()
		ultimo := map[string]int64{}
		for _, x := range s.sesiones {
			ultimo[x.Usuario] = max(ultimo[x.Usuario], x.Creado, s.visto[x.Usuario])
		}
		type cuenta struct {
			Usuario string `json:"usuario"`
			Nombre  string `json:"nombre"`
			Dueno   bool   `json:"dueno"`
			Candado string `json:"candado,omitempty"`
			Ultimo  int64  `json:"ultimo"`
		}
		l := []cuenta{}
		for id, u := range s.usuarios {
			if !s.esFantasma(id) && !u.Remoto && !strings.HasPrefix(u.Local, "_") {
				x := cuenta{Usuario: id, Nombre: u.Nombre, Dueno: id == s.cfg.Dueno, Ultimo: max(ultimo[id], u.Creado)}
				if c := s.candados[id]; c != nil {
					x.Candado = c.Tipo
				}
				l = append(l, x)
			}
		}
		sort.Slice(l, func(i, j int) bool {
			if l[i].Dueno != l[j].Dueno {
				return l[i].Dueno
			}
			return l[i].Ultimo > l[j].Ultimo
		})
		responder(w, 200, map[string]any{"cuentas": l})
	}))
	/* partir de cero en este mismo equipo (el celu sin PC): solo el nombre. La clave queda al azar: aquí se entra sin ella */
	m.HandleFunc("POST /_alo/admin/nueva", s.admin(func(w http.ResponseWriter, r *http.Request) {
		var c struct{ Nombre string }
		_ = leerJSON(r, &c)
		nombre := limitar(strings.TrimSpace(c.Nombre), 40)
		local := reNoLocal.ReplaceAllString(sinTildes(nombre), "")
		if len(local) > 20 {
			local = local[:20]
		}
		if nombre == "" {
			fallo(w, 400, "M_INVALID_PARAM", "Falta tu nombre")
			return
		}
		if local == "" { // un nombre en otro alfabeto igual vale
			local = "yo"
		}
		hash, err := bcrypt.GenerateFromPassword([]byte(aleatorio(32)), bcrypt.DefaultCost)
		if err != nil {
			fallo(w, 500, "M_UNKNOWN", "No se pudo crear la cuenta")
			return
		}
		s.mu.Lock()
		defer s.mu.Unlock()
		base := local
		for n := 2; s.usuarios[s.idDe(local)] != nil || esDePuente(s.idDe(local)); n++ {
			local = base + strconv.Itoa(n)
		}
		id := s.idDe(local)
		s.guardar(&Registro{K: "usuario", U: &Usuario{ID: id, Local: local, Clave: string(hash), Nombre: nombre, Creado: ahoraMs()}})
		if s.cfg.Dueno == "" {
			s.cfg.Dueno = id
			if s.carpetaCfg != "" {
				guardarConfig(s.carpetaCfg, s.cfg)
			}
		}
		ses := s.nuevaSesion(id, "Aló! en este celu")
		responder(w, 200, map[string]any{"user_id": id, "access_token": ses.Token, "device_id": ses.Dispositivo, "home_server": s.cfg.Nombre})
	}))
	m.HandleFunc("POST /_alo/admin/entrar", s.admin(func(w http.ResponseWriter, r *http.Request) {
		var c struct{ Usuario, Candado string }
		_ = leerJSON(r, &c)
		s.mu.Lock()
		u := s.usuarioPorNombre(c.Usuario)
		existe := u != nil && !s.esFantasma(u.ID)
		s.mu.Unlock()
		if !existe {
			fallo(w, 404, "M_NOT_FOUND", "No existe esa cuenta")
			return
		}
		if !s.abreCandado(w, u.ID, c.Candado) {
			return
		}
		s.mu.Lock()
		defer s.mu.Unlock()
		if !s.cfg.Duenos[u.ID] { // quien usa el PC del servidor manda en el servidor, también desde su celu
			if s.cfg.Duenos == nil {
				s.cfg.Duenos = map[string]bool{}
			}
			s.cfg.Duenos[u.ID] = true
			if s.carpetaCfg != "" {
				guardarConfig(s.carpetaCfg, s.cfg)
			}
		}
		ses := s.nuevaSesion(u.ID, "Aló! en el PC del servidor")
		log.Printf("entraron a la cuenta %s desde este mismo PC (sin contraseña)", u.ID)
		responder(w, 200, map[string]any{"user_id": u.ID, "access_token": ses.Token, "device_id": ses.Dispositivo, "home_server": s.cfg.Nombre})
	}))
}
