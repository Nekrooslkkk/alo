//go:build windows

// Aló! para Windows — la app de escritorio: una ventana propia (WebView2, el motor de Edge que ya trae Windows 10 y 11)
// con la misma app de siempre adentro. Sin navegador, sin barra de direcciones, con su ícono y su lugar en la barra de tareas.
//   - Los archivos de la app van dentro del .exe y se sirven en http://127.0.0.1:47120 (siempre el mismo puerto: así
//     lo que guardas (tu cuenta, tus preferencias) sigue ahí la próxima vez).
//   - Los datos de la ventana viven en %LOCALAPPDATA%\Alo\WebView2.
//   - Si abres Aló! dos veces, la segunda vez trae al frente la ventana que ya estaba abierta.
//   - Si AloServidor.exe está al lado (el instalador lo pone si eliges "Servidor de Aló!"), la app parte apuntando a
//     http://localhost:8008 y el login ofrece encenderlo con un clic.
//   - Se actualiza sola: cada tanto lee descargas/version.json y, si hay una app más nueva, la baja (revisando su
//     huella) a %LOCALAPPDATA%\Alo\app y avisa "toca para recargar". Si cambió la ventana misma, ofrece el instalador.
package main

import (
	"context"
	"embed"
	"encoding/json"
	"fmt"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"

	"alo/comun"

	webview2 "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
)

//go:embed all:web
var webFS embed.FS

var VERSION = "0.7.5"

const puertoFijo = "47120"

var (
	ventana   webview2.WebView
	avisoW    webview2.WebView // el globito de avisos (otra ventanita con la misma app web)
	ventanaMu sync.Mutex
	user32    = windows.NewLazySystemDLL("user32.dll")
	pFlash    = user32.NewProc("FlashWindowEx")
	pMostrar  = user32.NewProc("ShowWindow")
	pFrente   = user32.NewProc("SetForegroundWindow")
)

func carpetaExe() string {
	if e, err := os.Executable(); err == nil {
		return filepath.Dir(e)
	}
	return "."
}

func rutaServidor() string {
	r := filepath.Join(carpetaExe(), "AloServidor.exe")
	if _, err := os.Stat(r); err == nil {
		return r
	}
	return ""
}

func aviso(texto string) {
	t, _ := windows.UTF16PtrFromString(texto)
	c, _ := windows.UTF16PtrFromString("Aló!")
	windows.MessageBox(0, t, c, windows.MB_OK|windows.MB_ICONINFORMATION)
}

func abrirFuera(url string) {
	if !strings.HasPrefix(url, "http://") && !strings.HasPrefix(url, "https://") {
		return
	}
	verbo, _ := windows.UTF16PtrFromString("open")
	u, _ := windows.UTF16PtrFromString(url)
	windows.ShellExecute(0, verbo, u, nil, nil, windows.SW_SHOWNORMAL)
}

/* el botón de la barra de tareas parpadea cuando llega un mensaje y la ventana no está al frente */
func parpadear() {
	ventanaMu.Lock()
	w := ventana
	ventanaMu.Unlock()
	if w == nil {
		return
	}
	hwnd := uintptr(w.Window())
	w.Dispatch(func() {
		type flashInfo struct { // FLASHWINFO
			Tam       uint32
			Hwnd      uintptr
			Banderas  uint32
			Veces     uint32
			Intervalo uint32
		}
		fi := flashInfo{Hwnd: hwnd, Banderas: 0x2 | 0xC, Veces: 0, Intervalo: 0} // FLASHW_TRAY | FLASHW_TIMERNOFG
		fi.Tam = uint32(unsafe.Sizeof(fi))
		pFlash.Call(uintptr(unsafe.Pointer(&fi)))
	})
}

