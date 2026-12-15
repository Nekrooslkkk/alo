package main

// Prueba del correo con servidores IMAP y SMTP de mentira (con TLS de verdad): leer la bandeja (texto, HTML y
// adjuntos), marcar, bajar un adjunto y mandar un correo con adjunto.

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"io"
	"math/big"
	"net"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/emersion/go-imap/backend/memory"
	imapclient "github.com/emersion/go-imap/client"
	imapserver "github.com/emersion/go-imap/server"
	"github.com/emersion/go-sasl"
	"github.com/emersion/go-smtp"
)

func certificadoPrueba(t *testing.T) (*tls.Config, *x509.CertPool) {
	llave, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	plantilla := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "localhost"}, DNSNames: []string{"localhost"},
		NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(time.Hour), KeyUsage: x509.KeyUsageDigitalSignature,
		ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}}
	der, err := x509.CreateCertificate(rand.Reader, plantilla, plantilla, &llave.PublicKey, llave)
	if err != nil {
		t.Fatal(err)
	}
	cert, _ := x509.ParseCertificate(der)
	pool := x509.NewCertPool()
	pool.AddCert(cert)
	return &tls.Config{Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: llave}}}, pool
}

type smtpPrueba struct {
	mu       sync.Mutex
	recibido []byte
	para     []string
}

type sesionSMTP struct{ b *smtpPrueba }

func (s *sesionSMTP) AuthMechanisms() []string { return []string{sasl.Plain} }
func (s *sesionSMTP) Auth(mech string) (sasl.Server, error) {
	return sasl.NewPlainServer(func(identity, user, pass string) error {
		if user != "username" || pass != "password" {
			return smtp.ErrAuthFailed
		}
		return nil
	}), nil
}
func (s *sesionSMTP) Mail(from string, _ *smtp.MailOptions) error { return nil }
func (s *sesionSMTP) Rcpt(to string, _ *smtp.RcptOptions) error {
	s.b.mu.Lock()
	s.b.para = append(s.b.para, to)
	s.b.mu.Unlock()
	return nil
}
func (s *sesionSMTP) Data(r io.Reader) error {
	b, _ := io.ReadAll(r)
	s.b.mu.Lock()
	s.b.recibido = b
	s.b.mu.Unlock()
	return nil
}
func (s *sesionSMTP) Reset()        {}
func (s *sesionSMTP) Logout() error { return nil }

