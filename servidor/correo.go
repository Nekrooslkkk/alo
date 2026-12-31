package main

// Correo de verdad en Aló!: tus cuentas (Gmail, la U, Outlook, Yahoo, iCloud…) se leen y se mandan por IMAP y SMTP
// desde TU servidor. La app las muestra en la bandeja clásica (Correo). Cada persona del servidor tiene las suyas.
//
//   - Gmail, Yahoo, iCloud y casi todos: correo + «contraseña de aplicación» (la normal ya no sirve por IMAP).
//   - Outlook / Microsoft 365 (también los institucionales): Microsoft ya no deja entrar con contraseña; se entra con
//     «Iniciar sesión con Microsoft» (código en microsoft.com/devicelogin). Pide el ID de una app registrada en Azure
//     (gratis; ver LEEME.md ▸ Correo). Algunas universidades exigen que su administrador la apruebe.
//
// Lo guardado: correo.json (cuentas, con permisos solo para el dueño del PC) y correo/<cuenta>.json (lo último leído).

import (
	"bytes"
	"crypto/tls"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"html"
	"io"
	"log"
	"mime"
	"net"
	"net/http"
	"net/smtp"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/emersion/go-imap"
	"github.com/emersion/go-imap/client"
	_ "github.com/emersion/go-message/charset"
	"github.com/emersion/go-message/mail"
	"github.com/emersion/go-sasl"
)

/* en qué certificados confiar (nil: los del sistema; las pruebas ponen el suyo) */
var correoRaices *x509.CertPool

const (
	correosPorCarpeta = 60
	correoCada        = 3 * time.Minute
)

type CuentaCorreo struct {
	ID      string       `json:"id"`
	Usuario string       `json:"usuario"` // la cuenta de Aló! dueña
	Correo  string       `json:"correo"`
	Nombre  string       `json:"nombre,omitempty"`
	IMAP    string       `json:"imap"` // host:puerto (TLS directo)
	SMTP    string       `json:"smtp"` // host:puerto (465 TLS directo; 587 STARTTLS)
	Login   string       `json:"login"`
	Clave   string       `json:"clave,omitempty"`
	OAuth   *oauthCorreo `json:"oauth,omitempty"`
}

type oauthCorreo struct {
	ClientID string    `json:"client_id"`
	Refresh  string    `json:"refresh"`
	acceso   string    // se pide de nuevo al reiniciar
	vence    time.Time // cuándo vence el acceso
}

type persona struct {
	Nombre string `json:"nombre,omitempty"`
	Correo string `json:"correo"`
}

type adjuntoCorreo struct {
	Nombre string `json:"nombre"`
	Tipo   string `json:"tipo,omitempty"`
	Tam    int    `json:"tam,omitempty"`
}

type correoMsj struct {
	Cuenta    string          `json:"cuenta"`
	Carpeta   string          `json:"carpeta"` // entrada | enviados | spam | papelera
	UID       uint32          `json:"uid"`
	MessageID string          `json:"message_id,omitempty"`
	De        persona         `json:"de"`
	Para      []persona       `json:"para,omitempty"`
	CC        []persona       `json:"cc,omitempty"`
	Asunto    string          `json:"asunto"`
	Fecha     int64           `json:"fecha"`
	Leido     bool            `json:"leido"`
	Destacado bool            `json:"destacado"`
	Texto     string          `json:"texto"`
	Adjuntos  []adjuntoCorreo `json:"adjuntos,omitempty"`
}

type estadoCorreo struct {
	Error     string    `json:"error,omitempty"`
	Ultima    time.Time `json:"ultima,omitempty"`
	Revisando bool      `json:"revisando,omitempty"`
	Espera    *struct {
		Codigo string `json:"codigo"`
		URL    string `json:"url"`
		Vence  int64  `json:"vence"`
	} `json:"espera,omitempty"` // Microsoft: el código para microsoft.com/devicelogin
}

type Correo struct {
	s       *Servidor
	carpeta string
	mu      sync.Mutex
	cuentas []*CuentaCorreo
	cache   map[string][]correoMsj
	estado  map[string]*estadoCorreo
	ya      chan string
}

func nuevoCorreo(s *Servidor, carpeta string) *Correo {
	/* solo para pruebas: confiar además en este certificado (el correo de prueba de test/correo-prueba) */
	if ca := os.Getenv("ALO_CORREO_CA"); ca != "" {
		if b, err := os.ReadFile(ca); err == nil {
			pool, _ := x509.SystemCertPool()
			if pool == nil {
				pool = x509.NewCertPool()
			}
			pool.AppendCertsFromPEM(b)
			correoRaices = pool
		}
	}
	c := &Correo{s: s, carpeta: carpeta, cache: map[string][]correoMsj{}, estado: map[string]*estadoCorreo{}, ya: make(chan string, 8)}
	c.leer()
	return c
}

/* las cuentas (con sus contraseñas) y lo último leído van cifrados (cofre.go) */
func (c *Correo) cofre() *Cofre {
	if c.s == nil {
		return nil
	}
	return c.s.cofre
}

func (c *Correo) leer() {
	carpeta := c.carpeta
	var g struct {
		Cuentas []*CuentaCorreo `json:"cuentas"`
	}
	if b, err := c.cofre().leerNota(filepath.Join(carpeta, "correo.json")); err == nil {
		_ = json.Unmarshal(b, &g)
	} else if !os.IsNotExist(err) {
		log.Printf("correo: no se pudieron abrir tus cuentas: %v", err)
	}
	c.cuentas = g.Cuentas
	if c.cofre() != nil && len(g.Cuentas) > 0 { // hasta la 0.9.13 quedaban sin cifrar, con sus contraseñas
		c.guardar()
	}
	for _, k := range c.cuentas {
		c.estado[k.ID] = &estadoCorreo{}
		var l []correoMsj
		if b, err := c.cofre().leerNota(filepath.Join(carpeta, "correo", k.ID+".json")); err == nil && json.Unmarshal(b, &l) == nil {
			c.cache[k.ID] = l
			c.guardarCache(k.ID, l)
		}
	}
}

