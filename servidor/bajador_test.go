package main

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"slices"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
)

/* un yt-dlp de mentira: contesta como el de verdad */
const falso = `#!/bin/sh
for x in "$@"; do ult="$x"; [ "$ant" = "-o" ] && sale="$x"; ant="$x"; done
echo "$@" >> "$(dirname "$0")/pedidos"
case "$ult" in
  scsearch*) echo '{"entries":[{"id":"9","title":"Tren","uploader":"P","duration":349.7,"webpage_url":"https://soundcloud.com/p/tren","thumbnails":[{"id":"mini","url":"https://i1.sndcdn.com/a-mini.jpg"},{"id":"t300x300","url":"https://i1.sndcdn.com/a-t300x300.jpg"}]},{"id":"8","title":"Pedazo","duration":30,"webpage_url":"https://soundcloud.com/p/pedazo"},{"id":"7","title":"Malo","duration":300,"webpage_url":"https://192.168.0.1/x"}]}';;
  ytsearch*porfiado*) n="$(dirname "$0")/veces"; echo x >> "$n"; if [ $(wc -l < "$n") -lt 3 ]; then echo '{"entries":[null]}'; echo "ERROR: query page 1: Unable to download API page: HTTP Error 403: Forbidden" >&2; exit 1; fi; echo '{"entries":[{"id":"WRcCBI5rFfM","title":"Por fin","duration":321}]}';;
  ytsearch*rechazo*) echo '{"entries":[null]}'; echo "ERROR: query page 1: HTTP Error 403: Forbidden" >&2; exit 1;;
  ytsearch*vacio*) echo '{"entries":[]}';;
  ytsearch*nada*) echo "ERROR: [youtube] HTTP Error 429: Too Many Requests" >&2; exit 1;;
  ytsearch*) echo '{"entries":[{"id":"WRcCBI5rFfM","title":"Tren Al Sur","channel":"Los Prisioneros","channel_id":"UC1","duration":321,"view_count":92},{"id":"cortocorto1","title":"Corto","duration":40},{"id":"envivovivo1","title":"En vivo","duration":9000,"live_status":"is_live"},{"id":"../../malo","title":"Raro","duration":900}]}';;
  *privado*) echo "ERROR: [youtube] abc: Private video" >&2; exit 1;;
  *) echo 'JS {"title":"Los Prisioneros - Tren Al Sur (Audio)","track":"Tren Al Sur","artist":"Los Prisioneros","album":"Corazones","duration":321.4}'; echo "AV  50.0%"; f=$(echo "$sale" | sed 's/%(ext)s/m4a/'); echo musica > "$f"; echo "AV 100.0%";;
esac
`

func bajadorFalso(t *testing.T) *Bajador {
	d := t.TempDir()
	b := nuevoBajador(d)
	b.programa = filepath.Join(d, "yt-dlp-falso")
	if err := os.WriteFile(b.programa, []byte(falso), 0o755); err != nil {
		t.Fatal(err)
	}
	return b
}

