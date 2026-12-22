//go:build windows

// Aló! para Windows · marco.go — la ventana con la barra de Aló! (botones estilo Vista, no los de Windows 11), el
// globito de avisos estilo MSN (abajo a la derecha, afuera de la app) y el ícono en la bandeja.
//
// Cómo se hace sin cambiar la librería de la ventana (go-webview2):
//   - Un "gancho" (SetWindowsHookEx WH_CBT) ve nacer cada ventana y le pone nuestro procedimiento ANTES de que se
//     muestre: así no parpadea la barra de Windows al abrir, y el globito nace fuera de la pantalla y sin botón en la
//     barra de tareas.
//   - WM_NCCALCSIZE devuelve 0: toda la ventana es "cliente" (la dibuja la app). Se dejan los estilos normales de una
//     ventana (WS_OVERLAPPEDWINDOW): así siguen funcionando Aero Snap, Win+flechas, la animación de minimizar y el
//     menú del sistema (Alt+Espacio).
//   - La app pide arrastrar o cambiar el tamaño con aloVentana("arrastrar" / "redim:N"): se suelta el mouse y se le
//     dice a Windows "están apretando la barra/el borde" (WM_NCLBUTTONDOWN), y Windows hace el resto.
//   - Si algo falla, la ventana queda con la barra normal de Windows (nunca sin poder moverla o cerrarla).
package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"
)

const (
	wmDestroy        = 0x0002
	wmSize           = 0x0005
	wmClose          = 0x0010
	wmNull           = 0x0000
	wmMouseActivate  = 0x0021
	wmNcCalcSize     = 0x0083
	wmNcActivate     = 0x0086
	wmNcLButtonDown  = 0x00A1
	wmWindowPosChang = 0x0046
	wmSysCommand     = 0x0112
	wmLButtonUp      = 0x0202
	wmLButtonDblClk  = 0x0203
	wmRButtonUp      = 0x0205
	wmContextMenu    = 0x007B
	wmBandeja        = 0x8001 // WM_APP+1 (el WM_APP a secas lo usa go-webview2 para Dispatch)
	htCaption        = 2
	swHide           = 0
	swShowNormal     = 1
	swMinimize       = 6
	swMaximize       = 3
	swShow           = 5
	swRestore        = 9
	swShowNoActivate = 4
	sizeMaximized    = 2
	gwlpWndProc      = -4
	gwlStyle         = -16
	gwlExStyle       = -20
	wsPopup          = 0x80000000
	wsClipChildren   = 0x02000000
	wsExToolWindow   = 0x00000080
	wsExTopmost      = 0x00000008
	wsExNoActivate   = 0x08000000
	swpNoSize        = 0x0001
	swpNoMove        = 0x0002
	swpNoZOrder      = 0x0004
	swpNoActivate    = 0x0010
	swpFrameChanged  = 0x0020
	swpShowWindow    = 0x0040
	swpHideWindow    = 0x0080
	maNoActivate     = 3
	monitorNearest   = 2
	whCbt            = 5
	hcbtCreateWnd    = 3
	tpmReturnCmd     = 0x0100
	tpmRightButton   = 0x0002
	mfString         = 0x0000
	mfSeparator      = 0x0800
	mfChecked        = 0x0008
	mfPopup          = 0x0010
	nimAdd           = 0
	nimModify        = 1
	nimDelete        = 2
	nifMessage       = 0x01
	nifIcon          = 0x02
	nifTip           = 0x04
	nifInfo          = 0x10
	niifInfo         = 0x01
	hwndTopmost      = ^uintptr(0) // (HWND)-1
	spiGetWorkArea   = 0x0030
)