func (c *Correo) guardar() {
	b, _ := json.MarshalIndent(map[string]any{"cuentas": c.cuentas}, "", "  ")
	_ = c.cofre().escribirNota(filepath.Join(c.carpeta, "correo.json"), b)
}

func (c *Correo) guardarCache(id string, l []correoMsj) {
	_ = os.MkdirAll(filepath.Join(c.carpeta, "correo"), 0o700)
	b, _ := json.Marshal(l)
	_ = os.WriteFile(filepath.Join(c.carpeta, "correo", id+".json"), c.cofre().cerrar(b), 0o600)
}

func (c *Correo) cuenta(usuario, id string) *CuentaCorreo {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, k := range c.cuentas {
		if k.ID == id && k.Usuario == usuario {
			return k
		}
	}
	return nil
}

/* lo de siempre: revisar cada 3 minutos (o al tiro si se pide) */
func (c *Correo) andar() {
	time.Sleep(5 * time.Second)
	t := time.NewTicker(correoCada)
	for {
		c.mu.Lock()
		l := append([]*CuentaCorreo{}, c.cuentas...)
		c.mu.Unlock()
		for _, k := range l {
			c.revisar(k)
		}
		select {
		case <-t.C:
		case id := <-c.ya:
			if k := c.porID(id); k != nil {
				c.revisar(k)
			}
		}
	}
}

func (c *Correo) porID(id string) *CuentaCorreo {
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, k := range c.cuentas {
		if k.ID == id {
			return k
		}
	}
	return nil
}

func (c *Correo) pedirRevision(id string) {
	select {
	case c.ya <- id:
	default:
	}
}

/* ---------- IMAP ---------- */

/* XOAUTH2 (Microsoft y Google con OAuth): «user=…^Aauth=Bearer …^A^A» */
type xoauth2 struct{ usuario, token string }

func (x xoauth2) Start() (string, []byte, error) {
	return "XOAUTH2", []byte("user=" + x.usuario + "\x01auth=Bearer " + x.token + "\x01\x01"), nil
}
func (x xoauth2) Next(ch []byte) ([]byte, error) { return []byte{}, nil }

func (c *Correo) conectar(k *CuentaCorreo) (*client.Client, error) {
	host, _, _ := net.SplitHostPort(k.IMAP)
	d := &net.Dialer{Timeout: 20 * time.Second}
	cl, err := client.DialWithDialerTLS(d, k.IMAP, &tls.Config{ServerName: host, RootCAs: correoRaices})
	if err != nil {
		return nil, fmt.Errorf("no se pudo conectar a %s: %w", k.IMAP, err)
	}
	cl.Timeout = 60 * time.Second
	if k.OAuth != nil {
		tok, err := c.tokenMicrosoft(k)
		if err != nil {
			cl.Logout()
			return nil, err
		}
		if err := cl.Authenticate(xoauth2{k.Login, tok}); err != nil {
			cl.Logout()
			return nil, fmt.Errorf("Microsoft no dejó entrar: %w", err)
		}
		return cl, nil
	}
	if err := cl.Login(k.Login, k.Clave); err != nil {
		cl.Logout()
		return nil, fmt.Errorf("usuario o contraseña no sirven (en Gmail, Yahoo e iCloud va la «contraseña de aplicación»): %w", err)
	}
	return cl, nil
}

/* las carpetas que importan: la entrada y la de enviados (la que el servidor marca con \Sent, o la que se llama así) */
func carpetasEspeciales(cl *client.Client) map[string]string {
	out := map[string]string{"entrada": "INBOX"}
	ch := make(chan *imap.MailboxInfo, 50)
	done := make(chan error, 1)
	go func() { done <- cl.List("", "*", ch) }()
	nombres := []string{}
	for m := range ch {
		nombres = append(nombres, m.Name)
		for _, a := range m.Attributes {
			switch a {
			case imap.SentAttr:
				out["enviados"] = m.Name
			case imap.TrashAttr:
				out["papelera"] = m.Name
			case imap.JunkAttr:
				out["spam"] = m.Name
			}
		}
	}
	<-done
	por := map[string][]string{"enviados": {"sent", "sent items", "enviados", "elementos enviados", "[gmail]/sent mail", "[gmail]/enviados"},
		"papelera": {"trash", "deleted items", "papelera", "elementos eliminados", "[gmail]/trash", "[gmail]/papelera"},
		"spam":     {"junk", "spam", "junk email", "correo no deseado", "[gmail]/spam"}}
	for k, l := range por {
		if out[k] != "" {
			continue
		}
		for _, n := range nombres {
			for _, x := range l {
				if strings.EqualFold(n, x) || strings.EqualFold(n, "INBOX."+x) {
					out[k] = n
				}
			}
		}
	}
	return out
}

func (c *Correo) revisar(k *CuentaCorreo) {
	c.mu.Lock()
	e := c.estado[k.ID]
	if e == nil {
		e = &estadoCorreo{}
		c.estado[k.ID] = e
	}
	if e.Revisando || e.Espera != nil {
		c.mu.Unlock()
		return
	}
	e.Revisando = true
	antes := map[string]correoMsj{}
	for _, m := range c.cache[k.ID] {
		antes[m.Carpeta+"|"+strconv.Itoa(int(m.UID))] = m
	}
	c.mu.Unlock()
	l, err := c.leerCuenta(k, antes)
	c.mu.Lock()
	e.Revisando = false
	if err != nil {
		e.Error = err.Error()
		anotarErrorEn("correo", k.Usuario, "", VERSION, k.Correo+": "+err.Error())
	} else {
		e.Error, e.Ultima = "", time.Now()
		c.cache[k.ID] = l
	}
	c.mu.Unlock()
	if err == nil {
		c.guardarCache(k.ID, l)
	}
}

