// Servidor de Aló! · estado.go — lo que el servidor sabe (usuarios, sesiones, salas, mensajes, recibos, presencia)
// y cómo lo guarda: un registro de solo-agregar (registro.alo, cifrado: cofre_registro.go). Al encender se vuelve a leer de punta a cabo.
// Simple a propósito: un PC de la casa, unas decenas de personas, miles de mensajes.
package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"math/big"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

type Usuario struct {
	ID     string `json:"id"`
	Local  string `json:"local"`
	Clave  string `json:"clave"` // bcrypt
	Nombre string `json:"nombre"`
	Avatar string `json:"avatar,omitempty"`
	Creado int64  `json:"creado"`
	Remoto bool   `json:"remoto,omitempty"` // vive en el otro servidor (enlace.go)
}

type Sesion struct {
	Token       string `json:"token"`
	Usuario     string `json:"usuario"`
	Dispositivo string `json:"dispositivo"`
	Nombre      string `json:"nombre,omitempty"`
	Creado      int64  `json:"creado"`
	Puente      string `json:"-"` // si la sesión es de un puente (WhatsApp, Instagram…): cuál
}

type Evento struct {
	ID        string          `json:"event_id"`
	Tipo      string          `json:"type"`
	Sala      string          `json:"room_id"`
	De        string          `json:"sender"`
	TS        int64           `json:"origin_server_ts"`
	Contenido json.RawMessage `json:"content"`
	Clave     *string         `json:"state_key,omitempty"`
	Pos       int64           `json:"pos"`
	Txn       string          `json:"txn,omitempty"`
	TxnDisp   string          `json:"txn_disp,omitempty"`
	Afuera    bool            `json:"afuera,omitempty"` // llegó del otro servidor (enlace.go): no se le devuelve
	Redactado string          `json:"-"`                // el borrado que lo vació (se recalcula al leer el registro)
}

type Sala struct {
	ID         string
	Eventos    []*Evento
	Estado     map[string]*Evento
	Miembro    map[string]string // usuario → join, invite, leave
	PosMiembro map[string]int64
}

type Recibo struct {
	Ev     string          `json:"ev"`
	TS     int64           `json:"ts"`
	Pos    int64           `json:"pos"`
	EvPos  int64           `json:"ev_pos"`
	Afuera bool            `json:"afuera,omitempty"` // llegó del otro servidor (enlace.go)
	Extra  json.RawMessage `json:"extra,omitempty"`  // lo que los puentes adjuntan (para no rebotarse sus propias lecturas)
}

type Dato struct {
	C      json.RawMessage
	Pos    int64
	Prev   json.RawMessage // lo que había antes (los puentes ven qué cambió)
	Puente string          // si lo puso un puente (eso no se le devuelve al puente)
}

type Presencia struct {
	Elegida string          `json:"elegida"` // lo que la persona eligió: online, unavailable, offline
	Mensaje string          `json:"mensaje,omitempty"`
	Alo     string          `json:"alo,omitempty"` // el estado de Aló!: en_linea, ocupado, ausente, desconectado
	Emoji   string          `json:"emoji,omitempty"`
	Fondo   string          `json:"fondo,omitempty"`
	Hist    json.RawMessage `json:"hist,omitempty"` // tus estados de Aló! de las últimas 24 horas (0.9.1)
	Activo  int64           `json:"-"`
	Pos     int64           `json:"-"`
	Ahora   string          `json:"-"` // lo que se muestra: la elegida, u offline si el equipo no da señales
}

/* un renglón del registro */
type Registro struct {
	K     string          `json:"k"`
	Pos   int64           `json:"pos,omitempty"`
	U     *Usuario        `json:"u,omitempty"`
	S     *Sesion         `json:"s,omitempty"`
	E     *Evento         `json:"e,omitempty"`
	Tok   string          `json:"tok,omitempty"`
	Sala  string          `json:"sala,omitempty"`
	Usr   string          `json:"usr,omitempty"`
	R     *Recibo         `json:"r,omitempty"`
	Tipo  string          `json:"tipo,omitempty"`
	Dato  json.RawMessage `json:"dato,omitempty"`
	Pres  *Presencia      `json:"pres,omitempty"`
	Clave string          `json:"clave,omitempty"`
	Cand  *Candado        `json:"cand,omitempty"`
	Desde string          `json:"desde,omitempty"` // dato_sala: el puente que lo puso ("" = la persona)
}