func traerAlFrente() {
	ventanaMu.Lock()
	w := ventana
	ventanaMu.Unlock()
	if w == nil {
		return
	}
	hwnd := uintptr(w.Window())
	w.Dispatch(func() {
		if v, _, _ := pIsWindowVisible.Call(hwnd); v == 0 {
			pMostrar.Call(hwnd, swShow) // estaba en la bandeja
		}
		if i, _, _ := pIsIconic.Call(hwnd); i != 0 {
			pMostrar.Call(hwnd, swRestore)
		}
		pFrente.Call(hwnd)
	})
}

/*
---------- el Servidor de Aló! siempre encendido ----------

	Aló! lo prende escondido (sin la ventana negra) y lo vigila: si se cae o alguien lo cierra, lo vuelve a prender.
	Corre aparte: aunque cierres Aló!, el servidor sigue (tus amigos y los puentes no se cortan).
*/
var servidorMu sync.Mutex

func puertoServidor() int {
	if d, err := os.UserConfigDir(); err == nil {
		if b, err := os.ReadFile(filepath.Join(d, "Alo", "servidor", "config.json")); err == nil {
			var c struct {
				Puerto int `json:"puerto"`
			}
			if json.Unmarshal(b, &c) == nil && c.Puerto > 0 {
				return c.Puerto
			}
		}
	}
	return 8008
}

func servidorVivo() bool {
	c := http.Client{Timeout: 2 * time.Second}
	r, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/_matrix/client/versions", puertoServidor()))
	if err != nil {
		return false
	}
	defer r.Body.Close()
	return r.StatusCode == 200
}