func (c *Correo) leerCuenta(k *CuentaCorreo, antes map[string]correoMsj) ([]correoMsj, error) {
	cl, err := c.conectar(k)
	if err != nil {
		return nil, err
	}
	defer cl.Logout()
	carp := carpetasEspeciales(cl)
	out := []correoMsj{}
	for _, nom := range []string{"entrada", "enviados", "spam", "papelera"} {
		buzon, tope := carp[nom], uint32(correosPorCarpeta)
		if buzon == "" {
			continue
		}
		if nom == "spam" || nom == "papelera" {
			tope = 30 // de estas basta con lo último
		}
		mb, err := cl.Select(buzon, true)
		if err != nil {
			if nom == "entrada" {
				return nil, fmt.Errorf("no se pudo abrir la bandeja de entrada: %w", err)
			}
			continue
		}
		if mb.Messages == 0 {
			continue
		}
		desde := uint32(1)
		if mb.Messages > tope {
			desde = mb.Messages - tope + 1
		}
		seq := new(imap.SeqSet)
		seq.AddRange(desde, mb.Messages)
		/* primero lo liviano (sobre, marcas, tamaño) de todos; el cuerpo solo de los que no se tenían */
		ch := make(chan *imap.Message, 16)
		done := make(chan error, 1)
		go func() {
			done <- cl.Fetch(seq, []imap.FetchItem{imap.FetchEnvelope, imap.FetchFlags, imap.FetchUid, imap.FetchRFC822Size}, ch)
		}()
		nuevos := new(imap.SeqSet)
		porUID := map[uint32]*correoMsj{}
		for m := range ch {
			x := correoMsj{Cuenta: k.ID, Carpeta: nom, UID: m.Uid}
			if v, ok := antes[nom+"|"+strconv.Itoa(int(m.Uid))]; ok {
				x = v
			} else {
				nuevos.AddNum(m.Uid)
			}
			sobre(&x, m)
			x.Leido, x.Destacado = false, false // manda lo que dice tu correo AHORA, no lo guardado
			for _, f := range m.Flags {
				switch f {
				case imap.SeenFlag:
					x.Leido = true
				case imap.FlaggedFlag:
					x.Destacado = true
				}
			}
			porUID[m.Uid] = &x
		}
		if err := <-done; err != nil {
			return nil, fmt.Errorf("no se pudo leer %s: %w", buzon, err)
		}
		if !nuevos.Empty() {
			sec := &imap.BodySectionName{Peek: true, Partial: []int{0, 1 << 20}}
			ch2 := make(chan *imap.Message, 8)
			done2 := make(chan error, 1)
			go func() { done2 <- cl.UidFetch(nuevos, []imap.FetchItem{imap.FetchUid, sec.FetchItem()}, ch2) }()
			for m := range ch2 {
				if x := porUID[m.Uid]; x != nil {
					if r := m.GetBody(sec); r != nil {
						x.Texto, x.Adjuntos = cuerpoDe(r)
					}
				}
			}
			if err := <-done2; err != nil {
				log.Printf("correo %s: no se pudieron leer algunos cuerpos: %v", k.Correo, err)
			}
		}
		for _, x := range porUID {
			out = append(out, *x)
		}
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Fecha > out[j].Fecha })
	return out, nil
}

func sobre(x *correoMsj, m *imap.Message) {
	e := m.Envelope
	if e == nil {
		return
	}
	x.Asunto = e.Subject
	if x.Asunto == "" {
		x.Asunto = "(Sin asunto)"
	}
	x.Fecha = e.Date.UnixMilli()
	x.MessageID = e.MessageId
	gente := func(l []*imap.Address) []persona {
		out := []persona{}
		for _, a := range l {
			if a != nil && a.MailboxName != "" {
				out = append(out, persona{Nombre: a.PersonalName, Correo: a.MailboxName + "@" + a.HostName})
			}
		}
		return out
	}
	if de := gente(e.From); len(de) > 0 {
		x.De = de[0]
	}
	x.Para, x.CC = gente(e.To), gente(e.Cc)
}

/* el texto del correo (el text/plain, o el HTML pasado a texto) y la lista de adjuntos */
func cuerpoDe(r io.Reader) (string, []adjuntoCorreo) {
	mr, err := mail.CreateReader(r)
	if err != nil {
		b, _ := io.ReadAll(io.LimitReader(r, 64<<10))
		return recortar(string(b)), nil
	}
	var plano, htm string
	adj := []adjuntoCorreo{}
	for {
		p, err := mr.NextPart()
		if err != nil {
			break
		}
		switch h := p.Header.(type) {
		case *mail.InlineHeader:
			ct, _, _ := h.ContentType()
			b, _ := io.ReadAll(io.LimitReader(p.Body, 512<<10))
			if ct == "text/plain" && plano == "" {
				plano = string(b)
			} else if ct == "text/html" && htm == "" {
				htm = string(b)
			}
		case *mail.AttachmentHeader:
			if imagenInterna(h) {
				continue // va dentro del diseño (el logo, la firma): no es un adjunto
			}
			nombre, _ := h.Filename()
			ct, _, _ := h.ContentType()
			n, _ := io.Copy(io.Discard, io.LimitReader(p.Body, 50<<20))
			if nombre == "" {
				nombre = "adjunto"
			}
			adj = append(adj, adjuntoCorreo{Nombre: nombre, Tipo: ct, Tam: int(n)})
		}
	}
	if plano == "" && htm != "" {
		plano = htmlATexto(htm)
	}
	return recortar(plano), adj
}

