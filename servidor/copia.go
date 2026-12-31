// Servidor de Aló! · copia.go — «Traer todo a este celu» (0.9): Aló! deja de depender del PC.
//
// El PC arma una copia de lo TUYO (tus chats, tus archivos, tus correos) y el celu la baja y la usa en su propio servidor.
// Qué va y qué no:
//   - van los chats donde estás, con la gente que hay en ellos (sin sus contraseñas ni sus sesiones);
//   - de cada puente va qué chat es cuál, para que en el celu sigan siendo los mismos chats, pero NUNCA la sesión: el puente
//     mismo la borra de la copia (scripts/puentes-alo/mautrix-go/alo_copia.go). Por eso en el celu se conecta cada app de
//     nuevo: dos equipos usando la misma sesión de WhatsApp se pelean, y Telegram la cancela;
//   - las claves de tus correos van cifradas con la clave de tu sesión, que los dos equipos ya conocen.
package main

import (
	"compress/gzip"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

type piezaCopia struct {
	ID    string `json:"id"`
	Bytes int64  `json:"bytes"`
}

type fichaCopia struct {
	ID       string       `json:"id"`
	Usuario  string       `json:"usuario"`
	Nombre   string       `json:"nombre"`
	Desde    string       `json:"desde"` // desde dónde sigue el enlace (sincro.go)
	Chats    int          `json:"chats"`
	Eventos  int          `json:"eventos"`
	Registro int64        `json:"registro"`
	Puentes  []piezaCopia `json:"puentes"`
	Medios   []piezaCopia `json:"medios"` // del más nuevo al más viejo
	Telegram struct {
		APIID   int    `json:"api_id,omitempty"`
		APIHash string `json:"api_hash,omitempty"`
	} `json:"telegram"`
	Correos string   `json:"correos,omitempty"` // cifrado (cifrarCopia)
	Faltan  []string `json:"faltan,omitempty"`  // 0.9.12.4: puentes que no alcanzaron a entregar lo suyo (se traen después, enlace.go)
}

/* en qué va el PC mientras arma la copia: antes el celu esperaba a ciegas */
var armando struct {
	sync.Mutex
	que      string
	van, son int
}

func ponerArmando(que string, van, son int) {
	armando.Lock()
	armando.que, armando.van, armando.son = que, van, son
	armando.Unlock()
}

var reMxc = regexp.MustCompile(`mxc://[A-Za-z0-9.\-]+/([A-Za-z0-9]{8,64})`)

const duraCopia = 2 * time.Hour

/* ---------------- el PC: arma la copia ---------------- */

func (s *Servidor) rutasCopia(m *http.ServeMux) {
	var una sync.Mutex // de a una: puede ser harta información
	m.HandleFunc("GET /_alo/copia", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		armando.Lock()
		defer armando.Unlock()
		responder(w, 200, map[string]any{"que": armando.que, "van": armando.van, "son": armando.son})
	}))
	m.HandleFunc("POST /_alo/copia", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if ses.Puente != "" || s.esFantasma(ses.Usuario) {
			fallo(w, 403, "M_FORBIDDEN", "Solo para personas")
			return
		}
		una.Lock()
		defer una.Unlock()
		f, err := s.armarCopia(ses, s.esDueno(ses, r), r.URL.Query().Get("solo"))
		ponerArmando("", 0, 0)
		if err != nil {
			fallo(w, 500, "M_UNKNOWN", "No se pudo armar la copia: "+err.Error())
			return
		}
		responder(w, 200, f)
	}))
	m.HandleFunc("GET /_alo/copia/{id}/{que}", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		id, que := r.PathValue("id"), r.PathValue("que")
		dir := filepath.Join(s.carpeta, "copias", id)
		if b, err := os.ReadFile(filepath.Join(dir, "de.txt")); !reMedio.MatchString(id) || err != nil || string(b) != ses.Usuario || !regexp.MustCompile(`^[a-z]+\.(gz|db)$`).MatchString(que) {
			fallo(w, 404, "M_NOT_FOUND", "Esa copia ya no está")
			return
		}
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Header().Set("Cache-Control", "no-store")
		http.ServeFile(w, r, filepath.Join(dir, que)) // con Range: si se corta el WiFi, sigue donde iba
	}))
	m.HandleFunc("DELETE /_alo/copia/{id}", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		dir := filepath.Join(s.carpeta, "copias", r.PathValue("id"))
		if b, err := os.ReadFile(filepath.Join(dir, "de.txt")); reMedio.MatchString(r.PathValue("id")) && err == nil && string(b) == ses.Usuario {
			os.RemoveAll(dir)
		}
		responder(w, 200, map[string]any{})
	}))
}