func TestBajador(t *testing.T) {
	b := bajadorFalso(t)
	l, err := b.buscar(context.Background(), "yt", "tren al sur", 20, 60)
	if err != nil || len(l) != 1 || l[0].ID != "WRcCBI5rFfM" || l[0].Seg != 321 || l[0].Canal != "Los Prisioneros" {
		t.Fatalf("buscar: %+v %v", l, err)
	}
	if _, err = b.buscar(context.Background(), "yt", "nada", 20, 0); err == nil || !strings.Contains(err.Error(), "bajar un cambio") {
		t.Fatalf("cuando YouTube reta, se dice en castellano: %v", err)
	}
	/* YouTube rechaza al azar, con «entries: [null]»: se insiste, y nunca se dice «no hay nada» (0.9.8) */
	if l, err = b.buscar(context.Background(), "yt", "porfiado", 20, 60); err != nil || len(l) != 1 {
		t.Fatalf("a la tercera pasa: %+v %v", l, err)
	}
	if l, err = b.buscar(context.Background(), "yt", "rechazo", 20, 60); err == nil {
		t.Fatalf("si la rechazan siempre, se dice: %+v", l)
	}
	if l, err = b.buscar(context.Background(), "yt", "vacio", 20, 60); err != nil || len(l) != 0 || len(b.cajon) != 2 {
		t.Fatalf("si de verdad no hay, no es una falla, y no se recuerda: %+v %v %d", l, err, len(b.cajon))
	}
	if l, err = b.buscar(context.Background(), "sc", "tren", 20, 45); err != nil || len(l) != 1 || l[0].URL != "https://soundcloud.com/p/tren" || l[0].Foto != "https://i1.sndcdn.com/a-t300x300.jpg" {
		t.Fatalf("SoundCloud (sin los pedazos de 30 segundos): %+v %v", l, err)
	}
	x := &cancionBajada{}
	b.canciones["a"] = x
	b.cancion("a", x, "https://www.youtube.com/watch?v=WRcCBI5rFfM")
	if !x.Listo || x.Titulo != "Tren Al Sur" || x.Artista != "Los Prisioneros" || x.Album != "Corazones" || x.Seg != 321 || filepath.Ext(x.archivo) != ".m4a" {
		t.Fatalf("canción: %+v", x)
	}
	y := &cancionBajada{}
	b.cancion("b", y, "https://www.youtube.com/watch?v=privado")
	if y.Listo || !strings.Contains(y.Falla, "privado") {
		t.Fatalf("privado: %+v", y)
	}
	/* nadie cuela opciones: lo que pide la persona va siempre después de «--» */
	p, _ := os.ReadFile(filepath.Join(filepath.Dir(b.programa), "pedidos"))
	for _, r := range strings.Split(strings.TrimSpace(string(p)), "\n") {
		if !strings.Contains(r, " -- ") || !strings.HasPrefix(r, "--ignore-config") {
			t.Fatalf("pedido sin separar: %s", r)
		}
	}
	for u, ok := range map[string]bool{"https://youtu.be/a": true, "https://music.youtube.com/watch?v=a": true, "https://x.bandcamp.com/track/y": true, "http://youtube.com/a": false, "https://192.168.1.1/a": false, "https://youtube.com.malo.cl/": false, "https://localhost/": false, "file:///etc/passwd": false, "https://youtube.com:8008/": false, "--exec": false} {
		if sitioBueno(u) != ok {
			t.Errorf("sitioBueno(%s) = %v", u, !ok)
		}
	}
	if h := strings.Repeat("ab", 32); huellaEnLista("x  otro\n"+h+"  yt-dlp.exe\n", "yt-dlp.exe") != h || huellaEnLista("Algorithm : SHA256\r\nHash      : "+strings.ToUpper(h)+"\r\n", "deno.zip") != h || huellaEnLista(h+"  a\n"+h[:62]+"cd  b", "c") != "" {
		t.Error("no lee bien las huellas")
	}
}

/* con internet: ALO_REAL=1 go test -run BajadorReal . */
func TestBajadorReal(t *testing.T) {
	if os.Getenv("ALO_REAL") == "" {
		t.Skip("necesita internet")
	}
	b := nuevoBajador(t.TempDir())
	z := time.Now()
	if err := b.instalar(); err != nil {
		t.Fatal(err)
	}
	t.Logf("instalado y con las huellas revisadas en %v", time.Since(z).Round(time.Second))
	for _, d := range []string{"yt", "sc"} { // pocas: muchas seguidas hacen que YouTube rechace todo
		z = time.Now()
		l, err := b.buscar(context.Background(), d, "los prisioneros tren al sur", 15, 45)
		t.Logf("%s: %d resultados, %v, en %v", d, len(l), err, time.Since(z).Round(100*time.Millisecond))
	}
	for _, u := range []string{"https://soundcloud.com/edisson-morocho-1/los-prisioneros-tren-al-sur", "https://www.youtube.com/watch?v=jNQXAC9IVRw"} {
		x := &cancionBajada{}
		b.cancion(aleatorio(6), x, u)
		var peso int64
		if i, e := os.Stat(x.archivo); e == nil {
			peso = i.Size()
		}
		t.Logf("%s → %+v (%d KB)", u, *x, peso/1024)
	}
}

