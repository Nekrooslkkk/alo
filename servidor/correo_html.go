// El correo con su diseño (0.7.6): el HTML original, limpio, para mostrarlo en Aló! dentro de un marco sin permisos.
//
// Dos candados: aquí se saca todo lo que no es para leer (scripts, formularios, marcos, onclick…) y en la app se
// muestra en un <iframe sandbox> sin scripts y con una CSP que bloquea lo de afuera. Las imágenes de internet no se
// cargan hasta que lo pides: muchas son «píxeles espía» que le avisan a quien mandó el correo que lo abriste.
// Las imágenes que vienen DENTRO del correo (cid:) sí se muestran.
package main

import (
	"encoding/base64"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"github.com/emersion/go-imap"
	"github.com/emersion/go-imap/client"
	"github.com/emersion/go-message/mail"
	"golang.org/x/net/html"
)

const (
	topeHTML     = 2 << 20 // el HTML de un correo
	topeImagenes = 8 << 20 // todas sus imágenes de adentro juntas
)

/* etiquetas que se van con todo lo que tienen adentro, y las que se van solas */
var (
	fueraConTodo = map[string]bool{"script": true, "iframe": true, "object": true, "embed": true, "applet": true, "noscript": true, "template": true, "svg": true, "math": true, "title": true, "textarea": true, "select": true, "audio": true, "video": true}
	fueraSolas   = map[string]bool{"meta": true, "link": true, "base": true, "form": true, "input": true, "button": true, "frame": true, "frameset": true, "html": true, "head": true, "body": true}
	sinCierre    = map[string]bool{"embed": true}
)

/* limpiarHTML devuelve el correo listo para mostrar y cuántas imágenes de internet trae */
func limpiarHTML(crudo string, internas map[string]string) (string, int) {
	z := html.NewTokenizer(strings.NewReader(crudo))
	var out strings.Builder
	remotas, saltando, hondo := 0, "", 0
	for {
		tt := z.Next()
		if tt == html.ErrorToken {
			break
		}
		tk := z.Token()
		if saltando != "" {
			if tk.Data == saltando {
				if tt == html.StartTagToken {
					hondo++
				} else if tt == html.EndTagToken {
					hondo--
				}
				if hondo == 0 {
					saltando = ""
				}
			}
			continue
		}
		switch tt {
		case html.CommentToken, html.DoctypeToken:
			continue
		case html.StartTagToken, html.SelfClosingTagToken:
			if fueraConTodo[tk.Data] {
				if tt == html.StartTagToken && !sinCierre[tk.Data] {
					saltando, hondo = tk.Data, 1
				}
				continue
			}
			if tk.Data == "body" { // el color de fondo del correo va en <body>: se pasa a un <div>
				out.WriteString("<div" + atributos(tk, internas, &remotas) + ">")
				continue
			}
			if fueraSolas[tk.Data] {
				continue
			}
			out.WriteString("<" + tk.Data + atributos(tk, internas, &remotas) + ">")
		case html.EndTagToken:
			if tk.Data == "body" {
				out.WriteString("</div>")
			} else if !fueraSolas[tk.Data] && !fueraConTodo[tk.Data] {
				out.WriteString("</" + tk.Data + ">")
			}
		default:
			out.WriteString(string(z.Raw())) // texto y <style>, tal cual venían
		}
	}
	return out.String(), remotas
}

