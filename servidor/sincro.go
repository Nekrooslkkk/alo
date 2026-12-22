// Servidor de Aló! · sincro.go — /sync: lo nuevo para cada equipo desde la última vez (Matrix, lo básico).
// Si no hay nada nuevo, la conexión espera (hasta 30 s) y responde apenas llega algo: así el chat es instantáneo.
package main

import (
	"encoding/json"
	"net/http"
	"sort"
	"strconv"
	"strings"
	"time"
)

func leerDesde(t string) int64 {
	t = strings.TrimLeft(t, "sp")
	n, _ := strconv.ParseInt(t, 10, 64)
	return n
}

func limiteFiltro(f string) int {
	lim := 20
	if strings.HasPrefix(strings.TrimSpace(f), "{") {
		var fl struct {
			Room struct {
				Timeline struct {
					Limit int `json:"limit"`
				} `json:"timeline"`
			} `json:"room"`
		}
		if json.Unmarshal([]byte(f), &fl) == nil && fl.Room.Timeline.Limit > 0 {
			lim = fl.Room.Timeline.Limit
		}
	}
	if lim > 100 {
		lim = 100
	}
	return lim
}

func (s *Servidor) sincro(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	q := r.URL.Query()
	if s.push != nil && q.Get("enlace") == "" { // mientras está mirando Aló! en ese equipo, no se le manda aviso (push.go)
		s.push.usando(ses.Token, true)
		defer s.push.usando(ses.Token, false)
	}
	desde := leerDesde(q.Get("since"))
	espera, _ := strconv.Atoi(q.Get("timeout"))
	if espera > 30000 {
		espera = 30000
	}
	lim := limiteFiltro(q.Get("filter"))
	limite := time.Now().Add(time.Duration(espera) * time.Millisecond)
	for {
		s.mu.Lock()
		if s.sesiones[ses.Token] == nil && ses.Puente == "" { // le cerraron la cuenta a distancia: ni un mensaje más
			s.mu.Unlock()
			responder(w, 401, map[string]any{"errcode": "M_UNKNOWN_TOKEN", "error": "La sesión no existe o se cerró", "soft_logout": false})
			return
		}
		if q.Get("enlace") == "" { // el celu que refleja los chats no es la persona mirando
			s.marcarVivo(ses.Usuario)
		}
		resp, hay := s.armarSincro(ses, desde, lim)
		ch := s.aviso
		s.mu.Unlock()
		if desde == 0 {
			responderPesado(w, resp)
			return
		}
		if hay || !time.Now().Before(limite) {
			responder(w, 200, resp)
			return
		}
		select {
		case <-ch:
		case <-time.After(time.Until(limite)):
		case <-r.Context().Done():
			return
		}
	}
}

/* la presencia vuelve a lo elegido apenas el equipo da señales */
func (s *Servidor) marcarVivo(u string) {
	s.visto[u] = ahoraMs()
	if p := s.presencia[u]; p != nil {
		p.Activo = ahoraMs()
		if p.Ahora != p.Elegida {
			p.Ahora = p.Elegida
			p.Pos = s.avanzar()
		}
	}
}