func imagenInterna(h *mail.AttachmentHeader) bool {
	tipo, _, _ := h.ContentType()
	disp, _, _ := h.ContentDisposition()
	return disp != "attachment" && strings.HasPrefix(tipo, "image/") && h.Get("Content-Id") != ""
}

func recortar(t string) string {
	t = strings.ReplaceAll(t, "\r\n", "\n")
	if len(t) > 30000 {
		t = t[:30000] + "\n…"
	}
	return strings.TrimSpace(t)
}

var (
	reBloques = regexp.MustCompile(`(?is)<(style|script|head)[^>]*>.*?</(style|script|head)>`)
	reSaltos  = regexp.MustCompile(`(?i)<\s*(br|/p|/div|/li|/tr|/h[1-6])[^>]*>`)
	reEtiq    = regexp.MustCompile(`(?s)<[^>]+>`)
	reBlancos = regexp.MustCompile(`\n[ \t]*\n[\s]*\n+`)
	reEnlace  = regexp.MustCompile(`(?is)<a\s[^>]*href=["']([^"']+)["'][^>]*>(.*?)</a>`)
)

func htmlATexto(h string) string {
	h = reBloques.ReplaceAllString(h, "")
	h = reEnlace.ReplaceAllStringFunc(h, func(a string) string {
		m := reEnlace.FindStringSubmatch(a)
		t := strings.TrimSpace(reEtiq.ReplaceAllString(m[2], ""))
		if t == "" || strings.Contains(m[1], t) || strings.HasPrefix(m[1], "mailto:") {
			return t
		}
		return t + " (" + m[1] + ")"
	})
	h = reSaltos.ReplaceAllString(h, "\n")
	h = reEtiq.ReplaceAllString(h, "")
	h = html.UnescapeString(h)
	h = strings.ReplaceAll(h, " ", " ")
	return strings.TrimSpace(reBlancos.ReplaceAllString(h, "\n\n"))
}

/* ---------- marcar, mover, adjuntos ---------- */

func (c *Correo) conCarpeta(k *CuentaCorreo, carpeta string, f func(cl *client.Client, carp map[string]string) error) error {
	cl, err := c.conectar(k)
	if err != nil {
		return err
	}
	defer cl.Logout()
	carp := carpetasEspeciales(cl)
	buzon := carp[carpeta]
	if buzon == "" {
		buzon = "INBOX"
	}
	if _, err := cl.Select(buzon, false); err != nil {
		return err
	}
	return f(cl, carp)
}

func (c *Correo) marcar(k *CuentaCorreo, carpeta string, uid uint32, marca string, on bool) error {
	return c.conCarpeta(k, carpeta, func(cl *client.Client, _ map[string]string) error {
		seq := new(imap.SeqSet)
		seq.AddNum(uid)
		op := imap.FormatFlagsOp(imap.AddFlags, true)
		if !on {
			op = imap.FormatFlagsOp(imap.RemoveFlags, true)
		}
		return cl.UidStore(seq, op, []interface{}{marca}, nil)
	})
}

func (c *Correo) mover(k *CuentaCorreo, carpeta string, uid uint32, a string) error {
	return c.conCarpeta(k, carpeta, func(cl *client.Client, carp map[string]string) error {
		dest := carp[a]
		if a == "entrada" {
			dest = "INBOX"
		}
		if dest == "" {
			return fmt.Errorf("tu correo no tiene carpeta de %s", a)
		}
		seq := new(imap.SeqSet)
		seq.AddNum(uid)
		if err := cl.UidMove(seq, dest); err == nil {
			return nil
		}
		if err := cl.UidCopy(seq, dest); err != nil {
			return err
		}
		if err := cl.UidStore(seq, imap.FormatFlagsOp(imap.AddFlags, true), []interface{}{imap.DeletedFlag}, nil); err != nil {
			return err
		}
		return cl.Expunge(nil)
	})
}

/* borrar para siempre: solo desde Papelera o Spam (la app pregunta antes) */
func (c *Correo) borrar(k *CuentaCorreo, carpeta string, uid uint32) error {
	return c.conCarpeta(k, carpeta, func(cl *client.Client, carp map[string]string) error {
		if carp[carpeta] == "" {
			return errors.New("no existe esa carpeta en tu correo")
		}
		seq := new(imap.SeqSet)
		seq.AddNum(uid)
		if err := cl.UidStore(seq, imap.FormatFlagsOp(imap.AddFlags, true), []interface{}{imap.DeletedFlag}, nil); err != nil {
			return err
		}
		return cl.Expunge(nil)
	})
}

func (c *Correo) adjunto(k *CuentaCorreo, carpeta string, uid uint32, n int) (string, string, []byte, error) {
	var nombre, tipo string
	var datos []byte
	err := c.conCarpeta(k, carpeta, func(cl *client.Client, _ map[string]string) error {
		seq := new(imap.SeqSet)
		seq.AddNum(uid)
		sec := &imap.BodySectionName{Peek: true}
		ch := make(chan *imap.Message, 1)
		done := make(chan error, 1)
		go func() { done <- cl.UidFetch(seq, []imap.FetchItem{sec.FetchItem()}, ch) }()
		var r io.Reader
		for m := range ch {
			r = m.GetBody(sec)
		}
		if err := <-done; err != nil {
			return err
		}
		if r == nil {
			return errors.New("no está ese correo")
		}
		mr, err := mail.CreateReader(r)
		if err != nil {
			return err
		}
		i := 0
		for {
			p, err := mr.NextPart()
			if err != nil {
				return errors.New("no está ese adjunto")
			}
			if h, ok := p.Header.(*mail.AttachmentHeader); ok && !imagenInterna(h) {
				if i == n {
					nombre, _ = h.Filename()
					tipo, _, _ = h.ContentType()
					datos, err = io.ReadAll(io.LimitReader(p.Body, 50<<20))
					return err
				}
				i++
			}
		}
	})
	return nombre, tipo, datos, err
}

