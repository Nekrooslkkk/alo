//go:build windows

// Prueba de marco.go con ventanas de verdad (corre en Windows o en Wine): la ventana principal sin la barra de
// Windows, maximizada justo al área útil, la bandeja, cerrar = esconder, y el globito de avisos (nace escondido,
// fuera de la pantalla, sin botón en la barra de tareas, y cerrarlo no cierra Aló!). No necesita WebView2.
package main

import (
	"runtime"
	"testing"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	pRegisterClassEx = user32.NewProc("RegisterClassExW")
	pCreateWindowEx  = user32.NewProc("CreateWindowExW")
	pDefWindowProc   = user32.NewProc("DefWindowProcW")
	pGetClientRect   = user32.NewProc("GetClientRect")
	pPeekMessage     = user32.NewProc("PeekMessageW")
	pDispatchMessage = user32.NewProc("DispatchMessageW")
	pSendMessage     = user32.NewProc("SendMessageW")
	pIsWindow        = user32.NewProc("IsWindow")
	pSystemParams    = user32.NewProc("SystemParametersInfoW")
)

type claseVentana struct {
	CbSize        uint32
	Style         uint32
	LpfnWndProc   uintptr
	CbClsExtra    int32
	CbWndExtra    int32
	HInstance     uintptr
	HIcon         uintptr
	HCursor       uintptr
	HbrBackground uintptr
	LpszMenuName  *uint16
	LpszClassName *uint16
	HIconSm       uintptr
}

type mensaje struct {
	Hwnd    uintptr
	Message uint32
	WParam  uintptr
	LParam  uintptr
	Time    uint32
	Pt      punto
}

var procPrueba = windows.NewCallback(func(h, m, wp, lp uintptr) uintptr {
	r, _, _ := pDefWindowProc.Call(h, m, wp, lp)
	return r
})

/* como la crea go-webview2: clase "webview", WS_OVERLAPPEDWINDOW, 640×480 */
func crearComoWebview(t *testing.T, titulo string) uintptr {
	clase, _ := windows.UTF16PtrFromString("webview")
	inst, _, _ := pGetModuleHandle.Call(0)
	wc := claseVentana{LpfnWndProc: procPrueba, HInstance: inst, LpszClassName: clase}
	wc.CbSize = uint32(unsafe.Sizeof(wc))
	pRegisterClassEx.Call(uintptr(unsafe.Pointer(&wc)))
	nombre, _ := windows.UTF16PtrFromString(titulo)
	h, _, err := pCreateWindowEx.Call(0, uintptr(unsafe.Pointer(clase)), uintptr(unsafe.Pointer(nombre)), 0xCF0000, 100, 100, 640, 480, 0, 0, inst, 0)
	if h == 0 {
		t.Fatalf("no se pudo crear la ventana %q: %v", titulo, err)
	}
	return h
}

