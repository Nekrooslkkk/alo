// Servidor de Aló! · cofre.go — lo que queda en el disco, cifrado y comprimido (0.9.14, pedido de Vicente).
//
// Antes, los mensajes (registro.jsonl) y las fotos (medios/) estaban tal cual en la carpeta: quien copiara esa carpeta, o sacara el disco,
// los leía. Ahora:
//   - una llave de 256 bits por equipo. Sale de un código de rescate de 28 letras hecho al azar, y ese código lo guarda el sistema:
//     en Windows, con la cuenta de la persona (DPAPI). Copiar la carpeta a otro PC no sirve de nada;
//   - los mensajes van en registro.alo: comprimidos en bloques y sellados con AES-256-GCM. Pesa mucho menos, así que además se lee más rápido;
//   - las fotos y archivos, sellados de a 64 KB: un video se puede adelantar sin descifrarlo entero;
//   - si alguien cambia un solo byte, se nota (GCM), y no se entrega.
//
// Lo de antes se pasa solo, de a poco (cofre_pasar.go), y nada se borra hasta haber leído de vuelta la copia cifrada y comprobado que es igual.
//
// Las bases de los puentes (puentes/*/puente.db: tu sesión de WhatsApp, de Instagram…) las escribe mautrix: desde la 0.9.14.1 también van con llave, una
// distinta para cada una (scripts/puentes-alo/mautrix-go/alo_llave.go).
//
// Qué NO protege: a un programa malo que corra con tu usuario de Windows. Está dicho en SEGURIDAD.md y en la ventana Privacidad.
package main

