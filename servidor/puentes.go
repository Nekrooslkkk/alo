// Servidor de Aló! · puentes.go — la API de "appservices" de Matrix: lo que necesitan los puentes
// (mautrix-whatsapp, mautrix-instagram, mautrix-meta, mautrix-telegram) para meter WhatsApp, Instagram,
// Messenger y Telegram adentro de Aló!.
//   - Cada puente tiene su registro: un token para hablarle al servidor (as_token), uno con que el servidor le habla
//     a él (hs_token), su bot (@whatsappbot) y el prefijo de sus "fantasmas" (@whatsapp_56912345678 = un contacto).
//   - El puente actúa como su bot o como cualquiera de sus fantasmas con ?user_id=.
//   - El registro de "doble títere" puede actuar como las personas de verdad: así lo que escribes en el WhatsApp
//     del celu aparece como tuyo en Aló!, y lo que lees allá queda leído acá.
//   - El servidor le manda al puente, en "transacciones", todo lo que pasa en las salas donde tiene fantasmas.
package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

type Appservice struct {
	ID      string `json:"id"`
	URL     string `json:"url"` // vacío: no recibe transacciones (el doble títere)
	ASToken string `json:"as_token"`
	HSToken string `json:"hs_token"`
	Bot     string `json:"bot"`     // parte local del bot
	Prefijo string `json:"prefijo"` // parte local de sus fantasmas: whatsapp_
	Todos   bool   `json:"todos"`   // doble títere: puede actuar como cualquier persona de este servidor

	hecho int64         // hasta dónde le llegó todo
	parar chan struct{} // cierra el repartidor
	falla string        // último problema al entregarle cosas
}

/* ¿es de este puente? (su bot o uno de sus fantasmas) */
func (a *Appservice) esSuyo(s *Servidor, uid string) bool {
	local, srv, ok := strings.Cut(strings.TrimPrefix(uid, "@"), ":")
	if !ok || srv != s.cfg.Nombre {
		return false
	}
	return local == a.Bot || (a.Prefijo != "" && strings.HasPrefix(local, a.Prefijo))
}

func (s *Servidor) esFantasma(uid string) bool {
	for _, a := range s.appservices {
		if !a.Todos && a.esSuyo(s, uid) {
			return true
		}
	}
	return false
}

/* alta (o cambio) de un puente; con s.mu tomado */
func (s *Servidor) ponerAppservice(a *Appservice) {
	if v := s.appservices[a.ID]; v != nil {
		delete(s.porToken, v.ASToken)
		if v.parar != nil {
			close(v.parar)
		}
		a.hecho = v.hecho
	} else if h, ok := s.leerHechos()[a.ID]; ok && h <= s.pos {
		a.hecho = h
	} else {
		a.hecho = s.pos // uno nuevo parte desde ahora (no le llega toda la historia del servidor)
	}
	s.appservices[a.ID] = a
	s.porToken[a.ASToken] = a
	if a.URL != "" {
		a.parar = make(chan struct{})
		go s.repartir(a)
	}
}

func (s *Servidor) quitarAppservice(id string) {
	if a := s.appservices[id]; a != nil {
		delete(s.porToken, a.ASToken)
		delete(s.appservices, id)
		if a.parar != nil {
			close(a.parar)
		}
	}
}

/* la sesión con que actúa un puente: su bot, o el usuario de ?user_id= si le corresponde. Con s.mu tomado. */
func (s *Servidor) sesionPuente(a *Appservice, r *http.Request) (*Sesion, string, string) {
	uid := r.URL.Query().Get("user_id")
	if uid == "" {
		uid = s.idDe(a.Bot)
	}
	switch {
	case a.esSuyo(s, uid):
		if s.usuarios[uid] == nil {
			s.crearFantasma(uid)
		}
	case a.Todos && s.usuarios[uid] != nil && !s.esFantasma(uid):
	default:
		return nil, "M_FORBIDDEN", "Este puente no puede actuar como " + uid
	}
	return &Sesion{Token: a.ASToken, Usuario: uid, Dispositivo: "PUENTE_" + strings.ToUpper(a.ID), Puente: a.ID}, "", ""
}

