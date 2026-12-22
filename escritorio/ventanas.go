//go:build windows

// Aló! para Windows · ventanas.go — las ventanas de Aló! son ventanas de verdad (0.9.2, pedido de Vicente): se mueven por todo el PC, se achican,
// se minimizan y tienen su botón en la barra de tareas.
//
// Cómo se hace sin que pese: la app abre window.open("about:blank#alo:…") y aquí, en vez de dejar que Edge muestre su ventana, se crea una nuestra y
// se le entrega como «la nueva» (NewWindowRequested). Así la ventana nueva vive en el MISMO proceso que la principal: comparte memoria, sesión y código, y
// js/afuera.js le pone adentro lo mismo que antes flotaba dentro de la app. No se carga Aló! de nuevo.
//
// La librería (go-webview2) no trae esa parte: se le habla directo a WebView2 por sus tablas COM. Los números son el lugar de cada función en
// WebView2.h (Microsoft los garantiza: nunca se corren). Si algo falla, window.open devuelve una ventana cerrada y la app usa las de siempre, por dentro.
package main

import (
	"encoding/json"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"reflect"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
	"github.com/jchv/go-webview2/pkg/edge"
	"golang.org/x/sys/windows"
)

const (
	wmMove          = 0x0003
	wmActivate      = 0x0006
	wmSetFocus      = 0x0007
	wmEraseBkgnd    = 0x0014
	wmGetMinMaxInfo = 0x0024
	wmExitSizeMove  = 0x0232
	wmDpiChanged    = 0x02E0
	sizeMinimized   = 1
	wsOverlapped    = 0x00C70000 // WS_OVERLAPPEDWINDOW sin WS_SYSMENU: con vidrio, Windows 11 dibujaba SUS botones detrás de los nuestros
	wsSysMenu       = 0x00080000
)

var (
	pDefWindowProc    = user32.NewProc("DefWindowProcW")
	pRegisterClassEx  = user32.NewProc("RegisterClassExW")
	pCreateWindowEx   = user32.NewProc("CreateWindowExW")
	pSetWindowText    = user32.NewProc("SetWindowTextW")
	pGetClientRect    = user32.NewProc("GetClientRect")
	pClientToScreen   = user32.NewProc("ClientToScreen")
	pMonitorFromPoint = user32.NewProc("MonitorFromPoint")
	pLoadCursor       = user32.NewProc("LoadCursorW")
)

/* ---------- hablarle a un objeto COM ---------- */

func com(obj uintptr, n uintptr, a ...uintptr) uintptr {
	tabla := *comoPuntero[uintptr](obj)
	r, _, _ := syscall.SyscallN(*comoPuntero[uintptr](tabla + n*unsafe.Sizeof(tabla)), append([]uintptr{obj}, a...)...)
	return r
}

/* un objeto nuestro que WebView2 llama cuando pasa algo: todos los suyos tienen la misma forma, Invoke(a, b) */
type oyenteCom struct {
	tabla *[4]uintptr
	fn    func(a, b uintptr) uintptr
}

var (
	oyentes  = map[*oyenteCom]bool{} // para que Go no los recoja mientras WebView2 los tenga
	tablaCom = [4]uintptr{
		windows.NewCallback(func(yo, _, sale uintptr) uintptr { *comoPuntero[uintptr](sale) = yo; return 0 }),
		windows.NewCallback(func(_ uintptr) uintptr { return 1 }),
		windows.NewCallback(func(_ uintptr) uintptr { return 1 }),
		windows.NewCallback(func(yo, a, b uintptr) uintptr { return comoPuntero[oyenteCom](yo).fn(a, b) }),
	}
)

func oyente(fn func(a, b uintptr) uintptr) (*oyenteCom, uintptr) {
	o := &oyenteCom{tabla: &tablaCom, fn: fn}
	oyentes[o] = true
	return o, uintptr(unsafe.Pointer(o))
}

/* ---------- las ventanas ---------- */

type ventanaAfuera struct {
	id       string
	hwnd     uintptr
	ctl, web uintptr // ICoreWebView2Controller e ICoreWebView2
	max      bool
	lista    bool
}

var (
	afueraHwnd = map[uintptr]*ventanaAfuera{} // solo las toca el hilo de las ventanas
	afueraID   = map[string]*ventanaAfuera{}
	claseLista bool
	hayAfuera  bool // esta ventana sabe sacar ventanas (alo-config.js se lo cuenta a la app)
	entornoWeb uintptr
	hayVidrio  bool
	repuesto   *ventanaAfuera // una ya lista y escondida: así la próxima abre al tiro
)

