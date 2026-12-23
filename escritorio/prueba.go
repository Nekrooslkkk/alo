//go:build windows && prueba

// Aló! para Windows · prueba.go — SOLO para probar (no va en el Aló!.exe que se publica: hay que armarlo con -tags prueba).
// Abre un Aló! aparte, con sus datos en una carpeta temporal y sin tocar el que esté instalado, corre el guion de escritorio/prueba_guion.js, saca una
// foto de cada ventana SUYA (nunca de la pantalla) y deja todo en la carpeta ALO_PRUEBA. Uso: CLAUDE.md ▸ 0.9.2
package main

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
)

//go:embed prueba_guion.js
var guion string

//go:embed prueba_avisos.js
var guionAvisos string

//go:embed prueba_mapa.js
var guionMapa string

//go:embed prueba_paseo.js
var guionPaseo string

var (
	gdi32          = windows.NewLazySystemDLL("gdi32.dll")
	pPrintWindow   = user32.NewProc("PrintWindow")
	pGetDC         = user32.NewProc("GetDC")
	pReleaseDC     = user32.NewProc("ReleaseDC")
	pCreateDC      = gdi32.NewProc("CreateCompatibleDC")
	pCreateBitmap  = gdi32.NewProc("CreateCompatibleBitmap")
	pSelectObject  = gdi32.NewProc("SelectObject")
	pGetDIBits     = gdi32.NewProc("GetDIBits")
	pDeleteObject  = gdi32.NewProc("DeleteObject")
	pDeleteDC      = gdi32.NewProc("DeleteDC")
	carpetaPruebas = os.Getenv("ALO_PRUEBA")
)

func init() {
	if carpetaPruebas == "" {
		carpetaPruebas = filepath.Join(os.TempDir(), "alo-prueba")
	}
	_ = os.MkdirAll(carpetaPruebas, 0o755)
	os.Setenv("LOCALAPPDATA", filepath.Join(carpetaPruebas, "datos"))
	os.Setenv("APPDATA", filepath.Join(carpetaPruebas, "datos"))
	enPrueba, puertoFijo = true, "0"
	alListo = correrGuion
	if f, err := os.Create(filepath.Join(carpetaPruebas, "paso.txt")); err == nil {
		cero := time.Now()
		espia = func(t string, a ...any) {
			fmt.Fprintf(f, "%6d "+t+"\n", append([]any{time.Since(cero).Milliseconds()}, a...)...)
		}
	}
	go func() { // pase lo que pase, no queda abierto
		time.Sleep(70 * time.Second)
		b := make([]byte, 1<<20) // si se pegó, dónde estaba cada hilo
		_ = os.WriteFile(filepath.Join(carpetaPruebas, "hilos.txt"), b[:runtime.Stack(b, true)], 0o644)
		_ = os.WriteFile(filepath.Join(carpetaPruebas, "resultado.json"), []byte(`{"error":"se demoró más de 70 segundos"}`), 0o644)
		os.Exit(3)
	}()
}

