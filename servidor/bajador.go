// Servidor de Aló! · bajador.go — yt-dlp dentro de Aló! (0.9.6, pedido de Vicente): buscar en YouTube sin cuenta ni clave, y bajar
// canciones a tu biblioteca.
//
// yt-dlp es software libre (Unlicense) de https://github.com/yt-dlp/yt-dlp. No viene adentro de Aló!: el dueño lo activa con un botón y el servidor baja el
// programa oficial, junto con Deno (MIT), que yt-dlp usa para entender la página de YouTube. Los dos se comparan con la huella que publica cada
// proyecto; si no calza, no se usan. Se pone al día solo, porque YouTube cambia seguido y las versiones viejas dejan de servir.
//
//	GET  /_alo/bajador                     → {puede, listo, version, bajando, avance, falla, dueno}
//	POST /_alo/bajador/activar             (dueño)
//	GET  /_alo/bajador/buscar?q=&n=&min=   → {videos: [{id, titulo, canal, canalId, seg, vistas, foto}]}   (&en=sc: en SoundCloud, con «url»)
//	POST /_alo/bajador/cancion {url}       → {id}      GET …/cancion/{id} → {avance, listo, falla, titulo, artista, album, foto}
//	GET  /_alo/bajador/cancion/{id}/audio  → el archivo (y se borra del servidor a la hora)
package main

