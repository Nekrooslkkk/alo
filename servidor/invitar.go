// Servidor de Aló! · invitar.go — invitar a alguien con un enlace (0.9.6, pedido de Vicente).
//
// Le mandas el enlace por WhatsApp o por donde le hables. Lo abre en el celu, escribe su nombre y listo: queda con SU cuenta en tu servidor y un
// chat contigo, sin instalar nada ni saber direcciones. Llega por el túnel directo (tunel.go), así que da lo mismo dónde esté.
//
//	POST   /_alo/invitados {para, red, chat}   (dueño) → {codigo, vence}
//	GET    /_alo/invitados                     los tuyos: ¿ya entró? ¿con qué usuario?
//	DELETE /_alo/invitados/{codigo}
//
// El código son 12 letras al azar (60 bits), sirve UNA vez, dura 3 días y solo sirve para crear una cuenta nueva: nunca para entrar a la tuya.
package main

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
	"unicode"

	"golang.org/x/crypto/bcrypt"
	"golang.org/x/text/runes"
	"golang.org/x/text/transform"
	"golang.org/x/text/unicode/norm"
)

const (
	duraInvitado = 72 * time.Hour
	topeInvitado = 8 // vivos a la vez: cada uno es un buzón que hay que escuchar
)

type Invitado struct {
	Codigo  string `json:"codigo"`
	De      string `json:"de"`
	Para    string `json:"para"`
	Red     string `json:"red,omitempty"`
	Chat    string `json:"chat,omitempty"` // el chat donde se le mandó: para unirlos cuando entre
	Creado  int64  `json:"creado"`
	Vence   int64  `json:"vence"`
	Usuario string `json:"usuario,omitempty"` // ya entró
}

func (t *Tunel) rutaInvitados() string {
	return filepath.Join(filepath.Dir(t.ruta), "invitados.json")
}

/* con t.mu tomado (o antes de partir) */
func (t *Tunel) leerInvitados() {
	b, err := os.ReadFile(t.rutaInvitados())
	if err != nil || json.Unmarshal(b, &t.invitados) != nil {
		return
	}
	for _, i := range t.invitados {
		t.pareoDe(i)
	}
}

func (t *Tunel) pareoDe(i *Invitado) {
	if i.Usuario == "" && time.Now().UnixMilli() < i.Vence {
		t.pareos[i.Codigo] = &EquipoTunel{ID: "invitado", Clave: claveDeCodigo(i.Codigo), Usuario: i.De, codigo: i.Codigo, vence: time.UnixMilli(i.Vence), entrado: make(chan struct{}), invitado: i}
	}
}

func (t *Tunel) guardarInvitados() {
	l := []*Invitado{}
	hace := time.Now().Add(-30 * 24 * time.Hour).UnixMilli()
	for _, i := range t.invitados {
		if i.Creado > hace {
			l = append(l, i)
		}
	}
	t.invitados = l
	b, _ := json.Marshal(l)
	if os.WriteFile(t.rutaInvitados()+".tmp", b, 0o600) == nil {
		_ = os.Rename(t.rutaInvitados()+".tmp", t.rutaInvitados())
	}
}

/* «José Ñandú» → «josenandu» */
func usuarioDeNombre(nombre string) string {
	s, _, _ := transform.String(transform.Chain(norm.NFD, runes.Remove(runes.In(unicode.Mn)), norm.NFC), strings.ToLower(nombre))
	s = strings.Map(func(r rune) rune {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') {
			return r
		}
		return -1
	}, s)
	if len(s) > 20 {
		s = s[:20]
	}
	if len(s) < 2 {
		s = "amigo"
	}
	return s
}

func (s *Servidor) rutasInvitar(m *http.ServeMux) {
	m.HandleFunc("POST /_alo/invitados", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if !s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Solo el dueño del servidor puede invitar")
			return
		}
		var c struct{ Para, Red, Chat string }
		_ = leerJSON(r, &c)
		t := s.tunel
		t.mu.Lock()
		defer t.mu.Unlock()
		ahora, vivos := time.Now(), 0
		for _, i := range t.invitados {
			if i.De == ses.Usuario && i.Usuario == "" && ahora.UnixMilli() < i.Vence {
				if c.Chat != "" && i.Chat == c.Chat { // ya tiene una viva: es la misma
					responder(w, 200, i)
					return
				}
				vivos++
			}
		}
		if vivos >= topeInvitado {
			fallo(w, 429, "M_LIMIT_EXCEEDED", "Ya tienes "+strconv.Itoa(topeInvitado)+" invitaciones esperando. Cancela alguna o espera a que entren")
			return
		}
		var k strings.Builder
		for k.Len() < 12 {
			k.WriteByte(abecedario[aleatorioN(31)])
		}
		i := &Invitado{Codigo: k.String(), De: ses.Usuario, Para: limitar(strings.TrimSpace(c.Para), 80), Red: limitar(c.Red, 12), Chat: limitar(c.Chat, 200), Creado: ahora.UnixMilli(), Vence: ahora.Add(duraInvitado).UnixMilli()}
		t.invitados = append(t.invitados, i)
		t.guardarInvitados()
		t.pareoDe(i)
		t.avisarCambio()
		responder(w, 200, i)
	}))
	m.HandleFunc("GET /_alo/invitados", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		t := s.tunel
		t.mu.Lock()
		defer t.mu.Unlock()
		l := []*Invitado{}
		for _, i := range t.invitados {
			if i.De == ses.Usuario {
				l = append(l, i)
			}
		}
		responder(w, 200, map[string]any{"invitados": l})
	}))
	m.HandleFunc("DELETE /_alo/invitados/{codigo}", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		t := s.tunel
		t.mu.Lock()
		defer t.mu.Unlock()
		for n, i := range t.invitados {
			if i.Codigo == r.PathValue("codigo") && i.De == ses.Usuario {
				t.invitados = append(t.invitados[:n], t.invitados[n+1:]...)
				if p := t.pareos[i.Codigo]; p != nil {
					p.usado = true
				}
				delete(t.pareos, i.Codigo)
				t.guardarInvitados()
				t.avisarCambio()
				break
			}
		}
		responder(w, 200, map[string]any{})
	}))
}

/* el que abrió el enlace, ya por el cable del código: se le crea su cuenta. Devuelve su usuario, o "" si ya contestó con el error */
func (s *Servidor) cuentaDeInvitado(w http.ResponseWriter, nombre, clave string) string {
	nombre = limitar(strings.Join(strings.Fields(nombre), " "), 40)
	if len([]rune(nombre)) < 2 {
		fallo(w, 400, "M_INVALID_PARAM", "Escribe tu nombre")
		return ""
	}
	if len(clave) < 6 {
		fallo(w, 400, "M_WEAK_PASSWORD", "La contraseña necesita al menos 6 caracteres")
		return ""
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(clave), bcrypt.DefaultCost)
	if err != nil {
		fallo(w, 400, "M_WEAK_PASSWORD", "Esa contraseña es muy larga")
		return ""
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	base := usuarioDeNombre(nombre)
	local := base
	for n := 2; s.usuarios[s.idDe(local)] != nil; n++ {
		local = base + strconv.Itoa(n)
	}
	id := s.idDe(local)
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: id, Local: local, Clave: string(hash), Nombre: nombre, Creado: ahoraMs()}})
	s.guardar(&Registro{K: "presencia", Usr: id, Pres: &Presencia{Elegida: "online", Alo: "en_linea"}})
	return id
}
