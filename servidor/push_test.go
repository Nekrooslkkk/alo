package main

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/ecdh"
	"crypto/ecdsa"
	"crypto/hkdf"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"io"
	"math/big"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

/* lo que hace el celu al recibir: abrir el aviso con su llave */
func abrirPush(t *testing.T, k *ecdh.PrivateKey, auth, b []byte) string {
	t.Helper()
	sal, largo := b[:16], int(b[20])
	suya, resto := b[21:21+largo], b[21+largo:]
	pub, err := ecdh.P256().NewPublicKey(suya)
	if err != nil {
		t.Fatal(err)
	}
	comun, _ := k.ECDH(pub)
	ikm, _ := hkdf.Key(sha256.New, comun, auth, "WebPush: info\x00"+string(k.PublicKey().Bytes())+string(suya), 32)
	c, _ := hkdf.Key(sha256.New, ikm, sal, "Content-Encoding: aes128gcm\x00", 16)
	n, _ := hkdf.Key(sha256.New, ikm, sal, "Content-Encoding: nonce\x00", 12)
	bl, _ := aes.NewCipher(c)
	g, _ := cipher.NewGCM(bl)
	o, err := g.Open(nil, n, resto, nil)
	if err != nil || o[len(o)-1] != 2 {
		t.Fatalf("el celu no pudo abrir el aviso: %v", err)
	}
	return string(o[:len(o)-1])
}

/* de punta a punta: llega un mensaje con la app cerrada → el servicio de avisos (de mentira) recibe algo cifrado y bien firmado */
func TestPushConLaAppCerrada(t *testing.T) {
	t.Setenv("ALO_PUSH_PRUEBA", "1")
	llego, contesta := make(chan []byte, 9), 201
	var firma string
	apple := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		b, _ := io.ReadAll(r.Body)
		firma = r.Header.Get("Authorization")
		if r.Header.Get("Content-Encoding") != "aes128gcm" || r.Header.Get("TTL") == "" {
			t.Error("faltan cabezas")
		}
		w.WriteHeader(contesta)
		llego <- b
	}))
	defer apple.Close()
	dir := t.TempDir()
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8173}, dir)
	if err != nil {
		t.Fatal(err)
	}
	s.tunel, s.push = nuevoTunel(s, dir), nuevoPush(s, dir)
	h := s.rutas(http.NotFoundHandler())
	go s.push.andar()
	s.mu.Lock()
	for _, u := range []string{"@vicente:alo", "@cami:alo"} {
		s.guardar(&Registro{K: "usuario", U: &Usuario{ID: u, Nombre: u[1 : len(u)-4]}})
	}
	v, c := s.nuevaSesion("@vicente:alo", "iPhone"), s.nuevaSesion("@cami:alo", "PC")
	s.mu.Unlock()
	pide := func(ses *Sesion, m, r, cuerpo string) (int, map[string]any) {
		q := httptest.NewRequest(m, r, strings.NewReader(cuerpo))
		q.Header.Set("Authorization", "Bearer "+ses.Token)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, q)
		var o map[string]any
		_ = json.Unmarshal(w.Body.Bytes(), &o)
		return w.Code, o
	}
	_, o := pide(c, "POST", "/_matrix/client/v3/createRoom", `{"is_direct":true,"preset":"trusted_private_chat","invite":["@vicente:alo"]}`)
	sala := o["room_id"].(string)
	pide(v, "POST", "/_matrix/client/v3/rooms/"+sala+"/join", `{}`)
	time.Sleep(300 * time.Millisecond)

	k, _ := ecdh.P256().GenerateKey(rand.Reader)
	auth := make([]byte, 16)
	_, _ = rand.Read(auth)
	j := base64.RawURLEncoding
	sub := func(oculto bool) string {
		b, _ := json.Marshal(map[string]any{"endpoint": apple.URL + "/x", "oculto": oculto, "keys": map[string]string{"p256dh": j.EncodeToString(k.PublicKey().Bytes()), "auth": j.EncodeToString(auth)}})
		return string(b)
	}
	if cod, o := pide(v, "PUT", "/_alo/push", sub(false)); cod != 200 {
		t.Fatalf("suscribirse: %d %v", cod, o)
	}
	espera := func(que string) string {
		t.Helper()
		select {
		case b := <-llego:
			if strings.Contains(string(b), "cami") || strings.Contains(string(b), "Hola") {
				t.Fatal("el aviso pasó sin cifrar")
			}
			return abrirPush(t, k, auth, b)
		case <-time.After(12 * time.Second):
			t.Fatal("no llegó: " + que)
		}
		return ""
	}
	pide(c, "PUT", "/_matrix/client/v3/rooms/"+sala+"/send/m.room.message/1", `{"msgtype":"m.text","body":"Hola Vicente"}`)
	if a := espera("con la app cerrada"); !strings.Contains(a, "Hola Vicente") || !strings.Contains(a, `"t":"cami"`) || !strings.Contains(a, sala) {
		t.Fatalf("el aviso dice otra cosa: %s", a)
	}
	/* la firma (VAPID) calza con la llave que se le dio al celu */
	p := strings.Split(strings.TrimPrefix(firma, "vapid t="), ", k=")
	tk := strings.Split(p[0], ".")
	pb, _ := j.DecodeString(p[1])
	f, _ := j.DecodeString(tk[2])
	hs := sha256.Sum256([]byte(tk[0] + "." + tk[1]))
	pub := s.push.priv.PublicKey
	if _, o := pide(v, "GET", "/_alo/push", ""); o["clave"] != p[1] || len(pb) != 65 || !ecdsa.Verify(&pub, hs[:], new(big.Int).SetBytes(f[:32]), new(big.Int).SetBytes(f[32:])) {
		t.Fatal("la firma no calza")
	}
	/* mirando la app no suena; al guardarla en el bolsillo, sí */
	s.push.usando(v.Token, true)
	pide(c, "PUT", "/_matrix/client/v3/rooms/"+sala+"/send/m.room.message/2", `{"msgtype":"m.text","body":"Hola otra vez"}`)
	select {
	case <-llego:
		t.Fatal("sonó con la app abierta")
	case <-time.After(2500 * time.Millisecond):
	}
	pide(v, "POST", "/_alo/push/fondo", `{}`)
	if a := espera("en el bolsillo"); !strings.Contains(a, "Hola otra vez") {
		t.Fatalf("otra cosa: %s", a)
	}
	s.push.usando(v.Token, false)
	/* con candado no dice quién ni qué */
	pide(v, "PUT", "/_alo/push", sub(true))
	pide(v, "POST", "/_alo/push/fondo", `{}`)
	pide(c, "PUT", "/_matrix/client/v3/rooms/"+sala+"/send/m.room.message/3", `{"msgtype":"m.text","body":"secreto"}`)
	if a := espera("con candado"); strings.Contains(a, "secreto") || strings.Contains(a, "cami") {
		t.Fatalf("con candado contó de más: %s", a)
	}
	/* si sacó Aló! de su pantalla, Apple contesta 410 y no se le manda más */
	contesta = 410
	pide(c, "PUT", "/_matrix/client/v3/rooms/"+sala+"/send/m.room.message/4", `{"msgtype":"m.text","body":"chao"}`)
	espera("el último")
	for i := 0; i < 20; i++ {
		if _, o := pide(v, "GET", "/_alo/push", ""); o["si"] == false {
			return
		}
		time.Sleep(100 * time.Millisecond)
	}
	t.Fatal("siguió suscrito después del 410")
}