import (
	"archive/zip"
	"bufio"
	"bytes"
	"cmp"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

var (
	urlYtdlp = "https://github.com/yt-dlp/yt-dlp/releases/latest/download/"
	urlDeno  = "https://github.com/denoland/deno/releases/latest/download/"
)

const bajadorAlDia = 3 * 24 * time.Hour

type Video struct {
	ID      string `json:"id"`
	Titulo  string `json:"titulo"`
	Canal   string `json:"canal"`
	CanalID string `json:"canalId"`
	Seg     int    `json:"seg"`
	Vistas  int64  `json:"vistas"`
	Foto    string `json:"foto"`
	URL     string `json:"url,omitempty"` // solo lo que no es de YouTube
}

type cancionBajada struct {
	Avance  float64 `json:"avance"`
	Listo   bool    `json:"listo"`
	Falla   string  `json:"falla,omitempty"`
	Titulo  string  `json:"titulo,omitempty"`
	Artista string  `json:"artista,omitempty"`
	Album   string  `json:"album,omitempty"`
	Seg     int     `json:"seg,omitempty"`
	Foto    string  `json:"foto,omitempty"`
	de      string
	archivo string
}

type Bajador struct {
	mu        sync.Mutex
	dir       string
	bajando   bool
	avance    float64
	falla     string
	version   string
	mirado    time.Time
	cajon     map[string]videosGuardados
	canciones map[string]*cancionBajada
	turnos    chan struct{} // dos a la vez: más que eso es pedir que YouTube se enoje
	programa  string        // en las pruebas, otro
	videos    *cajonVideos
}

type videosGuardados struct {
	cuando time.Time
	l      []Video
}

func nuevoBajador(carpeta string) *Bajador {
	return &Bajador{dir: filepath.Join(carpeta, "herramientas"), cajon: map[string]videosGuardados{}, canciones: map[string]*cancionBajada{}, turnos: make(chan struct{}, 2)}
}

var noPuede bool // solo en las pruebas: hacer como que esto es un celu

func (b *Bajador) puede() bool {
	return !noPuede && b.programa != "" || !noPuede && (runtime.GOOS == "windows" || runtime.GOOS == "linux") && runtime.GOARCH == "amd64"
}

func exeDe(n string) string {
	if runtime.GOOS == "windows" {
		return n + ".exe"
	}
	return n
}

/*
yt-dlp publica dos paquetes: un solo archivo (que se desarma entero cada vez que parte) y la carpeta ya desarmada, que parte en la mitad del tiempo.

	Desde la 0.9.10 se usa la carpeta. «yt-dlp.txt» dice cuál es la vigente: así se cambia de una vez, aunque la vieja esté en uso
*/
func (b *Bajador) carpetaYtdlp() string {
	x, err := os.ReadFile(filepath.Join(b.dir, "yt-dlp.txt"))
	h := strings.TrimSpace(string(x))
	if err != nil || !reHuella.MatchString(h) {
		return ""
	}
	return filepath.Join(b.dir, "yt-dlp-"+h[:12])
}

func (b *Bajador) ruta() string {
	if b.programa != "" {
		return b.programa
	}
	if d := b.carpetaYtdlp(); d != "" {
		return filepath.Join(d, nombreYtdlp())
	}
	return filepath.Join(b.dir, exeDe("yt-dlp"))
}

func nombreYtdlp() string {
	if runtime.GOOS == "windows" {
		return "yt-dlp.exe"
	}
	return "yt-dlp_linux"
}

var reHuella = regexp.MustCompile(`^[0-9a-f]{64}$`)

func (b *Bajador) listo() bool { i, err := os.Stat(b.ruta()); return err == nil && i.Size() > 0 }

/* cuánto se espera antes de volver a intentar una bajada (en las pruebas, nada) */
var esperaBajada = 2 * time.Second

var errSinRed = errors.New("se cortó la conexión con GitHub, de donde se baja. Revisa tu internet y toca Activar de nuevo: sigue donde quedó")

/* baja un archivo a un temporal y devuelve su huella. Si se corta, sigue desde donde iba (hasta cinco veces) en vez de rendirse */
func bajarConHuella(ctx context.Context, u, destino string, va func(hecho, total int64)) (string, error) {
	f, err := os.Create(destino)
	if err != nil {
		return "", err
	}
	defer f.Close()
	h, hecho, total := sha256.New(), int64(0), int64(-1)
	for intento := range 5 {
		if intento > 0 {
			select {
			case <-time.After(time.Duration(intento) * esperaBajada):
			case <-ctx.Done():
				return "", ctx.Err()
			}
		}
		req, err := http.NewRequestWithContext(ctx, "GET", u, nil)
		if err != nil {
			return "", err
		}
		if hecho > 0 {
			req.Header.Set("Range", fmt.Sprintf("bytes=%d-", hecho))
		}
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			log.Printf("bajador: intento %d: %v", intento+1, err)
			continue
		}
		if resp.StatusCode >= 500 || resp.StatusCode == 429 {
			resp.Body.Close()
			log.Printf("bajador: intento %d: GitHub contestó %d", intento+1, resp.StatusCode)
			continue
		}
		if resp.StatusCode != 200 && resp.StatusCode != 206 {
			resp.Body.Close()
			return "", fmt.Errorf("GitHub contestó %d", resp.StatusCode)
		}
		if resp.StatusCode == 200 { // desde el principio
			hecho, total = 0, resp.ContentLength
			h.Reset()
			if err := f.Truncate(0); err != nil {
				resp.Body.Close()
				return "", err
			}
			_, _ = f.Seek(0, io.SeekStart)
		}
		_, err = io.Copy(io.MultiWriter(f, h, contador{func(n int64) { hecho += n; va(hecho, total) }}), io.LimitReader(resp.Body, 400<<20))
		resp.Body.Close()
		if err == nil && (total < 0 || hecho == total) {
			return hex.EncodeToString(h.Sum(nil)), nil
		}
		log.Printf("bajador: intento %d: se cortó en %d de %d: %v", intento+1, hecho, total, err)
	}
	return "", errSinRed
}

func textoDe(ctx context.Context, u string) (x string, err error) {
	for intento := range 3 {
		if x, err = textoUnaVez(ctx, u); err == nil || !errors.Is(err, errSinRed) {
			return x, err
		}
		time.Sleep(time.Duration(intento) * esperaBajada)
	}
	return x, err
}

func textoUnaVez(ctx context.Context, u string) (string, error) {
	req, err := http.NewRequestWithContext(ctx, "GET", u, nil)
	if err != nil {
		return "", err
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		log.Printf("bajador: %v", err)
		return "", errSinRed
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return "", fmt.Errorf("GitHub contestó %d", resp.StatusCode)
	}
	x, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	return string(x), err
}

/* la huella de un archivo en una lista «huella  nombre» (o la única que haya) */
func huellaEnLista(lista, nombre string) string {
	for _, l := range strings.Split(lista, "\n") {
		c := strings.Fields(l)
		if len(c) >= 2 && strings.TrimPrefix(c[1], "*") == nombre && len(c[0]) == 64 {
			return strings.ToLower(c[0])
		}
	}
	/* Windows (PowerShell) escribe «Hash : ABC…» en el de Deno */
	if m := regexp.MustCompile(`(?i)\b[0-9a-f]{64}\b`).FindAllString(lista, -1); len(m) == 1 {
		return strings.ToLower(m[0])
	}
	return ""
}