func (s *Servidor) barrerCopias() {
	ds, _ := os.ReadDir(filepath.Join(s.carpeta, "copias"))
	for _, d := range ds {
		if i, err := d.Info(); err == nil && time.Since(i.ModTime()) > duraCopia {
			os.RemoveAll(filepath.Join(s.carpeta, "copias", d.Name()))
		}
	}
}

/* solo: "" = todo; o el puente del que se quieren los chats (cuando no alcanzó a copiarse la primera vez) */
func (s *Servidor) armarCopia(ses *Sesion, dueno bool, solo string) (*fichaCopia, error) {
	def := defPuente(solo)
	s.barrerCopias()
	ponerArmando("tus chats", 0, 1)
	u := ses.Usuario
	f := &fichaCopia{ID: aleatorio(24), Usuario: u, Puentes: []piezaCopia{}, Medios: []piezaCopia{}}
	dir := filepath.Join(s.carpeta, "copias", f.ID)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return nil, err
	}
	if err := os.WriteFile(filepath.Join(dir, "de.txt"), []byte(u), 0o600); err != nil {
		return nil, err
	}
	arch, err := os.OpenFile(filepath.Join(dir, "registro.gz"), os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0o600)
	if err != nil {
		return nil, err
	}
	gz, _ := gzip.NewWriterLevel(arch, gzip.BestSpeed)
	esc := json.NewEncoder(gz)
	esc.SetEscapeHTML(false)

	s.mu.Lock()
	f.Nombre, f.Desde = s.usuarios[u].Nombre, fmt.Sprintf("s%d", s.pos)
	if dueno {
		f.Telegram.APIID, f.Telegram.APIHash = s.cfg.Telegram.APIID, s.cfg.Telegram.APIHash
	}
	salas, gente := []*Sala{}, map[string]bool{u: true}
	for _, sala := range s.salas {
		if m := sala.Miembro[u]; m != "join" && m != "invite" || def != nil && !sala.dePuente(def) {
			continue
		}
		salas = append(salas, sala)
		for v := range sala.Miembro {
			gente[v] = true
		}
	}
	for v := range gente {
		x := s.usuarios[v]
		if x == nil {
			continue
		}
		c := *x
		if v != u {
			c.Clave, c.Remoto = "", !s.esFantasma(v)
		}
		_ = esc.Encode(&Registro{K: "usuario", U: &c})
		if p := s.presencia[v]; p != nil {
			_ = esc.Encode(&Registro{K: "presencia", Pos: p.Pos, Usr: v, Pres: p})
		}
	}
	if def == nil {
		_ = esc.Encode(&Registro{K: "sesion", S: ses})
		if k := s.candados[u]; k != nil {
			_ = esc.Encode(&Registro{K: "candado", Usr: u, Cand: k})
		}
		for tipo, d := range s.datos[u] {
			_ = esc.Encode(&Registro{K: "dato", Pos: d.Pos, Usr: u, Tipo: tipo, Dato: d.C})
		}
	}
	s.mu.Unlock()

	/* los mensajes, chat por chat (sin tener el servidor tomado todo el rato) */
	type visto struct {
		id string
		ts int64
	}
	medios, ya := []visto{}, map[string]bool{}
	for _, sala := range salas {
		s.mu.Lock()
		for _, e := range sala.Eventos {
			_ = esc.Encode(&Registro{K: "evento", Pos: e.Pos, E: e})
			f.Eventos++
			for _, m := range reMxc.FindAllSubmatch(e.Contenido, -1) {
				if id := string(m[1]); !ya[id] {
					ya[id] = true
					medios = append(medios, visto{id, e.TS})
				}
			}
		}
		for v, r := range s.recibos[sala.ID] {
			_ = esc.Encode(&Registro{K: "recibo", Pos: r.Pos, Sala: sala.ID, Usr: v, R: r})
		}
		for tipo, d := range s.datosSala[u][sala.ID] {
			_ = esc.Encode(&Registro{K: "dato_sala", Pos: d.Pos, Sala: sala.ID, Usr: u, Tipo: tipo, Dato: d.C, Desde: d.Puente})
		}
		s.mu.Unlock()
	}
	f.Chats = len(salas)
	if err := gz.Close(); err != nil {
		arch.Close()
		return nil, err
	}
	if err := arch.Close(); err != nil {
		return nil, err
	}
	if i, err := os.Stat(filepath.Join(dir, "registro.gz")); err == nil {
		f.Registro = i.Size()
	}
	s.mu.Lock()
	for v := range gente { // las fotos de perfil también
		if x := s.usuarios[v]; x != nil {
			if m := reMxc.FindStringSubmatch(x.Avatar); m != nil && !ya[m[1]] {
				ya[m[1]] = true
				medios = append(medios, visto{m[1], ahoraMs()})
			}
		}
	}
	s.mu.Unlock()
	sort.SliceStable(medios, func(i, j int) bool { return medios[i].ts > medios[j].ts })
	for _, m := range medios {
		if t := s.tamMedio(m.id); t >= 0 {
			f.Medios = append(f.Medios, piezaCopia{m.id, t})
		}
	}
	if s.gestor != nil {
		f.Puentes, f.Faltan = s.gestor.copiarPuentes(u, dir, solo)
	}
	if s.correo != nil && def == nil {
		if b := s.correo.paraCopia(u); len(b) > 0 {
			f.Correos = cifrarCopia(ses.Token, b)
		}
	}
	return f, nil
}