func correrGuion(w webview2.WebView) {
	switch os.Getenv("ALO_PRUEBA_DE") {
	case "avisos":
		guion = guionAvisos
	case "mapa":
		guion = guionMapa
	case "paseo":
		guion = guionPaseo
	}
	w.Init("try{localStorage.setItem('alo1_paseoVisto','1')}catch(e){}") // el Paseo no se ofrece encima de la prueba
	if m := os.Getenv("ALO_PRUEBA_MAPA"); m != "" {                      // los datos del mapa, de otra parte (los que todavía no se publican)
		b, _ := json.Marshal(m)
		w.Init("window.ALO_MAPA=" + string(b))
	}
	_ = w.Bind("aloPrueba", func(que, dato string) string {
		switch que {
		case "foto": // id de la ventana, o "" para la principal
			h := hwndPrincipal
			if dato != "" {
				v := afueraID[strings.TrimSuffix(dato, "/a")]
				if v == nil {
					return "no está"
				}
				h = v.hwnd
			}
			n := "principal"
			if dato != "" {
				n = "ventana"
				for _, c := range dato {
					if c >= 'a' && c <= 'z' || c >= '0' && c <= '9' {
						n += string(c)
					}
				}
			}
			return fotoDe(h, filepath.Join(carpetaPruebas, n+".png"))
		case "encima": // la prueba corre mientras alguien usa el PC: que sus ventanas no queden tapadas (tapadas no se dibujan, y está bien)
			for h := range afueraHwnd {
				pSetWindowPos.Call(h, hwndTopmost, 0, 0, 0, 0, swpNoMove|swpNoSize|swpNoActivate)
			}
			pSetWindowPos.Call(hwndPrincipal, hwndTopmost, 0, 0, 0, 0, swpNoMove|swpNoSize|swpNoActivate)
		case "aviso": // el globito de afuera: ¿se ve?, dónde, y su foto
			var r rect
			pGetWindowRect.Call(hwndAviso, uintptr(unsafe.Pointer(&r)))
			s, _, _ := pIsWindowVisible.Call(hwndAviso)
			f := ""
			if s != 0 && dato != "" {
				f = fotoDe(hwndAviso, filepath.Join(carpetaPruebas, "aviso-"+dato+".png"))
			}
			b, _ := json.Marshal(map[string]any{"visible": s != 0, "x": r.Left, "y": r.Top, "an": r.Right - r.Left, "al": r.Bottom - r.Top, "foto": f})
			return string(b)
		case "medidas":
			v := afueraID[dato]
			if v == nil {
				return "no está"
			}
			var r rect
			pGetWindowRect.Call(v.hwnd, uintptr(unsafe.Pointer(&r)))
			z, _, _ := pIsZoomed.Call(v.hwnd)
			i, _, _ := pIsIconic.Call(v.hwnd)
			s, _, _ := pIsWindowVisible.Call(v.hwnd)
			b, _ := json.Marshal(map[string]any{"x": r.Left, "y": r.Top, "an": r.Right - r.Left, "al": r.Bottom - r.Top, "max": z != 0, "min": i != 0, "visible": s != 0, "vidrio": hayVidrio, "escala": escalaDe(v.hwnd)})
			return string(b)
		case "xdewindows": // como apretar la X desde la barra de tareas
			if v := afueraID[dato]; v != nil {
				pPostMessage.Call(v.hwnd, wmClose, 0, 0)
				return "si"
			}
			return "no está"
		case "quedan":
			b, _ := json.Marshal(len(afueraID))
			return string(b)
		case "avance":
			_ = os.WriteFile(filepath.Join(carpetaPruebas, "avance.json"), []byte(dato), 0o644)
		case "fin":
			_ = os.WriteFile(filepath.Join(carpetaPruebas, "resultado.json"), []byte(dato), 0o644)
			go func() { time.Sleep(200 * time.Millisecond); os.Exit(0) }()
		}
		return ""
	})
	w.Init("window.addEventListener('DOMContentLoaded',()=>{if(window.opener)return;" + guion + "});")
}

type cabezaBMP struct {
	Tam                 uint32
	An, Al              int32
	Planos, Bits        uint16
	Comp, TamImg        uint32
	PxX, PxY            int32
	Usados, Importantes uint32
}

func fotoDe(h uintptr, ruta string) string {
	var r rect
	pGetWindowRect.Call(h, uintptr(unsafe.Pointer(&r)))
	an, al := int(r.Right-r.Left), int(r.Bottom-r.Top)
	if an <= 0 || al <= 0 {
		return "sin tamaño"
	}
	dc, _, _ := pGetDC.Call(0)
	mem, _, _ := pCreateDC.Call(dc)
	bmp, _, _ := pCreateBitmap.Call(dc, uintptr(an), uintptr(al))
	pSelectObject.Call(mem, bmp)
	ok, _, _ := pPrintWindow.Call(h, mem, 2) // PW_RENDERFULLCONTENT: también lo que dibuja la tarjeta de video
	c := cabezaBMP{Tam: 40, An: int32(an), Al: -int32(al), Planos: 1, Bits: 32}
	px := make([]byte, an*al*4)
	pGetDIBits.Call(mem, bmp, 0, uintptr(al), uintptr(unsafe.Pointer(&px[0])), uintptr(unsafe.Pointer(&c)), 0)
	pDeleteObject.Call(bmp)
	pDeleteDC.Call(mem)
	pReleaseDC.Call(0, dc)
	im := image.NewNRGBA(image.Rect(0, 0, an, al))
	for i := 0; i < len(px); i += 4 {
		im.Pix[i], im.Pix[i+1], im.Pix[i+2], im.Pix[i+3] = px[i+2], px[i+1], px[i], 255
	}
	f, err := os.Create(ruta)
	if err != nil {
		return err.Error()
	}
	defer f.Close()
	if err := png.Encode(f, im); err != nil {
		return err.Error()
	}
	if ok == 0 {
		return "PrintWindow falló"
	}
	return "si"
}