/* ---------- mandar (SMTP) ---------- */

type adjuntoEnvio struct {
	Nombre string `json:"nombre"`
	Tipo   string `json:"tipo"`
	Datos  string `json:"datos"` // base64
}

func direcciones2(t string) []*mail.Address {
	out := []*mail.Address{}
	for _, x := range strings.FieldsFunc(t, func(r rune) bool { return r == ',' || r == ';' }) {
		if a, err := mail.ParseAddress(strings.TrimSpace(x)); err == nil {
			out = append(out, a)
		} else if strings.Contains(x, "@") {
			out = append(out, &mail.Address{Address: strings.TrimSpace(x)})
		}
	}
	return out
}

func (c *Correo) enviar(k *CuentaCorreo, para, cc, asunto, texto, responde string, adj []adjuntoEnvio) error {
	to, copia := direcciones2(para), direcciones2(cc)
	if len(to) == 0 {
		return errors.New("falta a quién mandarlo (Para)")
	}
	var h mail.Header
	h.SetDate(time.Now())
	h.SetAddressList("From", []*mail.Address{{Name: k.Nombre, Address: k.Correo}})
	h.SetAddressList("To", to)
	if len(copia) > 0 {
		h.SetAddressList("Cc", copia)
	}
	h.SetSubject(asunto)
	_ = h.GenerateMessageID()
	if responde != "" {
		h.Set("In-Reply-To", "<"+strings.Trim(responde, "<>")+">")
		h.Set("References", "<"+strings.Trim(responde, "<>")+">")
	}
	h.Set("X-Mailer", "Alo! "+VERSION)
	var buf bytes.Buffer
	w, err := mail.CreateWriter(&buf, h)
	if err != nil {
		return err
	}
	var th mail.InlineHeader
	th.Set("Content-Type", "text/plain; charset=utf-8")
	tw, err := w.CreateSingleInline(th)
	if err != nil {
		return err
	}
	_, _ = io.WriteString(tw, strings.ReplaceAll(texto, "\n", "\r\n"))
	tw.Close()
	for _, a := range adj {
		b, err := base64.StdEncoding.DecodeString(a.Datos)
		if err != nil {
			return fmt.Errorf("el adjunto %s llegó mal", a.Nombre)
		}
		var ah mail.AttachmentHeader
		tipo := a.Tipo
		if tipo == "" {
			tipo = "application/octet-stream"
		}
		ah.Set("Content-Type", tipo)
		ah.SetFilename(a.Nombre)
		aw, err := w.CreateAttachment(ah)
		if err != nil {
			return err
		}
		_, _ = aw.Write(b)
		aw.Close()
	}
	w.Close()
	destinos := []string{}
	for _, a := range append(to, copia...) {
		destinos = append(destinos, a.Address)
	}
	if err := c.smtp(k, destinos, buf.Bytes()); err != nil {
		return err
	}
	/* Gmail guarda solo lo enviado; los demás no: se deja una copia en Enviados */
	if !strings.Contains(k.SMTP, "gmail.com") {
		_ = c.conCarpeta(k, "entrada", func(cl *client.Client, carp map[string]string) error {
			if carp["enviados"] == "" {
				return nil
			}
			return cl.Append(carp["enviados"], []string{imap.SeenFlag}, time.Now(), bytes.NewReader(buf.Bytes()))
		})
	}
	c.pedirRevision(k.ID)
	return nil
}

type authXOAuth2 struct{ usuario, token string }

func (a authXOAuth2) Start(*smtp.ServerInfo) (string, []byte, error) {
	return "XOAUTH2", []byte("user=" + a.usuario + "\x01auth=Bearer " + a.token + "\x01\x01"), nil
}
func (a authXOAuth2) Next(from []byte, more bool) ([]byte, error) {
	if more {
		return []byte{}, nil
	}
	return nil, nil
}

func (c *Correo) smtp(k *CuentaCorreo, para []string, msj []byte) error {
	host, puerto, err := net.SplitHostPort(k.SMTP)
	if err != nil {
		return fmt.Errorf("la dirección SMTP está mal: %s", k.SMTP)
	}
	var cl *smtp.Client
	d := &net.Dialer{Timeout: 20 * time.Second}
	if puerto == "465" {
		con, err := tls.DialWithDialer(d, "tcp", k.SMTP, &tls.Config{ServerName: host, RootCAs: correoRaices})
		if err != nil {
			return fmt.Errorf("no se pudo conectar a %s: %w", k.SMTP, err)
		}
		cl, err = smtp.NewClient(con, host)
		if err != nil {
			return err
		}
	} else {
		con, err := d.Dial("tcp", k.SMTP)
		if err != nil {
			return fmt.Errorf("no se pudo conectar a %s: %w", k.SMTP, err)
		}
		cl, err = smtp.NewClient(con, host)
		if err != nil {
			return err
		}
		if err := cl.StartTLS(&tls.Config{ServerName: host, RootCAs: correoRaices}); err != nil {
			cl.Close()
			return fmt.Errorf("el servidor de correo no aceptó TLS: %w", err)
		}
	}
	defer cl.Close()
	var auth smtp.Auth = smtp.PlainAuth("", k.Login, k.Clave, host)
	if k.OAuth != nil {
		tok, err := c.tokenMicrosoft(k)
		if err != nil {
			return err
		}
		auth = authXOAuth2{k.Login, tok}
	}
	if err := cl.Auth(auth); err != nil {
		return fmt.Errorf("el servidor de correo no dejó mandar (revisa la contraseña de aplicación): %w", err)
	}
	if err := cl.Mail(k.Correo); err != nil {
		return err
	}
	for _, p := range para {
		if err := cl.Rcpt(p); err != nil {
			return fmt.Errorf("no aceptó a %s: %w", p, err)
		}
	}
	w, err := cl.Data()
	if err != nil {
		return err
	}
	if _, err := w.Write(msj); err != nil {
		return err
	}
	if err := w.Close(); err != nil {
		return err
	}
	return cl.Quit()
}