func encenderServidor() bool {
	r := rutaServidor()
	if r == "" {
		return false
	}
	servidorMu.Lock()
	defer servidorMu.Unlock()
	if servidorVivo() {
		return true
	}
	ruta := filepath.Join(os.Getenv("LOCALAPPDATA"), "Alo", "servidor.log")
	if fi, err := os.Stat(ruta); err == nil && fi.Size() > 5<<20 {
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
	if err := cmd.Start(); err != nil {
		anotar("no se pudo encender el servidor: %v", err)
		return false
	}
	anotar("servidor encendido (escondido), pid %d", cmd.Process.Pid)
	go func() { _ = cmd.Wait(); anotar("el servidor se cerró") }()
	return true
}

/* cada 20 s: ¿el servidor responde? si no, se prende (si este PC lo tiene) */
func vigilarServidor() {
	if rutaServidor() == "" {
		return
	}
	for {
		if !servidorVivo() {
			encenderServidor()
		}
		time.Sleep(20 * time.Second)
	}
}

/* para «Reportar un error»: lo último de ventana.log y servidor.log (así nadie tiene que ir a buscarlos a LOCALAPPDATA) */
func registrosDeWindows() string {
	dir := filepath.Join(os.Getenv("LOCALAPPDATA"), "Alo")
	out := []string{"Aló! para Windows " + VERSION}
	for _, n := range []string{"ventana.log", "servidor.log"} {
		b, err := os.ReadFile(filepath.Join(dir, n))
		if err != nil || len(b) == 0 {
			continue
		}
		if len(b) > 2500 {
			b = b[len(b)-2500:]
			if i := strings.IndexByte(string(b), '\n'); i >= 0 {
				b = b[i+1:]
			}
		}
		out = append(out, "["+n+"]\n"+strings.TrimSpace(string(b)))
	}
	return strings.Join(out, "\n\n")
}

/* un registro chico de lo que hace la ventana (%LOCALAPPDATA%\Alo\ventana.log), para saber qué pasó si algo falla */
func anotar(formato string, a ...any) {
	ruta := filepath.Join(os.Getenv("LOCALAPPDATA"), "Alo", "ventana.log")
	if fi, err := os.Stat(ruta); err == nil && fi.Size() > 1<<20 {
		_ = os.Remove(ruta)
	}
	f, err := os.OpenFile(ruta, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		return
	}
	defer f.Close()
	fmt.Fprintf(f, "%s %s\n", time.Now().Format("2006-01-02 15:04:05"), fmt.Sprintf(formato, a...))
}

/* el código de invitación del servidor de ESTE PC (lo guarda en %APPDATA%\Alo\servidor\config.json) */
func invitacionLocal() string {
	if rutaServidor() == "" {
		return ""
	}
	d, err := os.UserConfigDir()
	if err != nil {
		return ""
	}
	b, err := os.ReadFile(filepath.Join(d, "Alo", "servidor", "config.json"))
	if err != nil {
		return ""
	}
	var c struct {
		Invitacion string `json:"invitacion"`
	}
	if json.Unmarshal(b, &c) != nil {
		return ""
	}
	return c.Invitacion
}

/* la app web que se muestra: la de adentro del .exe, o una más nueva que se bajó */
type webActual struct {
	version string
	h       http.Handler
}

var web atomic.Value

func carpetaApp() string { return filepath.Join(os.Getenv("LOCALAPPDATA"), "Alo", "app") }

func versionWeb() string { return web.Load().(webActual).version }

/*
cada 6 horas (o al tiro con "Buscar actualizaciones ahora"): ¿hay una app más nueva? se baja y se avisa;

	si la ventana misma quedó vieja, se ofrece el instalador
*/
var revisarYa = make(chan struct{}, 1)

func actualizarSolo() {
	select {
	case <-time.After(15 * time.Second):
	case <-revisarYa:
	}
	for {
		ctx, cancelar := context.WithTimeout(context.Background(), 20*time.Minute)
		if f, err := comun.LeerFicha(ctx); err == nil {
			/* el .exe mismo: se baja a %LOCALAPPDATA%\Alo\bin (sin permisos de administrador) y se estrena al reabrir */
			if a := f.Escritorio.Mia(); a != nil && comun.Mayor(f.Escritorio.Version, VERSION) && comun.Mayor(f.Escritorio.Version, exeBajado()) {
				if bajarExe(ctx, a, f.Escritorio.Version) == nil {
					evaluar(fmt.Sprintf("window.AloExeNuevo&&window.AloExeNuevo(%q)", f.Escritorio.Version))
				}
			}
			if f.App != nil && comun.Mayor(f.App.Version, versionWeb()) {
				if f.App.NativoMinimo == "" || !comun.Mayor(f.App.NativoMinimo, VERSION) {
					if dir, err := comun.InstalarApp(ctx, carpetaApp(), f.App); err == nil {
						web.Store(webActual{f.App.Version, http.FileServer(http.Dir(dir))})
						evaluar(fmt.Sprintf("window.AloActualizada&&window.AloActualizada(%q)", f.App.Version))
					}
				} else if f.Windows != nil {
					evaluar(fmt.Sprintf("window.AloHayInstalador&&window.AloHayInstalador(%q,%q)", f.Windows.Direccion(), f.Version))
				}
			}
		}
		cancelar()
		select {
		case <-time.After(6 * time.Hour):
		case <-revisarYa:
		}
	}
}

/* ---------- Aló!.exe se actualiza solo (como el servidor) ---------- */
func rutaExeBajado() string { return filepath.Join(os.Getenv("LOCALAPPDATA"), "Alo", "bin", "Alo.exe") }

/* la versión del .exe ya bajado ("" si no hay) */
func exeBajado() string {
	b, err := os.ReadFile(rutaExeBajado() + ".version")
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(b))
}

func bajarExe(ctx context.Context, a *comun.Archivo, version string) error {
	dest := rutaExeBajado()
	if err := os.MkdirAll(filepath.Dir(dest), 0o755); err != nil {
		return err
	}
	if err := comun.Bajar(ctx, a, dest+".nuevo"); err != nil {
		return err
	}
	os.Remove(dest + ".viejo")
	_ = os.Rename(dest, dest+".viejo") // si el bajado está abierto, Windows deja renombrarlo pero no borrarlo
	if err := os.Rename(dest+".nuevo", dest); err != nil {
		return err
	}
	_ = os.Remove(dest + ".malo")
	return os.WriteFile(dest+".version", []byte(version), 0o644)
}