var (
	pSetWindowLongPtr   = user32.NewProc("SetWindowLongPtrW")
	pGetWindowLongPtr   = user32.NewProc("GetWindowLongPtrW")
	pCallWindowProc     = user32.NewProc("CallWindowProcW")
	pSetWindowPos       = user32.NewProc("SetWindowPos")
	pIsZoomed           = user32.NewProc("IsZoomed")
	pIsIconic           = user32.NewProc("IsIconic")
	pIsWindowVisible    = user32.NewProc("IsWindowVisible")
	pReleaseCapture     = user32.NewProc("ReleaseCapture")
	pPostMessage        = user32.NewProc("PostMessageW")
	pMonitorFromWindow  = user32.NewProc("MonitorFromWindow")
	pGetMonitorInfo     = user32.NewProc("GetMonitorInfoW")
	pSetWindowsHookEx   = user32.NewProc("SetWindowsHookExW")
	pUnhookWindowsHook  = user32.NewProc("UnhookWindowsHookEx")
	pCallNextHookEx     = user32.NewProc("CallNextHookEx")
	pGetDpiForWindow    = user32.NewProc("GetDpiForWindow")
	pGetCursorPos       = user32.NewProc("GetCursorPos")
	pCreatePopupMenu    = user32.NewProc("CreatePopupMenu")
	pAppendMenu         = user32.NewProc("AppendMenuW")
	pTrackPopupMenu     = user32.NewProc("TrackPopupMenu")
	pDestroyMenu        = user32.NewProc("DestroyMenu")
	pGetSystemMenu      = user32.NewProc("GetSystemMenu")
	pLoadImage          = user32.NewProc("LoadImageW")
	pGetSystemMetrics   = user32.NewProc("GetSystemMetrics")
	pRegisterWindowMsg  = user32.NewProc("RegisterWindowMessageW")
	pGetWindowRect      = user32.NewProc("GetWindowRect")
	pDestroyWindow      = user32.NewProc("DestroyWindow")
	kernel32            = windows.NewLazySystemDLL("kernel32.dll")
	pGetCurrentThreadId = kernel32.NewProc("GetCurrentThreadId")
	pGetModuleHandle    = kernel32.NewProc("GetModuleHandleW")
	dwmapi              = windows.NewLazySystemDLL("dwmapi.dll")
	pDwmExtendFrame     = dwmapi.NewProc("DwmExtendFrameIntoClientArea")
	pDwmSetAttribute    = dwmapi.NewProc("DwmSetWindowAttribute")
	shell32             = windows.NewLazySystemDLL("shell32.dll")
	pShellNotifyIcon    = shell32.NewProc("Shell_NotifyIconW")
)

type rect struct{ Left, Top, Right, Bottom int32 }
type punto struct{ X, Y int32 }

type monitorInfo struct {
	CbSize    uint32
	RcMonitor rect
	RcWork    rect
	DwFlags   uint32
}

type ncCalcSizeParams struct {
	Rgrc  [3]rect
	Lppos uintptr
}

type createStruct struct {
	LpCreateParams uintptr
	HInstance      uintptr
	HMenu          uintptr
	HwndParent     uintptr
	Cy, Cx, Y, X   int32
	Style          int32
	LpszName       uintptr
	LpszClass      uintptr
	DwExStyle      uint32
}

type windowPos struct {
	Hwnd, HwndInsertAfter uintptr
	X, Y, Cx, Cy          int32
	Flags                 uint32
}

type cbtCreateWnd struct {
	Lpcs            *createStruct
	HwndInsertAfter uintptr
}

type notifyIconData struct {
	CbSize           uint32
	HWnd             uintptr
	UID              uint32
	UFlags           uint32
	UCallbackMessage uint32
	HIcon            uintptr
	SzTip            [128]uint16
	DwState          uint32
	DwStateMask      uint32
	SzInfo           [256]uint16
	UVersion         uint32
	SzInfoTitle      [64]uint16
	DwInfoFlags      uint32
	GuidItem         windows.GUID
	HBalloonIcon     uintptr
}

/* ---------- lo que eligió la persona (Opciones ▸ Ventana de Aló!) ---------- */

type ConfigVentana struct {
	Marco   string `json:"marco"`   // "propio" (barra de Aló!) o "windows"
	Bandeja bool   `json:"bandeja"` // al cerrar, sigue en la bandeja (y sigue avisando)
	Avisos  bool   `json:"avisos"`  // globito afuera de la app
	Inicio  bool   `json:"inicio"`  // abrir al encender el PC (en la bandeja)
	Avisado bool   `json:"avisado"` // ya se explicó lo de la bandeja
	Duerme  bool   `json:"duerme"`  // dejar que el PC se suspenda aunque esté enchufado (0.8: no se deja, para que no se corte)
}

var (
	cfgVentana   = ConfigVentana{Marco: "propio", Bandeja: true, Avisos: true}
	cfgVentanaMu sync.Mutex
)

func rutaConfigVentana() string {
	return filepath.Join(os.Getenv("LOCALAPPDATA"), "Alo", "ventana.json")
}

func leerConfigVentana() {
	if b, err := os.ReadFile(rutaConfigVentana()); err == nil {
		cfgVentanaMu.Lock()
		_ = json.Unmarshal(b, &cfgVentana)
		if cfgVentana.Marco != "windows" {
			cfgVentana.Marco = "propio"
		}
		cfgVentanaMu.Unlock()
	}
}

func guardarConfigVentana() {
	cfgVentanaMu.Lock()
	b, _ := json.MarshalIndent(cfgVentana, "", "  ")
	cfgVentanaMu.Unlock()
	_ = os.WriteFile(rutaConfigVentana(), b, 0o644)
}