/* 0.9.10: se instala la carpeta (parte más rápido), si la conexión se corta sigue donde iba, y nada se escribe fuera de su carpeta */
func TestBajadorInstala(t *testing.T) {
	if runtime.GOOS != "linux" || runtime.GOARCH != "amd64" {
		t.Skip("solo en linux amd64")
	}
	paquete := func(l map[string]string) []byte {
		var b bytes.Buffer
		z := zip.NewWriter(&b)
		for n, c := range l {
			f, _ := z.Create(n)
			_, _ = f.Write([]byte(c))
		}
		z.Close()
		return b.Bytes()
	}
	relleno := make([]byte, 300<<10)
	_, _ = rand.Read(relleno)
	yt, deno := paquete(map[string]string{"yt-dlp_linux": "#!/bin/sh\necho hola\n", "_internal/base.bin": string(relleno)}), paquete(map[string]string{"deno": "x"})
	hu := func(b []byte) string { h := sha256.Sum256(b); return hex.EncodeToString(h[:]) }
	var mu sync.Mutex
	pedidos, caidas := []string{}, 0
	web := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		defer mu.Unlock()
		pedidos = append(pedidos, r.URL.Path+" "+r.Header.Get("Range"))
		switch {
		case strings.HasSuffix(r.URL.Path, "SHA2-256SUMS"):
			_, _ = w.Write([]byte(hu(yt) + "  yt-dlp_linux.zip\n"))
		case strings.HasSuffix(r.URL.Path, "/yt/yt-dlp_linux.zip"):
			if caidas++; caidas == 1 { // manda un pedazo y se corta
				w.Header().Set("Content-Length", strconv.Itoa(len(yt)))
				_, _ = w.Write(yt[:100<<10])
				panic(http.ErrAbortHandler)
			}
			http.ServeContent(w, r, "x.zip", time.Time{}, bytes.NewReader(yt))
		case strings.HasSuffix(r.URL.Path, ".sha256sum"):
			_, _ = w.Write([]byte(hu(deno) + "  deno-x86_64-unknown-linux-gnu.zip\n"))
		default:
			http.ServeContent(w, r, "x.zip", time.Time{}, bytes.NewReader(deno))
		}
	}))
	defer web.Close()
	a, d, e := urlYtdlp, urlDeno, esperaBajada
	urlYtdlp, urlDeno, esperaBajada = web.URL+"/yt/", web.URL+"/deno/", time.Millisecond
	defer func() { urlYtdlp, urlDeno, esperaBajada = a, d, e }()
	b := nuevoBajador(t.TempDir())
	_ = os.MkdirAll(b.dir, 0o755)
	_ = os.WriteFile(filepath.Join(b.dir, "yt-dlp"), []byte("el de antes"), 0o755)
	if !b.listo() {
		t.Fatal("el de antes de la 0.9.10 sigue sirviendo mientras llega el nuevo")
	}
	if err := b.instalar(); err != nil {
		t.Fatal(err)
	}
	if sale, err := exec.Command(b.ruta()).Output(); err != nil || string(sale) != "hola\n" {
		t.Fatalf("no parte: %s %v", sale, err)
	}
	if !slices.ContainsFunc(pedidos, func(p string) bool { return strings.HasPrefix(p, "/yt/yt-dlp_linux.zip bytes=") }) {
		t.Fatalf("no siguió donde quedó: %q", pedidos)
	}
	if _, err := os.Stat(filepath.Join(b.dir, "yt-dlp")); err == nil {
		t.Fatal("dejó el programa viejo")
	}
	n := len(pedidos)
	if err := b.instalar(); err != nil || len(pedidos) != n+1 {
		t.Fatalf("si ya está al día, solo mira la lista: %v %q", err, pedidos[n:])
	}
	malo := filepath.Join(t.TempDir(), "malo.zip")
	_ = os.WriteFile(malo, paquete(map[string]string{"../afuera": "x"}), 0o600)
	if err := sacarTodo(malo, filepath.Join(filepath.Dir(malo), "d")); err == nil {
		t.Fatal("un paquete escribió fuera de su carpeta")
	}
}