/* ---------- Microsoft (Outlook, Hotmail, Office 365 de la U) ---------- */

const (
	msBase   = "https://login.microsoftonline.com/common/oauth2/v2.0/"
	msScopes = "https://outlook.office.com/IMAP.AccessAsUser.All https://outlook.office.com/SMTP.Send offline_access"
)

func msPedir(ruta string, v url.Values, dst any) error {
	r, err := (&http.Client{Timeout: 30 * time.Second}).PostForm(msBase+ruta, v)
	if err != nil {
		return err
	}
	defer r.Body.Close()
	return json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(dst)
}

func (c *Correo) tokenMicrosoft(k *CuentaCorreo) (string, error) {
	c.mu.Lock()
	o := k.OAuth
	if o.acceso != "" && time.Now().Before(o.vence) {
		t := o.acceso
		c.mu.Unlock()
		return t, nil
	}
	c.mu.Unlock()
	var r struct {
		Acceso  string `json:"access_token"`
		Refresh string `json:"refresh_token"`
		Expira  int    `json:"expires_in"`
		Error   string `json:"error_description"`
	}
	if err := msPedir("token", url.Values{"client_id": {o.ClientID}, "grant_type": {"refresh_token"}, "refresh_token": {o.Refresh}, "scope": {msScopes}}, &r); err != nil {
		return "", err
	}
	if r.Acceso == "" {
		return "", fmt.Errorf("Microsoft pide entrar de nuevo: %s", primeraLinea(r.Error))
	}
	c.mu.Lock()
	o.acceso, o.vence = r.Acceso, time.Now().Add(time.Duration(r.Expira-120)*time.Second)
	if r.Refresh != "" && r.Refresh != o.Refresh {
		o.Refresh = r.Refresh
		c.guardar()
	}
	c.mu.Unlock()
	return r.Acceso, nil
}

func primeraLinea(t string) string {
	if i := strings.IndexAny(t, "\r\n"); i >= 0 {
		return t[:i]
	}
	return t
}

/* empieza el inicio de sesión con Microsoft: devuelve el código para microsoft.com/devicelogin y espera en segundo plano */
func (c *Correo) empezarMicrosoft(usuario, correo, nombre, clientID string) (*CuentaCorreo, error) {
	var r struct {
		Device   string `json:"device_code"`
		Codigo   string `json:"user_code"`
		URL      string `json:"verification_uri"`
		Expira   int    `json:"expires_in"`
		Interval int    `json:"interval"`
		Error    string `json:"error_description"`
	}
	if err := msPedir("devicecode", url.Values{"client_id": {clientID}, "scope": {msScopes}}, &r); err != nil {
		return nil, err
	}
	if r.Codigo == "" {
		return nil, fmt.Errorf("Microsoft no aceptó la app: %s", primeraLinea(r.Error))
	}
	k := &CuentaCorreo{ID: aleatorio(10), Usuario: usuario, Correo: correo, Nombre: nombre, Login: correo,
		IMAP: "outlook.office365.com:993", SMTP: "smtp.office365.com:587", OAuth: &oauthCorreo{ClientID: clientID}}
	e := &estadoCorreo{}
	e.Espera = &struct {
		Codigo string `json:"codigo"`
		URL    string `json:"url"`
		Vence  int64  `json:"vence"`
	}{r.Codigo, r.URL, time.Now().Add(time.Duration(r.Expira) * time.Second).UnixMilli()}
	c.mu.Lock()
	c.cuentas = append(c.cuentas, k)
	c.estado[k.ID] = e
	c.mu.Unlock()
	go func() {
		paso := time.Duration(max(r.Interval, 5)) * time.Second
		fin := time.Now().Add(time.Duration(r.Expira) * time.Second)
		for time.Now().Before(fin) {
			time.Sleep(paso)
			var t struct {
				Acceso  string `json:"access_token"`
				Refresh string `json:"refresh_token"`
				Expira  int    `json:"expires_in"`
				Error   string `json:"error"`
			}
			if err := msPedir("token", url.Values{"client_id": {clientID}, "grant_type": {"urn:ietf:params:oauth:grant-type:device_code"}, "device_code": {r.Device}}, &t); err != nil {
				continue
			}
			if t.Error == "authorization_pending" {
				continue
			}
			if t.Error == "slow_down" {
				paso += 5 * time.Second
				continue
			}
			c.mu.Lock()
			if t.Acceso != "" {
				k.OAuth.Refresh, k.OAuth.acceso, k.OAuth.vence = t.Refresh, t.Acceso, time.Now().Add(time.Duration(t.Expira-120)*time.Second)
				e.Espera = nil
				c.guardar()
				c.mu.Unlock()
				c.pedirRevision(k.ID)
				return
			}
			e.Espera, e.Error = nil, "Microsoft: "+t.Error
			c.mu.Unlock()
			return
		}
		c.mu.Lock()
		if e.Espera != nil {
			e.Espera, e.Error = nil, "Venció el código de Microsoft: vuelve a intentarlo"
		}
		c.mu.Unlock()
	}()
	return k, nil
}

/* ---------- ajustes por proveedor (lo que la persona no tiene por qué saber) ---------- */