func config() ConfigVentana {
	cfgVentanaMu.Lock()
	defer cfgVentanaMu.Unlock()
	return cfgVentana
}

/* abrir Aló! al encender el PC: HKCU\...\Run (en la bandeja, sin ventana) */
func ponerInicio(on bool) error {
	k, _, err := registry.CreateKey(registry.CURRENT_USER, `Software\Microsoft\Windows\CurrentVersion\Run`, registry.SET_VALUE|registry.QUERY_VALUE)
	if err != nil {
		return err
	}
	defer k.Close()
	if !on {
		err = k.DeleteValue("Alo")
		if err == registry.ErrNotExist {
			err = nil
		}
		return err
	}
	exe, err := os.Executable()
	if err != nil {
		return err
	}
	/* mejor el Aló! instalado que la copia actualizada de bin (esa puede cambiar o apartarse) */
	if ki, err := registry.OpenKey(registry.LOCAL_MACHINE, `Software\Alo`, registry.QUERY_VALUE); err == nil {
		if r, _, err := ki.GetStringValue("Ruta"); err == nil {
			if _, err := os.Stat(filepath.Join(r, "Alo.exe")); err == nil {
				exe = filepath.Join(r, "Alo.exe")
			}
		}
		ki.Close()
	}
	return k.SetStringValue("Alo", `"`+exe+`" --bandeja`)
}

/*
hasta 0.7.2 el instalador encendía el servidor con Windows con un acceso directo a AloServidor.exe, y eso abría
una ventana negra. Ahora lo enciende Aló! (en la bandeja, sin ventana): se cambia solo una vez.
*/
func migrarInicioServidor() {
	lnk := filepath.Join(os.Getenv("APPDATA"), "Microsoft", "Windows", "Start Menu", "Programs", "Startup", "Servidor de Aló!.lnk")
	if _, err := os.Stat(lnk); err != nil {
		return
	}
	if err := os.Remove(lnk); err != nil {
		anotar("no se pudo quitar el acceso viejo del servidor al iniciar Windows: %v", err)
		return
	}
	cfgVentanaMu.Lock()
	cfgVentana.Inicio = true
	cfgVentanaMu.Unlock()
	guardarConfigVentana()
	err := ponerInicio(true)
	anotar("inicio con Windows: ahora parte Aló! en la bandeja (y enciende el servidor escondido) err=%v", err)
}

/* ---------- el gancho que ve nacer las ventanas ---------- */

var (
	gancho      uintptr
	esperando   string // "principal" o "aviso": la próxima ventana "webview" que nazca
	arrancarOcu bool   // se abrió con --bandeja: la ventana nace escondida
	ganchoCb    = windows.NewCallback(alNacer)
)

func esperarVentana(cual string) {
	esperando = cual
	tid, _, _ := pGetCurrentThreadId.Call()
	gancho, _, _ = pSetWindowsHookEx.Call(whCbt, ganchoCb, 0, tid)
}

func soltarGancho() {
	if gancho != 0 {
		pUnhookWindowsHook.Call(gancho)
		gancho = 0
	}
	esperando = ""
}

func claseDe(cs *createStruct) string {
	if cs == nil || cs.LpszClass < 0x10000 {
		return ""
	}
	return windows.UTF16PtrToString(comoPuntero[uint16](cs.LpszClass))
}

func alNacer(codigo, wp, lp uintptr) uintptr {
	if int32(codigo) == hcbtCreateWnd && esperando != "" {
		cw := comoPuntero[cbtCreateWnd](lp)
		if cw != nil && cw.Lpcs != nil && cw.Lpcs.HwndParent == 0 && claseDe(cw.Lpcs) == "webview" {
			cual := esperando
			esperando = ""
			switch cual {
			case "principal":
				subclasificar(wp, &procOriginal, procPrincipalCb)
				escondidaAlNacer = arrancarOcu // se abrió con Windows: no se muestra (queda en la bandeja)
			case "aviso":
				cw.Lpcs.X, cw.Lpcs.Y = -32000, -32000
				cw.Lpcs.DwExStyle |= wsExToolWindow | wsExTopmost | wsExNoActivate
				avisoMostrable = false // no se muestra hasta que llegue un aviso
				ex, _, _ := pGetWindowLongPtr.Call(wp, idx(gwlExStyle))
				pSetWindowLongPtr.Call(wp, idx(gwlExStyle), ex|wsExToolWindow|wsExTopmost|wsExNoActivate)
				subclasificar(wp, &procOriginalAviso, procAvisoCb)
			case "instagram": // 0.7.5: la ventana de llamadas de Instagram (cerrarla no cierra Aló!)
				subclasificar(wp, &procOriginalIG, procIGCb)
			}
		}
	}
	r, _, _ := pCallNextHookEx.Call(0, codigo, wp, lp)
	return r
}