/* cada puente deja su propia copia, sin sesiones y solo con lo de esta persona */
func (g *Gestor) copiarPuentes(u, dir, solo string) (l []piezaCopia, faltan []string) {
	l = []piezaCopia{}
	g.mu.Lock()
	vivos := []*PuenteVivo{}
	for _, p := range g.vivos {
		if solo != "" && p.def.ID != solo {
			continue
		}
		if p.estado == "listo" {
			vivos = append(vivos, p)
		} else if p.parar != nil && p.estado != "falta_config" { // se está encendiendo: tiene chats, pero todavía no contesta
			faltan = append(faltan, p.def.ID)
		}
	}
	g.mu.Unlock()
	sort.Slice(vivos, func(i, j int) bool { return vivos[i].def.ID < vivos[j].def.ID })
	for i, p := range vivos {
		ponerArmando(p.def.Nombre, i+1, len(vivos)+1)
		/* 0.9.12.4: eran 3 minutos, y con el PC ahogado WhatsApp no alcanzaba. Se seguía sin decir nada, y el celu quedaba cojo */
		b, cod, err := g.pedirEn(p, 30*time.Minute, "POST", "v3/alo/copia", u, nil)
		var r struct {
			Archivo string `json:"archivo"`
		}
		if err != nil || cod != 200 || json.Unmarshal(b, &r) != nil || r.Archivo == "" {
			log.Printf("copia: el puente %s no entregó la suya (%d %v)", p.def.ID, cod, err)
			faltan = append(faltan, p.def.ID)
			continue
		}
		de := filepath.Join(p.carpeta, filepath.Base(r.Archivo))
		a := filepath.Join(dir, p.def.ID+".db")
		if err := os.Rename(de, a); err != nil {
			log.Printf("copia: %v", err)
			faltan = append(faltan, p.def.ID)
			continue
		}
		if i, err := os.Stat(a); err == nil {
			l = append(l, piezaCopia{p.def.ID, i.Size()})
		}
	}
	return l, faltan
}

/* ¿es alguien (o el bot) de este puente? */
func (d *DefPuente) esDe(uid string) bool {
	local, _, _ := strings.Cut(strings.TrimPrefix(uid, "@"), ":")
	return local == d.Bot || strings.HasPrefix(local, d.Prefijo)
}

/* ¿es un chat de esta app? (la sala donde solo está el bot no cuenta) */
func (sala *Sala) dePuente(d *DefPuente) bool {
	for v := range sala.Miembro {
		if d.esDe(v) && !strings.HasPrefix(v, "@"+d.Bot+":") {
			return true
		}
	}
	return false
}