func (b *Bajador) instalar() (err error) {
	b.mu.Lock()
	if b.bajando {
		b.mu.Unlock()
		return nil
	}
	b.bajando, b.avance, b.falla = true, 0, ""
	b.mu.Unlock()
	defer func() {
		b.mu.Lock()
		b.bajando, b.version = false, ""
		if err != nil {
			b.falla = err.Error()
			log.Printf("bajador: %v", err)
		}
		b.mu.Unlock()
	}()
	ctx, listo := context.WithTimeout(context.Background(), 30*time.Minute)
	defer listo()
	if err := os.MkdirAll(b.dir, 0o755); err != nil {
		return err
	}
	/* los dos a la vez: se demora lo que el más pesado, no la suma */
	var partes [2]float64
	va := func(cual int, parte float64) func(int64, int64) {
		return func(h, t int64) {
			if t > 0 {
				b.mu.Lock()
				partes[cual] = parte * float64(h) / float64(t)
				b.avance = partes[0] + partes[1]
				b.mu.Unlock()
			}
		}
	}
	deno := make(chan error, 1)
	go func() { deno <- b.instalarDeno(ctx, va(1, .6)) }()
	if err := b.instalarYtdlp(ctx, va(0, .4)); err != nil {
		listo()
		<-deno
		return err
	}
	return <-deno
}

func (b *Bajador) instalarYtdlp(ctx context.Context, va func(int64, int64)) error {
	nombre := map[string]string{"windows": "yt-dlp_win.zip", "linux": "yt-dlp_linux.zip"}[runtime.GOOS]
	lista, err := textoDe(ctx, urlYtdlp+"SHA2-256SUMS")
	if err != nil {
		return err
	}
	bueno := huellaEnLista(lista, nombre)
	if !reHuella.MatchString(bueno) {
		return errors.New("los autores de yt-dlp no publicaron la huella de esta versión: no se usó")
	}
	vigente := filepath.Join(b.dir, "yt-dlp.txt")
	if ya, _ := os.ReadFile(vigente); strings.TrimSpace(string(ya)) == bueno && b.listo() {
		return os.Chtimes(vigente, time.Now(), time.Now())
	}
	tmp, nueva := filepath.Join(b.dir, "yt-dlp.zip"), filepath.Join(b.dir, "yt-dlp-"+bueno[:12])
	defer os.Remove(tmp)
	h, err := bajarConHuella(ctx, urlYtdlp+nombre, tmp, va)
	if err != nil {
		return err
	}
	if h != bueno {
		return errors.New("yt-dlp llegó distinto a como lo publican sus autores: no se usó")
	}
	_ = os.RemoveAll(nueva)
	if err := sacarTodo(tmp, nueva); err != nil {
		return err
	}
	if i, err := os.Stat(filepath.Join(nueva, nombreYtdlp())); err != nil || i.Size() == 0 {
		return errors.New("el paquete de yt-dlp no traía el programa")
	}
	_ = os.Chmod(filepath.Join(nueva, nombreYtdlp()), 0o755)
	if err := os.WriteFile(vigente+".nuevo", []byte(bueno), 0o600); err != nil {
		return err
	}
	if err := reemplazar(vigente+".nuevo", vigente); err != nil {
		return err
	}
	/* las de antes. Si alguna está en uso, Windows no deja borrarla: se va en la próxima */
	viejas, _ := filepath.Glob(filepath.Join(b.dir, "yt-dlp-*"))
	for _, v := range append(viejas, filepath.Join(b.dir, exeDe("yt-dlp"))) {
		if v != nueva {
			_ = os.RemoveAll(v)
		}
	}
	return nil
}