const prefijoAfuera = "about:blank#alo:"

/*
la principal puede quedar tapada o minimizada mientras usas las de afuera, y el código de todas corre en ella. Chromium le raciona los relojes a una página
que no se ve (hasta dejarla con el 1 % del procesador), y las demás se pondrían lentas. Con esto no la raciona; lo que no se ve sigue sin dibujarse.

Ojo: WebView2 no deja abrir los mismos datos con otras opciones mientras el motor anterior siga vivo (justo después de actualizarse). Se espera a que
suelte su candado, y si no lo suelta se parte sin la opción: mejor un poco más lenta esta vez que no abrir.
*/
func opcionesDelMotor(datos string) {
	candado := filepath.Join(datos, "WebView2", "EBWebView", "lockfile")
	for i := 0; ; i++ {
		f, err := os.OpenFile(candado, os.O_RDWR, 0)
		if err == nil {
			f.Close()
			break
		}
		if os.IsNotExist(err) {
			break
		}
		if i >= 40 {
			anotar("motor: el anterior no soltó sus datos en 8 s; se parte sin opciones (%v)", err)
			return
		}
		time.Sleep(200 * time.Millisecond)
	}
	os.Setenv("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--disable-background-timer-throttling --disable-renderer-backgrounding")
}

/* el motor que hay dentro de una ventana de go-webview2 (la librería lo guarda para ella) */
func motorDe(w webview2.WebView) (m *edge.Chromium) {
	defer func() {
		if recover() != nil {
			m = nil
		}
	}()
	if w == nil {
		return nil
	}
	c := reflect.ValueOf(w).Elem().FieldByName("browser")
	m, _ = reflect.NewAt(c.Type(), unsafe.Pointer(c.UnsafeAddr())).Elem().Interface().(*edge.Chromium)
	return m
}

/* después de crear la principal: desde aquí, las ventanas que pida la app las ponemos nosotros */
func prepararAfuera(w webview2.WebView) {
	defer func() {
		if r := recover(); r != nil {
			hayAfuera = false
			anotar("ventanas afuera: no se pudo (%v); quedan adentro de la app", r)
		}
	}()
	ch := motorDe(w)
	if ch == nil {
		panic("sin motor")
	}
	entornoWeb = uintptr(unsafe.Pointer(ch.Environment()))
	web := reflect.ValueOf(ch).Elem().FieldByName("webview").Pointer()
	if entornoWeb == 0 || web == 0 {
		panic("sin motor")
	}
	var ficha int64
	_, o := oyente(func(_, args uintptr) uintptr { return pidieronVentana(args) })
	if r := com(web, 44, o, uintptr(unsafe.Pointer(&ficha))); r != 0 { // add_NewWindowRequested
		panic(fmt.Sprintf("NewWindowRequested %08x", r))
	}
	v := windows.RtlGetVersion()
	hayVidrio = v.BuildNumber >= 22621 // Windows 11 22H2: DWM difumina lo que hay detrás
	hayAfuera = true
	_ = w.Bind("aloAfuera", func(accion, id, dato string) string {
		if accion == "calentar" { // la app ya partió y está tranquila: se deja una lista para la primera vez
			pedirRepuesto()
			return "si"
		}
		return accionAfuera(accion, id, dato)
	})
}