func ajustesCorreo(correo string) (imapDir, smtpDir string) {
	dom := strings.ToLower(correo[strings.LastIndex(correo, "@")+1:])
	switch dom {
	case "gmail.com", "googlemail.com":
		return "imap.gmail.com:993", "smtp.gmail.com:465"
	case "outlook.com", "hotmail.com", "live.com", "msn.com", "outlook.es", "hotmail.es", "live.cl", "hotmail.cl":
		return "outlook.office365.com:993", "smtp.office365.com:587"
	case "yahoo.com", "yahoo.es", "yahoo.cl", "ymail.com":
		return "imap.mail.yahoo.com:993", "smtp.mail.yahoo.com:465"
	case "icloud.com", "me.com", "mac.com":
		return "imap.mail.me.com:993", "smtp.mail.me.com:587"
	}
	/* el dominio tiene su correo en Google o en Microsoft (muchas universidades): se mira su MX */
	if mx, err := net.LookupMX(dom); err == nil && len(mx) > 0 {
		h := strings.ToLower(mx[0].Host)
		switch {
		case strings.Contains(h, "google.com") || strings.Contains(h, "googlemail.com"):
			return "imap.gmail.com:993", "smtp.gmail.com:465"
		case strings.Contains(h, "outlook.com") || strings.Contains(h, "protection.outlook"):
			return "outlook.office365.com:993", "smtp.office365.com:587"
		}
	}
	return "imap." + dom + ":993", "smtp." + dom + ":465"
}

func esMicrosoft(imapDir string) bool { return strings.Contains(imapDir, "office365.com") }

/* ---------- lo que ve la app: /_alo/correo ---------- */

func (c *Correo) rutas(m *http.ServeMux) {
	solo := func(h manejador) http.HandlerFunc {
		return c.s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
			if ses.Puente != "" || c.s.esFantasma(ses.Usuario) {
				fallo(w, 403, "M_FORBIDDEN", "Solo personas")
				return
			}
			h(w, r, ses)
		})
	}
	m.HandleFunc("GET /_alo/correo", solo(c.ver))
	m.HandleFunc("POST /_alo/correo/cuentas", solo(c.agregar))
	m.HandleFunc("DELETE /_alo/correo/cuentas/{id}", solo(c.quitar))
	m.HandleFunc("POST /_alo/correo/revisar", solo(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		c.mu.Lock()
		for _, k := range c.cuentas {
			if k.Usuario == ses.Usuario {
				c.pedirRevision(k.ID)
			}
		}
		c.mu.Unlock()
		responder(w, 200, map[string]any{"pedido": true})
	}))
	m.HandleFunc("POST /_alo/correo/marcar", solo(c.marcarAPI))
	m.HandleFunc("POST /_alo/correo/enviar", solo(c.enviarAPI))
	m.HandleFunc("GET /_alo/correo/adjunto", solo(c.adjuntoAPI))
	m.HandleFunc("GET /_alo/correo/html", solo(c.htmlAPI))
}

func (c *Correo) ver(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	c.mu.Lock()
	defer c.mu.Unlock()
	cuentas, mensajes := []any{}, []correoMsj{}
	for _, k := range c.cuentas {
		if k.Usuario != ses.Usuario {
			continue
		}
		e := c.estado[k.ID]
		if e == nil {
			e = &estadoCorreo{}
		}
		prov := "imap"
		if k.OAuth != nil {
			prov = "microsoft"
		} else if strings.Contains(k.IMAP, "gmail.com") {
			prov = "gmail"
		}
		cuentas = append(cuentas, map[string]any{"id": k.ID, "correo": k.Correo, "nombre": k.Nombre, "proveedor": prov, "estado": e})
		mensajes = append(mensajes, c.cache[k.ID]...)
	}
	responder(w, 200, map[string]any{"cuentas": cuentas, "mensajes": mensajes, "microsoft_app": os.Getenv("ALO_MICROSOFT_APP")})
}

func (c *Correo) agregar(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var p struct {
		Correo    string `json:"correo"`
		Clave     string `json:"clave"`
		Nombre    string `json:"nombre"`
		IMAP      string `json:"imap"`
		SMTP      string `json:"smtp"`
		Login     string `json:"login"`
		Microsoft string `json:"microsoft_app"` // el ID de la app de Azure (solo Microsoft)
	}
	if err := leerJSON(r, &p); err != nil || !strings.Contains(p.Correo, "@") {
		fallo(w, 400, "M_BAD_JSON", "Falta el correo")
		return
	}
	p.Correo = strings.TrimSpace(strings.ToLower(p.Correo))
	imapDir, smtpDir := ajustesCorreo(p.Correo)
	if p.IMAP != "" {
		imapDir = p.IMAP
	}
	if p.SMTP != "" {
		smtpDir = p.SMTP
	}
	if esMicrosoft(imapDir) && p.Clave == "" {
		id := strings.TrimSpace(p.Microsoft)
		if id == "" {
			id = os.Getenv("ALO_MICROSOFT_APP")
		}
		if id == "" {
			fallo(w, 400, "ALO_MICROSOFT_APP", "Outlook y Microsoft 365 piden entrar con Microsoft: falta el ID de la app (ver «Cómo» en la ventana)")
			return
		}
		k, err := c.empezarMicrosoft(ses.Usuario, p.Correo, p.Nombre, id)
		if err != nil {
			fallo(w, 400, "ALO_MICROSOFT", err.Error())
			return
		}
		c.mu.Lock()
		e := c.estado[k.ID]
		c.mu.Unlock()
		responder(w, 200, map[string]any{"id": k.ID, "estado": e})
		return
	}
	login := p.Login
	if login == "" {
		login = p.Correo
	}
	k := &CuentaCorreo{ID: aleatorio(10), Usuario: ses.Usuario, Correo: p.Correo, Nombre: strings.TrimSpace(p.Nombre), IMAP: imapDir, SMTP: smtpDir,
		Login: login, Clave: strings.ReplaceAll(p.Clave, " ", "")}
	cl, err := c.conectar(k)
	if err != nil {
		fallo(w, 400, "ALO_CORREO", err.Error())
		return
	}
	cl.Logout()
	c.mu.Lock()
	c.cuentas = append(c.cuentas, k)
	c.estado[k.ID] = &estadoCorreo{}
	c.guardar()
	c.mu.Unlock()
	c.pedirRevision(k.ID)
	responder(w, 200, map[string]any{"id": k.ID})
}