func (b *Bajador) instalarDeno(ctx context.Context, va func(int64, int64)) error {
	deno := filepath.Join(b.dir, exeDe("deno"))
	zipDeno := map[string]string{"windows": "deno-x86_64-pc-windows-msvc.zip", "linux": "deno-x86_64-unknown-linux-gnu.zip"}[runtime.GOOS]
	if i, e := os.Stat(deno); e != nil || time.Since(i.ModTime()) > 60*24*time.Hour {
		lista, err := textoDe(ctx, urlDeno+zipDeno+".sha256sum")
		if err != nil {
			return err
		}
		tmp := filepath.Join(b.dir, "deno.zip")
		defer os.Remove(tmp)
		h, err := bajarConHuella(ctx, urlDeno+zipDeno, tmp, va)
		if err != nil {
			return err
		}
		if x := huellaEnLista(lista, zipDeno); x == "" || h != x {
			return errors.New("Deno llegó distinto a como lo publican sus autores: no se usó")
		}
		if err := sacarDelZip(tmp, exeDe("deno"), deno+".nuevo"); err != nil {
			return err
		}
		if err := reemplazar(deno+".nuevo", deno); err != nil {
			return err
		}
	}
	return nil
}

/* desarma un zip en una carpeta. Nada puede quedar fuera de ella, venga como venga el nombre */
func sacarTodo(de, carpeta string) error {
	z, err := zip.OpenReader(de)
	if err != nil {
		return err
	}
	defer z.Close()
	if err := os.MkdirAll(carpeta, 0o755); err != nil {
		return err
	}
	raiz, err := os.OpenRoot(carpeta)
	if err != nil {
		return err
	}
	defer raiz.Close()
	queda := int64(600 << 20)
	for _, f := range z.File {
		n := filepath.FromSlash(f.Name)
		if !filepath.IsLocal(n) || len(z.File) > 5000 {
			return errors.New("el paquete trae nombres raros: no se usó")
		}
		if f.FileInfo().IsDir() {
			if err := raiz.MkdirAll(filepath.Clean(n), 0o755); err != nil {
				return err
			}
			continue
		}
		if !f.Mode().IsRegular() {
			return errors.New("el paquete trae cosas raras: no se usó")
		}
		if d := filepath.Dir(n); d != "." {
			if err := raiz.MkdirAll(d, 0o755); err != nil {
				return err
			}
		}
		r, err := f.Open()
		if err != nil {
			return err
		}
		out, err := raiz.OpenFile(n, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, f.Mode().Perm()|0o600)
		if err != nil {
			r.Close()
			return err
		}
		hecho, err := io.Copy(out, io.LimitReader(r, queda+1))
		r.Close()
		if c := out.Close(); err == nil {
			err = c
		}
		if queda -= hecho; err != nil || queda < 0 {
			return cmp.Or(err, errors.New("el paquete es demasiado grande"))
		}
	}
	return nil
}

func reemplazar(nuevo, destino string) error {
	_ = os.Chmod(nuevo, 0o755)
	_ = os.Remove(destino)
	return os.Rename(nuevo, destino)
}

func sacarDelZip(de, nombre, a string) error {
	z, err := zip.OpenReader(de)
	if err != nil {
		return err
	}
	defer z.Close()
	for _, f := range z.File {
		if f.Name != nombre {
			continue
		}
		r, err := f.Open()
		if err != nil {
			return err
		}
		defer r.Close()
		out, err := os.OpenFile(a, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o755)
		if err != nil {
			return err
		}
		_, err = io.Copy(out, io.LimitReader(r, 400<<20))
		if c := out.Close(); err == nil {
			err = c
		}
		return err
	}
	return errors.New("el zip no traía " + nombre)
}

/* YouTube cambia seguido: cada tres días se mira si hay uno nuevo */
func (b *Bajador) ponerAlDia() {
	b.mu.Lock()
	toca := b.programa == "" && !b.bajando && time.Since(b.mirado) > bajadorAlDia
	if toca {
		b.mirado = time.Now()
	}
	b.mu.Unlock()
	i, err := os.Stat(filepath.Join(b.dir, "yt-dlp.txt"))
	if toca && b.listo() && (err != nil || time.Since(i.ModTime()) > bajadorAlDia) { // sin «yt-dlp.txt» es el de antes de la 0.9.10: se cambia por el rápido
		go func() { _ = b.instalar() }()
	}
}

