//go:build windows

// Aló! para Windows · servidor.go — el Servidor de Aló! siempre encendido, desde donde sea que corra Aló!.
//
//	Aló! lo prende escondido (sin ventana negra) y lo vigila. Corre aparte: aunque cierres Aló!, el servidor sigue.
//
//	0.7.7, el error que dejó a Vicente sin servidor: desde la 0.7.1 Aló!.exe se actualiza solo y el nuevo corre desde
//	%LOCALAPPDATA%\Alo\bin. Buscaba AloServidor.exe «al lado mío» y ahí no está: creía que el PC no tenía servidor y no lo
//	prendía nunca más. Ahora lo busca donde de verdad puede estar, y si desapareció (un antivirus, por ejemplo) lo baja.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"

	"alo/comun"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

const envInstalado = "ALO_INSTALADO" // la carpeta del Aló! instalado, cuando le pasa la posta a uno más nuevo

func carpetaServidor() string {
	d, err := os.UserConfigDir()
	if err != nil {
		return ""
	}
	return filepath.Join(d, "Alo", "servidor")
}

/* todos los lugares donde puede estar AloServidor.exe, del más normal al de rescate */
func lugaresServidor() []string {
	l := []string{carpetaExe(), os.Getenv(envInstalado)}
	if k, err := registry.OpenKey(registry.LOCAL_MACHINE, `Software\Alo`, registry.QUERY_VALUE|registry.WOW64_64KEY); err == nil {
		if v, _, err := k.GetStringValue("Ruta"); err == nil {
			l = append(l, v)
		}
		k.Close()
	}
	for _, e := range []string{"ProgramW6432", "ProgramFiles"} {
		if v := os.Getenv(e); v != "" {
			l = append(l, filepath.Join(v, "Alo"))
		}
	}
	if c := carpetaServidor(); c != "" {
		l = append(l, filepath.Join(c, "bin")) // el que se bajó solo el servidor al actualizarse
	}
	l = append(l, filepath.Dir(rutaServidorRescate()))
	out := []string{}
	for _, d := range l {
		if d != "" {
			out = append(out, filepath.Join(d, "AloServidor.exe"))
		}
	}
	return out
}

func rutaServidorRescate() string {
	return filepath.Join(filepath.Dir(rutaExeBajado()), "servidor", "AloServidor.exe")
}

func rutaServidor() string {
	for _, r := range lugaresServidor() {
		if fi, err := os.Stat(r); err == nil && !fi.IsDir() && fi.Size() > 0 {
			return r
		}
	}
	return ""
}

type configServidor struct {
	Puerto     int    `json:"puerto"`
	Admin      string `json:"admin"`
	Invitacion string `json:"invitacion"`
}

func leerConfigServidor() (c configServidor, hay bool) {
	b, err := os.ReadFile(filepath.Join(carpetaServidor(), "config.json"))
	if err == nil && json.Unmarshal(b, &c) == nil {
		hay = true
	}
	if c.Puerto <= 0 {
		c.Puerto = 8008
	}
	return c, hay
}

func puertoServidor() int { c, _ := leerConfigServidor(); return c.Puerto }

/* ¿este PC es el del servidor? (tiene el programa, o tiene sus datos aunque el programa haya desaparecido) */
func esPCServidor() bool {
	if rutaServidor() != "" {
		return true
	}
	_, err := os.Stat(filepath.Join(carpetaServidor(), "registro.jsonl"))
	return err == nil
}

/* ---------- cómo está ---------- */

type EstadoServidor struct {
	Estado string  `json:"estado"`           // listo | encendiendo | bajando | falla | no-hay
	Avance float64 `json:"avance,omitempty"` // encendiendo: cuánto lleva leyendo tus chats (0 a 1)
	Falla  string  `json:"falla,omitempty"`
	Puerto int     `json:"puerto"`
}

var (
	servidorMu    sync.Mutex // uno solo a la vez encendiendo
	estadoSrvMu   sync.Mutex
	bajandoSrv    bool
	ultimaFalla   string
	encendidoEn   time.Time
	caidasSeguida int
)

func ponerFalla(t string) {
	estadoSrvMu.Lock()
	ultimaFalla = t
	estadoSrvMu.Unlock()
	if t != "" {
		anotar("servidor: %s", t)
	}
}