type Servidor struct {
	micros      *Micros                       // red.cl (micros.go)
	cuidando    map[string]context.CancelFunc // los viajes en micro que se están cuidando (viaje_micro.go)
	mu          sync.Mutex
	cfg         Config
	carpeta     string
	carpetaCfg  string
	pos         int64
	usuarios    map[string]*Usuario
	sesiones    map[string]*Sesion
	salas       map[string]*Sala
	recibos     map[string]map[string]*Recibo
	datos       map[string]map[string]*Dato
	presencia   map[string]*Presencia
	visto       map[string]int64 // última vez que el equipo de alguien pidió novedades
	teclas      map[string]map[string]int64
	posTeclas   map[string]int64
	txns        map[string]string
	fallas      map[string][]int64
	posAlo      int64               // cuándo cambió algo de Aló! mismo (avisarAlo)
	candados    map[string]*Candado // el candado de cada cuenta (candado.go)
	vistoSesion map[string]int64    // cuándo pidió algo cada equipo (solo desde que se encendió)
	aviso       chan struct{}
	archivo     io.Closer
	escritor    io.Writer // el registro (en las pruebas, un disco que se llena)
	pendiente   []byte    // lo que no cupo en el disco (disco.go)
	sinDisco    bool
	disco       *Disco
	cofre       *Cofre // lo que cifra los mensajes y las fotos en el disco (cofre.go). nil: como antes de la 0.9.14
	sueltos     int64  // cuánto del registro está sin comprimir (cofre_pasar.go)

	eventos     map[string]*Evento                     // todos los eventos por id
	appservices map[string]*Appservice                 // los puentes (puentes.go)
	porToken    map[string]*Appservice                 // puente por su as_token
	datosSala   map[string]map[string]map[string]*Dato // datos por sala: persona → sala → tipo (archivado, silenciado…)
	gestor      *Gestor                                // enciende y apaga los puentes (gestor.go)
	correo      *Correo                                // las cuentas de correo de cada persona (correo.go)
	llamadas    *Llamadas                              // las llamadas de WhatsApp dentro de Aló! (llamadas.go)
	bajador     *Bajador                               // yt-dlp: buscar en YouTube y bajar canciones (bajador.go)
	tunel       *Tunel                                 // iPhones y navegadores conectados directo, desde cualquier lado (tunel.go)
	push        *Push                                  // avisos con la app cerrada en el iPhone (push.go)
	enlace      *Enlace                                // el PC al que este celu le sigue los chats de Aló! (enlace.go)
	web         *WebActual                             // la app web que se sirve (actualizar.go)
	afuera      string                                 // la dirección de Tailscale Funnel, si está encendido (afuera.go)
	revisarYa   chan struct{}                          // "Buscar actualizaciones ahora" (actualizar.go)
	revision    Revision                               // cómo salió la última revisión de versiones
}

/* la última vez que el servidor revisó si había versiones nuevas (se ve en Opciones ▸ Actualizaciones) */
type Revision struct {
	Cuando    int64  `json:"cuando,omitempty"`
	Revisando bool   `json:"revisando"`
	Resultado string `json:"resultado,omitempty"`
}

func nuevoServidor(cfg Config, carpeta string) (*Servidor, error) {
	return nuevoServidorCon(cfg, carpeta, nil)
}

/* con una puerta: mientras lee el registro, la puerta va contando el avance (encender.go) */
func nuevoServidorCon(cfg Config, carpeta string, p *puerta) (*Servidor, error) {
	s := &Servidor{cfg: cfg, carpeta: carpeta,
		usuarios: map[string]*Usuario{}, sesiones: map[string]*Sesion{}, salas: map[string]*Sala{},
		recibos: map[string]map[string]*Recibo{}, datos: map[string]map[string]*Dato{}, presencia: map[string]*Presencia{},
		visto: map[string]int64{}, teclas: map[string]map[string]int64{}, posTeclas: map[string]int64{},
		txns: map[string]string{}, fallas: map[string][]int64{}, candados: map[string]*Candado{}, vistoSesion: map[string]int64{}, aviso: make(chan struct{}),
		eventos: map[string]*Evento{}, appservices: map[string]*Appservice{}, porToken: map[string]*Appservice{},
		datosSala: map[string]map[string]map[string]*Dato{}, revisarYa: make(chan struct{}, 1)}
	if err := os.MkdirAll(filepath.Join(carpeta, "medios"), 0o755); err != nil {
		return nil, err
	}
	c, err := abrirCofre(carpeta)
	if err != nil {
		return nil, err
	}
	s.cofre = c
	if err := s.abrirRegistro(p); err != nil {
		return nil, err // el disco falló a la mitad: mejor no partir que partir con la mitad de los chats
	}
	for u, p := range s.presencia {
		p.Ahora = "offline" // al encender nadie está conectado todavía
		_ = u
	}
	/* la posición sigue desde la hora de ahora: siempre más adelante que cualquiera que se haya entregado antes de reiniciar
	   (también las que no se guardan, como «escribiendo…»). Si no, los equipos conectados se saltan mensajes: reinicio_test.go */
	s.pos = max(s.pos+1, ahoraMs())
	s.posAlo = s.pos // y al reconectarse saben al tiro qué versión hay ahora
	return s, nil
}