func (s *Servidor) armarSincro(ses *Sesion, desde int64, lim int) (map[string]any, bool) {
	u := ses.Usuario
	unidas, invit, salidas := map[string]any{}, map[string]any{}, map[string]any{}
	hay := false
	companeros := map[string]bool{u: true}
	nuevos := map[string]bool{}
	for id, sala := range s.salas {
		mem, pm := sala.Miembro[u], sala.PosMiembro[u]
		switch mem {
		case "join":
			nueva := desde == 0 || pm > desde
			for v, m := range sala.Miembro {
				if m == "join" || m == "invite" {
					companeros[v] = true
					if nueva {
						nuevos[v] = true
					}
				}
			}
			if j := s.salaUnida(sala, ses, desde, lim, nueva); j != nil {
				unidas[id] = j
				hay = true
			}
		case "invite":
			if desde == 0 || pm > desde {
				invit[id] = map[string]any{"invite_state": map[string]any{"events": s.estadoResumido(sala, u)}}
				hay = true
			}
		case "leave", "ban":
			if desde != 0 && pm > desde {
				e := sala.Estado["m.room.member\x1f"+u]
				salidas[id] = map[string]any{"timeline": map[string]any{"events": []any{s.paraCliente(e, ses)}}, "state": map[string]any{"events": []any{}}}
				hay = true
			}
		}
	}
	cuenta := []any{}
	for tipo, d := range s.datos[u] {
		if desde == 0 || d.Pos > desde {
			cuenta = append(cuenta, map[string]any{"type": tipo, "content": d.C})
			hay = true
		}
	}
	pres := []any{}
	for v := range companeros {
		p := s.presencia[v]
		if p == nil || !(desde == 0 || p.Pos > desde || nuevos[v]) {
			continue
		}
		c := map[string]any{"presence": p.Ahora, "last_active_ago": ahoraMs() - p.Activo, "currently_active": p.Ahora == "online"}
		if p.Mensaje != "" {
			c["status_msg"] = p.Mensaje
		}
		if p.Alo != "" {
			c["cl.alo.estado"] = p.Alo
		}
		if p.Emoji != "" {
			c["cl.alo.emoji"] = p.Emoji
		}
		if p.Fondo != "" {
			c["cl.alo.fondo"] = p.Fondo
		}
		if len(p.Hist) > 2 {
			c["cl.alo.historias"] = p.Hist
		}
		pres = append(pres, map[string]any{"type": "m.presence", "sender": v, "content": c})
		if v != u {
			hay = true
		}
	}
	resp := map[string]any{
		"next_batch":                 "s" + strconv.FormatInt(s.pos, 10),
		"rooms":                      map[string]any{"join": unidas, "invite": invit, "leave": salidas},
		"account_data":               map[string]any{"events": cuenta},
		"presence":                   map[string]any{"events": pres},
		"to_device":                  map[string]any{"events": []any{}},
		"device_lists":               map[string]any{"changed": []any{}, "left": []any{}},
		"device_one_time_keys_count": map[string]any{},
	}
	if desde == 0 || s.posAlo > desde {
		resp["cl.alo"] = map[string]any{"app": s.versionWeb(), "servidor": VERSION}
		hay = true
	}
	return resp, hay
}

func (s *Servidor) salaUnida(sala *Sala, ses *Sesion, desde int64, lim int, nueva bool) map[string]any {
	u := ses.Usuario
	var linea []*Evento
	limitada := false
	estado := []any{}
	if nueva {
		todos := sala.Eventos
		if len(todos) > lim {
			linea, limitada = todos[len(todos)-lim:], true
		} else {
			linea = todos
		}
		enLinea := map[string]bool{}
		for _, e := range linea {
			enLinea[e.ID] = true
		}
		claves := make([]string, 0, len(sala.Estado))
		for k := range sala.Estado {
			claves = append(claves, k)
		}
		sort.Strings(claves)
		for _, k := range claves {
			if e := sala.Estado[k]; !enLinea[e.ID] {
				estado = append(estado, s.paraCliente(e, ses))
			}
		}
	} else {
		linea = sala.despues(desde)
		if len(linea) > lim {
			linea, limitada = linea[len(linea)-lim:], true
		}
	}
	efimeros := []any{}
	if nueva || s.posTeclas[sala.ID] > desde {
		ids := []string{}
		ahora := ahoraMs()
		for v, vence := range s.teclas[sala.ID] {
			if vence > ahora {
				ids = append(ids, v)
			}
		}
		sort.Strings(ids)
		efimeros = append(efimeros, map[string]any{"type": "m.typing", "content": map[string]any{"user_ids": ids}})
	}
	rec := map[string]any{}
	for v, r := range s.recibos[sala.ID] {
		if nueva || r.Pos > desde {
			ev, _ := rec[r.Ev].(map[string]any)
			if ev == nil {
				ev = map[string]any{"m.read": map[string]any{}}
				rec[r.Ev] = ev
			}
			ev["m.read"].(map[string]any)[v] = map[string]any{"ts": r.TS}
		}
	}
	if len(rec) > 0 {
		efimeros = append(efimeros, map[string]any{"type": "m.receipt", "content": rec})
	}
	/* los datos de la sala (archivado, fijado, silenciado…) que cambiaron */
	datos := []any{}
	for tipo, d := range s.datosSala[u][sala.ID] {
		if nueva || d.Pos > desde {
			datos = append(datos, map[string]any{"type": tipo, "content": d.C})
		}
	}
	if !nueva && len(linea) == 0 && len(efimeros) == 0 && len(datos) == 0 {
		return nil
	}
	eventos := make([]any, 0, len(linea))
	for _, e := range linea {
		eventos = append(eventos, s.paraCliente(e, ses))
	}
	previo := ""
	if len(linea) > 0 {
		previo = "p" + strconv.FormatInt(linea[0].Pos-1, 10)
	}
	return map[string]any{
		"timeline":             map[string]any{"events": eventos, "limited": limitada, "prev_batch": previo},
		"state":                map[string]any{"events": estado},
		"ephemeral":            map[string]any{"events": efimeros},
		"account_data":         map[string]any{"events": datos},
		"summary":              s.resumen(sala, u),
		"unread_notifications": map[string]any{"notification_count": s.sinLeer(sala, u), "highlight_count": 0},
	}
}