/* lo que llega en un mensaje de Windows como número a veces es la dirección de algo que preparó Windows */
func comoPuntero[T any](p uintptr) *T { return *(**T)(unsafe.Pointer(&p)) }

/* índices negativos de GetWindowLongPtr: se pasan como uintptr con el signo bien puesto */
func idx(i int32) uintptr { return uintptr(int64(i)) }

func subclasificar(hwnd uintptr, original *uintptr, nuevo uintptr) {
	r, _, _ := pSetWindowLongPtr.Call(hwnd, idx(gwlpWndProc), nuevo)
	*original = r
}

/* ---------- la ventana principal ---------- */

var (
	procOriginal     uintptr
	procPrincipalCb  = windows.NewCallback(procPrincipal)
	hwndPrincipal    uintptr
	marcoPropio      bool // la barra la dibuja la app
	saliendo         bool // "Salir" de verdad (no esconder en la bandeja)
	ultimoMax        = -1
	principalMin     bool
	msgTaskbarCreado uintptr
	escondidaAlNacer bool
)

/* mientras no deba verse, se le quita el "mostrar" a cualquier movimiento de la ventana */
func noMostrar(lp uintptr) {
	p := comoPuntero[windowPos](lp)
	p.Flags &^= swpShowWindow
}

func procPrincipal(hwnd, msg, wp, lp uintptr) uintptr {
	switch msg {
	case wmWindowPosChang:
		if escondidaAlNacer {
			noMostrar(lp)
		}
	case wmNcCalcSize:
		if marcoPropio && wp != 0 {
			if z, _, _ := pIsZoomed.Call(hwnd); z != 0 {
				/* maximizada: Windows la agranda más allá de la pantalla (por el borde que ya no está): se ajusta al área útil */
				if mon, _, _ := pMonitorFromWindow.Call(hwnd, monitorNearest); mon != 0 {
					mi := monitorInfo{CbSize: uint32(unsafe.Sizeof(monitorInfo{}))}
					if ok, _, _ := pGetMonitorInfo.Call(mon, uintptr(unsafe.Pointer(&mi))); ok != 0 {
						p := comoPuntero[ncCalcSizeParams](lp)
						p.Rgrc[0] = mi.RcWork
					}
				}
			}
			return 0
		}
	case wmNcActivate:
		if marcoPropio {
			/* que Windows no pinte su barra al activarse o desactivarse la ventana */
			r, _, _ := pCallWindowProc.Call(procOriginal, hwnd, msg, wp, ^uintptr(0))
			return r
		}
	case wmSize:
		var r uintptr
		if wp == sizeMinimized { // sin achicar la página a cero: no se rehace todo el dibujo al minimizar y al volver
			r, _, _ = pDefWindowProc.Call(hwnd, msg, wp, lp)
		} else {
			r, _, _ = pCallWindowProc.Call(procOriginal, hwnd, msg, wp, lp)
		}
		max := 0
		if wp == sizeMaximized {
			max = 1
		}
		/* la página no se entera de que la minimizaron: hay que contarle (si no, da por leídos los mensajes) */
		if m := wp == sizeMinimized; m != principalMin && ventanaLista() {
			principalMin = m
			if w := ventanaActual(); w != nil {
				w.Eval(fmt.Sprintf("window.AloVentana&&AloVentana({min:%v})", m))
			}
		}
		if wp == sizeMinimized {
			return r
		}
		if max != ultimoMax && ventanaLista() {
			ultimoMax = max
			if w := ventanaActual(); w != nil {
				w.Eval(map[bool]string{true: "window.AloVentana&&AloVentana({max:true})", false: "window.AloVentana&&AloVentana({max:false})"}[max == 1])
			}
		}
		return r
	case wmClose:
		if config().Bandeja && !saliendo && iconoBandeja {
			pMostrar.Call(hwnd, swHide)
			c := config()
			if !c.Avisado {
				/* con nuestro globito (el de Windows se ve fome); si no hay globito, el de Windows */
				if avisoW != nil {
					mostrarAviso(`{"titulo":"Aló! sigue abierto","quien":"","texto":"Te sigue avisando de tus mensajes. Está al lado del reloj: para salir del todo, clic derecho en su ícono ▸ Salir de Aló!.","red":"alo","inicial":"A"}`)
				} else {
					globoBandeja("Aló! sigue abierto aquí", "Te sigue avisando de tus mensajes. Para salir del todo: clic derecho en este ícono ▸ Salir de Aló!.")
				}
				cfgVentanaMu.Lock()
				cfgVentana.Avisado = true
				cfgVentanaMu.Unlock()
				guardarConfigVentana()
			}
			return 0
		}
	case wmDestroy:
		quitarBandeja()
	case wmBandeja:
		switch lp & 0xFFFF {
		case wmLButtonUp, wmLButtonDblClk:
			traerAlFrente()
		case wmRButtonUp, wmContextMenu:
			menuBandeja(hwnd)
		}
		return 0
	}
	if msgTaskbarCreado != 0 && msg == msgTaskbarCreado && iconoBandeja {
		iconoBandeja = false
		ponerBandeja(hwnd) // el Explorador se reinició: el ícono vuelve
	}
	r, _, _ := pCallWindowProc.Call(procOriginal, hwnd, msg, wp, lp)
	return r
}