/* el celu no corre yt-dlp: se lo pide a tu PC, con la sesión del enlace y no con la suya */
func TestBajadorDelPC(t *testing.T) {
	pc := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Authorization") != "Bearer del-pc" || r.URL.Query().Has("access_token") {
			t.Errorf("sesión equivocada: %q %s", r.Header.Get("Authorization"), r.URL)
		}
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"q":"` + r.URL.Query().Get("q") + `"}`))
	}))
	s := &Servidor{bajador: &Bajador{dir: t.TempDir()}, enlace: &Enlace{d: datosEnlace{HS: pc.URL, Token: "del-pc"}}}
	if s.bajador.puede() { // en los PC de prueba sí puede: ahí no se le pide a nadie
		if s.bajadorDelPC(httptest.NewRecorder(), httptest.NewRequest("GET", "/_alo/bajador", nil)) {
			t.Fatal("un PC que puede no le pide a otro")
		}
		noPuede = true
		defer func() { noPuede = false }()
	}
	w := httptest.NewRecorder()
	if !s.bajadorDelPC(w, httptest.NewRequest("GET", "/_alo/bajador/buscar?q=tren&access_token=del-celu", nil)) || w.Body.String() != `{"q":"tren"}` {
		t.Fatalf("no llegó: %d %s", w.Code, w.Body)
	}
	pc.Close()
	w = httptest.NewRecorder()
	if !s.bajadorDelPC(w, httptest.NewRequest("GET", "/_alo/bajador", nil)) || w.Code != 502 || !strings.Contains(w.Body.String(), "ALO_SIN_PC") {
		t.Fatalf("con el PC apagado hay que decirlo: %d %s", w.Code, w.Body)
	}
}

/* con internet: ALO_REAL_INSTALA=1 go test -run BajadorInstalaReal .   Solo GitHub: no le pide nada a YouTube */
func TestBajadorInstalaReal(t *testing.T) {
	if os.Getenv("ALO_REAL_INSTALA") == "" {
		t.Skip("necesita internet")
	}
	b, z := nuevoBajador(t.TempDir()), time.Now()
	if err := b.instalar(); err != nil {
		t.Fatal(err)
	}
	t.Logf("instalado en %v", time.Since(z).Round(100*time.Millisecond))
	for range 2 {
		z = time.Now()
		sale, err := exec.Command(b.ruta(), "--ignore-config", "--version").Output()
		t.Logf("parte en %v: %s %v", time.Since(z).Round(time.Millisecond), bytes.TrimSpace(sale), err)
	}
}

/* 0.9.12 · los videos de YouTube en nuestro reproductor: qué calidades, los pedazos, el video entero, y qué pasa si YouTube no quiere */
func TestBajadorVideo(t *testing.T) {
	fijas := filepath.Join("..", "test", "fijas", "sidx")
	leer := func(n string) []byte {
		b, err := os.ReadFile(filepath.Join(fijas, n))
		if err != nil {
			t.Fatal(err)
		}
		return b
	}
	web := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Prueba") != "si" {
			t.Error("sin las cabeceras que dijo yt-dlp")
		}
		http.ServeContent(w, r, "x.mp4", time.Time{}, bytes.NewReader(leer(strings.TrimPrefix(r.URL.Path, "/"))))
	}))
	defer web.Close()
	antes := deDondeElVideo
	deDondeElVideo = regexp.MustCompile(`^` + regexp.QuoteMeta(web.URL) + `/`)
	defer func() { deDondeElVideo = antes }()
	f := func(id, ext, v, a, arch string, alto, tbr int, mas string) string {
		return fmt.Sprintf(`{"format_id":"%s","protocol":"https","ext":"%s","vcodec":"%s","acodec":"%s","height":%d,"tbr":%d,"url":"%s/%s","http_headers":{"X-Prueba":"si"}%s}`, id, ext, v, a, alto, tbr, web.URL, arch, mas)
	}
	info := `{"id":"WRcCBI5rFfM","title":"Tren Al Sur","channel":"Los Prisioneros","duration":24,"formats":[` + strings.Join([]string{
		f("134", "mp4", "avc1.4D401E", "none", "360.mp4", 360, 110, ""), f("133", "mp4", "avc1.4D400C", "none", "180.mp4", 180, 40, ""), f("140", "m4a", "none", "mp4a.40.2", "audio.mp4", 0, 24, `,"language_preference":10`),
		f("140-1", "m4a", "none", "mp4a.40.2", "audio.mp4", 0, 99, `,"language_preference":-1`), f("248", "webm", "vp9", "none", "360.mp4", 1080, 900, ""), f("137", "mp4", "avc1.640028", "none", "360.mp4", 1080, 900, `,"has_drm":true`),
		`{"format_id":"136","protocol":"https","ext":"mp4","vcodec":"avc1.4D401F","acodec":"none","height":720,"url":"https://192.168.0.1/x"}`}, ",") + `]}`
	d := t.TempDir()
	_ = os.WriteFile(filepath.Join(d, "info"), []byte(info), 0o600)
	guion := "#!/bin/sh\necho x >> " + d + "/veces\ncase \"$*\" in *robotrobot1*) echo \"ERROR: [youtube] Sign in to confirm you're not a bot\" >&2; exit 1;; esac\ncat " + d + "/info\n"
	s, err := nuevoServidor(Config{Nombre: "alo", Puerto: 8008}, t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	s.bajador = nuevoBajador(d)
	_ = os.MkdirAll(s.bajador.dir, 0o755)
	s.bajador.programa = filepath.Join(d, "yt")
	_ = os.WriteFile(s.bajador.programa, []byte(guion), 0o755)
	v, err := s.bajador.video(context.Background(), "WRcCBI5rFfM")
	if err != nil || len(v.Videos) != 2 || v.Videos[0].F != "134" || v.Audio.F != "140" || v.Titulo != "Tren Al Sur" {
		t.Fatalf("calidades (sin candado, sin webm, sin direcciones raras, y el sonido original): %+v %v", v, err)
	}
	m := http.NewServeMux()
	s.rutasVideo(m, func(f func(http.ResponseWriter, *http.Request, *Sesion)) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) { f(w, r, &Sesion{Usuario: "@v:alo"}) }
	})
	pide := func(ruta, rango string) *httptest.ResponseRecorder {
		r, w := httptest.NewRequest("GET", ruta, nil), httptest.NewRecorder()
		if rango != "" {
			r.Header.Set("Range", rango)
		}
		m.ServeHTTP(w, r)
		return w
	}
	if w := pide("/_alo/bajador/video/WRcCBI5rFfM/134", "bytes=100-299"); w.Code != 206 || !bytes.Equal(w.Body.Bytes(), leer("360.mp4")[100:300]) {
		t.Fatalf("un pedazo: %d", w.Code)
	}
	if w := pide("/_alo/bajador/video/WRcCBI5rFfM/134", ""); w.Code != 416 {
		t.Fatalf("entero de un viaje, no: %d", w.Code)
	}
	if w := pide("/_alo/bajador/video/WRcCBI5rFfM", ""); w.Code != 200 || strings.Contains(w.Body.String(), web.URL) || strings.Contains(w.Body.String(), "X-Prueba") {
		t.Fatalf("a la app no le llegan las direcciones de adentro: %d %s", w.Code, w.Body)
	}
	w := pide("/_alo/bajador/guardar/WRcCBI5rFfM/134", "")
	if w.Code != 200 || w.Body.Len() < len(leer("360.mp4")) {
		t.Fatalf("guardar: %d %d %s", w.Code, w.Body.Len(), limitar(w.Body.String(), 200))
	}
	if ff, e := exec.LookPath("ffprobe"); e == nil {
		a := filepath.Join(d, "todo.mp4")
		_ = os.WriteFile(a, w.Body.Bytes(), 0o600)
		o, e := exec.Command(ff, "-v", "error", "-count_packets", "-show_entries", "stream=codec_name,nb_read_packets", "-of", "csv=p=0", a).CombinedOutput()
		if x := strings.Fields(string(o)); e != nil || len(x) != 2 || x[0] != "h264,288" || !strings.HasPrefix(x[1], "aac,") {
			t.Fatalf("el video junto no se entiende: %s %v", o, e)
		}
	}
	/* si cree que es un robot, se dice y no se insiste */
	_ = os.Remove(filepath.Join(d, "veces"))
	if w := pide("/_alo/bajador/video/robotrobot1", ""); w.Code != 502 || !strings.Contains(w.Body.String(), "ALO_ROBOT") {
		t.Fatalf("robot: %d %s", w.Code, w.Body)
	}
	if x, _ := os.ReadFile(filepath.Join(d, "veces")); len(x) != 2 {
		t.Fatalf("se insistió: %q", x)
	}
	if w := pide("/_alo/bajador/video/../../x", ""); w.Code == 200 {
		t.Fatal("ruta rara")
	}
}