/* args = ICoreWebView2NewWindowRequestedEventArgs. La dirección trae todo: about:blank#alo:<id>:<x>,<y>,<ancho>,<alto>:<título> */
func pidieronVentana(args uintptr) uintptr {
	var p *uint16
	com(args, 3, uintptr(unsafe.Pointer(&p))) // get_Uri
	if p == nil {
		return 0
	}
	uri := windows.UTF16PtrToString(p)
	windows.CoTaskMemFree(unsafe.Pointer(p))
	if !strings.HasPrefix(uri, prefijoAfuera) {
		return 0
	}
	com(args, 6, 1) // put_Handled: de esta nos encargamos nosotros
	partes := strings.SplitN(strings.TrimPrefix(uri, prefijoAfuera), ":", 3)
	if len(partes) < 3 {
		return 0
	}
	id, _ := url.QueryUnescape(partes[0])
	titulo, _ := url.QueryUnescape(partes[2])
	g := medidas(partes[1])
	if id == "" || afueraID[id] != nil {
		return 0
	}
	if v := repuesto; v != nil && v.web != 0 { // la de repuesto: ya nació, solo se pone en su lugar
		repuesto = nil
		v.id = id
		afueraID[id] = v
		v.ubicar(titulo, g)
		com(args, 4, v.web) // put_NewWindow
		pedirRepuesto()
		return 0
	}
	v := &ventanaAfuera{id: id}
	var espera uintptr
	com(args, 9, uintptr(unsafe.Pointer(&espera))) // GetDeferral: la app espera aquí hasta que esté lista
	com(args, 1)
	ok := v.nacer(func(bien bool) {
		if bien {
			v.ubicar(titulo, g)
			com(args, 4, v.web)
		}
		com(espera, 3) // Complete
		com(espera, 2)
		com(args, 2)
	})
	if ok {
		afueraID[id] = v
		pedirRepuesto()
	}
	return 0
}

func medidas(t string) (g [4]int32) {
	for i, n := range strings.SplitN(t, ",", 4) {
		x, _ := strconv.Atoi(strings.TrimSpace(n))
		g[i] = int32(x)
	}
	return g
}

/* crea la ventana y su motor. «listo» se llama una vez, cuando se puede usar (o no se pudo) */
func (v *ventanaAfuera) nacer(listo func(bool)) bool {
	if !crearAfuera(v) {
		listo(false)
		return false
	}
	var o *oyenteCom
	o, ptr := oyente(func(hr, ctl uintptr) uintptr {
		defer delete(oyentes, o)
		if int32(hr) < 0 || ctl == 0 {
			anotar("ventana afuera: WebView2 contestó %08x", hr)
			pDestroyWindow.Call(v.hwnd)
			listo(false)
			return 0
		}
		com(ctl, 1)
		v.ctl = ctl
		com(ctl, 25, uintptr(unsafe.Pointer(&v.web))) // get_CoreWebView2
		var aj uintptr
		if com(v.web, 3, uintptr(unsafe.Pointer(&aj))); aj != 0 { // get_Settings
			com(aj, 10, 0) // sin barra de estado
			com(aj, 12, 0) // sin herramientas de desarrollo
			com(aj, 2)
		}
		fondoTransparente(ctl)
		v.acomodar()
		com(ctl, 4, 0) // put_IsVisible: nace escondida. Si no se le dice, el motor la cree tapada y no dibuja nada hasta que cambie de tamaño
		listo(true)
		return 0
	})
	if r := com(entornoWeb, 3, v.hwnd, ptr); int32(r) < 0 { // CreateCoreWebView2Controller
		delete(oyentes, o)
		pDestroyWindow.Call(v.hwnd)
		listo(false)
		return false
	}
	return true
}

/* en un ratito, cuando no se note, se deja otra lista */
func pedirRepuesto() {
	w := ventanaW()
	if w == nil {
		return
	}
	go func() {
		time.Sleep(1200 * time.Millisecond)
		w.Dispatch(func() {
			if repuesto != nil || !hayAfuera {
				return
			}
			v := &ventanaAfuera{}
			if v.nacer(func(bien bool) {
				if !bien {
					repuesto = nil
				}
			}) {
				repuesto = v
			}
		})
	}()
}

/* lo que la página no pinta deja ver el vidrio (o el color de la ventana si este Windows no difumina) */
func fondoTransparente(ctl uintptr) {
	iid := windows.GUID{Data1: 0xc979903e, Data2: 0xd4ca, Data3: 0x4228, Data4: [8]byte{0x92, 0xeb, 0x47, 0xee, 0x3f, 0xa9, 0x6e, 0xab}} // ICoreWebView2Controller2
	var c2 uintptr
	if com(ctl, 0, uintptr(unsafe.Pointer(&iid)), uintptr(unsafe.Pointer(&c2))) != 0 || c2 == 0 {
		return
	}
	color := uint32(0) // A R G B, un byte cada uno. Alfa 0: transparente
	if !hayVidrio {
		color = 0xFF | 0x14<<8 | 0x02<<16 | 0x05<<24
	}
	com(c2, 27, uintptr(color)) // put_DefaultBackgroundColor
	com(c2, 2)
}