func (c *Correo) quitar(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	id := r.PathValue("id")
	c.mu.Lock()
	defer c.mu.Unlock()
	for i, k := range c.cuentas {
		if k.ID == id && k.Usuario == ses.Usuario {
			c.cuentas = append(c.cuentas[:i], c.cuentas[i+1:]...)
			delete(c.cache, id)
			delete(c.estado, id)
			_ = os.Remove(filepath.Join(c.carpeta, "correo", id+".json"))
			c.guardar()
			responder(w, 200, map[string]any{"quitada": true})
			return
		}
	}
	fallo(w, 404, "M_NOT_FOUND", "No existe esa cuenta")
}

func (c *Correo) marcarAPI(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var p struct {
		Cuenta    string `json:"cuenta"`
		Carpeta   string `json:"carpeta"`
		UID       uint32 `json:"uid"`
		Leido     *bool  `json:"leido"`
		Destacado *bool  `json:"destacado"`
		Mover     string `json:"mover"`
		Borrar    bool   `json:"borrar"`
	}
	if err := leerJSON(r, &p); err != nil {
		fallo(w, 400, "M_BAD_JSON", "No se entendió")
		return
	}
	k := c.cuenta(ses.Usuario, p.Cuenta)
	if k == nil {
		fallo(w, 404, "M_NOT_FOUND", "No existe esa cuenta")
		return
	}
	var err error
	switch {
	case p.Borrar:
		if p.Carpeta != "papelera" && p.Carpeta != "spam" {
			fallo(w, 400, "ALO_CORREO", "Solo se borra para siempre desde la Papelera o Spam")
			return
		}
		err = c.borrar(k, p.Carpeta, p.UID)
	case p.Leido != nil:
		err = c.marcar(k, p.Carpeta, p.UID, imap.SeenFlag, *p.Leido)
	case p.Destacado != nil:
		err = c.marcar(k, p.Carpeta, p.UID, imap.FlaggedFlag, *p.Destacado)
	case p.Mover == "papelera" || p.Mover == "spam" || p.Mover == "entrada":
		err = c.mover(k, p.Carpeta, p.UID, p.Mover)
	}
	if err != nil {
		fallo(w, 502, "ALO_CORREO", err.Error())
		return
	}
	/* lo guardado se pone al día al tiro (sin esperar la próxima revisión) */
	c.mu.Lock()
	l := c.cache[k.ID]
	for i := 0; i < len(l); i++ {
		if l[i].UID == p.UID && l[i].Carpeta == p.Carpeta {
			if p.Leido != nil {
				l[i].Leido = *p.Leido
			}
			if p.Destacado != nil {
				l[i].Destacado = *p.Destacado
			}
			if p.Mover != "" || p.Borrar {
				l = append(l[:i], l[i+1:]...)
				i--
			}
		}
	}
	c.cache[k.ID] = l
	c.mu.Unlock()
	if p.Mover != "" {
		c.pedirRevision(k.ID)
	}
	responder(w, 200, map[string]any{"ok": true})
}

func (c *Correo) enviarAPI(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	var p struct {
		Cuenta   string         `json:"cuenta"`
		Para     string         `json:"para"`
		CC       string         `json:"cc"`
		Asunto   string         `json:"asunto"`
		Texto    string         `json:"texto"`
		Responde string         `json:"responde_a"`
		Adjuntos []adjuntoEnvio `json:"adjuntos"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 36<<20)).Decode(&p); err != nil {
		fallo(w, 400, "M_BAD_JSON", "El correo es muy grande (máximo 25 MB con adjuntos) o llegó mal")
		return
	}
	k := c.cuenta(ses.Usuario, p.Cuenta)
	if k == nil {
		fallo(w, 404, "M_NOT_FOUND", "No existe esa cuenta")
		return
	}
	if err := c.enviar(k, p.Para, p.CC, p.Asunto, p.Texto, p.Responde, p.Adjuntos); err != nil {
		anotarErrorEn("correo", ses.Usuario, "", VERSION, "mandar desde "+k.Correo+": "+err.Error())
		fallo(w, 502, "ALO_CORREO", err.Error())
		return
	}
	responder(w, 200, map[string]any{"enviado": true})
}

func (c *Correo) adjuntoAPI(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	q := r.URL.Query()
	k := c.cuenta(ses.Usuario, q.Get("cuenta"))
	uid, _ := strconv.Atoi(q.Get("uid"))
	n, _ := strconv.Atoi(q.Get("n"))
	if k == nil || uid <= 0 {
		fallo(w, 404, "M_NOT_FOUND", "No existe ese adjunto")
		return
	}
	nombre, tipo, datos, err := c.adjunto(k, q.Get("carpeta"), uint32(uid), n)
	if err != nil {
		fallo(w, 502, "ALO_CORREO", err.Error())
		return
	}
	if tipo == "" {
		tipo = "application/octet-stream"
	}
	w.Header().Set("Content-Type", tipo)
	w.Header().Set("Content-Disposition", mime.FormatMediaType("attachment", map[string]string{"filename": nombre}))
	_, _ = w.Write(datos)
}

var _ sasl.Client = xoauth2{}