/* el pedido va después de «--»: nadie puede colar una opción. Y nunca se leen ajustes de otra parte */
func (b *Bajador) mandar(ctx context.Context, args []string, que string) *exec.Cmd {
	a := append([]string{"--ignore-config", "--no-warnings", "--no-playlist", "--socket-timeout", "15", "--retries", "3", "--cache-dir", filepath.Join(b.dir, "recuerdo")}, args...)
	if deno := filepath.Join(b.dir, exeDe("deno")); b.programa == "" {
		if _, err := os.Stat(deno); err == nil {
			a = append(a, "--js-runtimes", "deno:"+deno)
		}
	}
	c := exec.CommandContext(ctx, b.ruta(), append(a, "--", que)...)
	sinVentanaNueva(c)
	return c
}

/* lo que dice yt-dlp cuando algo falla → en castellano */
func fallaBajador(t string) error {
	l := strings.ToLower(t)
	switch {
	case strings.Contains(l, "client id") || strings.Contains(l, "[soundcloud") && strings.Contains(l, "http error 4"):
		return errTropiezo
	case strings.Contains(l, "not a bot") || strings.Contains(l, "http error 429") || strings.Contains(l, "http error 403"):
		return errPasajera
	case strings.Contains(l, "private") || strings.Contains(l, "unavailable") || strings.Contains(l, "removed"):
		return errors.New("ya no está disponible, o es privado")
	case strings.Contains(l, "drm"):
		return errors.New("viene con candado (DRM): ese no se puede bajar")
	case strings.Contains(l, "age") && strings.Contains(l, "confirm"):
		return errors.New("YouTube pide entrar con una cuenta para ese (es para mayores)")
	case strings.Contains(l, "unable to download") || strings.Contains(l, "timed out") || strings.Contains(l, "resolve"):
		return errors.New("no hay internet, o la página no contesta")
	}
	if i := strings.LastIndex(t, "ERROR:"); i >= 0 {
		return errors.New("no se pudo: " + limitar(strings.TrimSpace(t[i+6:]), 160))
	}
	return errors.New("no se pudo")
}

type entradaYtdlp struct {
	ID        string  `json:"id"`
	Title     string  `json:"title"`
	Track     string  `json:"track"`
	Artist    string  `json:"artist"`
	Album     string  `json:"album"`
	Channel   string  `json:"channel"`
	Uploader  string  `json:"uploader"`
	ChannelID string  `json:"channel_id"`
	Duration  float64 `json:"duration"`
	Views     float64 `json:"view_count"`
	Thumbnail string  `json:"thumbnail"`
	Live      string  `json:"live_status"`
	Pagina    string  `json:"webpage_url"`
	Fotos     []struct {
		ID  string `json:"id"`
		URL string `json:"url"`
	} `json:"thumbnails"`
}

func primero(l ...string) string {
	for _, x := range l {
		if x != "" {
			return x
		}
	}
	return ""
}