/*
al partir: si en %LOCALAPPDATA%\Alo\bin hay un Aló! más nuevo que este, se abre ese y este se va.

	Si el nuevo se cae al partir, se aparta (.malo) y sigue este: nunca te quedas sin Aló!.
*/
func lanzarMasNuevo() bool {
	if os.Getenv("ALO_LANZADO") == "1" {
		return false
	}
	ruta := rutaExeBajado()
	v := exeBajado()
	if v == "" || !comun.Mayor(v, VERSION) {
		return false
	}
	if yo, err := os.Executable(); err == nil {
		if a, _ := filepath.Abs(yo); strings.EqualFold(a, ruta) {
			return false
		}
	}
	cmd := exec.Command(ruta, os.Args[1:]...)
	cmd.Env = append(os.Environ(), "ALO_LANZADO=1")
	if err := cmd.Start(); err != nil {
		apartarMalo(ruta)
		return false
	}
	fin := make(chan error, 1)
	go func() { fin <- cmd.Wait() }()
	select {
	case err := <-fin:
		if err != nil { // se cayó al partir: se aparta y sigue este
			apartarMalo(ruta)
			return false
		}
		return true
	case <-time.After(12 * time.Second):
		return true // ya está andando: este se va
	}
}

func apartarMalo(ruta string) {
	_ = os.Rename(ruta, ruta+".malo")
	_ = os.Remove(ruta + ".version")
}

func evaluar(js string) {
	ventanaMu.Lock()
	w := ventana
	ventanaMu.Unlock()
	if w != nil {
		w.Dispatch(func() { w.Eval(js) })
	}
}

func configJS() string {
	c := config()
	cfg := map[string]any{"nativo": "windows", "version": VERSION, "versionApp": versionWeb(),
		"ventana": map[string]any{"marco": c.Marco, "bandeja": c.Bandeja, "avisos": c.Avisos, "inicio": c.Inicio}}
	if marcoPropio {
		cfg["marco"] = "propio" // la app dibuja la barra con los botones de Aló! (sin la barra de Windows)
	}
	if rutaServidor() != "" {
		cfg["servidor"] = "http://localhost:8008"
		cfg["servidorLocal"] = true
	}
	/* %APPDATA%\Alo\config.json puede fijar otro servidor por defecto: {"servidor": "http://192.168.1.5:8008"} */
	if d, err := os.UserConfigDir(); err == nil {
		if b, err := os.ReadFile(filepath.Join(d, "Alo", "config.json")); err == nil {
			var extra map[string]any
			if json.Unmarshal(b, &extra) == nil {
				if s, ok := extra["servidor"].(string); ok && s != "" {
					cfg["servidor"] = s
				}
			}
		}
	}
	b, _ := json.Marshal(cfg)
	return fmt.Sprintf(`"use strict";window.ALO_CONFIG=Object.assign(window.ALO_CONFIG||{},%s);`, b)
}