func (s *Servidor) resumen(sala *Sala, u string) map[string]any {
	heroes, unidos, invitados := []string{}, 0, 0
	for v, m := range sala.Miembro {
		if m == "join" {
			unidos++
		} else if m == "invite" {
			invitados++
		}
		if v != u && (m == "join" || m == "invite") {
			heroes = append(heroes, v)
		}
	}
	sort.Strings(heroes)
	if len(heroes) > 5 {
		heroes = heroes[:5]
	}
	return map[string]any{"m.heroes": heroes, "m.joined_member_count": unidos, "m.invited_member_count": invitados}
}

/* mensajes de otros después de mi último recibo de lectura */
func (s *Servidor) sinLeer(sala *Sala, u string) int {
	desde := sala.PosMiembro[u]
	if r := s.recibos[sala.ID][u]; r != nil && r.EvPos > desde {
		desde = r.EvPos
	}
	n := 0
	for _, e := range sala.despues(desde) {
		if e.Tipo == "m.room.message" && e.De != u {
			n++
		}
	}
	return n
}

/* lo que ve alguien invitado antes de entrar */
func (s *Servidor) estadoResumido(sala *Sala, u string) []any {
	out := []any{}
	for k, e := range sala.Estado {
		t := e.Tipo
		if t == "m.room.create" || t == "m.room.name" || t == "m.room.join_rules" || t == "m.room.avatar" || t == "m.room.member" ||
			t == "m.bridge" || t == "uk.half-shot.bridge" {
			out = append(out, map[string]any{"type": t, "state_key": *e.Clave, "sender": e.De, "content": e.Contenido})
		}
		_ = k
	}
	return out
}

func (s *Servidor) paraCliente(e *Evento, ses *Sesion) map[string]any {
	m := map[string]any{"event_id": e.ID, "type": e.Tipo, "room_id": e.Sala, "sender": e.De, "origin_server_ts": e.TS, "content": e.Contenido}
	if e.Clave != nil {
		m["state_key"] = *e.Clave
	}
	sin := map[string]any{"age": ahoraMs() - e.TS}
	if e.Txn != "" && ses != nil && e.TxnDisp == ses.Dispositivo {
		sin["transaction_id"] = e.Txn
	}
	if e.Tipo == "m.room.redaction" {
		var c struct {
			Redacts string `json:"redacts"`
		}
		if json.Unmarshal(e.Contenido, &c) == nil && c.Redacts != "" {
			m["redacts"] = c.Redacts
		}
	}
	if e.Redactado != "" {
		sin["redacted_because"] = map[string]any{"event_id": e.Redactado, "type": "m.room.redaction"}
	}
	m["unsigned"] = sin
	return m
}
