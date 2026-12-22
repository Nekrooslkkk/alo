// Servidor de Aló! · push.go — avisos en el iPhone (y en cualquier navegador) con Aló! cerrado (0.9.1).
//
// iOS no deja que una app de la pantalla de inicio quede conectada: los avisos tienen que pasar por Apple. Pero van CIFRADOS para ese celu
// (RFC 8291): Apple sabe que llegó algo, no qué dice ni de quién. No hace falta cuenta ni pagar: el servidor firma con su propia llave (VAPID).
// Suena lo mismo que en Android (avisos.go), y no suena si estás mirando Aló! en ese celu.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math/big"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sync"
	"time"
)

type Suscripcion struct {
	Destino string `json:"destino"` // la dirección que dio Apple, Google o Mozilla
	P256    string `json:"p256dh"`
	Auth    string `json:"auth"`
	Token   string `json:"token"` // la sesión de ese equipo: si se cierra, se acaban los avisos
	Usuario string `json:"usuario"`
	Oculto  bool   `json:"oculto,omitempty"` // con candado: no dice quién ni qué
	Pos     int64  `json:"pos"`
	Fondo   bool   `json:"-"` // el celu avisó que lo guardaron en el bolsillo
}

type Push struct {
	s      *Servidor
	ruta   string
	mu     sync.Mutex
	Llave  []byte                  `json:"llave"`
	Subs   map[string]*Suscripcion `json:"subs"` // token → suscripción
	priv   *ecdsa.PrivateKey
	uso    map[string]int       // token → pedidos de sincronización abiertos en este momento
	usoFin map[string]time.Time // token → cuándo terminó el último
	probar *http.Client
}

func nuevoPush(s *Servidor, carpeta string) *Push {
	p := &Push{s: s, ruta: filepath.Join(carpeta, "avisos-web.json"), Subs: map[string]*Suscripcion{}, uso: map[string]int{}, usoFin: map[string]time.Time{}, probar: &http.Client{Timeout: 20 * time.Second}}
	if b, err := os.ReadFile(p.ruta); err == nil {
		_ = json.Unmarshal(b, p)
	}
	if p.Subs == nil {
		p.Subs = map[string]*Suscripcion{}
	}
	if len(p.Llave) != 32 {
		k, _ := ecdh.P256().GenerateKey(rand.Reader)
		p.Llave = k.Bytes()
		p.guardar()
	}
	k, _ := ecdh.P256().NewPrivateKey(p.Llave)
	pub := k.PublicKey().Bytes()
	p.priv = &ecdsa.PrivateKey{PublicKey: ecdsa.PublicKey{Curve: elliptic.P256(), X: new(big.Int).SetBytes(pub[1:33]), Y: new(big.Int).SetBytes(pub[33:])}, D: new(big.Int).SetBytes(p.Llave)}
	return p
}

/* con p.mu tomado (o al partir) */
func (p *Push) guardar() {
	b, _ := json.Marshal(p)
	if os.WriteFile(p.ruta+".tmp", b, 0o600) == nil {
		_ = os.Rename(p.ruta+".tmp", p.ruta)
	}
}

func (p *Push) publica() string {
	k, _ := ecdh.P256().NewPrivateKey(p.Llave)
	return base64.RawURLEncoding.EncodeToString(k.PublicKey().Bytes())
}

/* ¿está mirando Aló! en ese equipo ahora? (la app abierta siempre tiene un pedido de sincronización andando) */
func (p *Push) usando(token string, empieza bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if empieza {
		p.uso[token]++
		if x := p.Subs[token]; x != nil {
			x.Fondo = false
		}
		return
	}
	if p.uso[token]--; p.uso[token] <= 0 {
		delete(p.uso, token)
	}
	p.usoFin[token] = time.Now()
}

func (p *Push) andar() {
	for {
		p.s.mu.Lock()
		ch := p.s.aviso
		p.s.mu.Unlock()
		pendiente := p.vuelta()
		if pendiente { // hay algo, pero el celu parece abierto: se mira de nuevo en un ratito
			select {
			case <-ch:
			case <-time.After(4 * time.Second):
			}
			continue
		}
		<-ch
	}
}