func main() {
	runtime.LockOSThread()
	datos := filepath.Join(os.Getenv("LOCALAPPDATA"), "Alo")
	_ = os.MkdirAll(datos, 0o755)
	if lanzarMasNuevo() {
		return
	}
	leerConfigVentana()
	/* el servidor parte primero (escondido), así la app no abre con «sin conexión» */
	go vigilarServidor()
	for _, a := range os.Args[1:] {
		if a == "--bandeja" {
			arrancarOcu = true // se abrió con Windows: parte en la bandeja, sin ventana
		}
	}

	ln, err := net.Listen("tcp", "127.0.0.1:"+puertoFijo)
	/* "Reiniciar Aló!": el Aló! de antes todavía está soltando el puerto */
	for i := 0; err != nil && i < 30 && len(os.Args) > 1 && os.Args[1] == "--reinicio"; i++ {
		time.Sleep(200 * time.Millisecond)
		ln, err = net.Listen("tcp", "127.0.0.1:"+puertoFijo)
	}
	if err != nil {
		/* ¿ya hay un Aló! abierto? entonces se trae al frente ese y listo */
		if r, err2 := http.Get("http://127.0.0.1:" + puertoFijo + "/_alo/traer"); err2 == nil {
			r.Body.Close()
			if r.StatusCode == 200 {
				return
			}
		}
		if ln, err = net.Listen("tcp", "127.0.0.1:0"); err != nil {
			aviso("Aló! no pudo abrirse: " + err.Error())
			return
		}
	}

	sub, _ := fs.Sub(webFS, "web")
	web.Store(webActual{VERSION, http.FileServer(http.FS(sub))})
	if v, dir := comun.AppInstalada(carpetaApp()); v != "" && comun.Mayor(v, VERSION) {
		web.Store(webActual{v, http.FileServer(http.Dir(dir))})
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/alo-config.js", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		fmt.Fprint(w, configJS())
	})
	/* el login de esta ventana pone solo el código de invitación cuando creas tu cuenta en este mismo PC.
	   Va como JSON sin CORS (otras páginas no lo pueden leer) y solo si el pedido es para 127.0.0.1 o localhost. */
	mux.HandleFunc("/_alo/invitacion-local", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		host := r.Host
		if h, _, err := net.SplitHostPort(r.Host); err == nil {
			host = h
		}
		if (host != "127.0.0.1" && host != "localhost") || r.Header.Get("Sec-Fetch-Site") == "cross-site" {
			w.WriteHeader(http.StatusForbidden)
			fmt.Fprint(w, "{}")
			return
		}
		b, _ := json.Marshal(map[string]string{"codigo": invitacionLocal()})
		w.Write(b)
	})
	mux.HandleFunc("/_alo/traer", func(w http.ResponseWriter, r *http.Request) {
		traerAlFrente()
		fmt.Fprint(w, "ok")
	})
	mux.Handle("/", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		web.Load().(webActual).h.ServeHTTP(w, r)
	}))
	go http.Serve(ln, mux)

	/* la barra de Aló! (o la de Windows, si así lo eligió): el gancho le pone nuestro procedimiento a la ventana al nacer */
	marcoPropio = config().Marco == "propio"
	esperarVentana("principal")
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		AutoFocus:     true,
		DataPath:      filepath.Join(datos, "WebView2"),
		WindowOptions: webview2.WindowOptions{Title: "Aló!", Width: 1280, Height: 800, IconId: 1, Center: true},
	})
	soltarGancho()
	if w == nil {
		aviso("Aló! necesita el componente «Microsoft Edge WebView2», que viene con Windows 10 y 11.\n\n" +
			"Parece que en este PC falta. Ahora se abrirá la página de Microsoft para instalarlo; después abre Aló! de nuevo.")
		abrirFuera("https://go.microsoft.com/fwlink/p/?LinkId=2124703")
		return
	}
	defer w.Destroy()
	ventanaMu.Lock()
	ventana = w
	ventanaMu.Unlock()
	hwnd := uintptr(w.Window())
	prepararPrincipal(hwnd)
	escondidaAlNacer = false // de aquí en adelante se muestra cuando la abran (desde la bandeja)
	w.SetSize(880, 560, webview2.HintMin)
	_ = w.Bind("aloAbrirFuera", func(url string) { abrirFuera(url) })
	_ = w.Bind("aloParpadear", func() { parpadear() })
	_ = w.Bind("aloEncenderServidor", func() bool { return encenderServidor() })
	_ = w.Bind("aloRegistros", func() string { return registrosDeWindows() })
	_ = w.Bind("aloVentana", func(a string) string { return accionVentana(a) })
	_ = w.Bind("aloTemblar", func() { temblarVentana() })
	_ = w.Bind("aloAviso", func(datos string) { mostrarAviso(datos) })
	_ = w.Bind("aloRevisarActualizacion", func() {
		select {
		case revisarYa <- struct{}{}:
		default:
		}
	})
	_ = w.Bind("aloConfigVentana", func(datos string) string { return cambiarConfigVentana(datos) })
	_ = w.Bind("aloReiniciar", func() { reiniciarAlo() })
	_ = w.Bind("aloSalir", func() { salirDelTodo() })
	prepararInstagram(datos)
	_ = w.Bind("aloLlamadaInstagram", func(datos string) string { return llamadaInstagram(datos) })
	base := "http://" + ln.Addr().String()
	w.Navigate(base + "/index.html")
	listaVentana = true
	/* el globito de avisos: otra ventanita (nace escondida, fuera de la pantalla y sin botón en la barra de tareas) */
	if config().Avisos {
		crearAviso(datos, base)
	}
	precargarInstagram()
	go actualizarSolo()
	migrarInicioServidor()
	w.Run()
}