type claseVentana struct {
	CbSize, Style        uint32
	WndProc              uintptr
	ClsExtra, WndExtra   int32
	Inst, Icono, Cursor  uintptr
	Fondo, Menu, Nombre_ uintptr
	IconoChico           uintptr
}

func crearAfuera(v *ventanaAfuera) bool {
	inst, _, _ := pGetModuleHandle.Call(0)
	clase, _ := windows.UTF16PtrFromString("AloVentana")
	if !claseLista {
		grande, _, _ := pLoadImage.Call(inst, 1, 1, 32, 32, 0)
		chico, _, _ := pLoadImage.Call(inst, 1, 1, 16, 16, 0)
		flecha, _, _ := pLoadCursor.Call(0, 32512)
		c := claseVentana{WndProc: windows.NewCallback(procAfuera), Inst: inst, Icono: grande, IconoChico: chico, Cursor: flecha, Nombre_: uintptr(unsafe.Pointer(clase))}
		c.CbSize = uint32(unsafe.Sizeof(c))
		if r, _, _ := pRegisterClassEx.Call(uintptr(unsafe.Pointer(&c))); r == 0 {
			anotar("ventana afuera: no se pudo registrar la clase")
			return false
		}
		claseLista = true
	}
	h, _, _ := pCreateWindowEx.Call(0, uintptr(unsafe.Pointer(clase)), 0, wsOverlapped|wsClipChildren, 200, 200, 574, 498, 0, 0, inst, 0)
	if h == 0 {
		return false
	}
	v.hwnd = h
	afueraHwnd[h] = v
	uno, tres := uint32(1), uint32(3)
	pDwmSetAttribute.Call(h, 33, uintptr(unsafe.Pointer(&uno)), 4) // esquinas cuadradas, como en Vista
	pDwmSetAttribute.Call(h, 20, uintptr(unsafe.Pointer(&uno)), 4) // oscura
	margen := [4]int32{0, 0, 1, 0}
	if hayVidrio {
		pDwmSetAttribute.Call(h, 38, uintptr(unsafe.Pointer(&tres)), 4) // DWMSBT_TRANSIENTWINDOW: vidrio que difumina
		margen = [4]int32{-1, -1, -1, -1}
	}
	pDwmExtendFrame.Call(h, uintptr(unsafe.Pointer(&margen)))
	pSetWindowPos.Call(h, 0, 0, 0, 0, 0, swpNoMove|swpNoSize|swpNoZOrder|swpNoActivate|swpFrameChanged)
	return true
}

/* la app habla en sus medidas, contadas desde la esquina de la ventana principal; Windows, en puntos de la pantalla */
func (v *ventanaAfuera) ubicar(titulo string, g [4]int32) {
	esc := escalaDe(hwndPrincipal)
	var o punto
	pClientToScreen.Call(hwndPrincipal, uintptr(unsafe.Pointer(&o)))
	an, al := int32(float64(g[2])*esc), int32(float64(g[3])*esc)
	x, y, an, al := dentroDeLaPantalla(o.X+int32(float64(g[0])*esc), o.Y+int32(float64(g[1])*esc), an, al)
	if t, err := windows.UTF16PtrFromString(titulo); err == nil {
		pSetWindowText.Call(v.hwnd, uintptr(unsafe.Pointer(t)))
	}
	pSetWindowPos.Call(v.hwnd, 0, uintptr(x), uintptr(y), uintptr(an), uintptr(al), swpNoZOrder|swpNoActivate)
	v.acomodar()
}

func escalaDe(h uintptr) float64 {
	if d, _, _ := pGetDpiForWindow.Call(h); d != 0 {
		return float64(d) / 96
	}
	return 1
}

/* que nunca nazca donde no se vea (cambiaste de pantalla, o la guardada era más grande) */
func dentroDeLaPantalla(x, y, an, al int32) (int32, int32, int32, int32) {
	mi := monitorInfo{CbSize: uint32(unsafe.Sizeof(monitorInfo{}))}
	centro := uintptr(uint32(x+an/2)) | uintptr(uint32(y+al/2))<<32
	mon, _, _ := pMonitorFromPoint.Call(centro, monitorNearest)
	if r, _, _ := pGetMonitorInfo.Call(mon, uintptr(unsafe.Pointer(&mi))); r == 0 {
		return x, y, an, al
	}
	return ajustarA(mi.RcWork, x, y, an, al)
}

