// Servidor de Aló! · mapa.go — los cuadritos del mapa para las ubicaciones (0.8).
//
// El mapa es de OpenStreetMap (© colaboradores de OpenStreetMap, licencia ODbL): libre y hecho por la gente. Los pide este
// servidor y no el celu, por dos razones: a OpenStreetMap no le llega desde qué equipo se mira cada lugar, y lo que ya se
// vio queda guardado aquí 30 días (su política pide guardar y no pedir lo mismo de nuevo).
package main

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"sync"
	"time"
)

const (
	mapaDura = 30 * 24 * time.Hour
	mapaTope = 150 << 20 // lo guardado; al pasarse se botan los más viejos
	mapaCada = 256 << 10 // un cuadrito nunca pesa más que esto
)

var (
	mapaFuente = "https://tile.openstreetmap.org"
	mapaCupos  = make(chan struct{}, 4)
	mapaMu     sync.Mutex
	mapaLimpio time.Time
)

func init() {
	if v := os.Getenv("ALO_MAPA"); v != "" {
		mapaFuente = v // para las pruebas
	}
}

func (s *Servidor) cuadritoMapa(w http.ResponseWriter, r *http.Request, ses *Sesion) {
	z, e1 := strconv.Atoi(r.PathValue("z"))
	x, e2 := strconv.Atoi(r.PathValue("x"))
	y, e3 := strconv.Atoi(r.PathValue("y"))
	if e1 != nil || e2 != nil || e3 != nil || z < 0 || z > 19 || x < 0 || y < 0 || x >= 1<<z || y >= 1<<z {
		fallo(w, 400, "M_INVALID_PARAM", "Ese pedazo de mapa no existe")
		return
	}
	dir := filepath.Join(s.carpeta, "mapa")
	ruta := filepath.Join(dir, strconv.Itoa(z), strconv.Itoa(x), strconv.Itoa(y)+".png")
	servir := func(b []byte) {
		w.Header().Set("Content-Type", "image/png")
		w.Header().Set("Cache-Control", "private, max-age=604800")
		_, _ = w.Write(b)
	}
	viejo, _ := os.ReadFile(ruta)
	if fi, err := os.Stat(ruta); err == nil && len(viejo) > 0 && time.Since(fi.ModTime()) < mapaDura {
		servir(viejo)
		return
	}
	mapaCupos <- struct{}{}
	defer func() { <-mapaCupos }()
	b, err := bajarCuadrito(z, x, y)
	if err != nil {
		if len(viejo) > 0 {
			servir(viejo) // sin internet: mejor el mapa de hace un tiempo que nada
			return
		}
		fallo(w, 502, "ALO_MAPA", "No se pudo traer el mapa")
		return
	}
	_ = os.MkdirAll(filepath.Dir(ruta), 0o755)
	_ = os.WriteFile(ruta, b, 0o644)
	go limpiarMapa(dir)
	servir(b)
}

func bajarCuadrito(z, x, y int) ([]byte, error) {
	req, err := http.NewRequest("GET", fmt.Sprintf("%s/%d/%d/%d.png", mapaFuente, z, x, y), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("User-Agent", "Alo/"+VERSION+" (app de mensajes; guarda los mapas 30 dias)")
	resp, err := (&http.Client{Timeout: 12 * time.Second}).Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("el mapa contestó %d", resp.StatusCode)
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, mapaCada))
	if err == nil && (len(b) < 8 || string(b[1:4]) != "PNG") {
		err = fmt.Errorf("no era una imagen")
	}
	return b, err
}

func limpiarMapa(dir string) {
	mapaMu.Lock()
	defer mapaMu.Unlock()
	if time.Since(mapaLimpio) < time.Hour {
		return
	}
	mapaLimpio = time.Now()
	type arch struct {
		ruta  string
		tam   int64
		fecha time.Time
	}
	l, total := []arch{}, int64(0)
	_ = filepath.WalkDir(dir, func(p string, d os.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			if fi, err := d.Info(); err == nil {
				l = append(l, arch{p, fi.Size(), fi.ModTime()})
				total += fi.Size()
			}
		}
		return nil
	})
	sort.Slice(l, func(i, j int) bool { return l[i].fecha.Before(l[j].fecha) })
	for _, a := range l {
		if total <= mapaTope {
			break
		}
		if os.Remove(a.ruta) == nil {
			total -= a.tam
		}
	}
}