func crearAviso(datos, base string) {
	defer func() {
		if r := recover(); r != nil { // si el globito falla, Aló! sigue igual (sin globito afuera)
			avisoW, hwndAviso = nil, 0
		}
	}()
	esperarVentana("aviso")
	a := webview2.NewWithOptions(webview2.WebViewOptions{
		DataPath:      filepath.Join(datos, "WebView2"),
		WindowOptions: webview2.WindowOptions{Title: "Aló! · avisos", Width: 330, Height: 126, IconId: 1},
	})
	soltarGancho()
	if a == nil {
		anotar("globito: no se pudo crear la ventanita (WebView2)")
		return
	}
	if procOriginalAviso == 0 {
		anotar("globito: el gancho no alcanzó la ventanita; se desactiva")
		/* sin nuestro procedimiento, cerrar el globito cerraría Aló!: mejor sin globito */
		pDestroyWindow.Call(uintptr(a.Window()))
		return
	}
	prepararAviso(uintptr(a.Window()))
	_ = a.Bind("aloAvisoListo", func() {
		avisoListo = true
		if avisoPendiente != "" {
			d := avisoPendiente
			avisoPendiente = ""
			mostrarAviso(d)
		}
	})
	_ = a.Bind("aloAvisoOcultar", func() { ocultarAviso() })
	_ = a.Bind("aloAvisoAbrir", func(chat string) {
		ocultarAviso()
		traerAlFrente()
		b, _ := json.Marshal(chat)
		if w := ventanaActual(); w != nil {
			w.Eval("window.aloAbrirChat&&aloAbrirChat(" + string(b) + ")")
		}
	})
	avisoW = a
	a.Navigate(base + "/aviso.html")
	anotar("globito listo")
}

/* Opciones ▸ Ventana de Aló!: lo que se puede cambiar al tiro se cambia; la barra, al reabrir */
func cambiarConfigVentana(datos string) string {
	var n ConfigVentana
	if datos != "" && json.Unmarshal([]byte(datos), &n) == nil {
		cfgVentanaMu.Lock()
		antes := cfgVentana
		if n.Marco != "windows" {
			n.Marco = "propio"
		}
		n.Avisado = antes.Avisado
		cfgVentana = n
		cfgVentanaMu.Unlock()
		guardarConfigVentana()
		if n.Inicio != antes.Inicio {
			_ = ponerInicio(n.Inicio)
		}
		if n.Bandeja && !iconoBandeja {
			ponerBandeja(hwndPrincipal)
		} else if !n.Bandeja && !arrancarOcu {
			quitarBandeja()
		}
		if !n.Avisos {
			ocultarAviso()
		}
	}
	c := config()
	b, _ := json.Marshal(map[string]any{"marco": c.Marco, "bandeja": c.Bandeja, "avisos": c.Avisos, "inicio": c.Inicio,
		"marcoActivo": marcoPropio, "hayAviso": avisoW != nil, "hayBandeja": iconoBandeja})
	return string(b)
}

/* reabrir Aló! (para estrenar la barra elegida): se abre uno nuevo que espera el puerto y este se va */
func reiniciarAlo() {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	if v := exeBajado(); v != "" && comun.Mayor(v, VERSION) {
		exe = rutaExeBajado()
	}
	cmd := exec.Command(exe, "--reinicio")
	cmd.Env = append(os.Environ(), "ALO_LANZADO=1")
	if cmd.Start() == nil {
		salirDelTodo()
	}
}