var listaVentana bool

func ventanaLista() bool { return listaVentana }

func ventanaActual() interface{ Eval(string) } {
	ventanaMu.Lock()
	defer ventanaMu.Unlock()
	if ventana == nil {
		return nil
	}
	return ventana
}

/* después de crear la ventana: sin barra de Windows (si así lo eligió), sombra de DWM y esquinas cuadradas */
func prepararPrincipal(hwnd uintptr) {
	hwndPrincipal = hwnd
	if procOriginal == 0 {
		/* el gancho no alcanzó a ponerse: se intenta ahora (si falla, queda la barra de Windows) */
		subclasificar(hwnd, &procOriginal, procPrincipalCb)
	}
	if procOriginal == 0 {
		marcoPropio = false
		return
	}
	marcoPropio = config().Marco == "propio"
	if marcoPropio {
		margen := [4]int32{0, 0, 1, 0} // 1 px de "vidrio" de DWM: así Windows le pone la sombra a la ventana
		pDwmExtendFrame.Call(hwnd, uintptr(unsafe.Pointer(&margen)))
		esquina := uint32(1) // DWMWCP_DONOTROUND: esquinas cuadradas como en Vista (Windows 11 las redondea)
		pDwmSetAttribute.Call(hwnd, 33, uintptr(unsafe.Pointer(&esquina)), 4)
	}
	pSetWindowPos.Call(hwnd, 0, 0, 0, 0, 0, swpNoMove|swpNoSize|swpNoZOrder|swpNoActivate|swpFrameChanged)
	m, _ := windows.UTF16PtrFromString("TaskbarCreated")
	msgTaskbarCreado, _, _ = pRegisterWindowMsg.Call(uintptr(unsafe.Pointer(m)))
	if config().Bandeja || arrancarOcu {
		ponerBandeja(hwnd)
	}
}

/* lo que pide la app: minimizar, maximizar, cerrar, arrastrar, cambiar el tamaño, el menú de la ventana */
func accionVentana(a string) string {
	h := hwndPrincipal
	if h == 0 {
		return ""
	}
	switch {
	case a == "min":
		pMostrar.Call(h, swMinimize)
	case a == "max":
		if z, _, _ := pIsZoomed.Call(h); z != 0 {
			pMostrar.Call(h, swRestore)
		} else {
			pMostrar.Call(h, swMaximize)
		}
	case a == "cerrar":
		pPostMessage.Call(h, wmClose, 0, 0)
	case a == "arrastrar":
		pReleaseCapture.Call()
		pPostMessage.Call(h, wmNcLButtonDown, htCaption, 0)
	case len(a) > 6 && a[:6] == "redim:":
		n := 0
		for _, c := range a[6:] {
			if c >= '0' && c <= '9' {
				n = n*10 + int(c-'0')
			}
		}
		if n >= 10 && n <= 17 { // HTLEFT … HTBOTTOMRIGHT
			if z, _, _ := pIsZoomed.Call(h); z == 0 {
				pReleaseCapture.Call()
				pPostMessage.Call(h, wmNcLButtonDown, uintptr(n), 0)
			}
		}
	case a == "menu":
		menuDelSistema(h)
	}
	if z, _, _ := pIsZoomed.Call(h); z != 0 {
		return "max"
	}
	return "normal"
}