func (b *Bajador) buscar(ctx context.Context, donde, q string, n, minimo int) ([]Video, error) {
	k := fmt.Sprintf("%s|%d|%d|%s", donde, n, minimo, strings.ToLower(q))
	b.mu.Lock()
	g, ok := b.cajon[k]
	if len(b.cajon) > 300 {
		b.cajon = map[string]videosGuardados{}
	}
	b.mu.Unlock()
	if ok && time.Since(g.cuando) < 12*time.Hour {
		return g.l, nil
	}
	select {
	case b.turnos <- struct{}{}:
		defer func() { <-b.turnos }()
	case <-ctx.Done():
		return nil, ctx.Err()
	}
	ctx, listo := context.WithTimeout(ctx, 45*time.Second)
	defer listo()
	var d struct {
		Entries []entradaYtdlp `json:"entries"`
	}
	var err error
	/* YouTube rechaza algunas al azar (403) y acepta la siguiente. Pero si se le pide muy seguido rechaza casi todas: ahí insistir es peor, así que a lo
	   más tres, y la app ofrece SoundCloud */
	parte := time.Now()
	for intento := range 3 {
		c := b.mandar(ctx, []string{"--flat-playlist", "-J", "--extractor-retries", "0", "--retries", "0"}, donde+"search"+strconv.Itoa(n)+":"+q)
		var sale, mal bytes.Buffer
		c.Stdout, c.Stderr = &sale, &mal
		_ = c.Run()
		d.Entries = nil
		leido := json.Unmarshal(sale.Bytes(), &d) == nil
		/* cuando lo rechazan devuelve «entries: [null]»: un hueco, no «0 resultados» */
		if mal.Len() == 0 || leido && slices.ContainsFunc(d.Entries, func(e entradaYtdlp) bool { return e.ID != "" }) {
			err = nil
			break
		}
		if err = fallaBajador(mal.String()); !pasajera(err) || ctx.Err() != nil || time.Since(parte) > 14*time.Second {
			break
		}
		if intento < 2 {
			time.Sleep(time.Duration(600+900*intento) * time.Millisecond)
		}
	}
	if err != nil {
		return nil, err
	}
	l := []Video{}
	for _, e := range d.Entries {
		if e.ID == "" || int(e.Duration) < minimo || e.Duration == 0 || e.Live == "is_live" || e.Live == "is_upcoming" {
			continue
		}
		if donde == "sc" {
			if sitioBueno(e.Pagina) {
				v := Video{ID: "sc" + e.ID, Titulo: e.Title, Canal: e.Uploader, Seg: int(e.Duration), Vistas: int64(e.Views), URL: e.Pagina}
				for _, f := range e.Fotos {
					if f.ID == "t300x300" || v.Foto == "" && strings.HasPrefix(f.URL, "https://i1.sndcdn.com/") {
						v.Foto = f.URL
					}
				}
				l = append(l, v)
			}
			continue
		}
		if !reIDYoutube.MatchString(e.ID) {
			continue
		}
		l = append(l, Video{ID: e.ID, Titulo: e.Title, Canal: primero(e.Channel, e.Uploader), CanalID: e.ChannelID, Seg: int(e.Duration), Vistas: int64(e.Views), Foto: "https://i.ytimg.com/vi/" + e.ID + "/mqdefault.jpg"})
	}
	if len(l) > 0 { // «nada» no se recuerda: a la otra puede haber
		b.mu.Lock()
		b.cajon[k] = videosGuardados{time.Now(), l}
		b.mu.Unlock()
	}
	return l, nil
}

var (
	reIDYoutube = regexp.MustCompile(`^[A-Za-z0-9_-]{11}$`)
	reAvance    = regexp.MustCompile(`^AV\s+([\d.]+)%`)
)

/* solo sitios de música y video conocidos: que nadie le haga pedir al servidor algo de tu red */
func sitioBueno(t string) bool {
	u, err := url.Parse(t)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" {
		return false
	}
	h := strings.ToLower(u.Hostname())
	for _, s := range []string{"youtube.com", "youtu.be", "soundcloud.com", "bandcamp.com", "audiomack.com", "mixcloud.com", "vimeo.com", "archive.org"} {
		if h == s || strings.HasSuffix(h, "."+s) {
			return true
		}
	}
	return false
}

func (b *Bajador) cancion(id string, x *cancionBajada, u string) {
	falla := func(err error) {
		b.mu.Lock()
		x.Falla = err.Error()
		b.mu.Unlock()
	}
	b.turnos <- struct{}{}
	defer func() { <-b.turnos }()
	ctx, listo := context.WithTimeout(context.Background(), 15*time.Minute)
	defer listo()
	dir := filepath.Join(b.dir, "canciones")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		falla(err)
		return
	}
	/* YouTube a veces niega el primer pedido y acepta el siguiente: hasta tres veces, con respiro */
	var err error
	for intento := range 3 {
		if err = b.unaVez(ctx, dir, id, x, u); err == nil || !pasajera(err) {
			break
		}
		if intento < 2 {
			time.Sleep(time.Duration(intento+1) * 2 * time.Second)
		}
	}
	if err != nil {
		falla(err)
		return
	}
	time.AfterFunc(time.Hour, func() {
		b.mu.Lock()
		defer b.mu.Unlock()
		os.Remove(x.archivo)
		delete(b.canciones, id)
	})
}

var errPasajera = errors.New("YouTube te pidió bajar un cambio (demasiados pedidos seguidos). Prueba en un rato")

var errTropiezo = errors.New("SoundCloud no contestó bien. Prueba en un rato")

func pasajera(err error) bool { return errors.Is(err, errPasajera) || errors.Is(err, errTropiezo) }