func (p *Push) vuelta() (pendiente bool) {
	p.mu.Lock()
	l := []*Suscripcion{}
	mira := map[*Suscripcion]bool{}
	for t, x := range p.Subs {
		l = append(l, x)
		mira[x] = !x.Fondo && (p.uso[t] > 0 || time.Since(p.usoFin[t]) < 4*time.Second)
	}
	p.mu.Unlock()
	for _, x := range l {
		p.s.mu.Lock()
		if p.s.sesiones[x.Token] == nil {
			p.s.mu.Unlock()
			p.sacar(x.Token)
			continue
		}
		pos := p.s.pos
		avisos := p.s.avisosDesde(x.Usuario, x.Pos)
		p.s.mu.Unlock()
		if len(avisos) == 0 {
			p.mu.Lock()
			x.Pos = pos
			p.mu.Unlock()
			continue
		}
		if mira[x] {
			pendiente = true
			continue
		}
		time.Sleep(avisoRespiro) // si lo estás leyendo en el PC, el recibo llega en este rato
		p.s.mu.Lock()
		pos = p.s.pos
		avisos = p.s.avisosDesde(x.Usuario, x.Pos)
		p.s.mu.Unlock()
		p.mu.Lock()
		x.Pos = pos
		p.mu.Unlock()
		/* un aviso por chat, con lo último (iOS los junta por «tag») */
		ult := map[string]Aviso{}
		cuantos := map[string]int{}
		orden := []string{}
		for _, a := range avisos {
			if cuantos[a.Sala] == 0 {
				orden = append(orden, a.Sala)
			}
			ult[a.Sala] = a
			cuantos[a.Sala]++
		}
		for i, sala := range orden {
			if i >= 6 {
				break
			}
			go p.mandar(x, ult[sala], cuantos[sala])
		}
		p.mu.Lock()
		p.guardar()
		p.mu.Unlock()
	}
	return pendiente
}

func (p *Push) sacar(token string) {
	p.mu.Lock()
	delete(p.Subs, token)
	p.guardar()
	p.mu.Unlock()
}

func (p *Push) mandar(x *Suscripcion, a Aviso, cuantos int) {
	c := map[string]any{"t": a.Titulo, "x": a.Texto, "s": a.Sala, "r": a.Red, "n": cuantos}
	if a.Quien != "" {
		c["x"] = a.Quien + ": " + a.Texto
	}
	if x.Oculto {
		c = map[string]any{"t": "Aló!", "x": "Tienes mensajes nuevos", "s": "", "r": "alo", "n": cuantos}
	}
	cuerpo, _ := json.Marshal(c)
	if err := p.enviar(x, cuerpo, a.Sala); err != nil {
		var f *fallaPush
		if errors.As(err, &f) && (f.cod == 404 || f.cod == 410) { // sacó Aló! de su pantalla o quitó el permiso
			p.sacar(x.Token)
			return
		}
		log.Printf("aviso al iPhone: %v", err)
	}
}

type fallaPush struct {
	cod int
	msj string
}

func (f *fallaPush) Error() string { return fmt.Sprintf("contestaron %d: %s", f.cod, f.msj) }

func (p *Push) enviar(x *Suscripcion, cuerpo []byte, tema string) error {
	b, err := cifrarPush(x.P256, x.Auth, cuerpo, nil, nil)
	if err != nil {
		return err
	}
	req, err := http.NewRequest("POST", x.Destino, bytes.NewReader(b))
	if err != nil {
		return err
	}
	firma, err := p.vapid(x.Destino)
	if err != nil {
		return err
	}
	h := sha256.Sum256([]byte(tema))
	req.Header.Set("Authorization", firma)
	req.Header.Set("Content-Encoding", "aes128gcm")
	req.Header.Set("Content-Type", "application/octet-stream")
	req.Header.Set("TTL", "86400")
	req.Header.Set("Urgency", "high")
	req.Header.Set("Topic", base64.RawURLEncoding.EncodeToString(h[:])[:32])
	resp, err := p.probar.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode/100 != 2 {
		t, _ := io.ReadAll(io.LimitReader(resp.Body, 300))
		return &fallaPush{resp.StatusCode, string(t)}
	}
	return nil
}

/* RFC 8292: «este aviso lo manda el mismo servidor al que te suscribiste» */
func (p *Push) vapid(destino string) (string, error) {
	u, err := url.Parse(destino)
	if err != nil {
		return "", err
	}
	j := base64.RawURLEncoding
	cab := j.EncodeToString([]byte(`{"typ":"JWT","alg":"ES256"}`))
	cl, _ := json.Marshal(map[string]any{"aud": u.Scheme + "://" + u.Host, "exp": time.Now().Add(12 * time.Hour).Unix(), "sub": "https://nekrooslkkk.github.io/alo/"})
	t := cab + "." + j.EncodeToString(cl)
	h := sha256.Sum256([]byte(t))
	r, s, err := ecdsa.Sign(rand.Reader, p.priv, h[:])
	if err != nil {
		return "", err
	}
	f := make([]byte, 64)
	r.FillBytes(f[:32])
	s.FillBytes(f[32:])
	return "vapid t=" + t + "." + j.EncodeToString(f) + ", k=" + p.publica(), nil
}

