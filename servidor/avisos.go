// Servidor de Aló! · avisos.go — los avisos para el celu con Aló! cerrado (0.8.1).
//
// Las otras apps avisan pasando por los servidores de Google (FCM). Aló! no: la APK deja una conexión abierta con TU servidor
// (ServicioAvisos.java) y este le manda solo lo que hay que mostrar, ya resumido. Nadie más se entera de quién te escribe.
//
//	GET /_alo/avisos?desde=N&espera=ms  → {pos, avisos: [{sala, red, titulo, quien, grupo, texto, t, llamada}]}
//	desde=0 (la primera vez) solo contesta en qué va, sin avisar lo viejo.
//
// Vale la misma regla que en la app: no suena lo archivado, lo silenciado, las solicitudes ni los estados, ni el historial que
// trae un puente. Y si ya lo leíste en otro equipo (estás en el PC), tampoco.
package main

import (
	"encoding/json"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

const (
	avisoReciente = 10 * time.Minute        // más viejo que esto es historial, no un aviso
	avisoRespiro  = 1200 * time.Millisecond // por si lo estás leyendo en el PC en este momento
)

type Aviso struct {
	Sala    string `json:"sala"`
	Ev      string `json:"ev"` // el mensaje: para marcarlo leído desde el aviso
	Red     string `json:"red"`
	Titulo  string `json:"titulo"` // el chat: la persona o el grupo
	Quien   string `json:"quien,omitempty"`
	Grupo   bool   `json:"grupo,omitempty"`
	Texto   string `json:"texto"`
	Zumbido bool   `json:"zumbido,omitempty"` // el celu vibra distinto (0.9.10)
	T       int64  `json:"t"`
	Llamada bool   `json:"llamada,omitempty"`
}

/* «[https://…](https://…?…)»: así manda el puente de Instagram lo que alguien comparte. En un aviso no dice nada */
var reEnlaceDoble = regexp.MustCompile(`\[https?://[^\]\s]+\]\(https?://[^)\s]+\)`)

var reLlamadaWa = regexp.MustCompile(`(?i)^Incoming (\w+ )?call\. Use the WhatsApp app`)

var (
	reReel       = regexp.MustCompile(`^https://(www\.)?instagram\.com/([^/]+/)?(reels?|tv)/`)
	reTiktok     = regexp.MustCompile(`^https://([a-z]+\.)?tiktok\.com/`)
	reYoutube    = regexp.MustCompile(`^https://((www|m)\.)?(youtube\.com/(watch|shorts|live)|youtu\.be/)`)
	reSoloEnlace = regexp.MustCompile(`^https://\S+$`)
)

func videoDeEnlace(t string) string {
	switch {
	case reReel.MatchString(t):
		return "un reel de Instagram"
	case reTiktok.MatchString(t):
		return "un TikTok"
	case reYoutube.MatchString(t):
		return "un video de YouTube"
	}
	return ""
}

const avisoZumbido = "🔔 ¡Te mandó un zumbido!"

/* el mismo texto con que viaja por WhatsApp o Telegram (js/matrix.js ▸ ZUMBIDO) */
var reZumbido = regexp.MustCompile(`(?i)^\s*🔔\s*¡?\s*zumbido\s*!?\s*$`)

/* el resumen de un mensaje, como en la lista de chats */
func resumenAviso(e *Evento) (texto string, llamada bool) {
	var c struct {
		Tipo   string          `json:"msgtype"`
		Body   string          `json:"body"`
		Nombre string          `json:"filename"`
		Rel    json.RawMessage `json:"m.relates_to"`
		Oculto bool            `json:"cl.alo.oculto"`
		Zumba  bool            `json:"cl.alo.zumbido"`
		Voz    json.RawMessage `json:"org.matrix.msc3245.voice"`
		Lugar  json.RawMessage `json:"cl.alo.lugar"`
		Fuera  string          `json:"external_url"`
		Ig     struct {
			Tipo string `json:"tipo"`
		} `json:"cl.alo.ig"`
		Info struct {
			Gif bool `json:"fi.mau.gif"`
		} `json:"info"`
	}
	if json.Unmarshal(e.Contenido, &c) != nil || c.Oculto || strings.Contains(string(c.Rel), `"m.replace"`) {
		return "", false
	}
	if e.Tipo == "m.sticker" {
		return "🏷️ Sticker", false
	}
	c.Body = strings.TrimSpace(reEnlaceDoble.ReplaceAllString(c.Body, ""))
	if c.Tipo == "m.text" && (c.Zumba || reZumbido.MatchString(c.Body)) {
		return avisoZumbido, false
	}
	switch {
	case strings.Contains(c.Ig.Tipo, "mention") || strings.Contains(c.Fuera, "reel_mention"):
		return "📷 Te mencionó en su historia", false
	case c.Ig.Tipo == "xma_clip" || reReel.MatchString(c.Fuera): // 0.9.5: es un reel, no «un video»
		return "🎬 Te mandó un reel", false
	case c.Ig.Tipo == "xma_media_share":
		return "📷 Te mandó una publicación de Instagram", false
	case c.Tipo == "m.text" && reSoloEnlace.MatchString(c.Body):
		if q := videoDeEnlace(c.Body); q != "" {
			return "🎬 Te mandó " + q, false
		}
	case c.Ig.Tipo == "xma_reel_share" && c.Tipo == "m.text":
		return "Respondió a tu historia: " + c.Body, false
	}
	pie := ""
	if c.Nombre != "" && c.Body != c.Nombre {
		pie = " " + c.Body
	}
	switch {
	case len(c.Lugar) > 0 || c.Tipo == "m.location":
		return "📍 Ubicación", false
	case c.Tipo == "m.image":
		return "📷 Foto" + pie, false
	case c.Tipo == "m.video" && c.Info.Gif:
		return "🎞️ GIF" + pie, false
	case c.Tipo == "m.video":
		return "🎬 Video" + pie, false
	case c.Tipo == "m.audio" && len(c.Voz) > 0:
		return "🎤 Nota de voz", false
	case c.Tipo == "m.audio":
		return "🎵 Audio", false
	case c.Tipo == "m.file":
		return "📎 " + c.Body, false
	case reLlamadaWa.MatchString(c.Body):
		return "📞 Te está llamando por WhatsApp", true
	case c.Tipo == "m.text" || c.Tipo == "m.emote":
		return c.Body, false
	}
	return "", false // avisos de los puentes y cosas raras: no suenan
}

func (s *Servidor) datoDe(u, sala, tipo string, a any) bool {
	d := s.datosSala[u][sala][tipo]
	return d != nil && json.Unmarshal(d.C, a) == nil
}

/* ¿este chat suena? y cómo se llama. Con s.mu tomado */
func (s *Servidor) chatParaAviso(sala *Sala, u string) (titulo, red string, grupo, suena bool) {
	var tag struct{ Tags map[string]json.RawMessage }
	if s.datoDe(u, sala.ID, "m.tag", &tag) {
		if _, si := tag.Tags["m.lowpriority"]; si {
			return
		}
		if _, si := tag.Tags["cl.alo.estados"]; si {
			return
		}
	}
	var mudo struct {
		Hasta int64 `json:"muted_until"`
	}
	if s.datoDe(u, sala.ID, "com.beeper.mute", &mudo) && (mudo.Hasta < 0 || mudo.Hasta > ahoraMs()) {
		return
	}
	var acep struct{ Aceptada bool }
	aceptada := s.datoDe(u, sala.ID, "cl.alo.aceptada", &acep) && acep.Aceptada
	gente, otro := 0, ""
	for v, m := range sala.Miembro {
		if v == u || (m != "join" && m != "invite") || s.esBotPuente(v) {
			continue
		}
		gente++
		otro = v
	}
	red = "alo"
	for k, e := range sala.Estado {
		if strings.HasPrefix(k, "m.room.name\x1f") {
			var c struct{ Name string }
			_ = json.Unmarshal(e.Contenido, &c)
			titulo = c.Name
		}
		if strings.HasPrefix(k, "m.bridge\x1f") {
			var c struct {
				Bot     string `json:"bridgebot"`
				Tipo    string `json:"com.beeper.room_type.v2"`
				Tipo1   string `json:"com.beeper.room_type"`
				Channel struct {
					ID        string `json:"id"`
					Solicitud bool   `json:"com.beeper.message_request"`
				} `json:"channel"`
			}
			_ = json.Unmarshal(e.Contenido, &c)
			for _, d := range defPuentes {
				if c.Bot == s.idDe(d.Bot) {
					red = d.Red
				}
			}
			if red == "alo" {
				red = "otro"
			}
			if c.Channel.ID == "status@broadcast" || (c.Channel.Solicitud && !aceptada) {
				return "", red, false, false
			}
			t := c.Tipo
			if t == "" {
				t = c.Tipo1
			}
			grupo = t != "" && t != "dm"
		}
	}
	if red == "alo" {
		grupo = gente > 1
	}
	if titulo == "" {
		titulo = s.nombreEn(sala, otro)
	}
	/* WhatsApp: alguien que no está en tus contactos («~») y a quien nunca le has escrito es una solicitud */
	if red == "wa" && !grupo && strings.HasPrefix(titulo, "~") && !aceptada {
		escribi := false
		for i := len(sala.Eventos) - 1; i >= 0 && !escribi; i-- {
			escribi = sala.Eventos[i].De == u && (sala.Eventos[i].Tipo == "m.room.message" || sala.Eventos[i].Tipo == "m.sticker")
		}
		if !escribi {
			return "", red, false, false
		}
	}
	return sinTilde(titulo), red, grupo, gente > 0
}

func sinTilde(t string) string { return strings.TrimSpace(strings.TrimPrefix(t, "~")) }

func (s *Servidor) esBotPuente(u string) bool {
	for _, a := range s.appservices {
		if a.Bot != "" && u == s.idDe(a.Bot) {
			return true
		}
	}
	return false
}

func (s *Servidor) nombreEn(sala *Sala, u string) string {
	if e := sala.Estado["m.room.member\x1f"+u]; e != nil {
		var c struct {
			Nombre string `json:"displayname"`
		}
		if json.Unmarshal(e.Contenido, &c) == nil && c.Nombre != "" {
			return c.Nombre
		}
	}
	if x := s.usuarios[u]; x != nil && x.Nombre != "" {
		return x.Nombre
	}
	return strings.TrimPrefix(strings.SplitN(u, ":", 2)[0], "@")
}

/* lo que hay que mostrar desde esa posición. Con s.mu tomado */
func (s *Servidor) avisosDesde(u string, desde int64) []Aviso {
	l := []Aviso{}
	limite := ahoraMs() - avisoReciente.Milliseconds()
	for id, sala := range s.salas {
		if sala.Miembro[u] != "join" || len(sala.Eventos) == 0 || sala.Eventos[len(sala.Eventos)-1].Pos <= desde {
			continue
		}
		leido := int64(0)
		if r := s.recibos[id][u]; r != nil {
			leido = r.EvPos
		}
		titulo, red, grupo, suena, visto := "", "", false, false, false
		for i := len(sala.Eventos) - 1; i >= 0 && sala.Eventos[i].Pos > desde; i-- {
			e := sala.Eventos[i]
			if (e.Tipo != "m.room.message" && e.Tipo != "m.sticker") || e.De == u || e.Redactado != "" || e.TS < limite || e.Pos <= leido || s.esBotPuente(e.De) {
				continue
			}
			texto, llamada := resumenAviso(e)
			if texto == "" {
				continue
			}
			if !visto { // se mira una vez por chat, y solo si hay algo que avisar
				titulo, red, grupo, suena = s.chatParaAviso(sala, u)
				visto = true
			}
			if !suena {
				break
			}
			a := Aviso{Sala: id, Ev: e.ID, Red: red, Titulo: titulo, Grupo: grupo, Texto: limitar(texto, 300), T: e.TS, Llamada: llamada, Zumbido: texto == avisoZumbido}
			if grupo {
				a.Quien = sinTilde(s.nombreEn(sala, e.De))
			}
			l = append(l, a)
			if len(l) >= 60 {
				break
			}
		}
	}
	sort.SliceStable(l, func(i, j int) bool { return l[i].T < l[j].T }) // en el orden en que los escribieron
	return l
}

func (s *Servidor) avisos(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	if ses.Puente != "" || s.esFantasma(ses.Usuario) {
		fallo(w, 403, "M_FORBIDDEN", "Solo personas")
		return
	}
	desde, _ := strconv.ParseInt(r.URL.Query().Get("desde"), 10, 64)
	ms, _ := strconv.Atoi(r.URL.Query().Get("espera"))
	limite := time.Now().Add(min(time.Duration(ms)*time.Millisecond, 5*time.Minute))
	for {
		s.mu.Lock()
		if s.sesiones[ses.Token] == nil { // cerraron este equipo a distancia: ni un aviso más
			s.mu.Unlock()
			responder(w, 401, map[string]any{"errcode": "M_UNKNOWN_TOKEN", "error": "La sesión no existe o se cerró"})
			return
		}
		pos, ch := s.pos, s.aviso
		hay := desde > 0 && len(s.avisosDesde(ses.Usuario, desde)) > 0
		s.mu.Unlock()
		if hay {
			/* un respiro: si lo estás leyendo en otro equipo, el recibo llega en este rato y no suena */
			select {
			case <-time.After(avisoRespiro):
			case <-r.Context().Done():
				return
			}
			s.mu.Lock()
			pos = s.pos
			l := s.avisosDesde(ses.Usuario, desde)
			s.mu.Unlock()
			if len(l) > 0 {
				responder(w, 200, map[string]any{"pos": pos, "avisos": l})
				return
			}
			desde = pos
			continue
		}
		if desde == 0 || !time.Now().Before(limite) {
			responder(w, 200, map[string]any{"pos": pos, "avisos": []Aviso{}})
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