func (b *Bajador) unaVez(ctx context.Context, dir, id string, x *cancionBajada, u string) error {
	/* m4a primero: suena en todos lados sin convertir nada (así no hace falta ffmpeg) */
	c := b.mandar(ctx, []string{"-f", "ba[ext=m4a]/ba[ext=mp3]/ba[ext=webm]/ba/b", "--max-filesize", "200M", "--newline", "--progress", "--progress-template", "download:AV %(progress._percent_str)s", "--print", "before_dl:JS %()j", "--no-simulate", "--no-part", "-o", filepath.Join(dir, id+".%(ext)s")}, u)
	var mal bytes.Buffer
	c.Stderr = &mal
	sale, err := c.StdoutPipe()
	if err == nil {
		err = c.Start()
	}
	if err != nil {
		return errors.New("yt-dlp no quiso partir: " + err.Error())
	}
	s := bufio.NewScanner(sale)
	s.Buffer(make([]byte, 64<<10), 16<<20)
	for s.Scan() {
		t := strings.TrimSpace(s.Text())
		if m := reAvance.FindStringSubmatch(t); m != nil {
			p, _ := strconv.ParseFloat(m[1], 64)
			b.mu.Lock()
			x.Avance = p / 100
			b.mu.Unlock()
		} else if strings.HasPrefix(t, "JS ") {
			var e entradaYtdlp
			if json.Unmarshal([]byte(t[3:]), &e) == nil {
				b.mu.Lock()
				x.Titulo, x.Artista, x.Album, x.Seg, x.Foto = primero(e.Track, e.Title), primero(e.Artist, e.Channel, e.Uploader), e.Album, int(e.Duration), e.Thumbnail
				b.mu.Unlock()
			}
		}
	}
	err = c.Wait()
	l, _ := filepath.Glob(filepath.Join(dir, id+".*"))
	if err != nil || len(l) == 0 {
		return fallaBajador(mal.String())
	}
	b.mu.Lock()
	x.archivo, x.Listo, x.Avance = l[0], true, 1
	b.mu.Unlock()
	return nil
}

/* el celu no puede correr yt-dlp, pero tu PC sí: si están enlazados (servidor/enlace.go), el celu se lo pide a él y pasa la respuesta tal cual */
func (s *Servidor) bajadorDelPC(w http.ResponseWriter, r *http.Request) bool {
	if s.bajador.puede() || s.enlace == nil {
		return false
	}
	q := r.URL.Query()
	q.Del("access_token")
	s.enlace.mu.Lock()
	hs, tok := s.enlace.d.HS, s.enlace.d.Token
	s.enlace.mu.Unlock()
	ctx, listo := context.WithTimeout(r.Context(), 10*time.Minute)
	defer listo()
	req, err := http.NewRequestWithContext(ctx, r.Method, hs+r.URL.Path+"?"+q.Encode(), io.LimitReader(r.Body, 64<<10))
	if err != nil {
		return false
	}
	req.Header.Set("Authorization", "Bearer "+tok)
	for _, k := range []string{"Content-Type", "Range"} {
		if v := r.Header.Get(k); v != "" {
			req.Header.Set(k, v)
		}
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		fallo(w, 502, "ALO_SIN_PC", "Tu PC no contesta. Préndelo (con Aló! abierto) y prueba de nuevo.")
		return true
	}
	defer resp.Body.Close()
	for _, k := range []string{"Content-Type", "Content-Length", "Content-Range", "Accept-Ranges", "X-Content-Type-Options"} {
		if v := resp.Header.Get(k); v != "" {
			w.Header().Set(k, v)
		}
	}
	w.WriteHeader(resp.StatusCode)
	_, _ = io.Copy(w, resp.Body)
	return true
}