/* el menú de la ventana (Restaurar, Mover, Tamaño, Minimizar, Maximizar, Cerrar), como al hacer clic derecho en una barra */
func menuDelSistema(h uintptr) {
	m, _, _ := pGetSystemMenu.Call(h, 0)
	if m == 0 {
		return
	}
	var p punto
	pGetCursorPos.Call(uintptr(unsafe.Pointer(&p)))
	cmd, _, _ := pTrackPopupMenu.Call(m, tpmReturnCmd|tpmRightButton, uintptr(p.X), uintptr(p.Y), 0, h, 0)
	if cmd != 0 {
		pPostMessage.Call(h, wmSysCommand, cmd, 0)
	}
}

/* el zumbido sacude la ventana de verdad (como en MSN), si no está maximizada */
func temblarVentana() {
	h := hwndPrincipal
	if h == 0 {
		return
	}
	if z, _, _ := pIsZoomed.Call(h); z != 0 {
		parpadear()
		return
	}
	var r rect
	pGetWindowRect.Call(h, uintptr(unsafe.Pointer(&r)))
	go func() {
		pasos := []int32{-9, 9, -7, 7, -5, 5, -3, 3, 0}
		for i, d := range pasos {
			dd, ultimo := d, i == len(pasos)-1
			ventanaMu.Lock()
			w := ventana
			ventanaMu.Unlock()
			if w == nil {
				return
			}
			w.Dispatch(func() {
				x := r.Left + dd
				if ultimo {
					x = r.Left
				}
				pSetWindowPos.Call(h, 0, uintptr(x), uintptr(r.Top), 0, 0, swpNoSize|swpNoZOrder|swpNoActivate)
			})
			time.Sleep(38 * time.Millisecond)
		}
	}()
	parpadear()
}

/* ---------- la bandeja (al lado del reloj) ---------- */

var (
	iconoBandeja bool
	datosIcono   notifyIconData
)

func ponerBandeja(h uintptr) {
	if iconoBandeja {
		return
	}
	inst, _, _ := pGetModuleHandle.Call(0)
	lado, _, _ := pGetSystemMetrics.Call(49)                // SM_CXSMICON
	ico, _, _ := pLoadImage.Call(inst, 1, 1, lado, lado, 0) // el ícono 1 del .exe (IMAGE_ICON)
	datosIcono = notifyIconData{HWnd: h, UID: 1, UFlags: nifMessage | nifIcon | nifTip, UCallbackMessage: wmBandeja, HIcon: ico}
	datosIcono.CbSize = uint32(unsafe.Sizeof(datosIcono))
	copiar(datosIcono.SzTip[:], "Aló!")
	r, _, _ := pShellNotifyIcon.Call(nimAdd, uintptr(unsafe.Pointer(&datosIcono)))
	iconoBandeja = r != 0
}

func quitarBandeja() {
	if iconoBandeja {
		pShellNotifyIcon.Call(nimDelete, uintptr(unsafe.Pointer(&datosIcono)))
		iconoBandeja = false
	}
}

func globoBandeja(titulo, texto string) {
	if !iconoBandeja {
		return
	}
	d := datosIcono
	d.UFlags = nifInfo
	copiar(d.SzInfoTitle[:], titulo)
	copiar(d.SzInfo[:], texto)
	d.DwInfoFlags = niifInfo
	pShellNotifyIcon.Call(nimModify, uintptr(unsafe.Pointer(&d)))
}

func copiar(dst []uint16, s string) {
	u, _ := windows.UTF16FromString(s)
	if len(u) > len(dst) {
		u = append(u[:len(dst)-1], 0)
	}
	copy(dst, u)
}

/*
el menú de la bandeja (la flechita de al lado del reloj): lo útil sin abrir la ventana entera.
Lo de la app (nuevo chat, ir a…, tu estado, errores) se le pide a la app con window.AloBandeja(acción).
*/
var silencioHasta time.Time // «No molestar 1 hora»: sin globitos ni sonidos hasta esa hora