func llaveCopia(token string) []byte {
	h := hmac.New(sha256.New, []byte(token))
	h.Write([]byte("alo:copia"))
	return h.Sum(nil)
}

func cifrarCopia(token string, b []byte) string {
	bl, _ := aes.NewCipher(llaveCopia(token))
	g, _ := cipher.NewGCM(bl)
	n := make([]byte, g.NonceSize())
	_, _ = rand.Read(n)
	return fmt.Sprintf("%x", g.Seal(n, n, b, nil))
}

func abrirCopia(token, t string) ([]byte, error) {
	var b []byte
	if _, err := fmt.Sscanf(t, "%x", &b); err != nil {
		return nil, err
	}
	bl, _ := aes.NewCipher(llaveCopia(token))
	g, _ := cipher.NewGCM(bl)
	if len(b) < g.NonceSize() {
		return nil, errors.New("copia cortada")
	}
	return g.Open(nil, b[:g.NonceSize()], b[g.NonceSize():], nil)
}

func (c *Correo) paraCopia(u string) []byte {
	c.mu.Lock()
	defer c.mu.Unlock()
	l := []*CuentaCorreo{}
	for _, k := range c.cuentas {
		if k.Usuario == u {
			l = append(l, k)
		}
	}
	if len(l) == 0 {
		return nil
	}
	b, _ := json.Marshal(map[string]any{"cuentas": l})
	return b
}

/* ---------------- el celu: la baja y la usa ---------------- */

/* cómo va, para la ventana «copiando archivos» */
type avanceCopia struct {
	Fase      string `json:"fase"` // "" | preparando | chats | puentes | guardando | lista | falla
	Que       string `json:"que,omitempty"`
	Hecho     int64  `json:"hecho"`
	Total     int64  `json:"total"`
	Chats     int    `json:"chats,omitempty"`
	Eventos   int    `json:"eventos,omitempty"`
	Error     string `json:"error,omitempty"`
	Velocidad int64  `json:"velocidad,omitempty"` // bytes por segundo
}

type pedidoCopia struct {
	HS          string   `json:"hs"`
	Token       string   `json:"token"`
	Dispositivo string   `json:"dispositivo"`
	Direcciones []string `json:"direcciones"`
}

var (
	copiaMu    sync.Mutex
	copiaVa    avanceCopia
	copiaDesde time.Time
)

func ponerCopia(f func(*avanceCopia)) {
	copiaMu.Lock()
	f(&copiaVa)
	if s := time.Since(copiaDesde).Seconds(); s > 0.5 {
		copiaVa.Velocidad = int64(float64(copiaVa.Hecho) / s)
	}
	copiaMu.Unlock()
}

func (s *Servidor) rutasTraer(m *http.ServeMux, reiniciar func()) {
	m.HandleFunc("POST /_alo/admin/traer", s.admin(func(w http.ResponseWriter, r *http.Request) {
		var p pedidoCopia
		if leerJSON(r, &p) != nil || p.Token == "" || !strings.HasPrefix(p.HS, "http") {
			fallo(w, 400, "M_BAD_JSON", "Falta desde dónde copiar")
			return
		}
		copiaMu.Lock()
		if f := copiaVa.Fase; f != "" && f != "falla" {
			copiaMu.Unlock()
			responder(w, 200, map[string]any{"va": true})
			return
		}
		copiaVa, copiaDesde = avanceCopia{Fase: "preparando"}, time.Now()
		copiaMu.Unlock()
		go func() {
			if err := s.traerCopia(p); err != nil {
				log.Printf("copia: %v", err)
				ponerCopia(func(a *avanceCopia) { a.Fase, a.Error = "falla", err.Error() })
				return
			}
			ponerCopia(func(a *avanceCopia) { a.Fase, a.Hecho = "lista", a.Total })
			time.Sleep(1200 * time.Millisecond) // que la app alcance a ver el 100 %
			reiniciar()
		}()
		responder(w, 200, map[string]any{"va": true})
	}))
	m.HandleFunc("POST /_alo/admin/copia", s.admin(func(w http.ResponseWriter, r *http.Request) {
		copiaMu.Lock()
		a := copiaVa
		copiaMu.Unlock()
		responder(w, 200, a)
	}))
}

type contador struct{ n func(int64) }

