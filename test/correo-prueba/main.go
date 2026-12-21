// Correo de PRUEBA para test/prueba_servidor.js: un IMAP (TLS) y un SMTP (STARTTLS) en este equipo, con un
// certificado propio. Escribe en la carpeta que le pasen: ca.pem (para ALO_CORREO_CA), puertos.json y, cada vez
// que llega un correo por SMTP, enviados.txt. Usuario «username», clave «password» (los de go-imap memory).
package main

import (
	"bytes"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/json"
	"encoding/pem"
	"io"
	"math/big"
	"net"
	"os"
	"path/filepath"
	"time"

	"github.com/emersion/go-imap/backend/memory"
	imapclient "github.com/emersion/go-imap/client"
	imapserver "github.com/emersion/go-imap/server"
	"github.com/emersion/go-sasl"
	"github.com/emersion/go-smtp"
)

type sesion struct{ dir string }

func (s *sesion) AuthMechanisms() []string { return []string{sasl.Plain} }
func (s *sesion) Auth(string) (sasl.Server, error) {
	return sasl.NewPlainServer(func(_, u, p string) error {
		if u != "username" || p != "password" {
			return smtp.ErrAuthFailed
		}
		return nil
	}), nil
}
func (s *sesion) Mail(string, *smtp.MailOptions) error { return nil }
func (s *sesion) Rcpt(string, *smtp.RcptOptions) error { return nil }
func (s *sesion) Data(r io.Reader) error {
	b, _ := io.ReadAll(r)
	f, _ := os.OpenFile(filepath.Join(s.dir, "enviados.txt"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	f.Write(append(b, '\n'))
	f.Close()
	return nil
}
func (s *sesion) Reset()        {}
func (s *sesion) Logout() error { return nil }

func main() {
	dir := os.Args[1]
	llave, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	pl := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: "localhost"}, DNSNames: []string{"localhost"},
		NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(24 * time.Hour), KeyUsage: x509.KeyUsageDigitalSignature,
		ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}}
	der, _ := x509.CreateCertificate(rand.Reader, pl, pl, &llave.PublicKey, llave)
	_ = os.WriteFile(filepath.Join(dir, "ca.pem"), pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), 0o644)
	cfg := &tls.Config{Certificates: []tls.Certificate{{Certificate: [][]byte{der}, PrivateKey: llave}}}

	srv := imapserver.New(memory.New())
	srv.AllowInsecureAuth = true
	lnI, _ := tls.Listen("tcp", "127.0.0.1:0", cfg)
	go srv.Serve(lnI)
	ss := smtp.NewServer(smtp.BackendFunc(func(*smtp.Conn) (smtp.Session, error) { return &sesion{dir}, nil }))
	ss.Domain, ss.TLSConfig = "localhost", cfg
	lnS, _ := net.Listen("tcp", "127.0.0.1:0")
	go ss.Serve(lnS)

	/* un correo de la U con un adjunto, para leer en la prueba */
	pool := x509.NewCertPool()
	c, _ := x509.ParseCertificate(der)
	pool.AddCert(c)
	cl, err := imapclient.DialTLS(lnI.Addr().String(), &tls.Config{RootCAs: pool, ServerName: "localhost"})
	if err == nil && cl.Login("username", "password") == nil {
		msj := "From: Profe Prensa <profe@uc.cl>\r\nTo: username@localhost\r\nSubject: =?utf-8?q?Pauta_de_la_cr=C3=B3nica?=\r\nDate: " + time.Now().Format(time.RFC1123Z) +
			"\r\nMessage-ID: <pauta@uc.cl>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=XX\r\n\r\n--XX\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n" +
			"Hola Vicente: la crónica se entrega el viernes. Va la pauta adjunta.\r\n--XX\r\nContent-Type: text/plain\r\nContent-Disposition: attachment; filename=\"pauta.txt\"\r\n\r\npauta de prueba\r\n--XX--\r\n"
		_ = cl.Append("INBOX", nil, time.Now(), bytes.NewBufferString(msj))
		/* 0.7.6: uno con diseño (con trampas: script, imagen espía de internet) y uno en Spam */
		bonito := "From: Biblioteca <biblio@uc.cl>\r\nTo: username@localhost, otra@uc.cl\r\nSubject: Boletin con diseno\r\nDate: " + time.Now().Add(-time.Hour).Format(time.RFC1123Z) +
			"\r\nMessage-ID: <boletin@uc.cl>\r\nMIME-Version: 1.0\r\nContent-Type: multipart/related; boundary=RR\r\n\r\n--RR\r\nContent-Type: text/html; charset=utf-8\r\n\r\n" +
			"<html><body bgcolor=\"#eef6ff\"><script>parent.document.title='HACKEADO'</script><table width=\"640\" style=\"background:linear-gradient(#0b4fa0,#5db4ff);color:#fff\"><tr><td style=\"padding:22px\"><h1 id=\"titulo\" onclick=\"parent.x=1\">Boletín de la Biblioteca</h1><img src=\"cid:logo\" width=\"60\" height=\"60\"></td></tr></table>" +
			"<p>Llegaron libros nuevos. <a id=\"enlace\" href=\"https://biblioteca.example/libros\">Ver los libros</a></p><img src=\"https://espia.example/p.gif\" width=\"1\" height=\"1\"></body></html>\r\n" +
			"--RR\r\nContent-Type: image/png\r\nContent-ID: <logo>\r\nContent-Transfer-Encoding: base64\r\n\r\niVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8Dwn4EIwDiqEAAxFQP/TfZxOwAAAABJRU5ErkJggg==\r\n--RR--\r\n"
		_ = cl.Append("INBOX", nil, time.Now(), bytes.NewBufferString(bonito))
		_ = cl.Create("Spam")
		_ = cl.Append("Spam", nil, time.Now(), bytes.NewBufferString("From: Premio <premio@spam.example>\r\nTo: username@localhost\r\nSubject: Ganaste un auto\r\nDate: "+time.Now().Format(time.RFC1123Z)+"\r\nMessage-ID: <spam@x>\r\n\r\nHaz clic.\r\n"))
		cl.Logout()
	}
	b, _ := json.Marshal(map[string]int{"imap": lnI.Addr().(*net.TCPAddr).Port, "smtp": lnS.Addr().(*net.TCPAddr).Port})
	_ = os.WriteFile(filepath.Join(dir, "puertos.json"), b, 0o644)
	select {}
}