func (s *Servidor) crearFantasma(uid string) *Usuario {
	local := strings.TrimPrefix(strings.SplitN(uid, ":", 2)[0], "@")
	u := &Usuario{ID: uid, Local: local, Nombre: local, Creado: ahoraMs()}
	s.guardar(&Registro{K: "usuario", U: u})
	return s.usuarios[uid]
}

/* POST /register con type m.login.application_service */
func (s *Servidor) registrarFantasma(w http.ResponseWriter, r *http.Request, local string) {
	tok := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	if tok == "" {
		tok = r.URL.Query().Get("access_token")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	a := s.porToken[tok]
	if a == nil {
		fallo(w, 401, "M_UNKNOWN_TOKEN", "Ese token no es de ningún puente")
		return
	}
	uid := s.idDe(strings.ToLower(strings.TrimSpace(local)))
	if !a.esSuyo(s, uid) {
		fallo(w, 400, "M_EXCLUSIVE", "Ese nombre no le corresponde a este puente")
		return
	}
	if s.usuarios[uid] != nil {
		fallo(w, 400, "M_USER_IN_USE", "Ya existe")
		return
	}
	s.crearFantasma(uid)
	responder(w, 200, map[string]any{"user_id": uid, "home_server": s.cfg.Nombre})
}

/* POST /_matrix/client/v1/appservice/{id}/ping: el puente pregunta si el servidor lo alcanza */
func (s *Servidor) pingPuente(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c struct {
		Txn string `json:"transaction_id"`
	}
	_ = leerJSON(r, &c)
	s.mu.Lock()
	a := s.appservices[r.PathValue("id")]
	s.mu.Unlock()
	if a == nil || ses.Puente != a.ID {
		fallo(w, 403, "M_FORBIDDEN", "Ese no es tu puente")
		return
	}
	if a.URL == "" {
		fallo(w, 400, "M_URL_NOT_SET", "Este puente no tiene dirección")
		return
	}
	cuerpo, _ := json.Marshal(map[string]string{"transaction_id": c.Txn})
	req, _ := http.NewRequest("POST", strings.TrimRight(a.URL, "/")+"/_matrix/app/v1/ping", bytes.NewReader(cuerpo))
	req.Header.Set("Authorization", "Bearer "+a.HSToken)
	req.Header.Set("Content-Type", "application/json")
	t := time.Now()
	resp, err := (&http.Client{Timeout: 15 * time.Second}).Do(req)
	if err != nil {
		if errors.Is(err, http.ErrHandlerTimeout) || strings.Contains(err.Error(), "Timeout") {
			fallo(w, 504, "M_CONNECTION_TIMEOUT", "El puente no contestó a tiempo")
		} else {
			fallo(w, 502, "M_CONNECTION_FAILED", "No se pudo llegar al puente: "+err.Error())
		}
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		responder(w, 502, map[string]any{"errcode": "M_BAD_STATUS", "error": "El puente contestó con error", "status": resp.StatusCode, "body": string(b)})
		return
	}
	responder(w, 200, map[string]int64{"duration_ms": time.Since(t).Milliseconds()})
}

/* ---------------- transacciones: el servidor le cuenta al puente lo que pasó ---------------- */

func (s *Servidor) leInteresa(a *Appservice, sala *Sala) bool {
	for v, m := range sala.Miembro {
		if (m == "join" || m == "invite") && a.esSuyo(s, v) {
			return true
		}
	}
	return false
}

/* lo que le falta recibir al puente (máximo n eventos); con s.mu tomado */
/* lo que la persona cambió en un chat y la app de verdad tiene que saber: archivar/fijar (m.tag), silenciar y «no leído» */
var datosParaPuentes = map[string]bool{"m.tag": true, "com.beeper.mute": true, "m.marked_unread": true}

func (s *Servidor) pendientes(a *Appservice, n int) (eventos []*Evento, efimeros []any, hasta int64) {
	hasta = s.pos
	salas := []*Sala{}
	for _, sala := range s.salas {
		nuevos := sala.despues(a.hecho)
		interesa := s.leInteresa(a, sala)
		if interesa {
			salas = append(salas, sala)
		}
		for _, e := range nuevos {
			if e.Afuera { // lo que llegó copiado de tu otro equipo ya salió por la app de verdad: si se le entregara al puente, lo mandaría OTRA VEZ
				continue
			}
			if interesa || a.esSuyo(s, e.De) || (e.Clave != nil && a.esSuyo(s, *e.Clave)) {
				eventos = append(eventos, e)
			}
		}
	}
	sort.Slice(eventos, func(i, j int) bool { return eventos[i].Pos < eventos[j].Pos })
	if len(eventos) > n {
		eventos = eventos[:n]
		hasta = eventos[n-1].Pos
	}
	for _, sala := range salas {
		if p := s.posTeclas[sala.ID]; p > a.hecho && p <= hasta {
			ids := []string{}
			for v, vence := range s.teclas[sala.ID] {
				if vence > ahoraMs() {
					ids = append(ids, v)
				}
			}
			sort.Strings(ids)
			efimeros = append(efimeros, map[string]any{"type": "m.typing", "room_id": sala.ID, "content": map[string]any{"user_ids": ids}})
		}
		rec := map[string]any{}
		for v, r := range s.recibos[sala.ID] {
			if r.Pos > a.hecho && r.Pos <= hasta {
				dato := map[string]any{"ts": r.TS}
				if len(r.Extra) > 0 {
					var extra map[string]any
					if json.Unmarshal(r.Extra, &extra) == nil {
						for k, x := range extra {
							dato[k] = x
						}
					}
				}
				ev, _ := rec[r.Ev].(map[string]any)
				if ev == nil {
					ev = map[string]any{"m.read": map[string]any{}}
					rec[r.Ev] = ev
				}
				ev["m.read"].(map[string]any)[v] = dato
			}
		}
		if len(rec) > 0 {
			efimeros = append(efimeros, map[string]any{"type": "m.receipt", "room_id": sala.ID, "content": rec})
		}
	}
	/* los cambios de la persona en los chats de este puente (archivar, fijar, silenciar): van como eventos */
	for _, sala := range salas {
		for u, porSala := range s.datosSala {
			if s.esFantasma(u) {
				continue
			}
			for tipo, d := range porSala[sala.ID] {
				if !datosParaPuentes[tipo] || d.Puente != "" || d.Pos <= a.hecho || d.Pos > hasta {
					continue
				}
				ev := map[string]any{"type": tipo, "room_id": sala.ID, "sender": u, "content": d.C,
					"origin_server_ts": ahoraMs(), "event_id": fmt.Sprintf("$alo_dato_%d", d.Pos)}
				if len(d.Prev) > 0 {
					ev["unsigned"] = map[string]any{"prev_content": d.Prev}
				}
				efimeros = append(efimeros, map[string]any{"cl.alo.dato": ev})
			}
		}
	}
	return
}

func (s *Servidor) repartir(a *Appservice) {
	espera := time.Second
	cliente := &http.Client{Timeout: 90 * time.Second}
	for {
		s.mu.Lock()
		eventos, efimeros, hasta := s.pendientes(a, 100)
		desde := a.hecho
		ch := s.aviso
		listos := make([]any, 0, len(eventos))
		for _, e := range eventos {
			listos = append(listos, s.paraCliente(e, nil))
		}
		efi := efimeros[:0:0]
		for _, x := range efimeros {
			if m, ok := x.(map[string]any); ok && m["cl.alo.dato"] != nil {
				listos = append(listos, m["cl.alo.dato"])
				continue
			}
			efi = append(efi, x)
		}
		efimeros = efi
		s.mu.Unlock()
		if len(listos) == 0 && len(efimeros) == 0 {
			s.mu.Lock()
			if hasta > a.hecho {
				a.hecho = hasta
			}
			s.mu.Unlock()
			select {
			case <-ch:
			case <-time.After(30 * time.Second):
				s.mu.Lock()
				s.guardarHechos()
				s.mu.Unlock()
			case <-a.parar:
				return
			}
			continue
		}
		cuerpo, _ := json.Marshal(map[string]any{"events": listos, "ephemeral": efimeros, "de.sorunome.msc2409.ephemeral": efimeros})
		txn := fmt.Sprintf("alo_%d_%d", desde, hasta)
		req, _ := http.NewRequest("PUT", strings.TrimRight(a.URL, "/")+"/_matrix/app/v1/transactions/"+txn, bytes.NewReader(cuerpo))
		req.Header.Set("Authorization", "Bearer "+a.HSToken)
		req.Header.Set("Content-Type", "application/json")
		resp, err := cliente.Do(req)
		if err == nil {
			io.Copy(io.Discard, io.LimitReader(resp.Body, 1<<16))
			resp.Body.Close()
			if resp.StatusCode != 200 {
				err = fmt.Errorf("contestó %d", resp.StatusCode)
			}
		}
		if err != nil {
			s.mu.Lock()
			if a.falla == "" {
				log.Printf("puente %s: no se le pudo entregar lo nuevo (%v); se reintenta", a.ID, err)
			}
			a.falla = err.Error()
			s.mu.Unlock()
			select {
			case <-time.After(espera):
			case <-a.parar:
				return
			}
			if espera < time.Minute {
				espera *= 2
			}
			continue
		}
		espera = time.Second
		s.mu.Lock()
		if a.falla != "" {
			log.Printf("puente %s: entregas al día otra vez", a.ID)
		}
		a.falla = ""
		a.hecho = hasta
		s.guardarHechos()
		s.mu.Unlock()
	}
}

/* hasta dónde le llegó todo a cada puente (para no repetirle ni saltarse nada al reiniciar) */
func (s *Servidor) leerHechos() map[string]int64 {
	m := map[string]int64{}
	if b, err := os.ReadFile(filepath.Join(s.carpeta, "puentes-al-dia.json")); err == nil {
		_ = json.Unmarshal(b, &m)
	}
	return m
}

func (s *Servidor) guardarHechos() {
	m := map[string]int64{}
	for id, a := range s.appservices {
		if a.URL != "" {
			m[id] = a.hecho
		}
	}
	b, _ := json.Marshal(m)
	tmp := filepath.Join(s.carpeta, "puentes-al-dia.json.tmp")
	if os.WriteFile(tmp, b, 0o600) == nil {
		_ = os.Rename(tmp, filepath.Join(s.carpeta, "puentes-al-dia.json"))
	}
}

/* ---------------- lo que piden los puentes además de lo de siempre ---------------- */

/* PUT /rooms/{sala}/redact/{evento}/{txn}: borrar un mensaje */
func (s *Servidor) borrar(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var c map[string]any
	_ = leerJSON(r, &c)
	if c == nil {
		c = map[string]any{}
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
	obj := s.eventos[r.PathValue("evento")]
	if obj == nil || obj.Sala != sala.ID {
		fallo(w, 404, "M_NOT_FOUND", "No existe ese mensaje")
		return
	}
	if obj.De != ses.Usuario && ses.Puente == "" {
		fallo(w, 403, "M_FORBIDDEN", "Solo puedes borrar tus mensajes")
		return
	}
	txn := r.PathValue("txn")
	if txn != "" {
		if id, ok := s.txns[ses.Dispositivo+"|"+sala.ID+"|"+txn]; ok {
			responder(w, 200, map[string]string{"event_id": id})
			return
		}
	}
	c["redacts"] = obj.ID
	e := s.eventoTS(sala.ID, ses.Usuario, "m.room.redaction", nil, c, txn, ses.Dispositivo, s.tsPedido(r, ses))
	responder(w, 200, map[string]string{"event_id": e.ID})
}

/* GET /rooms/{sala}/event/{evento} */
func (s *Servidor) verEvento(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	e := s.eventos[r.PathValue("evento")]
	if e == nil || e.Sala != sala.ID || (sala.Miembro[ses.Usuario] != "join" && ses.Puente == "") {
		fallo(w, 404, "M_NOT_FOUND", "No existe ese evento")
		return
	}
	responder(w, 200, s.paraCliente(e, ses))
}

/* GET /rooms/{sala}/state/{tipo}/{clave}: un estado (el contenido, o el evento entero con ?format=event) */
func (s *Servidor) verUnEstado(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	if m := sala.Miembro[ses.Usuario]; m != "join" && m != "invite" && ses.Puente == "" {
		fallo(w, 403, "M_FORBIDDEN", "No estás en esa sala")
		return
	}
	e := sala.Estado[r.PathValue("tipo")+"\x1f"+r.PathValue("clave")]
	if e == nil {
		fallo(w, 404, "M_NOT_FOUND", "No hay ese estado")
		return
	}
	if r.URL.Query().Get("format") == "event" {
		responder(w, 200, s.paraCliente(e, ses))
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Write(e.Contenido)
}

/* GET /rooms/{sala}/members */
func (s *Servidor) verMiembros(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sala := s.salaDe(w, r)
	if sala == nil {
		return
	}
	filtro := r.URL.Query().Get("membership")
	out := []any{}
	for v, m := range sala.Miembro {
		if filtro != "" && m != filtro {
			continue
		}
		if e := sala.Estado["m.room.member\x1f"+v]; e != nil {
			out = append(out, s.paraCliente(e, ses))
		}
	}
	responder(w, 200, map[string]any{"chunk": out})
}

/* POST /rooms/{sala}/kick y /ban: sacar a alguien (los puentes lo usan cuando alguien deja un grupo) */
func (s *Servidor) echar(membresia string) manejador {
	return func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct {
			Usuario string `json:"user_id"`
			Motivo  string `json:"reason"`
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
		cont := map[string]any{"membership": membresia}
		if c.Motivo != "" {
			cont["reason"] = c.Motivo
		}
		s.eventoTS(sala.ID, ses.Usuario, "m.room.member", ptr(c.Usuario), cont, "", "", s.tsPedido(r, ses))
		responder(w, 200, map[string]any{})
	}
}

/* el puente puede ponerle la hora de WhatsApp a lo que manda (?ts=), así la historia queda en orden */
func (s *Servidor) tsPedido(r *http.Request, ses *Sesion) int64 {
	if ses == nil || ses.Puente == "" {
		return 0
	}
	var ts int64
	fmt.Sscan(r.URL.Query().Get("ts"), &ts)
	if ts < 0 {
		return 0
	}
	return ts
}

/*
datos por sala (etiquetas, silenciado, no leído…): se guardan en el registro y llegan a cada equipo en /sync.

	Así un chat archivado o silenciado en el celular sigue así en Aló!, y lo que se marque en Aló! no se pierde.
*/
func (s *Servidor) datoDeSala(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	if r.PathValue("usuario") != ses.Usuario {
		fallo(w, 403, "M_FORBIDDEN", "Solo tus datos")
		return
	}
	sala, tipo := r.PathValue("sala"), r.PathValue("tipo")
	var c json.RawMessage
	if r.Method != http.MethodGet && (leerJSON(r, &c) != nil || len(c) == 0 || c[0] != '{') {
		fallo(w, 400, "M_BAD_JSON", "Datos inválidos")
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if r.Method == http.MethodGet {
		if d := s.datoSala(ses.Usuario, sala, tipo); d != nil {
			w.Header().Set("Content-Type", "application/json")
			w.Write(d)
			return
		}
		fallo(w, 404, "M_NOT_FOUND", "No hay datos de ese tipo")
		return
	}
	if s.salas[sala] == nil {
		fallo(w, 404, "M_NOT_FOUND", "No existe esa sala")
		return
	}
	s.guardar(&Registro{K: "dato_sala", Usr: ses.Usuario, Sala: sala, Tipo: tipo, Dato: c, Desde: ses.Puente})
	responder(w, 200, map[string]any{})
}

/* las etiquetas de un chat (m.favourite = fijado, m.lowpriority = archivado…), guardadas como el dato m.tag */
func (s *Servidor) etiquetasDe(u, sala string) map[string]json.RawMessage {
	tags := map[string]json.RawMessage{}
	if c := s.datoSala(u, sala, "m.tag"); c != nil {
		var t struct {
			Tags map[string]json.RawMessage `json:"tags"`
		}
		if json.Unmarshal(c, &t) == nil && t.Tags != nil {
			tags = t.Tags
		}
	}
	return tags
}

func (s *Servidor) etiquetas(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	if r.PathValue("usuario") != ses.Usuario {
		fallo(w, 403, "M_FORBIDDEN", "Solo tus datos")
		return
	}
	sala, tag := r.PathValue("sala"), r.PathValue("tag")
	var c json.RawMessage
	if r.Method == http.MethodPut && (leerJSON(r, &c) != nil || len(c) == 0 || c[0] != '{') {
		fallo(w, 400, "M_BAD_JSON", "Datos inválidos")
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	tags := s.etiquetasDe(ses.Usuario, sala)
	switch r.Method {
	case http.MethodGet:
		responder(w, 200, map[string]any{"tags": tags})
		return
	case http.MethodPut:
		if len(tag) == 0 || len(tag) > 255 {
			fallo(w, 400, "M_INVALID_PARAM", "Etiqueta inválida")
			return
		}
		tags[tag] = c
	case http.MethodDelete:
		delete(tags, tag)
	}
	if s.salas[sala] == nil {
		fallo(w, 404, "M_NOT_FOUND", "No existe esa sala")
		return
	}
	b, _ := json.Marshal(map[string]any{"tags": tags})
	s.guardar(&Registro{K: "dato_sala", Usr: ses.Usuario, Sala: sala, Tipo: "m.tag", Dato: b, Desde: ses.Puente})
	responder(w, 200, map[string]any{})
}

/* reglas de avisos (push rules): lo justo para silenciar un chat como en Matrix. Se guardan en el dato m.push_rules. */
var tiposRegla = []string{"override", "content", "room", "sender", "underride"}

func (s *Servidor) reglasDe(u string) map[string][]map[string]any {
	g := map[string][]map[string]any{}
	for _, t := range tiposRegla {
		g[t] = []map[string]any{}
	}
	if d := s.datos[u]["m.push_rules"]; d != nil {
		var c struct {
			Global map[string][]map[string]any `json:"global"`
		}
		if json.Unmarshal(d.C, &c) == nil {
			for t, v := range c.Global {
				if v != nil {
					g[t] = v
				}
			}
		}
	}
	return g
}

func (s *Servidor) verReglas(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	s.mu.Lock()
	defer s.mu.Unlock()
	responder(w, 200, map[string]any{"global": s.reglasDe(ses.Usuario)})
}

func (s *Servidor) reglaPush(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	tipo, id := r.PathValue("tipo"), r.PathValue("regla")
	valido := false
	for _, t := range tiposRegla {
		valido = valido || t == tipo
	}
	if !valido || id == "" {
		fallo(w, 400, "M_INVALID_PARAM", "Tipo de regla inválido")
		return
	}
	var cuerpo map[string]any
	if r.Method == http.MethodPut && leerJSON(r, &cuerpo) != nil {
		fallo(w, 400, "M_BAD_JSON", "Regla inválida")
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	g := s.reglasDe(ses.Usuario)
	lista, i := g[tipo], -1
	for k, x := range lista {
		if x["rule_id"] == id {
			i = k
		}
	}
	switch r.Method {
	case http.MethodGet:
		if i < 0 {
			fallo(w, 404, "M_NOT_FOUND", "No hay esa regla")
		} else {
			responder(w, 200, lista[i])
		}
		return
	case http.MethodDelete:
		if i < 0 {
			fallo(w, 404, "M_NOT_FOUND", "No hay esa regla")
			return
		}
		g[tipo] = append(lista[:i], lista[i+1:]...)
	case http.MethodPut:
		regla := map[string]any{"rule_id": id, "default": false, "enabled": true, "actions": []any{}}
		for _, k := range []string{"actions", "conditions", "pattern"} {
			if v, ok := cuerpo[k]; ok && v != nil {
				regla[k] = v
			}
		}
		if i >= 0 {
			lista[i] = regla
		} else {
			g[tipo] = append([]map[string]any{regla}, lista...)
		}
	}
	b, _ := json.Marshal(map[string]any{"global": g})
	s.guardar(&Registro{K: "dato", Usr: ses.Usuario, Tipo: "m.push_rules", Dato: b})
	responder(w, 200, map[string]any{})
}