func (c contador) Write(b []byte) (int, error) { c.n(int64(len(b))); return len(b), nil }

/* baja un archivo; si se corta, sigue desde donde iba */
func (p *pedidoCopia) bajar(ruta, destino string, bytes int64, suma func(int64)) error {
	var ultima error
	for intento := 0; intento < 8; intento++ {
		if intento > 0 {
			time.Sleep(time.Duration(intento) * time.Second)
		}
		f, err := os.OpenFile(destino, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o600)
		if err != nil {
			return err
		}
		i, _ := f.Stat()
		if i.Size() >= bytes {
			f.Close()
			return nil
		}
		req, _ := http.NewRequest("GET", p.HS+ruta, nil)
		req.Header.Set("Authorization", "Bearer "+p.Token)
		if i.Size() > 0 {
			req.Header.Set("Range", fmt.Sprintf("bytes=%d-", i.Size()))
		}
		resp, err := (&http.Client{Timeout: 30 * time.Minute, Transport: alPC}).Do(req)
		if err != nil {
			f.Close()
			ultima = err
			continue
		}
		if resp.StatusCode != 200 && resp.StatusCode != 206 {
			resp.Body.Close()
			f.Close()
			return fmt.Errorf("el PC contestó %d", resp.StatusCode)
		}
		if resp.StatusCode == 200 && i.Size() > 0 { // no siguió: parte de cero
			_ = f.Truncate(0)
			suma(-i.Size())
		}
		_, err = io.Copy(io.MultiWriter(f, contador{suma}), resp.Body)
		resp.Body.Close()
		f.Close()
		if err == nil {
			if j, e := os.Stat(destino); e == nil && j.Size() == bytes {
				return nil
			}
			err = errors.New("llegó incompleto")
		}
		ultima = err
	}
	return fmt.Errorf("se cortó la conexión con el PC: %w", ultima)
}

/* con el PC apagado, Android se quedaba más de dos minutos esperando antes de decir que no contesta */
var alPC = &http.Transport{DialContext: (&net.Dialer{Timeout: 5 * time.Second, KeepAlive: 15 * time.Second}).DialContext, TLSHandshakeTimeout: 8 * time.Second}

const sinPC = "tu PC no contesta. Revisa que esté prendido, con Aló! abierto y en el mismo WiFi que este celu"

/* pcVivo pregunta por todas las direcciones conocidas a la vez y se queda con la primera que contesta (el router le pudo cambiar el número) */
func pcVivo(dirs []string, tope time.Duration) string {
	ctx, listo := context.WithTimeout(context.Background(), tope)
	defer listo()
	r := make(chan string, len(dirs)+1)
	n := 0
	for _, d := range dirs {
		d = strings.TrimRight(d, "/")
		if !strings.HasPrefix(d, "http://") && !strings.HasPrefix(d, "https://") {
			continue
		}
		n++
		go func() {
			req, err := http.NewRequestWithContext(ctx, "GET", d+"/_alo/estado", nil)
			if err == nil {
				if resp, e := (&http.Client{Transport: alPC}).Do(req); e == nil {
					resp.Body.Close()
					if resp.StatusCode == 200 || resp.StatusCode == 503 { // 503: se está encendiendo, pero ahí está
						r <- d
						return
					}
				}
			}
			r <- ""
		}()
	}
	for ; n > 0; n-- {
		if d := <-r; d != "" {
			return d
		}
	}
	return ""
}