func atributos(tk html.Token, internas map[string]string, remotas *int) string {
	var b strings.Builder
	for _, a := range tk.Attr {
		k, v := strings.ToLower(a.Key), a.Val
		if strings.HasPrefix(k, "on") || strings.ContainsAny(k, "\"'<>=/ ") || k == "srcdoc" || k == "srcset" || k == "formaction" || k == "ping" || k == "action" || k == "target" || k == "download" {
			continue
		}
		switch k {
		case "href", "xlink:href":
			if tk.Data != "a" && tk.Data != "area" {
				continue
			}
			u, err := url.Parse(strings.TrimSpace(v))
			if err != nil || !(u.Scheme == "http" || u.Scheme == "https" || u.Scheme == "mailto" || (u.Scheme == "" && strings.HasPrefix(v, "#"))) {
				continue
			}
		case "src", "background", "poster":
			s := strings.TrimSpace(v)
			bajo := strings.ToLower(s)
			switch {
			case strings.HasPrefix(bajo, "cid:"):
				id, _ := url.PathUnescape(s[4:])
				if v = internas[id]; v == "" {
					continue
				}
			case strings.HasPrefix(bajo, "data:image/") && !strings.HasPrefix(bajo, "data:image/svg"):
			case strings.HasPrefix(bajo, "https://"), strings.HasPrefix(bajo, "http://"):
				*remotas++
				k = "data-alo-" + k // apagada: ni se intenta pedir hasta que toques «Mostrar imágenes»
			default:
				continue
			}
		}
		b.WriteString(" " + k + `="` + html.EscapeString(v) + `"`)
	}
	return b.String()
}

/* htmlDe saca de un correo entero su parte HTML (la primera) y las imágenes que trae adentro */
func htmlDe(r io.Reader) (string, map[string]string, error) {
	mr, err := mail.CreateReader(r)
	if err != nil {
		return "", nil, err
	}
	crudo, internas, quedan := "", map[string]string{}, topeImagenes
	for {
		p, err := mr.NextPart()
		if err != nil {
			break
		}
		var tipo, id string
		switch h := p.Header.(type) {
		case *mail.InlineHeader:
			tipo, _, _ = h.ContentType()
			id = h.Get("Content-Id")
		case *mail.AttachmentHeader:
			tipo, _, _ = h.ContentType()
			id = h.Get("Content-Id")
			if id == "" {
				continue
			}
		}
		if tipo == "text/html" && crudo == "" {
			b, _ := io.ReadAll(io.LimitReader(p.Body, topeHTML))
			crudo = string(b)
		} else if id != "" && strings.HasPrefix(tipo, "image/") && tipo != "image/svg+xml" && quedan > 0 {
			b, _ := io.ReadAll(io.LimitReader(p.Body, int64(quedan)))
			quedan -= len(b)
			internas[strings.Trim(id, "<> ")] = "data:" + tipo + ";base64," + base64.StdEncoding.EncodeToString(b)
		}
	}
	return crudo, internas, nil
}

func (c *Correo) htmlAPI(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	q := r.URL.Query()
	k := c.cuenta(ses.Usuario, q.Get("cuenta"))
	uid, _ := strconv.Atoi(q.Get("uid"))
	if k == nil || uid <= 0 {
		fallo(w, 404, "M_NOT_FOUND", "No existe ese correo")
		return
	}
	var limpio string
	remotas := 0
	err := c.conCarpeta(k, q.Get("carpeta"), func(cl *client.Client, _ map[string]string) error {
		seq := new(imap.SeqSet)
		seq.AddNum(uint32(uid))
		sec := &imap.BodySectionName{Peek: true, Partial: []int{0, 16 << 20}}
		ch, done := make(chan *imap.Message, 1), make(chan error, 1)
		go func() { done <- cl.UidFetch(seq, []imap.FetchItem{sec.FetchItem()}, ch) }()
		var cuerpo io.Reader
		for m := range ch {
			cuerpo = m.GetBody(sec)
		}
		if err := <-done; err != nil {
			return err
		}
		if cuerpo == nil {
			return errors.New("no está ese correo")
		}
		crudo, internas, err := htmlDe(cuerpo)
		if err != nil || crudo == "" {
			return err
		}
		limpio, remotas = limpiarHTML(crudo, internas)
		return nil
	})
	if err != nil {
		fallo(w, 502, "ALO_CORREO", err.Error())
		return
	}
	responder(w, 200, map[string]any{"html": limpio, "remotas": remotas})
}