func ajustarA(p rect, x, y, an, al int32) (int32, int32, int32, int32) {
	an, al = min(an, p.Right-p.Left), min(al, p.Bottom-p.Top)
	return max(p.Left, min(x, p.Right-an)), max(p.Top, min(y, p.Bottom-al)), an, al
}

func (v *ventanaAfuera) acomodar() {
	if v.ctl == 0 {
		return
	}
	var r rect
	pGetClientRect.Call(v.hwnd, uintptr(unsafe.Pointer(&r)))
	com(v.ctl, 6, uintptr(unsafe.Pointer(&r))) // put_Bounds
}

func (v *ventanaAfuera) avisar(m map[string]any) {
	if v.id == "" { // la de repuesto
		return
	}
	m["id"] = v.id
	b, _ := json.Marshal(m)
	if w := ventanaActual(); w != nil {
		w.Eval("window.AloAfuera&&AloAfuera(" + string(b) + ")")
	}
}

type medidasMinMax struct{ Reservado, MaxTam, MaxPos, MinTam, MaxPista punto }

var espia func(string, ...any) // solo en la versión de prueba: qué va pasando

func procAfuera(h, msg, wp, lp uintptr) uintptr {
	v := afueraHwnd[h]
	if espia != nil && v != nil {
		espia("%s msg %04x %x %x", v.id, msg, wp, lp)
		defer espia("%s fin %04x", v.id, msg)
	}
	switch msg {
	case wmNcCalcSize:
		if wp != 0 { // sin la barra de Windows: la barra la dibuja la app
			if z, _, _ := pIsZoomed.Call(h); z != 0 {
				if mon, _, _ := pMonitorFromWindow.Call(h, monitorNearest); mon != 0 {
					mi := monitorInfo{CbSize: uint32(unsafe.Sizeof(monitorInfo{}))}
					if ok, _, _ := pGetMonitorInfo.Call(mon, uintptr(unsafe.Pointer(&mi))); ok != 0 {
						comoPuntero[ncCalcSizeParams](lp).Rgrc[0] = mi.RcWork
					}
				}
			}
			return 0
		}
	case wmNcActivate:
		r, _, _ := pDefWindowProc.Call(h, msg, wp, ^uintptr(0))
		return r
	case wmEraseBkgnd:
		return 1
	case wmGetMinMaxInfo:
		e := escalaDe(h)
		comoPuntero[medidasMinMax](lp).MinTam = punto{int32(300 * e), int32(180 * e)}
		return 0
	case wmDpiChanged:
		r := comoPuntero[rect](lp)
		pSetWindowPos.Call(h, 0, uintptr(r.Left), uintptr(r.Top), uintptr(r.Right-r.Left), uintptr(r.Bottom-r.Top), swpNoZOrder|swpNoActivate)
		return 0
	}
	if v != nil {
		switch msg {
		case wmSize:
			if v.ctl != 0 && !v.lista {
				v.acomodar()
			} else if v.ctl != 0 {
				if wp == sizeMinimized { // minimizada no gasta nada
					com(v.ctl, 4, 0)
				} else {
					com(v.ctl, 4, 1)
					v.acomodar()
				}
			}
			if m := wp == sizeMaximized; wp != sizeMinimized && m != v.max && v.id != "" {
				v.max = m
				v.avisar(map[string]any{"que": "max", "max": m})
			}
		case wmMove:
			if v.ctl != 0 {
				com(v.ctl, 23) // que los menús del motor sepan dónde está
			}
		case wmActivate:
			v.avisar(map[string]any{"que": "foco", "foco": wp&0xFFFF != 0})
		case wmSetFocus:
			if v.ctl != 0 {
				com(v.ctl, 12, 0)
			}
		case wmExitSizeMove:
			if z, _, _ := pIsZoomed.Call(h); z == 0 {
				var r rect
				var o punto
				pGetWindowRect.Call(h, uintptr(unsafe.Pointer(&r)))
				pClientToScreen.Call(hwndPrincipal, uintptr(unsafe.Pointer(&o)))
				e := escalaDe(h)
				v.avisar(map[string]any{"que": "lugar", "x": int(float64(r.Left-o.X) / e), "y": int(float64(r.Top-o.Y) / e), "w": int(float64(r.Right-r.Left) / e), "h": int(float64(r.Bottom-r.Top) / e)})
			}
		case wmClose: // la X de la barra de tareas o Alt+F4: la app decide (puede haber algo sin guardar)
			v.avisar(map[string]any{"que": "cerrar"})
			return 0
		case wmDestroy:
			delete(afueraHwnd, h)
			if afueraID[v.id] == v {
				delete(afueraID, v.id)
			}
			if v.ctl != 0 {
				com(v.ctl, 24) // Close
				com(v.web, 2)
				com(v.ctl, 2)
				v.ctl, v.web = 0, 0
			}
			return 0
		}
	}
	r, _, _ := pDefWindowProc.Call(h, msg, wp, lp)
	return r
}