func (s *Servidor) traerCopia(p pedidoCopia) error {
	if hs := pcVivo(append([]string{p.HS}, p.Direcciones...), 7*time.Second); hs != "" {
		p.HS = hs
	} else {
		return errors.New(sinPC)
	}
	req, _ := http.NewRequest("POST", p.HS+"/_alo/copia", strings.NewReader("{}"))
	req.Header.Set("Authorization", "Bearer "+p.Token)
	listo := make(chan struct{})
	go p.mirarArmado(listo)
	resp, err := (&http.Client{Timeout: 45 * time.Minute, Transport: alPC}).Do(req)
	close(listo)
	if err != nil {
		return errors.New(sinPC)
	}
	defer resp.Body.Close()
	if resp.StatusCode == 404 {
		return errors.New("el Aló! del PC es de una versión anterior: déjalo abierto un rato para que se actualice")
	}
	var f fichaCopia
	if resp.StatusCode != 200 || json.NewDecoder(io.LimitReader(resp.Body, 64<<20)).Decode(&f) != nil || f.ID == "" {
		return fmt.Errorf("el PC no pudo armar la copia (%d)", resp.StatusCode)
	}
	dir := filepath.Join(s.carpeta, "llegando")
	os.RemoveAll(dir)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	total := f.Registro
	for _, x := range f.Puentes {
		total += x.Bytes
	}
	copiaMu.Lock()
	copiaVa, copiaDesde = avanceCopia{Fase: "chats", Total: total, Chats: f.Chats, Eventos: f.Eventos}, time.Now()
	copiaMu.Unlock()
	suma := func(n int64) { ponerCopia(func(a *avanceCopia) { a.Hecho += n }) }
	if err := p.bajar("/_alo/copia/"+f.ID+"/registro.gz", filepath.Join(dir, "registro.gz"), f.Registro, suma); err != nil {
		return err
	}
	for _, x := range f.Puentes {
		if defPuente(x.ID) == nil {
			continue
		}
		ponerCopia(func(a *avanceCopia) { a.Fase, a.Que = "puentes", defPuente(x.ID).Nombre })
		if err := p.bajar("/_alo/copia/"+f.ID+"/"+x.ID+".db", filepath.Join(dir, x.ID+".db"), x.Bytes, suma); err != nil {
			return err
		}
	}
	ponerCopia(func(a *avanceCopia) { a.Fase, a.Que = "guardando", "" })
	if f.Correos != "" {
		if b, err := abrirCopia(p.Token, f.Correos); err == nil {
			_ = os.WriteFile(filepath.Join(dir, "correo.json"), b, 0o600)
		}
	}
	/* se abre y se revisa entero antes de tocar nada */
	if err := descomprimirGz(filepath.Join(dir, "registro.gz"), filepath.Join(dir, "registro.jsonl")); err != nil {
		return fmt.Errorf("la copia llegó dañada: %w", err)
	}
	en := datosEnlace{HS: p.HS, Token: p.Token, Dispositivo: p.Dispositivo, Usuario: f.Usuario, Direcciones: p.Direcciones, Desde: f.Desde}
	en.Medios, en.Livianos = livianos(f.Medios), true
	b, _ := json.Marshal(en)
	if err := os.WriteFile(filepath.Join(dir, "enlace.json"), b, 0o600); err != nil {
		return err
	}
	b, _ = json.Marshal(f)
	if err := os.WriteFile(filepath.Join(dir, "listo.json"), b, 0o600); err != nil { // lo último: sin esto no se usa
		return err
	}
	if req, err := http.NewRequestWithContext(context.Background(), "DELETE", p.HS+"/_alo/copia/"+f.ID, nil); err == nil {
		req.Header.Set("Authorization", "Bearer "+p.Token)
		if r, err := (&http.Client{Timeout: 5 * time.Second}).Do(req); err == nil {
			r.Body.Close()
		}
	}
	return nil
}

/*
0.9.12.4 · las fotos que se traen por adelantado: las más nuevas y livianas. Las demás llegan cuando las miras (traerMedio).

	Antes se traían TODAS, de fondo y sin avisar: a Vicente, 51.830 archivos y 46 GB, que reventaban el celu y ahogaban el PC.
*/
const (
	medioChico   = 2 << 20
	mediosTope   = 250 << 20
	mediosMuchos = 1200
)

func livianos(l []piezaCopia) []string { // vienen del más nuevo al más viejo
	out, suma := []string{}, int64(0)
	for _, x := range l {
		if x.Bytes > medioChico {
			continue
		}
		if suma += x.Bytes; suma > mediosTope || len(out) >= mediosMuchos {
			break
		}
		out = append(out, x.ID)
	}
	return out
}

