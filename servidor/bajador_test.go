package main

import (
	"context"
	"os"
	"path/filepath"
	"strings"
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