/* lo que pide la app para una de sus ventanas */
func accionAfuera(accion, id, dato string) string {
	v := afueraID[id]
	if v == nil {
		return "no"
	}
	h := v.hwnd
	if espia != nil {
		espia("pide %s %s %s", accion, id, dato)
		defer espia("hecho %s", accion)
	}
	switch accion {
	case "lista": // ya tiene todo adentro: recién ahora se muestra (así no parpadea en blanco)
		v.lista = true
		pMostrar.Call(h, swShow)
		if v.ctl != 0 {
			com(v.ctl, 4, 1)
			v.acomodar()
		}
		pFrente.Call(h)
		if v.ctl != 0 {
			com(v.ctl, 12, 0)
		}
	case "usar": // la que la app tenía ya vestida pasa a ser otra: «id nuevo|x,y,ancho,alto|título»
		p := strings.SplitN(dato, "|", 3)
		if len(p) == 3 && afueraID[p[0]] == nil {
			delete(afueraID, v.id)
			v.id = p[0]
			afueraID[v.id] = v
			v.ubicar(p[2], medidas(p[1]))
		}
	case "min":
		pMostrar.Call(h, swMinimize)
	case "max":
		if z, _, _ := pIsZoomed.Call(h); z != 0 {
			pMostrar.Call(h, swRestore)
		} else {
			pMostrar.Call(h, swMaximize)
		}
	case "frente":
		if i, _, _ := pIsIconic.Call(h); i != 0 {
			pMostrar.Call(h, swRestore)
		}
		pFrente.Call(h)
	case "cerrar":
		pDestroyWindow.Call(h)
	case "arrastrar":
		pReleaseCapture.Call()
		pPostMessage.Call(h, wmNcLButtonDown, htCaption, 0)
	case "redim":
		if n, _ := strconv.Atoi(dato); n >= 10 && n <= 17 {
			if z, _, _ := pIsZoomed.Call(h); z == 0 {
				pReleaseCapture.Call()
				pPostMessage.Call(h, wmNcLButtonDown, uintptr(n), 0)
			}
		}
	case "menu": // el menú de Windows (Mover, Tamaño, Cerrar) necesita ese estilo solo mientras se muestra
		e, _, _ := pGetWindowLongPtr.Call(h, idx(gwlStyle))
		pSetWindowLongPtr.Call(h, idx(gwlStyle), e|wsSysMenu)
		menuDelSistema(h)
		e, _, _ = pGetWindowLongPtr.Call(h, idx(gwlStyle))
		pSetWindowLongPtr.Call(h, idx(gwlStyle), e&^uintptr(wsSysMenu))
	case "titulo":
		if t, err := windows.UTF16PtrFromString(dato); err == nil {
			pSetWindowText.Call(h, uintptr(unsafe.Pointer(t)))
		}
	case "temblar":
		v.temblar()
	}
	return "si"
}

/* el zumbido, en la ventana de ese chat */
func (v *ventanaAfuera) temblar() {
	if z, _, _ := pIsZoomed.Call(v.hwnd); z != 0 {
		return
	}
	var r rect
	pGetWindowRect.Call(v.hwnd, uintptr(unsafe.Pointer(&r)))
	h, w := v.hwnd, ventanaW()
	go func() {
		for _, d := range []int32{-9, 9, -7, 7, -5, 5, -3, 3, 0} {
			d := d
			if w == nil {
				return
			}
			w.Dispatch(func() {
				if afueraHwnd[h] != nil {
					pSetWindowPos.Call(h, 0, uintptr(r.Left+d), uintptr(r.Top), 0, 0, swpNoSize|swpNoZOrder|swpNoActivate)
				}
			})
			time.Sleep(38 * time.Millisecond)
		}
	}()
}

func ventanaW() webview2.WebView {
	ventanaMu.Lock()
	defer ventanaMu.Unlock()
	return ventana
}