/* mientras el PC arma la copia, se le pregunta en qué va (los de antes no saben decirlo: se sigue esperando igual) */
func (p *pedidoCopia) mirarArmado(listo chan struct{}) {
	for {
		select {
		case <-listo:
			return
		case <-time.After(1200 * time.Millisecond):
		}
		req, err := http.NewRequest("GET", p.HS+"/_alo/copia", nil)
		if err != nil {
			return
		}
		req.Header.Set("Authorization", "Bearer "+p.Token)
		resp, err := (&http.Client{Timeout: 6 * time.Second, Transport: alPC}).Do(req)
		if err != nil {
			continue
		}
		var r struct {
			Que      string `json:"que"`
			Van, Son int64
		}
		ok := resp.StatusCode == 200 && json.NewDecoder(io.LimitReader(resp.Body, 4096)).Decode(&r) == nil
		resp.Body.Close()
		if !ok {
			return
		}
		ponerCopia(func(a *avanceCopia) {
			if a.Fase == "preparando" {
				a.Que, a.Hecho, a.Total = r.Que, r.Van, r.Son
			}
		})
	}
}

func descomprimirGz(de, a string) error {
	f, err := os.Open(de)
	if err != nil {
		return err
	}
	defer f.Close()
	z, err := gzip.NewReader(f)
	if err != nil {
		return err
	}
	out, err := os.OpenFile(a, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
	if err != nil {
		return err
	}
	_, err = io.Copy(out, z)
	if c := out.Close(); err == nil {
		err = c
	}
	return err
}

/* al encender, antes de leer nada: si hay una copia lista, pasa a ser lo de este equipo. Lo que hubiera queda en «antes-de-copiar» */
func aplicarCopia(carpeta string, cfg *Config) {
	dir := filepath.Join(carpeta, "llegando")
	b, err := os.ReadFile(filepath.Join(dir, "listo.json"))
	if err != nil {
		return
	}
	var f fichaCopia
	if json.Unmarshal(b, &f) != nil || f.Usuario == "" {
		return
	}
	antes := filepath.Join(carpeta, "antes-de-copiar")
	os.RemoveAll(antes)
	_ = os.MkdirAll(antes, 0o700)
	for _, n := range []string{"registro.alo", "registro.jsonl", "correo.json", "enlace.json", "puentes-al-dia.json"} { // llegan sin cifrar; al partir, este equipo los cifra con SU llave
		_ = os.Rename(filepath.Join(carpeta, n), filepath.Join(antes, n))
	}
	if cfg.Puentes == nil {
		cfg.Puentes = map[string]bool{}
	}
	for _, x := range f.Puentes {
		if defPuente(x.ID) == nil {
			continue
		}
		p := filepath.Join(carpeta, "puentes", x.ID)
		_ = os.MkdirAll(p, 0o755)
		for _, n := range []string{"puente.db", "puente.db-wal", "puente.db-shm", "puente.db.antes", "puente.db.nueva", "puente.db.borrar"} {
			_ = os.Remove(filepath.Join(p, n))
		}
		if err := os.Rename(filepath.Join(dir, x.ID+".db"), filepath.Join(p, "puente.db")); err == nil {
			cfg.Puentes[x.ID] = true
			if cfg.SinCuenta == nil { // aquí todavía no hay ninguna cuenta: se enciende cuando toques «Conectar»
				cfg.SinCuenta = map[string]bool{}
			}
			cfg.SinCuenta[x.ID] = true
		}
	}
	_ = os.Rename(filepath.Join(dir, "correo.json"), filepath.Join(carpeta, "correo.json"))
	_ = os.Rename(filepath.Join(dir, "enlace.json"), filepath.Join(carpeta, "enlace.json"))
	if err := os.Rename(filepath.Join(dir, "registro.jsonl"), filepath.Join(carpeta, "registro.jsonl")); err != nil {
		log.Printf("copia: no se pudo poner el registro: %v", err)
		_ = os.Rename(filepath.Join(antes, "registro.jsonl"), filepath.Join(carpeta, "registro.jsonl"))
		_ = os.Rename(filepath.Join(antes, "registro.alo"), filepath.Join(carpeta, "registro.alo"))
		return
	}
	cfg.Dueno, cfg.Duenos = f.Usuario, map[string]bool{f.Usuario: true}
	if f.Telegram.APIID != 0 {
		cfg.Telegram.APIID, cfg.Telegram.APIHash = f.Telegram.APIID, f.Telegram.APIHash
	}
	guardarConfig(carpeta, *cfg)
	os.RemoveAll(dir)
	log.Printf("copia: listo, %d chats y %d mensajes de %s ahora viven en este equipo", f.Chats, f.Eventos, f.Usuario)
}