func menuBandeja(h uintptr) {
	m, _, _ := pCreatePopupMenu.Call()
	if m == 0 {
		return
	}
	defer pDestroyMenu.Call(m)
	en := func(menu, id uintptr, t string, marcado bool) {
		p, _ := windows.UTF16PtrFromString(t)
		f := uintptr(mfString)
		if marcado {
			f |= mfChecked
		}
		pAppendMenu.Call(menu, f, id, uintptr(unsafe.Pointer(p)))
	}
	agregar := func(id uintptr, t string) { en(m, id, t, false) }
	raya := func() { pAppendMenu.Call(m, mfSeparator, 0, 0) }
	sub := func(t string) uintptr {
		s, _, _ := pCreatePopupMenu.Call()
		p, _ := windows.UTF16PtrFromString(t)
		pAppendMenu.Call(m, mfPopup, s, uintptr(unsafe.Pointer(p)))
		return s
	}
	agregar(1, "Abrir Aló!")
	agregar(10, "Nuevo chat…")
	ir := sub("Ir a")
	en(ir, 11, "Chats", false)
	en(ir, 12, "Estados", false)
	en(ir, 13, "Correo", false)
	raya()
	est := sub("Mi estado")
	for i, e := range []string{"Disponible", "Ocupado", "Ausente", "Aparecer desconectado"} {
		en(est, uintptr(20+i), e, false)
	}
	callado := time.Now().Before(silencioHasta)
	if callado {
		en(m, 30, "No molestar (hasta las "+silencioHasta.Format("15:04")+")", true)
	} else {
		agregar(30, "No molestar 1 hora")
	}
	raya()
	agregar(40, "Errores y problemas…")
	agregar(41, "Buscar actualizaciones")
	agregar(42, "Reiniciar el servidor")
	agregar(43, "Abrir la carpeta de Aló!")
	raya()
	en(m, 50, "Abrir Aló! al encender el PC", config().Inicio)
	agregar(2, "Salir de Aló!")
	var p punto
	pGetCursorPos.Call(uintptr(unsafe.Pointer(&p)))
	pFrente.Call(h) // sin esto el menú no se cierra al hacer clic afuera
	cmd, _, _ := pTrackPopupMenu.Call(m, tpmReturnCmd|tpmRightButton, uintptr(p.X), uintptr(p.Y), 0, h, 0)
	pPostMessage.Call(h, wmNull, 0, 0)
	app := func(accion string, alFrente bool) {
		if alFrente {
			traerAlFrente()
		}
		evaluar(fmt.Sprintf("window.AloBandeja&&window.AloBandeja(%q)", accion))
	}
	switch cmd {
	case 1:
		traerAlFrente()
	case 2:
		salirDelTodo()
	case 10:
		app("nuevo", true)
	case 11, 12, 13:
		app([]string{"chats", "estados", "correo"}[cmd-11], true)
	case 20, 21, 22, 23:
		app("estado:"+[]string{"en_linea", "ocupado", "ausente", "desconectado"}[cmd-20], false)
	case 30:
		if callado {
			silencioHasta = time.Time{}
		} else {
			silencioHasta = time.Now().Add(time.Hour)
		}
		app(fmt.Sprintf("silencio:%d", silencioHasta.UnixMilli()), false)
	case 40:
		app("errores", true)
	case 41:
		select {
		case revisarYa <- struct{}{}:
		default:
		}
		app("actualizar", false)
	case 42:
		go reiniciarServidor()
	case 43:
		abrirCarpeta(filepath.Join(os.Getenv("LOCALAPPDATA"), "Alo"))
	case 50:
		cfgVentanaMu.Lock()
		cfgVentana.Inicio = !cfgVentana.Inicio
		on := cfgVentana.Inicio
		cfgVentanaMu.Unlock()
		guardarConfigVentana()
		_ = ponerInicio(on)
	}
}

/* «Reiniciar el servidor»: se cierra el que está y Aló! enciende uno nuevo (sin ventanas) */
func reiniciarServidor() {
	matarServidor()
	ok := encenderServidor()
	anotar("servidor reiniciado desde la bandeja: %v", ok)
	evaluar(fmt.Sprintf("window.AloBandeja&&window.AloBandeja(%q)", map[bool]string{true: "servidor:ok", false: "servidor:no"}[ok]))
}

func abrirCarpeta(dir string) {
	verbo, _ := windows.UTF16PtrFromString("open")
	d, _ := windows.UTF16PtrFromString(dir)
	windows.ShellExecute(0, verbo, d, nil, nil, windows.SW_SHOWNORMAL)
}

func salirDelTodo() {
	saliendo = true
	quitarBandeja()
	if hwndAviso != 0 {
		pMostrar.Call(hwndAviso, swHide)
	}
	pPostMessage.Call(hwndPrincipal, wmClose, 0, 0)
}

/* ---------- el globito de avisos (estilo MSN, abajo a la derecha) ---------- */

var (
	procOriginalAviso uintptr
	procAvisoCb       = windows.NewCallback(procAviso)
	hwndAviso         uintptr
	avisoListo        bool
	avisoPendiente    string
	avisoMostrable    = true
	avisoEscribe      bool // tocaste «Responder…»: la ventanita necesita el teclado
)

/* deja (o no) que la ventanita reciba el teclado */
func tecladoAviso(si bool) {
	if hwndAviso == 0 || avisoEscribe == si {
		return
	}
	avisoEscribe = si
	ex, _, _ := pGetWindowLongPtr.Call(hwndAviso, idx(gwlExStyle))
	if si {
		ex &^= wsExNoActivate
	} else {
		ex |= wsExNoActivate
	}
	pSetWindowLongPtr.Call(hwndAviso, idx(gwlExStyle), ex)
	if si {
		pFrente.Call(hwndAviso)
	}
}