/* pregunta cómo está. «puerto ocupado por otro» se distingue de «apagado»: si el puerto está tomado, no se prende otro */
func mirarServidor() EstadoServidor {
	p := puertoServidor()
	e := EstadoServidor{Puerto: p}
	r, err := (&http.Client{Timeout: 2 * time.Second}).Get(fmt.Sprintf("http://127.0.0.1:%d/_matrix/client/versions", p))
	if err == nil {
		defer r.Body.Close()
		var j struct {
			Errcode  string   `json:"errcode"`
			Avance   float64  `json:"avance"`
			Versions []string `json:"versions"`
		}
		_ = json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&j)
		switch {
		case r.StatusCode == 200 && len(j.Versions) > 0:
			e.Estado = "listo"
		case j.Errcode == "ALO_ENCENDIENDO":
			e.Estado, e.Avance = "encendiendo", j.Avance
		default:
			e.Estado, e.Falla = "falla", fmt.Sprintf("Otro programa está usando el puerto %d, que necesita el servidor de Aló!.", p)
		}
		return e
	}
	if c, err := net.DialTimeout("tcp", "127.0.0.1:"+strconv.Itoa(p), time.Second); err == nil {
		c.Close()
		e.Estado = "encendiendo" // está, pero muy ocupado para contestar a tiempo
		return e
	}
	estadoSrvMu.Lock()
	defer estadoSrvMu.Unlock()
	switch {
	case bajandoSrv:
		e.Estado = "bajando"
	case !esPCServidor():
		e.Estado = "no-hay"
	case ultimaFalla != "":
		e.Estado, e.Falla = "falla", ultimaFalla
	case time.Since(encendidoEn) < 20*time.Second:
		e.Estado = "encendiendo"
	default:
		e.Estado = "apagado"
	}
	return e
}

func servidorVivo() bool { e := mirarServidor().Estado; return e == "listo" || e == "encendiendo" }

/* ---------- encenderlo ---------- */

func encenderServidor() bool {
	servidorMu.Lock()
	defer servidorMu.Unlock()
	if servidorVivo() {
		return true
	}
	r := rutaServidor()
	if r == "" {
		if !esPCServidor() || !bajarServidor() {
			return false
		}
		r = rutaServidorRescate()
	}
	ruta := filepath.Join(os.Getenv("LOCALAPPDATA"), "Alo", "servidor.log")
	if fi, err := os.Stat(ruta); err == nil && fi.Size() > 5<<20 {
		_ = os.Remove(ruta + ".1")
		_ = os.Rename(ruta, ruta+".1") // el registro no crece para siempre
	}
	f, _ := os.OpenFile(ruta, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	cmd := exec.Command(r, "-sin-pausa")
	cmd.Dir = filepath.Dir(r)
	if f != nil {
		cmd.Stdout, cmd.Stderr = f, f
	}
	/* CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP: sin ventana y aparte de Aló! (si cierras Aló!, sigue) */
	cmd.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000 | 0x00000200}
	err := cmd.Start()
	if f != nil {
		f.Close() // el servidor ya tiene la suya
	}
	if err != nil {
		ponerFalla("Windows no dejó abrir el servidor: " + err.Error())
		return false
	}
	estadoSrvMu.Lock()
	encendidoEn, ultimaFalla = time.Now(), ""
	estadoSrvMu.Unlock()
	anotar("servidor encendido (escondido), pid %d, desde %s", cmd.Process.Pid, r)
	go func() {
		ini := time.Now()
		err := cmd.Wait()
		var e *exec.ExitError
		if err == nil || time.Since(ini) > 2*time.Minute || (errors.As(err, &e) && e.ExitCode() == 3) {
			anotar("el proceso del servidor terminó (%v): si le pasó la posta a uno más nuevo, es normal", err)
			return
		}
		estadoSrvMu.Lock()
		caidasSeguida++
		n := caidasSeguida
		estadoSrvMu.Unlock()
		ponerFalla("El servidor se cerró al partir (" + err.Error() + "): " + ultimaLinea(ruta))
		if n == 2 { // dos veces seguidas: puede estar dañado; se baja uno limpio
			_ = bajarServidor()
		}
	}()
	return true
}

func ultimaLinea(ruta string) string {
	b, err := os.ReadFile(ruta)
	if err != nil {
		return ""
	}
	l := strings.Split(strings.TrimSpace(string(b)), "\n")
	t := strings.TrimSpace(l[len(l)-1])
	if len(t) > 300 {
		t = t[:300]
	}
	return t
}

