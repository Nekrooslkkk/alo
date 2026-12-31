// Servidor de Aló! · enlace.go — dos servidores tuyos (el celu y el PC) con los mismos chats de Aló! (0.9).
//
// WhatsApp, Instagram y los demás se ponen al día solos en cada equipo: cada uno tiene su propia conexión con ellos. Los chats
// de Aló! viven en el PC (o en el servidor de un amigo), así que el celu los refleja: lo que llega allá aparece aquí, lo que
// escribes aquí viaja allá, y si el PC está apagado queda esperando y sale cuando vuelva. Los mensajes son los MISMOS en los
// dos lados (mismo identificador), así nada se duplica.
package main

import (
	"bytes"
	"compress/gzip"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

type datosEnlace struct {
	HS          string   `json:"hs"`
	Token       string   `json:"token"`
	Dispositivo string   `json:"dispositivo"`
	Usuario     string   `json:"usuario"`
	Direcciones []string `json:"direcciones,omitempty"`
	Desde       string   `json:"desde"`              // hasta dónde leímos allá
	Hecho       int64    `json:"hecho"`              // hasta dónde mandamos lo de aquí
	Medios      []string `json:"medios,omitempty"`   // fotos y archivos que faltan por traer
	Livianos    bool     `json:"livianos,omitempty"` // la lista ya es solo de las nuevas y livianas (copia.go ▸ livianos)
}

type Enlace struct {
	s         *Servidor
	mu        sync.Mutex
	d         datosEnlace
	ruta      string
	conectado bool
	falla     string
	total     int                   // archivos que había que traer
	apps      map[string]*appEnlace // las que no alcanzaron a copiarse (reparar)
}

/* una app con sus chats aquí, pero sin lo que su puente sabe de ellos */
type appEnlace struct {
	Red    string  `json:"red"`
	Fase   string  `json:"fase"` // esperando | armando | trayendo
	Avance float64 `json:"avance"`
}

func nuevoEnlace(s *Servidor, carpeta string) *Enlace {
	e := &Enlace{s: s, ruta: filepath.Join(carpeta, "enlace.json")}
	b, err := os.ReadFile(e.ruta)
	if err != nil || json.Unmarshal(b, &e.d) != nil || e.d.Token == "" || e.d.HS == "" {
		return nil
	}
	if e.d.Hecho == 0 {
		e.d.Hecho = s.pos
	}
	if !e.d.Livianos { // copiado con una versión anterior: quedaban miles por traer. Con las más nuevas basta; las otras llegan al mirarlas
		if len(e.d.Medios) > mediosMuchos {
			log.Printf("enlace: quedaban %d fotos y archivos por traer; se traen las más nuevas, y las demás cuando las mires", len(e.d.Medios))
			e.d.Medios = append([]string{}, e.d.Medios[:mediosMuchos]...)
		}
		e.d.Livianos = true
		e.guardar()
	}
	e.total = len(e.d.Medios)
	return e
}

func (e *Enlace) guardar() {
	b, _ := json.Marshal(e.d)
	if os.WriteFile(e.ruta+".tmp", b, 0o600) == nil {
		_ = os.Rename(e.ruta+".tmp", e.ruta)
	}
}

func (e *Enlace) pedir(metodo, ruta string, cuerpo io.Reader, tipo string, tope time.Duration) (*http.Response, error) {
	e.mu.Lock()
	hs, tok := e.d.HS, e.d.Token
	e.mu.Unlock()
	req, err := http.NewRequest(metodo, hs+ruta, cuerpo)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Authorization", "Bearer "+tok)
	if tipo != "" {
		req.Header.Set("Content-Type", tipo)
	}
	resp, err := (&http.Client{Timeout: tope}).Do(req)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode/100 != 2 {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		resp.Body.Close()
		return nil, &fallaEnlace{resp.StatusCode, string(b)}
	}
	return resp, nil
}

type fallaEnlace struct {
	cod int
	msj string
}

func (f *fallaEnlace) Error() string {
	return fmt.Sprintf("contestó %d: %s", f.cod, limitar(f.msj, 200))
}

func (e *Enlace) json(metodo, ruta string, cuerpo, salida any, tope time.Duration) error {
	var r io.Reader
	if cuerpo != nil {
		b, _ := json.Marshal(cuerpo)
		r = bytes.NewReader(b)
	}
	resp, err := e.pedir(metodo, ruta, r, "application/json", tope)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if salida == nil {
		return nil
	}
	return json.NewDecoder(io.LimitReader(resp.Body, 256<<20)).Decode(salida)
}

/* el PC cambió de dirección (router, afuera de la casa): se prueba cada una, y tiene que demostrar que es él */
func (e *Enlace) otraDireccion() {
	e.mu.Lock()
	l, tok, disp, actual := append([]string{}, e.d.Direcciones...), e.d.Token, e.d.Dispositivo, e.d.HS
	e.mu.Unlock()
	for _, hs := range l {
		if hs == actual {
			continue
		}
		reto := aleatorio(48)
		b, _ := json.Marshal(map[string]string{"dispositivo": disp, "reto": reto})
		resp, err := (&http.Client{Timeout: 4 * time.Second}).Post(hs+"/_alo/soy-yo", "application/json", bytes.NewReader(b))
		if err != nil {
			continue
		}
		var r struct {
			Firma string `json:"firma"`
		}
		_ = json.NewDecoder(io.LimitReader(resp.Body, 4096)).Decode(&r)
		resp.Body.Close()
		h := hmac.New(sha256.New, []byte(tok))
		h.Write([]byte("alo:" + reto))
		if hmac.Equal([]byte(r.Firma), []byte(hex.EncodeToString(h.Sum(nil)))) {
			e.mu.Lock()
			e.d.HS = hs
			e.guardar()
			e.mu.Unlock()
			return
		}
	}
}

/* ¿es de un puente? por el nombre (sirve aunque ese puente esté apagado aquí) */
func esDePuente(uid string) bool {
	local := strings.TrimPrefix(strings.SplitN(uid, ":", 2)[0], "@")
	for _, d := range defPuentes {
		if local == d.Bot || strings.HasPrefix(local, d.Prefijo) {
			return true
		}
	}
	return false
}

/* un chat de Aló! de verdad: sin nadie de un puente adentro */
func (sala *Sala) deAlo() bool {
	for v := range sala.Miembro {
		if esDePuente(v) {
			return false
		}
	}
	for k := range sala.Estado {
		if strings.HasPrefix(k, "m.bridge\x1f") || strings.HasPrefix(k, "uk.half-shot.bridge\x1f") {
			return false
		}
	}
	return true
}

func (e *Enlace) andar() {
	go e.mandar()
	go e.traerMedios()
	go e.reparar()
	espera := time.Second
	for {
		err := e.leer()
		var f *fallaEnlace
		if errors.As(err, &f) && f.cod == 401 {
			e.poner(false, "cerrada")
			log.Printf("enlace: el PC cerró la sesión de este celu; los chats de Aló! quedan como están")
			return
		}
		if err == nil {
			espera = time.Second
			continue
		}
		e.poner(false, err.Error())
		time.Sleep(espera)
		e.otraDireccion()
		if espera < time.Minute {
			espera *= 2
		}
	}
}

func (e *Enlace) poner(ok bool, falla string) {
	e.mu.Lock()
	cambio := e.conectado != ok
	e.conectado, e.falla = ok, falla
	e.mu.Unlock()
	if cambio {
		log.Printf("enlace con el PC: %v %s", ok, falla)
		e.s.mu.Lock()
		e.s.avisarAlo()
		e.s.mu.Unlock()
	}
}

/* ---------------- lo que pasa allá aparece aquí ---------------- */

type eventoLlegado struct {
	ID    string          `json:"event_id"`
	Tipo  string          `json:"type"`
	De    string          `json:"sender"`
	TS    int64           `json:"origin_server_ts"`
	C     json.RawMessage `json:"content"`
	Clave *string         `json:"state_key"`
}

type listaEventos struct {
	Eventos []eventoLlegado `json:"events"`
}

func (e *Enlace) leer() error {
	e.mu.Lock()
	desde, espera := e.d.Desde, "25000"
	if !e.conectado {
		espera = "0" // recién llegando: saber al tiro si contesta
	}
	e.mu.Unlock()
	q := url.Values{"timeout": {espera}, "enlace": {"1"}}
	if desde != "" {
		q.Set("since", desde)
	}
	var r struct {
		Sigue string `json:"next_batch"`
		Salas struct {
			Unidas map[string]struct {
				Linea    listaEventos `json:"timeline"`
				Estado   listaEventos `json:"state"`
				Efimeros listaEventos `json:"ephemeral"`
			} `json:"join"`
			Invit map[string]struct {
				Estado listaEventos `json:"invite_state"`
			} `json:"invite"`
			Idas map[string]struct {
				Linea listaEventos `json:"timeline"`
			} `json:"leave"`
		} `json:"rooms"`
		Presencia listaEventos `json:"presence"`
		Cuenta    listaEventos `json:"account_data"`
	}
	if err := e.json("GET", "/_matrix/client/v3/sync?"+q.Encode(), nil, &r, 70*time.Second); err != nil {
		return err
	}
	e.poner(true, "")
	s := e.s
	s.mu.Lock()
	for id, j := range r.Salas.Unidas {
		e.meter(id, append(j.Estado.Eventos, j.Linea.Eventos...))
		if sala := s.salas[id]; sala != nil && sala.deAlo() {
			e.efimeros(sala, j.Efimeros.Eventos)
		}
	}
	for id, j := range r.Salas.Idas {
		if s.salas[id] != nil {
			e.meter(id, j.Linea.Eventos)
		}
	}
	for _, x := range r.Presencia.Eventos {
		if u := s.usuarios[x.De]; x.De == e.d.Usuario || u == nil || !u.Remoto {
			continue
		}
		var c struct {
			P       string `json:"presence"`
			Mensaje string `json:"status_msg"`
			Alo     string `json:"cl.alo.estado"`
			Emoji   string `json:"cl.alo.emoji"`
			Fondo   string `json:"cl.alo.fondo"`
			Hace    int64  `json:"last_active_ago"`
		}
		_ = json.Unmarshal(x.C, &c)
		s.presencia[x.De] = &Presencia{Elegida: c.P, Ahora: c.P, Mensaje: c.Mensaje, Alo: c.Alo, Emoji: c.Emoji, Fondo: c.Fondo, Activo: ahoraMs() - c.Hace, Pos: s.avanzar()}
		s.visto[x.De] = ahoraMs() // no «se desconecta» por no pedir nada aquí
	}
	for _, x := range r.Cuenta.Eventos {
		if x.Tipo == "m.direct" {
			s.juntarDirectos(e.d.Usuario, x.C)
		}
	}
	s.mu.Unlock()
	/* te invitaron a un chat allá: se acepta (como hace la app) y llega completo en la próxima vuelta */
	for id, j := range r.Salas.Invit {
		for _, x := range j.Estado.Eventos {
			if x.Tipo == "m.room.member" && x.Clave != nil && *x.Clave == e.d.Usuario {
				if esDePuente(x.De) {
					break
				}
				var c struct {
					Directo bool `json:"is_direct"`
				}
				_ = json.Unmarshal(x.C, &c)
				if e.json("POST", "/_matrix/client/v3/rooms/"+url.PathEscape(id)+"/join", map[string]any{}, nil, 20*time.Second) == nil && c.Directo {
					b, _ := json.Marshal(map[string][]string{x.De: {id}})
					s.mu.Lock()
					s.juntarDirectos(e.d.Usuario, b)
					s.mu.Unlock()
				}
			}
		}
	}
	e.mu.Lock()
	if r.Sigue != "" && r.Sigue != e.d.Desde {
		e.d.Desde = r.Sigue
		e.guardar()
	}
	e.mu.Unlock()
	return nil
}

/* m.direct: con quién es cada chat de a dos (se suman los de los dos lados) */
func (s *Servidor) juntarDirectos(u string, nuevo json.RawMessage) {
	a, b := map[string][]string{}, map[string][]string{}
	if d := s.datos[u]["m.direct"]; d != nil {
		_ = json.Unmarshal(d.C, &a)
	}
	_ = json.Unmarshal(nuevo, &b)
	cambio := false
	for v, l := range b {
		if esDePuente(v) {
			continue
		}
		for _, id := range l {
			esta := false
			for _, x := range a[v] {
				esta = esta || x == id
			}
			if !esta {
				a[v] = append(a[v], id)
				cambio = true
			}
		}
	}
	if cambio {
		c, _ := json.Marshal(a)
		s.guardar(&Registro{K: "dato", Usr: u, Tipo: "m.direct", Dato: c})
	}
}

/* con s.mu tomado: guarda lo que no teníamos, con su mismo identificador, hora y autor */
func (e *Enlace) meter(id string, l []eventoLlegado) {
	s := e.s
	sala := s.salas[id]
	if sala == nil {
		for _, x := range l { // una sala nueva de un puente del PC no es para acá: aquí el puente hace la suya
			if x.Tipo == "m.bridge" || x.Tipo == "uk.half-shot.bridge" || esDePuente(x.De) || (x.Clave != nil && x.Tipo == "m.room.member" && esDePuente(*x.Clave)) {
				return
			}
		}
	} else if !sala.deAlo() {
		return
	}
	for _, x := range l {
		if x.ID == "" || s.eventos[x.ID] != nil {
			continue
		}
		s.conocer(x.De, "")
		if x.Tipo == "m.room.member" && x.Clave != nil {
			var c struct {
				Nombre string `json:"displayname"`
			}
			_ = json.Unmarshal(x.C, &c)
			s.conocer(*x.Clave, c.Nombre)
		}
		s.guardar(&Registro{K: "evento", E: &Evento{ID: x.ID, Tipo: x.Tipo, Sala: id, De: x.De, TS: x.TS, Contenido: x.C, Clave: x.Clave, Afuera: true}})
		if x.De == e.d.Usuario && x.Clave == nil { // lo escribiste en el PC: aquí también quedó leído
			ev := s.eventos[x.ID]
			s.guardar(&Registro{K: "recibo", Sala: id, Usr: x.De, R: &Recibo{Ev: x.ID, TS: x.TS, EvPos: ev.Pos, Afuera: true}})
		}
	}
}

/* alguien que vive en el otro servidor */
func (s *Servidor) conocer(uid, nombre string) {
	if u := s.usuarios[uid]; u != nil {
		if u.Remoto && nombre != "" && u.Nombre != nombre {
			s.guardar(&Registro{K: "perfil", Usr: uid, Tipo: "displayname", Clave: nombre})
		}
		return
	}
	local := strings.TrimPrefix(strings.SplitN(uid, ":", 2)[0], "@")
	if local == "" || esDePuente(uid) {
		return
	}
	if nombre == "" {
		nombre = local
	}
	s.guardar(&Registro{K: "usuario", U: &Usuario{ID: uid, Local: local, Nombre: nombre, Creado: ahoraMs(), Remoto: true}})
}

func (e *Enlace) efimeros(sala *Sala, l []eventoLlegado) {
	s := e.s
	for _, x := range l {
		switch x.Tipo {
		case "m.typing":
			var c struct {
				Quienes []string `json:"user_ids"`
			}
			_ = json.Unmarshal(x.C, &c)
			if s.teclas[sala.ID] == nil {
				s.teclas[sala.ID] = map[string]int64{}
			}
			for v := range s.teclas[sala.ID] {
				if v != e.d.Usuario {
					delete(s.teclas[sala.ID], v)
				}
			}
			for _, v := range c.Quienes {
				if v != e.d.Usuario {
					s.teclas[sala.ID][v] = ahoraMs() + 20000
				}
			}
			s.posTeclas[sala.ID] = s.avanzar()
		case "m.receipt":
			var c map[string]struct {
				Leido map[string]struct {
					TS int64 `json:"ts"`
				} `json:"m.read"`
			}
			_ = json.Unmarshal(x.C, &c)
			for ev, r := range c {
				obj := s.eventos[ev]
				if obj == nil {
					continue
				}
				for v, d := range r.Leido {
					if y := s.recibos[sala.ID][v]; y == nil || y.EvPos < obj.Pos {
						s.guardar(&Registro{K: "recibo", Sala: sala.ID, Usr: v, R: &Recibo{Ev: ev, TS: d.TS, EvPos: obj.Pos, Afuera: true}})
					}
				}
			}
		}
	}
}

/* ---------------- lo que haces aquí viaja para allá ---------------- */

type reciboEnlace struct {
	Sala string `json:"sala"`
	Ev   string `json:"ev"`
	TS   int64  `json:"ts"`
}

type loteEnlace struct {
	Eventos   []*Evento      `json:"eventos,omitempty"`
	Recibos   []reciboEnlace `json:"recibos,omitempty"`
	Teclas    []string       `json:"teclas,omitempty"`
	Presencia *Presencia     `json:"presencia,omitempty"`
	Ahora     string         `json:"ahora,omitempty"`
}

func (e *Enlace) pendientes() (l loteEnlace, hasta int64, ch chan struct{}) {
	s := e.s
	s.mu.Lock()
	defer s.mu.Unlock()
	e.mu.Lock()
	hecho, u := e.d.Hecho, e.d.Usuario
	e.mu.Unlock()
	hasta, ch = s.pos, s.aviso
	salas := []*Sala{}
	for _, sala := range s.salas {
		if !sala.deAlo() {
			continue
		}
		salas = append(salas, sala)
		for _, ev := range sala.despues(hecho) {
			if !ev.Afuera && ev.De == u {
				l.Eventos = append(l.Eventos, ev)
			}
		}
	}
	sort.Slice(l.Eventos, func(i, j int) bool { return l.Eventos[i].Pos < l.Eventos[j].Pos })
	if len(l.Eventos) > 60 {
		l.Eventos = l.Eventos[:60]
		hasta = l.Eventos[59].Pos
	}
	for _, sala := range salas {
		if r := s.recibos[sala.ID][u]; r != nil && !r.Afuera && r.Pos > hecho && r.Pos <= hasta {
			l.Recibos = append(l.Recibos, reciboEnlace{sala.ID, r.Ev, r.TS})
		}
		if p := s.posTeclas[sala.ID]; p > hecho && p <= hasta && s.teclas[sala.ID][u] > ahoraMs() {
			l.Teclas = append(l.Teclas, sala.ID)
		}
	}
	if p := s.presencia[u]; p != nil && p.Pos > hecho && p.Pos <= hasta {
		l.Presencia, l.Ahora = p, p.Ahora
	}
	return
}

func (e *Enlace) mandar() {
	espera := time.Second
	for {
		l, hasta, ch := e.pendientes()
		if len(l.Eventos) == 0 && len(l.Recibos) == 0 && len(l.Teclas) == 0 && l.Presencia == nil {
			e.mu.Lock()
			e.d.Hecho = max(e.d.Hecho, hasta)
			e.mu.Unlock()
			select {
			case <-ch:
			case <-time.After(30 * time.Second):
				e.mu.Lock()
				e.guardar()
				e.mu.Unlock()
			}
			continue
		}
		err := e.mandarMedios(l.Eventos)
		if err == nil {
			err = e.json("POST", "/_alo/enlace", l, nil, time.Minute)
		}
		if err != nil {
			var f *fallaEnlace
			if errors.As(err, &f) && f.cod == 401 {
				return
			}
			if errors.As(err, &f) && f.cod == 400 {
				log.Printf("enlace: el PC no aceptó un envío (%v); se sigue", err)
			} else {
				time.Sleep(espera)
				if espera < 30*time.Second {
					espera *= 2
				}
				continue
			}
		}
		espera = time.Second
		e.mu.Lock()
		e.d.Hecho = hasta
		e.guardar()
		e.mu.Unlock()
	}
}

/* las fotos y archivos que mandas van primero, con su mismo nombre */
func (e *Enlace) mandarMedios(l []*Evento) error {
	for _, ev := range l {
		for _, m := range reMxc.FindAllSubmatch(ev.Contenido, -1) {
			id := string(m[1])
			base := filepath.Join(e.s.carpeta, "medios", id)
			f, err := os.Open(base)
			if err != nil {
				continue
			}
			tipo := "application/octet-stream"
			var meta struct {
				Tipo string `json:"tipo"`
			}
			if b, err := os.ReadFile(base + ".json"); err == nil && json.Unmarshal(b, &meta) == nil && meta.Tipo != "" {
				tipo = meta.Tipo
			}
			resp, err := e.pedir("PUT", "/_alo/enlace/medio/"+id, f, tipo, 10*time.Minute)
			f.Close()
			var fa *fallaEnlace
			if errors.As(err, &fa) && fa.cod == 409 { // ya lo tenía
				continue
			}
			if err != nil {
				return err
			}
			resp.Body.Close()
		}
	}
	return nil
}

/* ---------------- fotos y archivos que quedaron allá ---------------- */

var trayendo sync.Map // id → chan: si dos lo piden a la vez, se baja una vez

func (e *Enlace) traerMedio(id string) error { return e.traerMedioHasta(id, 0) }

var errPesado = errors.New("es muy pesado para traerlo por adelantado")

/* tope: si pesa más que eso, no se trae (0 = da lo mismo: alguien lo quiere ver) */
func (e *Enlace) traerMedioHasta(id string, tope int64) error {
	base := filepath.Join(e.s.carpeta, "medios", id)
	ch := make(chan struct{})
	if o, hay := trayendo.LoadOrStore(id, ch); hay {
		<-o.(chan struct{})
		_, err := os.Stat(base)
		return err
	}
	defer func() { trayendo.Delete(id); close(ch) }()
	if _, err := os.Stat(base); err == nil {
		return nil
	}
	resp, err := e.pedir("GET", "/_matrix/client/v1/media/download/"+url.PathEscape(e.s.cfg.Nombre)+"/"+id, nil, "", 10*time.Minute)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if tope > 0 && resp.ContentLength > tope {
		return errPesado
	}
	f, err := os.OpenFile(base+".tmp", os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	_, err = io.Copy(f, io.LimitReader(resp.Body, maxMedio+1))
	if c := f.Close(); err == nil {
		err = c
	}
	if err != nil {
		os.Remove(base + ".tmp")
		return err
	}
	meta, _ := json.Marshal(map[string]any{"tipo": resp.Header.Get("Content-Type")})
	_ = os.WriteFile(base+".json", meta, 0o600)
	return os.Rename(base+".tmp", base)
}

/* de a poco y del más nuevo al más viejo, mientras el PC esté a mano. Primero que todo parta; y nunca llenando el celu */
func (e *Enlace) traerMedios() {
	time.Sleep(calma(60 * time.Second))
	for {
		if libre, total := espacio(e.s.carpeta); total > 0 && libre < 3<<30 {
			e.mu.Lock()
			e.d.Medios = nil
			e.guardar()
			e.mu.Unlock()
			return
		}
		e.mu.Lock()
		if len(e.d.Medios) == 0 {
			e.mu.Unlock()
			return
		}
		id := e.d.Medios[0]
		e.mu.Unlock()
		time.Sleep(calma(120 * time.Millisecond)) // sin ahogar al PC ni al celu
		err := e.traerMedioHasta(id, medioChico)
		var f *fallaEnlace
		if err != nil && !errors.Is(err, errPesado) && !(errors.As(err, &f) && f.cod == 404) {
			time.Sleep(20 * time.Second)
			continue
		}
		e.mu.Lock()
		e.d.Medios = e.d.Medios[1:]
		if len(e.d.Medios)%25 == 0 {
			e.guardar()
		}
		e.mu.Unlock()
	}
}

func (e *Enlace) estado() map[string]any {
	e.mu.Lock()
	defer e.mu.Unlock()
	apps := map[string]appEnlace{}
	for id, x := range e.apps {
		apps[id] = *x
	}
	return map[string]any{"conectado": e.conectado, "falla": e.falla, "hs": e.d.HS, "medios_faltan": len(e.d.Medios), "medios_total": e.total, "apps": apps}
}

/* en las pruebas no se espera (ALO_SIN_CALMA=1) */
func calma(d time.Duration) time.Duration {
	if os.Getenv("ALO_SIN_CALMA") == "1" {
		return d / 100
	}
	return d
}

/*
---------------- lo que no alcanzó a copiarse (0.9.12.4) ----------------

	El 31 de diciembre, el PC de Vicente estaba tan ocupado que WhatsApp no alcanzó a entregar lo suyo. El celu quedó con los chats, pero sin saber cuál es
	cuál en WhatsApp: al conectarla se habrían hecho todos de nuevo, repetidos. Ahora se trae solo, apenas el PC conteste, y de paso lo que haya llegado allá
	después de la copia. Nada de esto se le entrega a un puente (Evento.Afuera, puentes.go): ya salió por la app de verdad.
*/
func (e *Enlace) faltantes() []*DefPuente {
	s, l := e.s, []*DefPuente{}
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, d := range defPuentes {
		if _, err := os.Stat(filepath.Join(s.carpeta, "puentes", d.ID, "puente.db")); err == nil {
			continue
		}
		for _, sala := range s.salas {
			if sala.dePuente(d) {
				l = append(l, d)
				break
			}
		}
	}
	return l
}

func (e *Enlace) marcar(id, fase string, avance float64) {
	e.mu.Lock()
	if x := e.apps[id]; x != nil {
		x.Fase, x.Avance = fase, avance
	}
	e.mu.Unlock()
}

func (e *Enlace) reparar() {
	espera := calma(15 * time.Second)
	for {
		l := e.faltantes()
		e.mu.Lock()
		antes := e.apps
		e.apps = map[string]*appEnlace{}
		for _, d := range l {
			if x := antes[d.ID]; x != nil {
				e.apps[d.ID] = x
			} else {
				e.apps[d.ID] = &appEnlace{Red: d.Red, Fase: "esperando"}
			}
		}
		e.mu.Unlock()
		if len(l) == 0 {
			return
		}
		bien := false
		for _, d := range l {
			n, err := e.traerPuente(d)
			if err != nil {
				log.Printf("enlace: todavía no se puede traer lo de %s: %v", d.Nombre, err)
				e.marcar(d.ID, "esperando", 0)
				continue
			}
			log.Printf("enlace: %s quedó completo aquí, con %d mensajes que faltaban", d.Nombre, n)
			bien = true
		}
		if !bien {
			time.Sleep(espera)
			espera = min(espera*2, calma(10*time.Minute))
		}
	}
}

func (e *Enlace) traerPuente(d *DefPuente) (int, error) {
	s := e.s
	e.marcar(d.ID, "armando", .05)
	var f fichaCopia
	if err := e.json("POST", "/_alo/copia?solo="+d.ID, map[string]any{}, &f, 45*time.Minute); err != nil {
		return 0, err
	}
	var db *piezaCopia
	for i := range f.Puentes {
		if f.Puentes[i].ID == d.ID {
			db = &f.Puentes[i]
		}
	}
	if db == nil {
		return 0, errors.New("tu PC todavía no lo puede entregar")
	}
	dir := filepath.Join(s.carpeta, "llegando-"+d.ID)
	os.RemoveAll(dir)
	defer os.RemoveAll(dir)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return 0, err
	}
	e.mu.Lock()
	p := pedidoCopia{HS: e.d.HS, Token: e.d.Token}
	e.mu.Unlock()
	hecho, total := int64(0), max(1, f.Registro+db.Bytes)
	suma := func(n int64) {
		hecho += n
		e.marcar(d.ID, "trayendo", .2+.7*float64(hecho)/float64(total))
	}
	gz, nuevo := filepath.Join(dir, "registro.gz"), filepath.Join(dir, "puente.db")
	if err := p.bajar("/_alo/copia/"+f.ID+"/registro.gz", gz, f.Registro, suma); err != nil {
		return 0, err
	}
	if err := p.bajar("/_alo/copia/"+f.ID+"/"+d.ID+".db", nuevo, db.Bytes, suma); err != nil {
		return 0, err
	}
	n, err := s.sumarChats(gz, d)
	if err != nil {
		return 0, err
	}
	destino := filepath.Join(s.carpeta, "puentes", d.ID)
	_ = os.MkdirAll(destino, 0o755)
	if _, err := os.Stat(filepath.Join(destino, "puente.db")); err == nil {
		return n, nil // la conectaron mientras tanto: se queda la suya
	}
	if err := os.Rename(nuevo, filepath.Join(destino, "puente.db")); err != nil {
		return n, err
	}
	if r, err := e.pedir("DELETE", "/_alo/copia/"+f.ID, nil, "", 10*time.Second); err == nil {
		r.Body.Close()
	}
	if s.gestor != nil {
		go s.gestor.preparar(d.ID)
	}
	return n, nil
}

/* suma los mensajes que no teníamos de los chats de esa app. Los que ya estaban (mismo identificador) no se tocan */
func (s *Servidor) sumarChats(gz string, d *DefPuente) (int, error) {
	leer := func(f func(*Registro)) error {
		a, err := os.Open(gz)
		if err != nil {
			return err
		}
		defer a.Close()
		z, err := gzip.NewReader(a)
		if err != nil {
			return err
		}
		dec := json.NewDecoder(z)
		for {
			r := &Registro{}
			if err := dec.Decode(r); err == io.EOF {
				return nil
			} else if err != nil {
				return fmt.Errorf("la copia llegó dañada: %w", err)
			}
			f(r)
		}
	}
	suyos := map[string]bool{} // el PC de una versión anterior manda todos los chats: solo interesan los de esta app
	if err := leer(func(r *Registro) {
		if r.K == "evento" && r.E != nil && r.E.Clave != nil && r.E.Tipo == "m.room.member" && d.esDe(*r.E.Clave) && !strings.HasPrefix(*r.E.Clave, "@"+d.Bot+":") {
			suyos[r.E.Sala] = true
		}
	}); err != nil {
		return 0, err
	}
	n := 0
	err := leer(func(r *Registro) {
		s.mu.Lock()
		defer s.mu.Unlock()
		switch {
		case r.K == "usuario" && r.U != nil && d.esDe(r.U.ID) && s.usuarios[r.U.ID] == nil:
			s.guardar(&Registro{K: "usuario", U: r.U})
		case r.K == "evento" && r.E != nil && suyos[r.E.Sala] && s.eventos[r.E.ID] == nil:
			ev := *r.E
			ev.Pos, ev.Afuera = 0, true
			s.guardar(&Registro{K: "evento", E: &ev})
			n++
		}
	})
	return n, err
}

/* ---------------- el PC recibe lo que hiciste en el celu ---------------- */

var (
	reEvento = regexp.MustCompile(`^\$[A-Za-z0-9]{32}$`)
	reSala   = regexp.MustCompile(`^![A-Za-z0-9]{18}:`)
)

func (s *Servidor) rutasEnlace(m *http.ServeMux) {
	m.HandleFunc("GET /_alo/enlace", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if s.enlace == nil {
			responder(w, 200, map[string]any{"enlace": nil})
			return
		}
		responder(w, 200, map[string]any{"enlace": s.enlace.estado()})
	}))
	m.HandleFunc("POST /_alo/enlace", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var l loteEnlace
		if ses.Puente != "" || leerJSON(r, &l) != nil {
			fallo(w, 400, "M_BAD_JSON", "Eso no es un envío")
			return
		}
		s.mu.Lock()
		defer s.mu.Unlock()
		for _, e := range l.Eventos {
			if msj := s.recibirEvento(ses, e); msj != "" {
				log.Printf("enlace: no se aceptó %s de %s: %s", e.Tipo, ses.Usuario, msj)
			}
		}
		for _, x := range l.Recibos {
			if sala := s.salas[x.Sala]; sala != nil && sala.Miembro[ses.Usuario] == "join" {
				s.marcarLeido(sala, ses.Usuario, x.Ev, nil)
			}
		}
		for _, id := range l.Teclas {
			if sala := s.salas[id]; sala != nil && sala.Miembro[ses.Usuario] == "join" {
				if s.teclas[id] == nil {
					s.teclas[id] = map[string]int64{}
				}
				s.teclas[id][ses.Usuario] = ahoraMs() + 8000
				s.posTeclas[id] = s.avanzar()
			}
		}
		if p := l.Presencia; p != nil && (p.Elegida == "online" || p.Elegida == "unavailable" || p.Elegida == "offline") {
			if y := s.presencia[ses.Usuario]; y == nil || y.Elegida != p.Elegida || y.Mensaje != p.Mensaje || y.Alo != p.Alo || y.Emoji != p.Emoji || y.Fondo != p.Fondo {
				s.guardar(&Registro{K: "presencia", Usr: ses.Usuario, Pres: &Presencia{Elegida: p.Elegida, Mensaje: limitar(p.Mensaje, 140), Alo: limitar(p.Alo, 20), Emoji: limitar(p.Emoji, 16), Fondo: limitar(p.Fondo, 4)}})
			}
			if l.Ahora == p.Elegida {
				s.marcarVivo(ses.Usuario)
			}
		}
		responder(w, 200, map[string]any{})
	}))
	m.HandleFunc("PUT /_alo/enlace/medio/{id}", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		id := r.PathValue("id")
		if !reMedio.MatchString(id) || ses.Puente != "" {
			fallo(w, 400, "M_INVALID_PARAM", "Ese nombre no sirve")
			return
		}
		base := filepath.Join(s.carpeta, "medios", id)
		if _, err := os.Stat(base); err == nil {
			fallo(w, 409, "M_CONFLICT", "Ya está")
			return
		}
		tmp := base + "." + aleatorio(6)
		f, err := os.OpenFile(tmp, os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0o600)
		if err != nil {
			fallo(w, 500, "M_UNKNOWN", "No se pudo guardar")
			return
		}
		_, err = io.Copy(f, http.MaxBytesReader(w, r.Body, maxMedio))
		if c := f.Close(); err == nil {
			err = c
		}
		if err != nil {
			os.Remove(tmp)
			fallo(w, 413, "M_TOO_LARGE", "No llegó completo")
			return
		}
		meta, _ := json.Marshal(map[string]any{"tipo": r.Header.Get("Content-Type"), "de": ses.Usuario})
		_ = os.WriteFile(base+".json", meta, 0o600)
		_ = os.Rename(tmp, base)
		responder(w, 200, map[string]any{})
	}))
}