/* RFC 8291 (aes128gcm). efimera y sal solo las pasa la prueba, para comparar con el ejemplo de la norma */
func cifrarPush(p256, auth string, cuerpo, efimera, sal []byte) ([]byte, error) {
	d := func(t string) ([]byte, error) { return base64.RawURLEncoding.DecodeString(sinRelleno(t)) }
	pb, err := d(p256)
	if err != nil {
		return nil, err
	}
	secreto, err := d(auth)
	if err != nil {
		return nil, err
	}
	pub, err := ecdh.P256().NewPublicKey(pb)
	if err != nil {
		return nil, err
	}
	var mia *ecdh.PrivateKey
	if efimera != nil {
		mia, err = ecdh.P256().NewPrivateKey(efimera)
	} else {
		mia, err = ecdh.P256().GenerateKey(rand.Reader)
	}
	if err != nil {
		return nil, err
	}
	if sal == nil {
		sal = make([]byte, 16)
		_, _ = rand.Read(sal)
	}
	comun, err := mia.ECDH(pub)
	if err != nil {
		return nil, err
	}
	miPub := mia.PublicKey().Bytes()
	ikm, _ := hkdf.Key(sha256.New, comun, secreto, "WebPush: info\x00"+string(pb)+string(miPub), 32)
	k, _ := hkdf.Key(sha256.New, ikm, sal, "Content-Encoding: aes128gcm\x00", 16)
	n, _ := hkdf.Key(sha256.New, ikm, sal, "Content-Encoding: nonce\x00", 12)
	bl, err := aes.NewCipher(k)
	if err != nil {
		return nil, err
	}
	g, _ := cipher.NewGCM(bl)
	var o bytes.Buffer
	o.Write(sal)
	_ = binary.Write(&o, binary.BigEndian, uint32(4096))
	o.WriteByte(byte(len(miPub)))
	o.Write(miPub)
	o.Write(g.Seal(nil, n, append(append([]byte{}, cuerpo...), 2), nil))
	return o.Bytes(), nil
}

func sinRelleno(t string) string {
	b := []byte(t)
	for i := range b {
		switch b[i] {
		case '+':
			b[i] = '-'
		case '/':
			b[i] = '_'
		}
	}
	return string(bytes.TrimRight(b, "="))
}

func (s *Servidor) rutasPush(m *http.ServeMux) {
	p := func() *Push { return s.push }
	m.HandleFunc("GET /_alo/push", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		p().mu.Lock()
		_, si := p().Subs[ses.Token]
		p().mu.Unlock()
		responder(w, 200, map[string]any{"clave": p().publica(), "si": si})
	}))
	m.HandleFunc("PUT /_alo/push", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct {
			Endpoint string
			Keys     struct{ P256dh, Auth string }
			Oculto   bool
		}
		if leerJSON(r, &c) != nil {
			fallo(w, 400, "M_BAD_JSON", "Faltan datos")
			return
		}
		u, err := url.Parse(c.Endpoint)
		if err != nil || (u.Scheme != "https" && os.Getenv("ALO_PUSH_PRUEBA") == "") || ses.Puente != "" || s.esFantasma(ses.Usuario) {
			fallo(w, 400, "M_INVALID_PARAM", "Esa dirección de avisos no sirve")
			return
		}
		if !destinoPush(u.Hostname()) && os.Getenv("ALO_PUSH_PRUEBA") == "" { // que nadie use tu PC para pegarle a otra parte
			fallo(w, 400, "M_INVALID_PARAM", "No conozco ese servicio de avisos")
			return
		}
		if _, err := cifrarPush(c.Keys.P256dh, c.Keys.Auth, []byte("{}"), nil, nil); err != nil {
			fallo(w, 400, "M_INVALID_PARAM", "Las llaves de los avisos vienen malas")
			return
		}
		s.mu.Lock()
		pos := s.pos
		s.mu.Unlock()
		p().mu.Lock()
		if v := p().Subs[ses.Token]; v != nil {
			pos = v.Pos
		}
		p().Subs[ses.Token] = &Suscripcion{Destino: c.Endpoint, P256: c.Keys.P256dh, Auth: c.Keys.Auth, Token: ses.Token, Usuario: ses.Usuario, Oculto: c.Oculto, Pos: pos}
		p().guardar()
		p().mu.Unlock()
		responder(w, 200, map[string]any{})
	}))
	m.HandleFunc("DELETE /_alo/push", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		p().sacar(ses.Token)
		responder(w, 200, map[string]any{})
	}))
	/* «me guardaron en el bolsillo»: desde ahora sí suena */
	m.HandleFunc("POST /_alo/push/fondo", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		p().mu.Lock()
		if x := p().Subs[ses.Token]; x != nil {
			x.Fondo = true
		}
		p().mu.Unlock()
		responder(w, 200, map[string]any{})
	}))
}

/* los servicios de avisos de verdad: Apple, Google, Mozilla y Microsoft */
func destinoPush(h string) bool {
	for _, d := range []string{"push.apple.com", "googleapis.com", "push.services.mozilla.com", "notify.windows.com"} {
		if h == d || len(h) > len(d) && h[len(h)-len(d)-1:] == "."+d {
			return true
		}
	}
	return false
}