func TestCorreo(t *testing.T) {
	tlsCfg, pool := certificadoPrueba(t)
	correoRaices = pool
	defer func() { correoRaices = nil }()

	/* IMAP: la bandeja de prueba de go-imap (usuario «username», clave «password») + un correo HTML con adjunto */
	be := memory.New()
	srv := imapserver.New(be)
	srv.AllowInsecureAuth = true
	lnI, err := tls.Listen("tcp", "127.0.0.1:0", tlsCfg)
	if err != nil {
		t.Fatal(err)
	}
	go srv.Serve(lnI)
	defer srv.Close()
	puertoI := lnI.Addr().(*net.TCPAddr).Port

	cl, err := imapclient.DialTLS("localhost:"+itoa(puertoI), &tls.Config{RootCAs: pool, ServerName: "localhost"})
	if err != nil {
		t.Fatal(err)
	}
	if err := cl.Login("username", "password"); err != nil {
		t.Fatal(err)
	}
	html := "From: Profe <profe@uc.cl>\r\nTo: username@localhost\r\nSubject: =?utf-8?q?Pauta_de_la_cr=C3=B3nica?=\r\n" +
		"Date: Mon, 14 Dec 2026 10:00:00 -0300\r\nMessage-ID: <pauta@uc.cl>\r\nMIME-Version: 1.0\r\n" +
		"Content-Type: multipart/mixed; boundary=XX\r\n\r\n--XX\r\nContent-Type: text/html; charset=utf-8\r\n\r\n" +
		"<html><style>p{color:red}</style><p>Hola <b>Vicente</b>,</p><p>La pauta est&aacute; <a href=\"https://uc.cl/pauta\">aquí</a>.</p></html>\r\n" +
		"--XX\r\nContent-Type: application/pdf\r\nContent-Disposition: attachment; filename=\"pauta.pdf\"\r\nContent-Transfer-Encoding: base64\r\n\r\n" +
		base64.StdEncoding.EncodeToString([]byte("%PDF-1.4 pauta")) + "\r\n--XX--\r\n"
	if err := cl.Append("INBOX", nil, time.Now(), bytes.NewBufferString(html)); err != nil {
		t.Fatal(err)
	}
	cl.Logout()

	/* SMTP con STARTTLS y PLAIN */
	sp := &smtpPrueba{}
	ss := smtp.NewServer(smtp.BackendFunc(func(c *smtp.Conn) (smtp.Session, error) { return &sesionSMTP{sp}, nil }))
	ss.Domain, ss.TLSConfig = "localhost", tlsCfg
	lnS, _ := net.Listen("tcp", "127.0.0.1:0")
	go ss.Serve(lnS)
	defer ss.Close()

	c := &Correo{carpeta: t.TempDir(), cache: map[string][]correoMsj{}, estado: map[string]*estadoCorreo{}, ya: make(chan string, 8)}
	k := &CuentaCorreo{ID: "prueba", Usuario: "@vicente:alo", Correo: "username@localhost", Nombre: "Vicente",
		IMAP: "localhost:" + itoa(puertoI), SMTP: "localhost:" + itoa(lnS.Addr().(*net.TCPAddr).Port), Login: "username", Clave: "password"}
	c.cuentas = []*CuentaCorreo{k}

	c.revisar(k)
	if e := c.estado[k.ID]; e.Error != "" {
		t.Fatal("no leyó la bandeja:", e.Error)
	}
	l := c.cache[k.ID]
	if len(l) != 2 {
		t.Fatalf("esperaba 2 correos, llegaron %d", len(l))
	}
	var pauta *correoMsj
	for i := range l {
		if strings.Contains(l[i].Asunto, "crónica") {
			pauta = &l[i]
		}
	}
	if pauta == nil {
		t.Fatalf("el asunto con tilde no se decodificó: %+v", l)
	}
	if !strings.Contains(pauta.Texto, "Hola Vicente") || !strings.Contains(pauta.Texto, "está") || !strings.Contains(pauta.Texto, "https://uc.cl/pauta") || strings.Contains(pauta.Texto, "color:red") {
		t.Fatalf("el HTML no quedó como texto: %q", pauta.Texto)
	}
	if len(pauta.Adjuntos) != 1 || pauta.Adjuntos[0].Nombre != "pauta.pdf" || pauta.De.Correo != "profe@uc.cl" || pauta.Leido {
		t.Fatalf("faltan datos: %+v", pauta)
	}

	if err := c.marcar(k, "entrada", pauta.UID, `\Seen`, true); err != nil {
		t.Fatal("marcar leído:", err)
	}
	c.revisar(k)
	for _, m := range c.cache[k.ID] {
		if m.UID == pauta.UID && !m.Leido {
			t.Fatal("no quedó leído en el servidor")
		}
	}
	nombre, _, datos, err := c.adjunto(k, "entrada", pauta.UID, 0)
	if err != nil || nombre != "pauta.pdf" || string(datos) != "%PDF-1.4 pauta" {
		t.Fatalf("adjunto: %v %q %q", err, nombre, datos)
	}

	adj := []adjuntoEnvio{{Nombre: "nota.txt", Tipo: "text/plain", Datos: base64.StdEncoding.EncodeToString([]byte("hola"))}}
	if err := c.enviar(k, "Ana <ana@example.org>, beto@example.org", "", "Re: Pauta", "¡Gracias profe!\nNos vemos.", pauta.MessageID, adj); err != nil {
		t.Fatal("mandar:", err)
	}
	sp.mu.Lock()
	defer sp.mu.Unlock()
	r := string(sp.recibido)
	if len(sp.para) != 2 || !strings.Contains(r, "Subject: Re: Pauta") || !strings.Contains(r, "In-Reply-To: <pauta@uc.cl>") || !strings.Contains(r, "nota.txt") {
		t.Fatalf("lo mandado no calza: %v\n%s", sp.para, r)
	}
}

func itoa(n int) string { return strconv.Itoa(n) }

func TestAjustesCorreo(t *testing.T) {
	if i, s := ajustesCorreo("alguien@gmail.com"); i != "imap.gmail.com:993" || s != "smtp.gmail.com:465" {
		t.Fatal(i, s)
	}
	if i, _ := ajustesCorreo("alguien@hotmail.com"); !esMicrosoft(i) {
		t.Fatal(i)
	}
	if !strings.Contains(htmlATexto("<p>uno</p><p>dos &amp; tres</p>"), "dos & tres") {
		t.Fatal("htmlATexto")
	}
}