/* aplicar: cambia la memoria. Se usa igual al leer el registro y al recibir cambios nuevos. */
func (s *Servidor) aplicar(r *Registro) {
	if r.Pos > s.pos {
		s.pos = r.Pos
	}
	switch r.K {
	case "usuario":
		s.usuarios[r.U.ID] = r.U
	case "clave":
		if u := s.usuarios[r.Usr]; u != nil {
			u.Clave = r.Clave
		}
	case "sesion":
		s.sesiones[r.S.Token] = r.S
	case "candado":
		if r.Cand == nil || r.Cand.Tipo == "" {
			delete(s.candados, r.Usr)
		} else {
			s.candados[r.Usr] = r.Cand
		}
	case "fin_sesion":
		delete(s.sesiones, r.Tok)
		delete(s.vistoSesion, r.Tok)
		if s.tunel != nil {
			go s.tunel.limpiar()
		}
	case "fin_todas":
		for t, x := range s.sesiones {
			if x.Usuario == r.Usr {
				delete(s.sesiones, t)
			}
		}
		if s.tunel != nil {
			go s.tunel.limpiar()
		}
	case "evento":
		s.ponerEvento(r.E)
	case "recibo":
		r.R.Pos = r.Pos
		if s.recibos[r.Sala] == nil {
			s.recibos[r.Sala] = map[string]*Recibo{}
		}
		s.recibos[r.Sala][r.Usr] = r.R
	case "dato":
		if s.datos[r.Usr] == nil {
			s.datos[r.Usr] = map[string]*Dato{}
		}
		s.datos[r.Usr][r.Tipo] = &Dato{C: r.Dato, Pos: r.Pos}
	case "dato_sala":
		s.ponerDatoSala(r.Usr, r.Sala, r.Tipo, r.Dato, r.Pos, r.Desde)
	case "presencia":
		p := r.Pres
		p.Pos, p.Ahora = r.Pos, p.Elegida
		s.presencia[r.Usr] = p
	case "perfil":
		if u := s.usuarios[r.Usr]; u != nil {
			if r.Tipo == "displayname" {
				u.Nombre = r.Clave
			} else {
				u.Avatar = r.Clave
			}
		}
	}
}

func (s *Servidor) ponerDatoSala(u, sala, tipo string, c json.RawMessage, pos int64, desde string) {
	if s.datosSala[u] == nil {
		s.datosSala[u] = map[string]map[string]*Dato{}
	}
	if s.datosSala[u][sala] == nil {
		s.datosSala[u][sala] = map[string]*Dato{}
	}
	var prev json.RawMessage
	if d := s.datosSala[u][sala][tipo]; d != nil {
		prev = d.C
	}
	s.datosSala[u][sala][tipo] = &Dato{C: c, Pos: pos, Prev: prev, Puente: desde}
}

/* el contenido de un dato de sala (nil si no hay) */
func (s *Servidor) datoSala(u, sala, tipo string) json.RawMessage {
	if d := s.datosSala[u][sala][tipo]; d != nil {
		return d.C
	}
	return nil
}

func (s *Servidor) ponerEvento(e *Evento) {
	sala := s.salas[e.Sala]
	if sala == nil {
		sala = &Sala{ID: e.Sala, Estado: map[string]*Evento{}, Miembro: map[string]string{}, PosMiembro: map[string]int64{}}
		s.salas[e.Sala] = sala
	}
	sala.Eventos = append(sala.Eventos, e)
	s.eventos[e.ID] = e
	if e.Tipo == "m.room.redaction" && e.Clave == nil {
		var c struct {
			Redacts string `json:"redacts"`
		}
		_ = json.Unmarshal(e.Contenido, &c)
		/* un mensaje borrado queda vacío (como en Matrix); los estados de la sala no se tocan */
		if obj := s.eventos[c.Redacts]; obj != nil && obj.Sala == e.Sala && obj.Clave == nil && obj.Tipo != "m.room.redaction" {
			obj.Contenido = json.RawMessage("{}")
			obj.Redactado = e.ID
		}
	}
	if e.Clave != nil {
		sala.Estado[e.Tipo+"\x1f"+*e.Clave] = e
		if e.Tipo == "m.room.member" {
			var c struct {
				Membership string `json:"membership"`
			}
			_ = json.Unmarshal(e.Contenido, &c)
			sala.Miembro[*e.Clave] = c.Membership
			sala.PosMiembro[*e.Clave] = e.Pos
		}
	}
	if e.Txn != "" {
		s.txns[e.TxnDisp+"|"+e.Sala+"|"+e.Txn] = e.ID
	}
}

