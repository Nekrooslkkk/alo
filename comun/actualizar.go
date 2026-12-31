// Package comun — lo que comparten el Servidor de Aló! y Aló! para Windows: buscar versiones nuevas y bajarlas.
//
// Cómo se actualiza Aló! (como una empresa, pero de la casa):
//  1. Se publica una versión: GitHub Pages sirve descargas/version.json (la "ficha") con la versión de cada pieza,
//     de dónde bajarla y su huella sha256.
//  2. Cada servidor y cada app leen la ficha cada tanto. Si hay algo más nuevo, lo bajan, revisan la huella
//     (si no calza, se bota: nada a medio bajar ni adulterado llega a correr) y lo usan.
//  3. La app web (la interfaz) se cambia sin reinstalar nada; los puentes y el servidor se cambian solos;
//     el instalador nuevo solo hace falta si cambia la "cáscara" (la ventana de Windows o la APK).
package comun

import (
	"archive/zip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"
)

/* de dónde se lee la ficha (ALO_DESCARGAS la cambia, para pruebas) */
const DescargasOficiales = "https://nekrooslkkk.github.io/alo/descargas/"

func Descargas() string {
	if v := strings.TrimSpace(os.Getenv("ALO_DESCARGAS")); v != "" {
		return strings.TrimRight(v, "/") + "/"
	}
	return DescargasOficiales
}

type Archivo struct {
	Archivo string `json:"archivo"`
	URL     string `json:"url,omitempty"`
	Bytes   int64  `json:"bytes"`
	SHA256  string `json:"sha256"`
}

type App struct {
	Version      string `json:"version"`
	NativoMinimo string `json:"nativo_minimo,omitempty"` // la cáscara (exe/APK) más vieja que puede usar esta app
	Archivo
}

type Pieza struct {
	Version  string              `json:"version"`
	Nativo   string              `json:"nativo,omitempty"` // en qué versión cambió de verdad el programa (0.8): si no cambió, no se reinicia nada
	Archivos map[string]*Archivo `json:"archivos"`         // por plataforma: windows-amd64, linux-amd64…
}

/* desde qué versión vale la pena cambiar el programa */
func (p *Pieza) Cambio() string {
	if p == nil {
		return ""
	}
	if p.Nativo != "" {
		return p.Nativo
	}
	return p.Version
}

type Ficha struct {
	Version    string            `json:"version"`
	Fecha      string            `json:"fecha"`
	Windows    *Archivo          `json:"windows,omitempty"`
	Android    *Archivo          `json:"android,omitempty"`
	App        *App              `json:"app,omitempty"`
	Servidor   *Pieza            `json:"servidor,omitempty"`
	Escritorio *Pieza            `json:"escritorio,omitempty"` // Aló!.exe solo (se actualiza sin instalador)
	Puentes    map[string]*Pieza `json:"puentes,omitempty"`
}

func Plataforma() string { return runtime.GOOS + "-" + runtime.GOARCH }

/* la dirección completa de un archivo de la ficha */
func (a *Archivo) Direccion() string {
	if a.URL != "" {
		return a.URL
	}
	return Descargas() + a.Archivo
}

func (p *Pieza) Mia() *Archivo {
	if p == nil {
		return nil
	}
	return p.Archivos[Plataforma()]
}

var cliente = &http.Client{Timeout: 30 * time.Minute}

func LeerFicha(ctx context.Context) (*Ficha, error) {
	ctx, cancelar := context.WithTimeout(ctx, 30*time.Second)
	defer cancelar()
	req, err := http.NewRequestWithContext(ctx, "GET", Descargas()+"version.json?t="+strconv.FormatInt(time.Now().Unix(), 10), nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Cache-Control", "no-cache")
	resp, err := cliente.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("la ficha contestó %d", resp.StatusCode)
	}
	var f Ficha
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&f); err != nil {
		return nil, fmt.Errorf("la ficha no se entiende: %w", err)
	}
	return &f, nil
}

/* ¿a es más nueva que b? "0.6.10" > "0.6.9"; lo que no se entiende cuenta como 0 */
func Mayor(a, b string) bool {
	pa, pb := partes(a), partes(b)
	for i := 0; i < len(pa) || i < len(pb); i++ {
		var x, y int
		if i < len(pa) {
			x = pa[i]
		}
		if i < len(pb) {
			y = pb[i]
		}
		if x != y {
			return x > y
		}
	}
	return false
}

func partes(v string) []int {
	v = strings.TrimPrefix(strings.TrimSpace(v), "v")
	if i := strings.IndexAny(v, "-+ "); i >= 0 {
		v = v[:i]
	}
	out := []int{}
	for _, p := range strings.Split(v, ".") {
		n, _ := strconv.Atoi(p)
		out = append(out, n)
	}
	return out
}

/* baja un archivo a destino revisando tamaño y huella; si algo no calza, no deja nada */
func Bajar(ctx context.Context, a *Archivo, destino string) error {
	return BajarCon(ctx, a, destino, nil)
}

type cuenta struct {
	hecho, total int64
	va           func(hecho, total int64)
}

func (c *cuenta) Write(b []byte) (int, error) {
	c.hecho += int64(len(b))
	c.va(c.hecho, c.total)
	return len(b), nil
}

