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
	l, err := b.buscar(context.Background(), "tren al sur", 20, 60)
	if err != nil || len(l) != 1 || l[0].ID != "WRcCBI5rFfM" || l[0].Seg != 321 || l[0].Canal != "Los Prisioneros" {
		t.Fatalf("buscar: %+v %v", l, err)
	}
	if _, err = b.buscar(context.Background(), "nada", 20, 0); err == nil || !strings.Contains(err.Error(), "bajar un cambio") {
		t.Fatalf("cuando YouTube reta, se dice en castellano: %v", err)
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
	l, err := b.buscar(context.Background(), "los prisioneros tren al sur", 10, 60)
	t.Logf("YouTube: %d resultados, %v", len(l), err)
	for _, u := range []string{"https://soundcloud.com/forss/flickermood", "https://www.youtube.com/watch?v=jNQXAC9IVRw"} {
		x := &cancionBajada{}
		b.cancion(aleatorio(6), x, u)
		var peso int64
		if i, e := os.Stat(x.archivo); e == nil {
			peso = i.Size()
		}
		t.Logf("%s → %+v (%d KB)", u, *x, peso/1024)
	}
}