import (
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hkdf"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

/* ================= la llave ================= */

type archivoLlave struct {
	V      int    `json:"v"`
	Como   string `json:"como"` // quién cuida el código: windows | equipo (solo los permisos del archivo)
	Caja   []byte `json:"caja"`
	Prueba []byte `json:"prueba"` // para saber si lo que salió de la caja es la llave buena
}

type Cofre struct {
	carpeta, como, codigo          string
	kMedio, kReg, kNombre, kNota   []byte
	kBase                          []byte // de aquí sale la de cada puente
	pasandoReg, pasandoMed, faltan int64  // para contar el avance (cofre_pasar.go), con s.mu
	todoListo                      bool
}

var errCofreCerrado = errors.New("los chats están cifrados y no se pudo abrir la llave")

const letrasCodigo = "0123456789ABCDEFGHJKMNPQRSTVWXYZ" // sin I, L, O ni U: no se confunden al copiarlo a mano

func nuevoCodigo() string {
	b := make([]byte, 28)
	if _, err := rand.Read(b); err != nil {
		panic(err) // sin azar no hay llave
	}
	for i := range b {
		b[i] = letrasCodigo[b[i]&31]
	}
	return string(b)
}

func limpiarCodigo(t string) string {
	t = strings.NewReplacer("O", "0", "I", "1", "L", "1", "U", "V").Replace(strings.ToUpper(t))
	return strings.Map(func(r rune) rune {
		if strings.ContainsRune(letrasCodigo, r) {
			return r
		}
		return -1
	}, t)
}

/* como se muestra: de a cuatro */
func codigoBonito(c string) string {
	l := []string{}
	for ; len(c) > 4; c = c[4:] {
		l = append(l, c[:4])
	}
	return strings.Join(append(l, c), "-")
}

func cofreDe(codigo string) (*Cofre, []byte) {
	k, err := hkdf.Key(sha256.New, []byte(codigo), []byte("alo cofre 1"), "llave", 32)
	if err != nil {
		panic(err)
	}
	sub := func(para string) []byte { b, _ := hkdf.Key(sha256.New, k, nil, para, 32); return b }
	h := hmac.New(sha256.New, k)
	h.Write([]byte("prueba"))
	return &Cofre{codigo: codigo, kMedio: sub("medios"), kReg: sub("registro"), kNombre: sub("nombres"), kNota: sub("notas"), kBase: sub("bases")}, h.Sum(nil)[:16]
}

/* la llave de la base de un puente: una distinta para cada uno, siempre la misma para esta casa */
func (c *Cofre) llaveDeBase(id string) string {
	b, _ := hkdf.Key(sha256.New, c.kBase, nil, "puente "+id, 32)
	return hex.EncodeToString(b)
}

/* abre la llave de esta carpeta, o hace una si es la primera vez. ALO_SIN_COFRE=1: todo como antes (para pruebas) */
func abrirCofre(carpeta string) (*Cofre, error) {
	if os.Getenv("ALO_SIN_COFRE") == "1" {
		return nil, nil
	}
	ruta, hay, ultimo := filepath.Join(carpeta, "llave.json"), false, error(nil)
	for _, r := range []string{ruta, ruta + ".copia"} {
		b, err := os.ReadFile(r)
		if err != nil {
			continue
		}
		hay = true
		var a archivoLlave
		if err := json.Unmarshal(b, &a); err != nil {
			ultimo = err
			continue
		}
		cod, err := abrirDelSistema(a.Como, a.Caja)
		if err != nil {
			ultimo = err
			continue
		}
		c, prueba := cofreDe(string(cod))
		if !hmac.Equal(prueba, a.Prueba) {
			ultimo = errors.New("la llave no calza")
			continue
		}
		c.carpeta, c.como = carpeta, a.Como
		if r != ruta || a.Como != sistemaActual() { // la principal se dañó, o ahora hay una caja mejor
			_ = c.guardarLlave()
		}
		return c, nil
	}
	if !hay {
		if _, err := os.Stat(filepath.Join(carpeta, "registro.alo")); err != nil {
			c, _ := cofreDe(nuevoCodigo())
			c.carpeta = carpeta
			if err := c.guardarLlave(); err != nil {
				return nil, fmt.Errorf("no se pudo guardar la llave: %w", err)
			}
			return c, nil
		}
		ultimo = errors.New("falta llave.json")
	}
	return nil, fmt.Errorf("%w (%v)", errCofreCerrado, ultimo)
}

/* con el código de rescate: Windows perdió la llave, o la carpeta viene de otro PC. Solo se acepta si abre lo que ya hay */
func abrirConCodigo(carpeta, codigo string) error {
	codigo = limpiarCodigo(codigo)
	if len(codigo) != 28 {
		return errors.New("El código tiene 28 letras y números")
	}
	c, prueba := cofreDe(codigo)
	c.carpeta = carpeta
	bien := false
	for _, r := range []string{"llave.json", "llave.json.copia"} {
		var a archivoLlave
		if b, err := os.ReadFile(filepath.Join(carpeta, r)); err == nil && json.Unmarshal(b, &a) == nil && hmac.Equal(a.Prueba, prueba) {
			bien = true
		}
	}
	if !bien { // sin el archivo de la llave: ¿abre el primer cuadro de los mensajes?
		if err := c.probarRegistro(filepath.Join(carpeta, "registro.alo")); err != nil {
			return errors.New("Ese código no es el de estos chats")
		}
	}
	return c.guardarLlave()
}

/* se escribe dos veces, y se comprueba abriéndola: sin esto no se cifra nada */
func (c *Cofre) guardarLlave() error {
	caja, como, err := cerrarConElSistema([]byte(c.codigo))
	if err != nil {
		return err
	}
	_, prueba := cofreDe(c.codigo)
	b, _ := json.MarshalIndent(archivoLlave{V: 1, Como: como, Caja: caja, Prueba: prueba}, "", " ")
	ruta := filepath.Join(c.carpeta, "llave.json")
	for _, r := range []string{ruta + ".copia", ruta} {
		if err := escribirSeguro(r, b); err != nil {
			return err
		}
	}
	var a archivoLlave
	leido, err := os.ReadFile(ruta)
	if err != nil || json.Unmarshal(leido, &a) != nil {
		return errors.New("la llave no quedó bien guardada")
	}
	if cod, err := abrirDelSistema(a.Como, a.Caja); err != nil || string(cod) != c.codigo {
		return errors.New("el sistema no devuelve la llave que se le dio")
	}
	c.como = como
	return nil
}

/* primero completo y al disco, y recién ahí toma el lugar del anterior */
func escribirSeguro(ruta string, b []byte) error {
	f, err := os.OpenFile(ruta+".tmp", os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	_, err = f.Write(b)
	if e := f.Sync(); err == nil {
		err = e
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err != nil {
		os.Remove(ruta + ".tmp")
		return err
	}
	return renombrar(ruta+".tmp", ruta)
}

/* en Windows, el antivirus suele tomar un momento lo recién escrito, y ahí no deja cambiarle el nombre: se insiste un poco */
func renombrar(de, a string) (err error) {
	for i := 0; i < 8; i++ {
		if err = os.Rename(de, a); err == nil || os.IsNotExist(err) || runtime.GOOS != "windows" {
			return err
		}
		time.Sleep(time.Duration(20+20*i) * time.Millisecond)
	}
	return err
}

func gcm(k []byte) cipher.AEAD {
	b, err := aes.NewCipher(k)
	if err != nil {
		panic(err)
	}
	g, err := cipher.NewGCM(b)
	if err != nil {
		panic(err)
	}
	return g
}

/* ================= archivos chicos (cuentas de correo, el enlace, el tipo de cada foto) ================= */

const magiaNota = "ALONOTA1"

/* sin cofre, tal cual */
func (c *Cofre) cerrar(b []byte) []byte {
	if c == nil {
		return b
	}
	n := make([]byte, 12, 12+len(b)+16)
	_, _ = rand.Read(n)
	return append([]byte(magiaNota), gcm(c.kNota).Seal(n, n, b, nil)...)
}

/* lo de antes de la 0.9.14 viene sin cifrar: se devuelve igual */
func (c *Cofre) abrir(b []byte) ([]byte, error) {
	if !bytes.HasPrefix(b, []byte(magiaNota)) {
		return b, nil
	}
	if b = b[len(magiaNota):]; c == nil || len(b) < 28 {
		return nil, errCofreCerrado
	}
	return gcm(c.kNota).Open(nil, b[:12], b[12:], nil)
}

func (c *Cofre) leerNota(ruta string) ([]byte, error) {
	b, err := os.ReadFile(ruta)
	if err != nil {
		return nil, err
	}
	return c.abrir(b)
}
func (c *Cofre) escribirNota(ruta string, b []byte) error { return escribirSeguro(ruta, c.cerrar(b)) }

/* ================= fotos, videos y archivos ================= */

const (
	magiaMedio = "ALOMED1\n"
	cabMedio   = 8 + 16 // la magia y la sal de este archivo
	trozoMedio = 64 << 10
)

func llaveMedio(k, sal []byte) cipher.AEAD {
	b, _ := hkdf.Key(sha256.New, k, sal, "un medio", 32)
	return gcm(b)
}

/* cada trozo lleva su número, y el último va marcado: no se pueden cambiar de orden ni cortar sin que se note */
func numeroTrozo(i int64, ultimo bool) []byte {
	n := make([]byte, 12)
	binary.BigEndian.PutUint64(n[3:], uint64(i))
	if ultimo {
		n[11] = 1
	}
	return n
}

type selladorMedio struct {
	w   io.Writer
	g   cipher.AEAD
	buf []byte
	n   int64
}

func (c *Cofre) sellarMedio(w io.Writer) (*selladorMedio, error) {
	cab := make([]byte, cabMedio)
	copy(cab, magiaMedio)
	if _, err := rand.Read(cab[8:]); err != nil {
		return nil, err
	}
	if _, err := w.Write(cab); err != nil {
		return nil, err
	}
	return &selladorMedio{w: w, g: llaveMedio(c.kMedio, cab[8:]), buf: make([]byte, 0, trozoMedio+16)}, nil
}

func (m *selladorMedio) soltar(ultimo bool) error {
	_, err := m.w.Write(m.g.Seal(m.buf[:0], numeroTrozo(m.n, ultimo), m.buf, nil))
	m.buf, m.n = m.buf[:0], m.n+1
	return err
}

func (m *selladorMedio) Write(p []byte) (int, error) {
	n := len(p)
	for len(p) > 0 {
		if len(m.buf) == trozoMedio { // viene más: este no era el último
			if err := m.soltar(false); err != nil {
				return 0, err
			}
		}
		k := min(len(p), trozoMedio-len(m.buf))
		m.buf, p = append(m.buf, p[:k]...), p[k:]
	}
	return n, nil
}
func (m *selladorMedio) Close() error { return m.soltar(true) }

/* lee un archivo sellado como si no lo estuviera, desde cualquier parte */
type lectorMedio struct {
	f          *os.File
	g          cipher.AEAD
	tam        int64
	pos        int64
	cual, son  int64
	buf, crudo []byte
}

func tamClaro(enDisco int64) (tam, trozos int64, ok bool) {
	q := enDisco - cabMedio
	if q < 16 {
		return 0, 0, false
	}
	trozos = (q + trozoMedio + 15) / (trozoMedio + 16)
	tam = q - 16*trozos
	return tam, trozos, tam >= 0
}

func (l *lectorMedio) traer(i int64) error {
	if l.cual == i {
		return nil
	}
	largo := int64(trozoMedio + 16)
	if i == l.son-1 {
		largo = l.tam - i*trozoMedio + 16
	}
	if l.crudo == nil {
		l.crudo = make([]byte, trozoMedio+16)
	}
	if _, err := l.f.ReadAt(l.crudo[:largo], cabMedio+i*(trozoMedio+16)); err != nil {
		return err
	}
	b, err := l.g.Open(l.buf[:0], numeroTrozo(i, i == l.son-1), l.crudo[:largo], nil)
	if err != nil {
		l.cual = -1
		return errors.New("el archivo está dañado o alguien lo cambió")
	}
	l.buf, l.cual = b, i
	return nil
}

func (l *lectorMedio) Read(p []byte) (int, error) {
	if l.pos >= l.tam {
		return 0, io.EOF
	}
	i := l.pos / trozoMedio
	if err := l.traer(i); err != nil {
		return 0, err
	}
	n := copy(p, l.buf[l.pos-i*trozoMedio:])
	l.pos += int64(n)
	return n, nil
}

func (l *lectorMedio) Seek(a int64, desde int) (int64, error) {
	switch desde {
	case io.SeekCurrent:
		a += l.pos
	case io.SeekEnd:
		a += l.tam
	}
	if a < 0 {
		return 0, errors.New("antes del principio")
	}
	l.pos = a
	return a, nil
}
func (l *lectorMedio) Close() error { return l.f.Close() }

type medioAbierto interface {
	io.ReadSeeker
	io.Closer
}

/* sellado o de antes: da lo mismo quién pregunta. sellado dice cuál era */
func (c *Cofre) abrirMedio(ruta string) (m medioAbierto, tam int64, cuando time.Time, sellado bool, err error) {
	f, err := os.Open(ruta)
	if err != nil {
		return nil, 0, time.Time{}, false, err
	}
	i, err := f.Stat()
	if err != nil {
		f.Close()
		return nil, 0, time.Time{}, false, err
	}
	cab := make([]byte, cabMedio)
	if _, e := f.ReadAt(cab, 0); e == nil && string(cab[:8]) == magiaMedio {
		if t, son, ok := tamClaro(i.Size()); ok {
			if c == nil {
				f.Close()
				return nil, 0, time.Time{}, true, errCofreCerrado
			}
			l := &lectorMedio{f: f, g: llaveMedio(c.kMedio, cab[8:]), tam: t, son: son, cual: -1}
			if l.traer(0) == nil { // si no abre, es un archivo cualquiera que parte con esas mismas letras
				return l, t, i.ModTime(), true, nil
			}
			if e := c.pareceNuestro(ruta); e {
				f.Close()
				return nil, 0, time.Time{}, true, errors.New("el archivo está dañado")
			}
		}
	}
	return f, i.Size(), i.ModTime(), false, nil
}

/* la ficha de los nuestros también va sellada: así se distingue uno dañado de uno que solo se parece */
func (c *Cofre) pareceNuestro(ruta string) bool {
	b, err := os.ReadFile(ruta + ".json")
	return err == nil && bytes.HasPrefix(b, []byte(magiaNota))
}

type fichaMedio struct {
	Tipo   string `json:"tipo,omitempty"`
	Nombre string `json:"nombre,omitempty"`
	De     string `json:"de,omitempty"`
}

func (s *Servidor) rutaMedio(id string) string { return filepath.Join(s.carpeta, "medios", id) }

func (s *Servidor) fichaMedio(id string) (f fichaMedio, ok bool) {
	b, err := s.cofre.leerNota(s.rutaMedio(id) + ".json")
	return f, err == nil && json.Unmarshal(b, &f) == nil
}

func (s *Servidor) guardarFicha(id string, f fichaMedio) {
	b, _ := json.Marshal(f)
	_ = os.WriteFile(s.rutaMedio(id)+".json", s.cofre.cerrar(b), 0o600) // sin esperar al disco: son miles, y si falta una solo se pierde el tipo
}

/* cuánto pesa de verdad (sin los sellos). -1: no está */
func (s *Servidor) tamMedio(id string) int64 {
	i, err := os.Stat(s.rutaMedio(id))
	if err != nil {
		return -1
	}
	if s.cofre != nil {
		s.mu.Lock()
		todos := s.cofre.todoListo
		s.mu.Unlock()
		if todos { // sin abrirlos: son decenas de miles
			if t, _, ok := tamClaro(i.Size()); ok {
				return t
			}
		}
		if f, err := os.Open(s.rutaMedio(id)); err == nil {
			defer f.Close()
			cab := make([]byte, 8)
			if _, err := io.ReadFull(f, cab); err == nil && string(cab) == magiaMedio {
				if t, _, ok := tamClaro(i.Size()); ok {
					return t
				}
			}
		}
	}
	return i.Size()
}

/* guarda un archivo que va llegando. Nunca se ve a medias: se arma al lado y toma su nombre cuando está completo */
func (s *Servidor) recibirMedio(id string, r io.Reader, ficha fichaMedio) (tam int64, err error) {
	base := s.rutaMedio(id)
	tmp := base + ".t" + aleatorio(6)
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0o600)
	if err != nil {
		return 0, err
	}
	h := sha256.New()
	if s.cofre != nil {
		var m *selladorMedio
		if m, err = s.cofre.sellarMedio(f); err == nil {
			tam, err = io.Copy(io.MultiWriter(m, h), r)
			if e := m.Close(); err == nil {
				err = e
			}
		}
	} else {
		tam, err = io.Copy(io.MultiWriter(f, h), r)
	}
	if e := f.Close(); err == nil {
		err = e
	}
	if err == nil {
		s.guardarFicha(id, ficha)
		err = renombrar(tmp, base)
	}
	if err != nil {
		os.Remove(tmp)
		return tam, err
	}
	s.unaVez(base, h.Sum(nil), tam) // si ese mismo archivo ya estaba, no ocupa de nuevo
	return tam, nil
}

/* el nombre con que se reconoce un contenido repetido. Con cofre no es la huella tal cual: así nadie puede preguntar «¿tienes esta foto?» mirando la carpeta */
func (s *Servidor) sello(h []byte) string {
	if s.cofre == nil {
		return filepath.Join(s.carpetaHuellas(), fmt.Sprintf("%x", h))
	}
	x := hmac.New(sha256.New, s.cofre.kNombre)
	x.Write(h)
	return filepath.Join(s.carpeta, "sellos", fmt.Sprintf("%x", x.Sum(nil)))
}