func bombear(ms int) {
	fin := time.Now().Add(time.Duration(ms) * time.Millisecond)
	var m mensaje
	for time.Now().Before(fin) {
		for {
			r, _, _ := pPeekMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0, 1)
			if r == 0 {
				break
			}
			pDispatchMessage.Call(uintptr(unsafe.Pointer(&m)))
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func rectVentana(h uintptr) rect {
	var r rect
	pGetWindowRect.Call(h, uintptr(unsafe.Pointer(&r)))
	return r
}

func rectCliente(h uintptr) rect {
	var r rect
	pGetClientRect.Call(h, uintptr(unsafe.Pointer(&r)))
	return r
}

func areaUtil() rect {
	var r rect
	pSystemParams.Call(spiGetWorkArea, 0, uintptr(unsafe.Pointer(&r)), 0)
	return r
}

func TestMarco(t *testing.T) {
	runtime.LockOSThread() // como en la app: las ventanas y su gancho viven en un solo hilo
	cfgVentana = ConfigVentana{Marco: "propio", Bandeja: true, Avisos: true, Avisado: true}
	marcoPropio = true

	/* 1. la ventana principal: el gancho le pone nuestro procedimiento al nacer */
	esperarVentana("principal")
	h := crearComoWebview(t, "Aló!")
	soltarGancho()
	if procOriginal == 0 {
		t.Fatal("el gancho no le puso el procedimiento a la ventana principal")
	}
	prepararPrincipal(h)
	pMostrar.Call(h, swShow)
	bombear(200)
	v, c := rectVentana(h), rectCliente(h)
	if c.Right != v.Right-v.Left || c.Bottom != v.Bottom-v.Top {
		t.Fatalf("sin la barra de Windows, todo debería ser de la app: ventana %v, cliente %v", v, c)
	}
	t.Logf("sin barra de Windows: ventana %dx%d = cliente %dx%d", v.Right-v.Left, v.Bottom-v.Top, c.Right, c.Bottom)

	/* 2. maximizar: queda justo en el área útil (no se pasa de la pantalla ni tapa la barra de tareas) */
	if accionVentana("max") != "max" {
		t.Fatal("no se maximizó")
	}
	bombear(200)
	c, a := rectCliente(h), areaUtil()
	if c.Right != a.Right-a.Left || c.Bottom != a.Bottom-a.Top {
		t.Fatalf("maximizada, la app debería ocupar justo el área útil %v; ocupa %v", a, c)
	}
	t.Logf("maximizada: %dx%d (área útil %dx%d)", c.Right, c.Bottom, a.Right-a.Left, a.Bottom-a.Top)
	if accionVentana("max") != "normal" {
		t.Fatal("no se restauró")
	}
	bombear(100)

	/* 3. la bandeja: cerrar = esconder (Aló! sigue avisando) */
	if iconoBandeja {
		pSendMessage.Call(h, wmClose, 0, 0)
		bombear(100)
		if vis, _, _ := pIsWindowVisible.Call(h); vis != 0 {
			t.Fatal("con la bandeja encendida, cerrar debería esconder la ventana")
		}
		if ok, _, _ := pIsWindow.Call(h); ok == 0 {
			t.Fatal("con la bandeja encendida, cerrar no debería destruir la ventana")
		}
		pMostrar.Call(h, swShow)
		t.Log("bandeja: cerrar esconde la ventana y Aló! sigue")
	} else {
		t.Log("(este Windows no tiene bandeja visible: se salta esa parte)")
	}

	/* 4. el globito: nace fuera de la pantalla, sin botón en la barra de tareas, siempre encima */
	esperarVentana("aviso")
	g := crearComoWebview(t, "Aló! · avisos")
	soltarGancho()
	if procOriginalAviso == 0 {
		t.Fatal("el gancho no le puso el procedimiento al globito")
	}
	pMostrar.Call(g, swShow) // go-webview2 la muestra apenas la crea: no se tiene que ver
	bombear(50)
	if vis, _, _ := pIsWindowVisible.Call(g); vis != 0 {
		t.Fatalf("el globito no debería verse hasta que llegue un aviso (está en %v)", rectVentana(g))
	}
	prepararAviso(g)
	ex, _, _ := pGetWindowLongPtr.Call(g, idx(gwlExStyle))
	if ex&wsExToolWindow == 0 || ex&wsExNoActivate == 0 || ex&wsExTopmost == 0 {
		t.Fatalf("el globito debería ser ventana de herramienta, siempre encima y no robar el foco (estilo extendido %#x)", ex)
	}
	if st, _, _ := pGetWindowLongPtr.Call(g, idx(gwlStyle)); st&0xCF0000 != 0 {
		t.Fatalf("el globito no debería tener barra ni borde de Windows (estilo %#x)", st)
	}
	if r, _, _ := pSendMessage.Call(g, wmMouseActivate, h, 0); r != maNoActivate {
		t.Fatalf("hacerle clic al globito no debería quitarle el foco a nadie (WM_MOUSEACTIVATE = %d)", r)
	}
	x, y, w, hh := lugarAviso(126)
	if a := areaUtil(); x+w > a.Right || y+hh > a.Bottom || x < a.Left || y < a.Top {
		t.Fatalf("el globito debería quedar adentro del área útil %v, abajo a la derecha: %d,%d %dx%d", a, x, y, w, hh)
	}
	t.Logf("globito: %d,%d de %dx%d (abajo a la derecha)", x, y, w, hh)
	avisoMostrable = true
	pSetWindowPos.Call(g, hwndTopmost, uintptr(x), uintptr(y), uintptr(w), uintptr(hh), swpNoActivate|swpShowWindow)
	bombear(50)
	if vis, _, _ := pIsWindowVisible.Call(g); vis == 0 {
		t.Fatal("cuando llega un aviso, el globito tiene que verse")
	}
	if r := rectVentana(g); r.Left != x || r.Top != y {
		t.Fatalf("el globito debería estar en %d,%d; está en %v", x, y, r)
	}
	pSendMessage.Call(g, wmClose, 0, 0)
	bombear(50)
	if ok, _, _ := pIsWindow.Call(g); ok == 0 {
		t.Fatal("cerrar el globito no debería destruirlo (go-webview2 cerraría Aló! entero)")
	}

	/* 5. minimizar y salir de verdad */
	accionVentana("min")
	bombear(100)
	if i, _, _ := pIsIconic.Call(h); i == 0 {
		t.Fatal("no se minimizó")
	}
	salirDelTodo()
	bombear(200)
	if ok, _, _ := pIsWindow.Call(h); ok != 0 {
		t.Fatal("«Salir de Aló!» debería cerrar la ventana de verdad")
	}
	if iconoBandeja {
		t.Fatal("al salir, el ícono de la bandeja debería irse")
	}
}