/* de rescate: el servidor de la última versión, revisado con su huella (sin permisos de administrador) */
func bajarServidor() bool {
	estadoSrvMu.Lock()
	bajandoSrv = true
	estadoSrvMu.Unlock()
	defer func() { estadoSrvMu.Lock(); bajandoSrv = false; estadoSrvMu.Unlock() }()
	ctx, cancelar := context.WithTimeout(context.Background(), 20*time.Minute)
	defer cancelar()
	f, err := comun.LeerFicha(ctx)
	if err != nil {
		ponerFalla("Falta el programa del servidor y no se pudo bajar (¿hay internet?): " + err.Error())
		return false
	}
	a, dest := f.Servidor.Mia(), rutaServidorRescate()
	if a == nil {
		ponerFalla("Falta el programa del servidor: instala Aló! de nuevo.")
		return false
	}
	_ = os.MkdirAll(filepath.Dir(dest), 0o755)
	if err := comun.Bajar(ctx, a, dest+".nuevo"); err != nil {
		ponerFalla("No se pudo bajar el servidor: " + err.Error())
		return false
	}
	_ = os.Remove(dest + ".viejo")
	_ = os.Rename(dest, dest+".viejo")
	if err := os.Rename(dest+".nuevo", dest); err != nil {
		ponerFalla("No se pudo guardar el servidor: " + err.Error())
		return false
	}
	anotar("servidor %s bajado de rescate", f.Servidor.Version)
	ponerFalla("")
	return true
}

/* cada 10 s: ¿el servidor está? si no, se prende. Si lleva 3 minutos sin contestar con el puerto tomado, se reinicia */
func vigilarServidor() {
	mudo := time.Time{}
	for {
		e := mirarServidor()
		switch {
		case e.Estado == "listo":
			mudo = time.Time{}
			estadoSrvMu.Lock()
			caidasSeguida, ultimaFalla = 0, ""
			estadoSrvMu.Unlock()
		case e.Estado == "encendiendo" && e.Avance == 0:
			if mudo.IsZero() {
				mudo = time.Now()
			} else if time.Since(mudo) > 3*time.Minute {
				anotar("el servidor lleva 3 minutos sin contestar: se reinicia")
				mudo = time.Time{}
				matarServidor()
				encenderServidor()
			}
		case e.Estado == "apagado", e.Estado == "falla" && !strings.HasPrefix(e.Falla, "Otro programa"):
			if esPCServidor() {
				encenderServidor()
			}
		}
		time.Sleep(10 * time.Second)
	}
}

func matarServidor() {
	k := exec.Command("taskkill", "/f", "/im", "AloServidor.exe")
	k.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	_ = k.Run()
	time.Sleep(1500 * time.Millisecond)
}

/* ---------- entrar sin contraseña desde este PC, y poner una nueva ---------- */

/* le habla al servidor con la clave de administración (config.json: solo la leen los programas de este PC) */
func pedirAdmin(ruta string, cuerpo any) map[string]any {
	c, _ := leerConfigServidor()
	b, _ := json.Marshal(cuerpo)
	req, _ := http.NewRequest("POST", fmt.Sprintf("http://127.0.0.1:%d%s", c.Puerto, ruta), bytes.NewReader(b))
	req.Header.Set("X-Alo-Admin", c.Admin)
	req.Header.Set("Content-Type", "application/json")
	r, err := (&http.Client{Timeout: 4 * time.Second}).Do(req)
	if err != nil {
		return map[string]any{"error": "El servidor de este PC no contesta todavía."}
	}
	defer r.Body.Close()
	j := map[string]any{}
	_ = json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&j)
	if r.StatusCode != 200 && j["error"] == nil {
		j["error"] = "error " + strconv.Itoa(r.StatusCode)
	}
	return j
}

/* ---------- que el celu pueda llegar: el Firewall de Windows ----------
   Windows marca casi todos los WiFi como «red pública», y el instalador solo abría las privadas: el celu no llegaba
   nunca. Esta regla deja entrar solo a los equipos del mismo WiFi (remoteip=localsubnet), en cualquier tipo de red. */

const reglaCelu = "Alo en el WiFi de la casa"

func celuPuede() bool {
	k := exec.Command("netsh", "advfirewall", "firewall", "show", "rule", "name="+reglaCelu)
	k.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	return k.Run() == nil // sin la regla, netsh termina con error (no depende del idioma)
}

func dejarCelu() bool {
	if celuPuede() {
		return true
	}
	verbo, _ := windows.UTF16PtrFromString("runas") // Windows pregunta una vez si lo permites
	prog, _ := windows.UTF16PtrFromString("netsh.exe")
	args, _ := windows.UTF16PtrFromString(fmt.Sprintf(`advfirewall firewall add rule name="%s" dir=in action=allow protocol=TCP localport=%d profile=any remoteip=localsubnet`, reglaCelu, puertoServidor()))
	if err := windows.ShellExecute(0, verbo, prog, args, nil, windows.SW_HIDE); err != nil {
		anotar("no se pudo abrir el Firewall para el celu: %v", err)
		return false
	}
	for i := 0; i < 20; i++ {
		time.Sleep(500 * time.Millisecond)
		if celuPuede() {
			anotar("Firewall: el celu ya puede entrar por el WiFi")
			return true
		}
	}
	return false
}