func (s *Servidor) rutasBajador(m *http.ServeMux) {
	if s.bajador == nil {
		carpeta := s.carpeta
		if carpeta == "" {
			carpeta = os.TempDir()
		}
		s.bajador = nuevoBajador(carpeta)
		_ = os.RemoveAll(filepath.Join(s.bajador.dir, "canciones")) // lo que quedó de la vez anterior
	}
	b := s.bajador
	/* solo personas de este servidor, y con el programa puesto */
	con := func(f func(w http.ResponseWriter, r *http.Request, ses *Sesion)) http.HandlerFunc {
		return s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
			if ses.Puente != "" || s.esFantasma(ses.Usuario) {
				fallo(w, 403, "M_FORBIDDEN", "Solo personas")
				return
			}
			if s.bajadorDelPC(w, r) {
				return
			}
			if !b.listo() {
				fallo(w, 409, "ALO_SIN_BAJADOR", "Falta activar el buscador de música y videos")
				return
			}
			b.ponerAlDia()
			f(w, r, ses)
		})
	}
	m.HandleFunc("GET /_alo/bajador", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if s.bajadorDelPC(w, r) {
			return
		}
		listo, dueno := b.listo(), s.esDueno(ses, r)
		b.mu.Lock()
		defer b.mu.Unlock()
		responder(w, 200, map[string]any{"puede": b.puede(), "listo": listo && !b.bajando, "bajando": b.bajando, "avance": b.avance, "falla": b.falla, "dueno": dueno})
	}))
	m.HandleFunc("POST /_alo/bajador/activar", s.auth(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		if ses.Puente == "" && s.bajadorDelPC(w, r) {
			return
		}
		if !s.esDueno(ses, r) {
			fallo(w, 403, "M_FORBIDDEN", "Solo el dueño del servidor puede activarlo")
			return
		}
		if !b.puede() {
			fallo(w, 400, "M_UNRECOGNIZED", "Este equipo no puede: actívalo en el Aló! de tu PC")
			return
		}
		go func() { _ = b.instalar() }()
		responder(w, 200, map[string]any{"bajando": true})
	}))
	m.HandleFunc("GET /_alo/bajador/buscar", con(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		q := limitar(strings.Join(strings.Fields(r.URL.Query().Get("q")), " "), 120)
		n, _ := strconv.Atoi(r.URL.Query().Get("n"))
		minimo, _ := strconv.Atoi(r.URL.Query().Get("min"))
		if q == "" {
			responder(w, 200, map[string]any{"videos": []Video{}})
			return
		}
		donde := "yt"
		if r.URL.Query().Get("en") == "sc" {
			donde = "sc"
		}
		l, err := b.buscar(r.Context(), donde, q, min(max(n, 5), 50), max(minimo, 0))
		if err != nil {
			fallo(w, 502, "ALO_BAJADOR", strings.ToUpper(err.Error()[:1])+err.Error()[1:]+".")
			return
		}
		responder(w, 200, map[string]any{"videos": l})
	}))
	s.rutasVideo(m, con)
	m.HandleFunc("POST /_alo/bajador/cancion", con(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		var c struct{ Url string }
		_ = leerJSON(r, &c)
		if !sitioBueno(c.Url) {
			fallo(w, 400, "M_INVALID_PARAM", "Ese enlace no es de un sitio de música o video conocido")
			return
		}
		b.mu.Lock()
		if len(b.canciones) >= 60 {
			b.mu.Unlock()
			fallo(w, 429, "M_LIMIT_EXCEEDED", "Van muchas seguidas: espera a que terminen las de antes")
			return
		}
		id, x := aleatorio(16), &cancionBajada{de: ses.Usuario}
		b.canciones[id] = x
		b.mu.Unlock()
		go b.cancion(id, x, c.Url)
		responder(w, 200, map[string]any{"id": id})
	}))
	suya := func(w http.ResponseWriter, r *http.Request, ses *Sesion) *cancionBajada {
		x := b.canciones[r.PathValue("id")]
		if x == nil || x.de != ses.Usuario {
			fallo(w, 404, "M_NOT_FOUND", "Esa descarga ya no está")
			return nil
		}
		return x
	}
	m.HandleFunc("GET /_alo/bajador/cancion/{id}", con(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		b.mu.Lock()
		defer b.mu.Unlock()
		if x := suya(w, r, ses); x != nil {
			responder(w, 200, x)
		}
	}))
	m.HandleFunc("GET /_alo/bajador/cancion/{id}/audio", con(func(w http.ResponseWriter, r *http.Request, ses *Sesion) {
		b.mu.Lock()
		x := suya(w, r, ses)
		archivo := ""
		if x != nil {
			archivo = x.archivo
		}
		b.mu.Unlock()
		if x == nil {
			return
		}
		if archivo == "" {
			fallo(w, 409, "M_NOT_YET", "Todavía se está bajando")
			return
		}
		w.Header().Set("Content-Type", map[string]string{".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".webm": "audio/webm", ".ogg": "audio/ogg", ".opus": "audio/ogg"}[filepath.Ext(archivo)])
		w.Header().Set("X-Content-Type-Options", "nosniff")
		http.ServeFile(w, r, archivo)
	}))
}