/* con s.mu tomado. Devuelve por qué no, o "" si quedó (o ya estaba). Las mismas reglas que si lo hubiera hecho aquí. */
func (s *Servidor) recibirEvento(ses *Sesion, e *Evento) string {
	if e == nil || !reEvento.MatchString(e.ID) || e.De != ses.Usuario || len(e.Contenido) == 0 || e.Contenido[0] != '{' {
		return "no es válido"
	}
	if s.eventos[e.ID] != nil {
		return ""
	}
	sala := s.salas[e.Sala]
	switch {
	case sala == nil:
		if e.Tipo != "m.room.create" || !reSala.MatchString(e.Sala) || !strings.HasSuffix(e.Sala, ":"+s.cfg.Nombre) {
			return "no existe ese chat"
		}
	case e.Clave == nil:
		if sala.Miembro[ses.Usuario] != "join" {
			return "no está en ese chat"
		}
		if e.Tipo == "m.room.redaction" {
			var c struct {
				R string `json:"redacts"`
			}
			_ = json.Unmarshal(e.Contenido, &c)
			if o := s.eventos[c.R]; o == nil || o.Sala != e.Sala || o.De != ses.Usuario {
				return "solo se borra lo propio"
			}
		}
	default:
		recien := len(sala.Eventos) == 1 && sala.Eventos[0].De == ses.Usuario // la acaba de crear: entra él mismo
		if !recien && !s.puedeEstado(sala, ses, e.Tipo, *e.Clave, e.Contenido) {
			return "no puede cambiar eso"
		}
		if e.Tipo == "m.room.member" && *e.Clave != ses.Usuario && s.usuarios[*e.Clave] == nil {
			return "no existe esa persona"
		}
	}
	ts := min(e.TS, ahoraMs()+60000)
	s.guardar(&Registro{K: "evento", E: &Evento{ID: e.ID, Tipo: e.Tipo, Sala: e.Sala, De: e.De, TS: ts, Contenido: e.Contenido, Clave: e.Clave}})
	return ""
}

/* a quién le puedes hablar: también la gente que está en el otro servidor */
func (e *Enlace) buscar(termino string, n int) []any {
	var r struct {
		L []struct {
			ID     string `json:"user_id"`
			Nombre string `json:"display_name"`
		} `json:"results"`
	}
	if e.json("POST", "/_matrix/client/v3/user_directory/search", map[string]any{"search_term": termino, "limit": n}, &r, 6*time.Second) != nil {
		return nil
	}
	out := []any{}
	e.s.mu.Lock()
	for _, x := range r.L {
		e.s.conocer(x.ID, x.Nombre)
		out = append(out, map[string]any{"user_id": x.ID, "display_name": x.Nombre})
	}
	e.s.mu.Unlock()
	return out
}