func procAviso(hwnd, msg, wp, lp uintptr) uintptr {
	switch msg {
	case wmWindowPosChang:
		if !avisoMostrable {
			noMostrar(lp)
		}
	case wmMouseActivate:
		if !avisoEscribe {
			return maNoActivate // hacerle clic no le quita el foco a lo que estabas haciendo (salvo que vayas a contestar ahí)
		}
	case wmClose:
		pMostrar.Call(hwnd, swHide)
		return 0
	case wmDestroy:
		return 0 // nunca termina la app (go-webview2 haría PostQuitMessage)
	case wmNcCalcSize:
		if wp != 0 {
			return 0
		}
	}
	r, _, _ := pCallWindowProc.Call(procOriginalAviso, hwnd, msg, wp, lp)
	return r
}

/* deja la ventana del globito como "popup" sin barra, siempre encima y escondida */
func prepararAviso(hwnd uintptr) {
	hwndAviso = hwnd
	pSetWindowLongPtr.Call(hwnd, idx(gwlStyle), wsPopup|wsClipChildren)
	ex, _, _ := pGetWindowLongPtr.Call(hwnd, idx(gwlExStyle))
	pSetWindowLongPtr.Call(hwnd, idx(gwlExStyle), ex|wsExToolWindow|wsExTopmost|wsExNoActivate)
	esquina := uint32(1)
	pDwmSetAttribute.Call(hwnd, 33, uintptr(unsafe.Pointer(&esquina)), 4)
	pSetWindowPos.Call(hwnd, hwndTopmost, 0, 0, 0, 0, swpNoMove|swpNoSize|swpNoActivate|swpFrameChanged|swpHideWindow)
}

/* dónde va el globito: abajo a la derecha de la pantalla donde está Aló!, sobre la barra de tareas */
func lugarAviso(alto int32) (x, y, w, h int32) {
	dpi := uint32(96)
	if pGetDpiForWindow.Find() == nil {
		if d, _, _ := pGetDpiForWindow.Call(hwndAviso); d != 0 {
			dpi = uint32(d)
		}
	}
	w, h = int32(360*dpi/96), alto*int32(dpi)/96
	area := rect{0, 0, 1280, 720}
	if mon, _, _ := pMonitorFromWindow.Call(hwndPrincipal, monitorNearest); mon != 0 {
		mi := monitorInfo{CbSize: uint32(unsafe.Sizeof(monitorInfo{}))}
		if ok, _, _ := pGetMonitorInfo.Call(mon, uintptr(unsafe.Pointer(&mi))); ok != 0 {
			area = mi.RcWork
		}
	}
	m := int32(10 * dpi / 96)
	return area.Right - w - m, area.Bottom - h - m, w, h
}

func mostrarAviso(datos string) {
	/* se vuelve a armar el JSON acá (Go escapa todo lo raro): lo que llega a Eval es siempre un objeto limpio */
	var m map[string]any
	if json.Unmarshal([]byte(datos), &m) != nil {
		return
	}
	b, _ := json.Marshal(m)
	datos = string(b)
	if time.Now().Before(silencioHasta) {
		return // «No molestar» desde la bandeja
	}
	if avisoW == nil || hwndAviso == 0 || !config().Avisos {
		anotar("globito pedido, pero no hay globito (creado: %v, encendido: %v)", avisoW != nil, config().Avisos)
		return
	}
	if !avisoListo {
		avisoPendiente = datos
		return
	}
	avisoW.Eval("window.mostrar&&mostrar(" + datos + ")")
	avisoMostrable = true
	alto := int32(126)
	if m["responde"] == true {
		alto = 160 // con la fila para contestar
	}
	x, y, w, h := lugarAviso(alto)
	pSetWindowPos.Call(hwndAviso, hwndTopmost, uintptr(x), uintptr(y), uintptr(w), uintptr(h), swpNoActivate|swpShowWindow)
	if m := motorDe(avisoW); m != nil { // nació escondido: hasta que se le dice, el motor lo cree tapado y sale negro
		_ = m.Show()
		_ = m.NotifyParentWindowPositionChanged()
	}
}

func ocultarAviso() {
	tecladoAviso(false)
	if hwndAviso != 0 {
		if m := motorDe(avisoW); m != nil {
			_ = m.Hide()
		}
		pMostrar.Call(hwndAviso, swHide)
	}
}