/* lo mismo, avisando cuánto lleva (va puede ser nil) */
func BajarCon(ctx context.Context, a *Archivo, destino string, va func(hecho, total int64)) error {
	if a == nil || a.SHA256 == "" {
		return errors.New("la ficha no trae la huella del archivo")
	}
	req, err := http.NewRequestWithContext(ctx, "GET", a.Direccion(), nil)
	if err != nil {
		return err
	}
	resp, err := cliente.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return fmt.Errorf("%s contestó %d", a.Archivo, resp.StatusCode)
	}
	if err := os.MkdirAll(filepath.Dir(destino), 0o755); err != nil {
		return err
	}
	tmp := destino + ".bajando"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	h := sha256.New()
	max := a.Bytes + 1
	if a.Bytes <= 0 {
		max = 1 << 30
	}
	aqui := io.MultiWriter(f, h)
	if va != nil {
		aqui = io.MultiWriter(f, h, &cuenta{total: a.Bytes, va: va})
	}
	n, err := io.Copy(aqui, io.LimitReader(resp.Body, max))
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err == nil && a.Bytes > 0 && n != a.Bytes {
		err = fmt.Errorf("%s llegó con %d bytes y debían ser %d", a.Archivo, n, a.Bytes)
	}
	if err == nil && !strings.EqualFold(hex.EncodeToString(h.Sum(nil)), a.SHA256) {
		err = fmt.Errorf("la huella de %s no calza: se descarta", a.Archivo)
	}
	if err != nil {
		os.Remove(tmp)
		return err
	}
	os.Remove(destino)
	return os.Rename(tmp, destino)
}

/* abre un .zip en una carpeta, sin dejar que nada se escape de ella (ni rutas raras ni archivos gigantes) */
func Descomprimir(archivoZip, carpeta string, maxTotal int64) error {
	z, err := zip.OpenReader(archivoZip)
	if err != nil {
		return err
	}
	defer z.Close()
	if err := os.MkdirAll(carpeta, 0o755); err != nil {
		return err
	}
	raiz, _ := filepath.Abs(carpeta)
	var total int64
	for _, f := range z.File {
		nombre := path.Clean(strings.ReplaceAll(f.Name, "\\", "/"))
		if nombre == "." || strings.HasPrefix(nombre, "../") || strings.HasPrefix(nombre, "/") || strings.Contains(nombre, ":") {
			return fmt.Errorf("el zip trae una ruta peligrosa: %q", f.Name)
		}
		dest := filepath.Join(raiz, filepath.FromSlash(nombre))
		if !strings.HasPrefix(dest, raiz+string(os.PathSeparator)) {
			return fmt.Errorf("el zip trae una ruta peligrosa: %q", f.Name)
		}
		if f.FileInfo().IsDir() {
			if err := os.MkdirAll(dest, 0o755); err != nil {
				return err
			}
			continue
		}
		if err := os.MkdirAll(filepath.Dir(dest), 0o755); err != nil {
			return err
		}
		r, err := f.Open()
		if err != nil {
			return err
		}
		modo := os.FileMode(0o644)
		if f.Mode()&0o111 != 0 {
			modo = 0o755
		}
		w, err := os.OpenFile(dest, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, modo)
		if err != nil {
			r.Close()
			return err
		}
		n, err := io.Copy(w, io.LimitReader(r, maxTotal-total+1))
		r.Close()
		if cerr := w.Close(); err == nil {
			err = cerr
		}
		if err != nil {
			return err
		}
		total += n
		if total > maxTotal {
			return errors.New("el zip es más grande de lo permitido")
		}
	}
	return nil
}

/* ---------------- la app web actualizada (carpeta <base>/<versión>, y actual.json dice cuál usar) ---------------- */

type actual struct {
	Version string `json:"version"`
}

/* la versión de la app que ya se bajó (o "" si no hay ninguna lista) */
func AppInstalada(base string) (version, carpeta string) {
	b, err := os.ReadFile(filepath.Join(base, "actual.json"))
	if err != nil {
		return "", ""
	}
	var a actual
	if json.Unmarshal(b, &a) != nil || a.Version == "" || strings.ContainsAny(a.Version, `/\:`) {
		return "", ""
	}
	dir := filepath.Join(base, a.Version)
	if _, err := os.Stat(filepath.Join(dir, "index.html")); err != nil {
		return "", ""
	}
	return a.Version, dir
}

/* baja la app de la ficha, la deja en <base>/<versión> y la marca como la actual */
func InstalarApp(ctx context.Context, base string, app *App) (string, error) {
	if app == nil || app.Version == "" || strings.ContainsAny(app.Version, `/\: `) {
		return "", errors.New("la ficha no trae una app válida")
	}
	zipRuta := filepath.Join(base, "app-"+app.Version+".zip")
	if err := Bajar(ctx, &app.Archivo, zipRuta); err != nil {
		return "", err
	}
	defer os.Remove(zipRuta)
	dir := filepath.Join(base, app.Version)
	tmp := dir + ".abriendo"
	os.RemoveAll(tmp)
	if err := Descomprimir(zipRuta, tmp, 200<<20); err != nil {
		os.RemoveAll(tmp)
		return "", err
	}
	if _, err := os.Stat(filepath.Join(tmp, "index.html")); err != nil {
		os.RemoveAll(tmp)
		return "", errors.New("la app bajada no trae index.html")
	}
	os.RemoveAll(dir)
	if err := os.Rename(tmp, dir); err != nil {
		return "", err
	}
	b, _ := json.Marshal(actual{Version: app.Version})
	if err := os.WriteFile(filepath.Join(base, "actual.json.tmp"), b, 0o644); err != nil {
		return "", err
	}
	if err := os.Rename(filepath.Join(base, "actual.json.tmp"), filepath.Join(base, "actual.json")); err != nil {
		return "", err
	}
	/* se borran las versiones viejas (queda la actual) */
	if ents, err := os.ReadDir(base); err == nil {
		for _, e := range ents {
			if e.IsDir() && e.Name() != app.Version {
				os.RemoveAll(filepath.Join(base, e.Name()))
			}
		}
	}
	return dir, nil
}