/* guardar: aplica, escribe en el registro y despierta a los que esperan novedades. Siempre con s.mu tomado. */
func (s *Servidor) guardar(r *Registro) {
	if r.Pos == 0 {
		s.pos++
		r.Pos = s.pos
		if r.E != nil {
			r.E.Pos = r.Pos
		}
	}
	s.aplicar(r)
	if b, err := json.Marshal(r); err == nil {
		s.escribir(b)
	} else {
		log.Printf("no se pudo guardar un cambio: %v", err)
	}
	s.avisar()
}

/* avisar sin guardar (escribiendo…, presencia calculada) */
func (s *Servidor) avanzar() int64 {
	s.pos++
	s.avisar()
	return s.pos
}

/*
algo de Aló! mismo cambió (hay una app más nueva, WhatsApp se cayó o volvió…): los equipos conectados se enteran AL TIRO,

	por el /sync que ya tienen abierto (campo "cl.alo"). Antes de la 0.8 esto no llegaba: había que esperar a que preguntaran
*/
func (s *Servidor) avisarAlo() { s.posAlo = s.avanzar() }

func (s *Servidor) avisar() {
	close(s.aviso)
	s.aviso = make(chan struct{})
}

/* crea un evento de sala y lo guarda */
func (s *Servidor) evento(sala, de, tipo string, clave *string, contenido any, txn, disp string) *Evento {
	return s.eventoTS(sala, de, tipo, clave, contenido, txn, disp, 0)
}

/* igual, con la hora que diga un puente (0 = ahora) */
func (s *Servidor) eventoTS(sala, de, tipo string, clave *string, contenido any, txn, disp string, ts int64) *Evento {
	b, _ := json.Marshal(contenido)
	if ts <= 0 {
		ts = ahoraMs()
	}
	e := &Evento{ID: "$" + aleatorio(32), Tipo: tipo, Sala: sala, De: de, TS: ts, Contenido: b, Clave: clave, Txn: txn, TxnDisp: disp}
	s.guardar(&Registro{K: "evento", E: e})
	return e
}

func (s *Servidor) usuarioPorNombre(n string) *Usuario {
	n = strings.TrimPrefix(strings.TrimSpace(n), "@")
	if i := strings.IndexByte(n, ':'); i >= 0 {
		n = n[:i]
	}
	return s.usuarios["@"+strings.ToLower(n)+":"+s.cfg.Nombre]
}

func (s *Servidor) idDe(local string) string { return "@" + local + ":" + s.cfg.Nombre }

/* eventos de una sala con pos mayor a desde (los eventos están ordenados por pos) */
func (sala *Sala) despues(desde int64) []*Evento {
	i := sort.Search(len(sala.Eventos), func(i int) bool { return sala.Eventos[i].Pos > desde })
	return sala.Eventos[i:]
}

func (sala *Sala) contenidoEstado(tipo, clave string) map[string]any {
	e := sala.Estado[tipo+"\x1f"+clave]
	if e == nil {
		return nil
	}
	var m map[string]any
	_ = json.Unmarshal(e.Contenido, &m)
	return m
}

func ahoraMs() int64 { return time.Now().UnixMilli() }

const letras = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

func aleatorio(n int) string {
	b := make([]byte, n)
	for i := range b {
		k, _ := rand.Int(rand.Reader, big.NewInt(int64(len(letras))))
		b[i] = letras[k.Int64()]
	}
	return string(b)
}

/* código de invitación fácil de dictar: ALO-7F3K-92QX (sin letras que se confunden) */
func codigoInvitacion() string {
	const c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	b := make([]byte, 8)
	for i := range b {
		k, _ := rand.Int(rand.Reader, big.NewInt(int64(len(c))))
		b[i] = c[k.Int64()]
	}
	return fmt.Sprintf("ALO-%s-%s", b[:4], b[4:])
}

func ptr(s string) *string { return &s }
