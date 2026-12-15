//go:build windows

// Aló! para Windows · instagram.go — 0.7.5: las llamadas y videollamadas de Instagram DENTRO de Aló!.
// Instagram no tiene un protocolo de llamadas abierto (nadie lo ha implementado fuera de Meta), así que Aló! usa el
// propio cliente de llamadas de instagram.com en una ventana suya (WebView2, el motor de Edge): entras una sola vez
// con tu cuenta y queda guardado. Al tocar 📞 en un chat de Instagram, la ventana abre ese chat y toca sola el botón de
// llamar. Cerrar la ventana corta la llamada (y Aló! sigue abierto).
// Mientras la ventana existe (escondida), si alguien te llama por Instagram, la ventana aparece sola y suena.

package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
	"golang.org/x/sys/windows"
)

var (
	igW            webview2.WebView
	hwndIG         uintptr
	procOriginalIG uintptr
	procIGCb       = windows.NewCallback(procIG)
	datosWebView   string
	igMostrable    = true // false: la ventana nace escondida (precargada para que suenen las llamadas que llegan)
)

/* lo que corre dentro de instagram.com: toca el botón de llamar (si se pidió) y avisa cuando te llaman */
const scriptIG = `(function () {
  if (window.top !== window || !/(^|\.)instagram\.com$/.test(location.hostname)) return;
  try {
    var q = new URLSearchParams(location.search), pide = q.get("alo_llamar");
    if (pide) sessionStorage.setItem("aloLlamar", pide + "|" + Date.now());
  } catch (e) {}
  function quiere() {
    var v = (sessionStorage.getItem("aloLlamar") || "").split("|");
    return v[0] && Date.now() - (+v[1] || 0) < 60000 ? v[0] : "";
  }
  var AUDIO = /(audio call|voice call|llamada de audio|llamada de voz|llamar|chamada de voz|appel audio)/i, VIDEO = /(video call|videollamada|video chat|chamada de vídeo|appel vidéo)/i;
  var n = 0, t = setInterval(function () {
    var cual = quiere();
    if (!cual || ++n > 120) { clearInterval(t); return; }
    var l = document.querySelectorAll("svg[aria-label], [role=button][aria-label], button[aria-label]");
    for (var i = 0; i < l.length; i++) {
      var et = l[i].getAttribute("aria-label") || "";
      if ((cual === "video" ? VIDEO : AUDIO).test(et) && !(cual !== "video" && VIDEO.test(et))) {
        var b = l[i].closest("[role=button],button,a") || l[i];
        sessionStorage.removeItem("aloLlamar");
        clearInterval(t);
        b.click();
        return;
      }
    }
  }, 500);
  /* te están llamando: se avisa a Aló! (la ventana aparece) */
  var SUENA = /(te está llamando|está llamando|is calling|incoming (video |audio )?call|llamada entrante|videollamada entrante|está te ligando|vous appelle)/i, ya = 0;
  new MutationObserver(function () {
    if (Date.now() - ya < 15000) return;
    var d = document.querySelector("[role=dialog]");
    if (d && SUENA.test(d.textContent || "")) { ya = Date.now(); if (window.aloIgSuena) window.aloIgSuena(); }
  }).observe(document, { childList: true, subtree: true });
})();`

func procIG(hwnd, msg, wp, lp uintptr) uintptr {
	switch msg {
	case wmWindowPosChang:
		if !igMostrable {
			noMostrar(lp)
		}
	case wmClose:
		pMostrar.Call(hwnd, swHide)
		if igW != nil {
			igW.Navigate("https://www.instagram.com/direct/inbox/") // corta la llamada; queda atento a las que lleguen
		}
		return 0
	case wmDestroy:
		return 0 // nunca termina la app (go-webview2 haría PostQuitMessage)
	}
	r, _, _ := pCallWindowProc.Call(procOriginalIG, hwnd, msg, wp, lp)
	return r
}

/* crea la ventana (en el hilo de las ventanas); false si no se pudo */
func crearVentanaIG() bool {
	if igW != nil {
		return true
	}
	esperarVentana("instagram")
	a := webview2.NewWithOptions(webview2.WebViewOptions{
		DataPath:      datosWebView,
		WindowOptions: webview2.WindowOptions{Title: "Aló! · Instagram", Width: 520, Height: 780, IconId: 1, Center: true},
	})
	soltarGancho()
	if a == nil {
		anotar("instagram: no se pudo crear la ventana (WebView2)")
		return false
	}
	if procOriginalIG == 0 {
		anotar("instagram: el gancho no alcanzó la ventana; se cierra")
		pDestroyWindow.Call(uintptr(a.Window()))
		return false
	}
	hwndIG = uintptr(a.Window())
	a.SetSize(400, 560, webview2.HintMin)
	a.Init(scriptIG)
	_ = a.Bind("aloIgSuena", func() {
		a.Dispatch(func() {
			mostrarVentanaIG()
			parpadearVentana(hwndIG)
		})
	})
	igW = a
	return true
}

func mostrarVentanaIG() {
	if hwndIG == 0 {
		return
	}
	igMostrable = true
	pMostrar.Call(hwndIG, swShow)
	if i, _, _ := pIsIconic.Call(hwndIG); i != 0 {
		pMostrar.Call(hwndIG, swRestore)
	}
	pFrente.Call(hwndIG)
}

/* desde la app: {"url":"https://www.instagram.com/direct/t/123/","video":true} */
func llamadaInstagram(datos string) string {
	var d struct {
		URL   string `json:"url"`
		Video bool   `json:"video"`
	}
	if json.Unmarshal([]byte(datos), &d) != nil || !strings.HasPrefix(d.URL, "https://www.instagram.com/") {
		return "dirección inválida"
	}
	ventanaMu.Lock()
	w := ventana
	ventanaMu.Unlock()
	if w == nil {
		return "sin ventana"
	}
	cual := "audio"
	if d.Video {
		cual = "video"
	}
	sep := "?"
	if strings.Contains(d.URL, "?") {
		sep = "&"
	}
	_ = os.WriteFile(filepath.Join(filepath.Dir(datosWebView), "instagram-usado"), []byte("1"), 0o644)
	w.Dispatch(func() {
		if !crearVentanaIG() {
			abrirFuera(d.URL)
			return
		}
		igW.Navigate(d.URL + sep + "alo_llamar=" + cual)
		mostrarVentanaIG()
	})
	return "ok"
}

/* si ya usaste Instagram en Aló!, la ventana queda precargada y escondida: así, si te llaman, aparece y suena */
func precargarInstagram() {
	if datosWebView == "" {
		return
	}
	if _, err := os.Stat(filepath.Join(filepath.Dir(datosWebView), "instagram-usado")); err != nil {
		return
	}
	igMostrable = false
	if crearVentanaIG() {
		igW.Navigate("https://www.instagram.com/direct/inbox/")
	} else {
		igMostrable = true
	}
}

func parpadearVentana(hwnd uintptr) {
	type flashInfo struct {
		Tam       uint32
		Hwnd      uintptr
		Banderas  uint32
		Veces     uint32
		Intervalo uint32
	}
	fi := flashInfo{Hwnd: hwnd, Banderas: 0x3 | 0xC} // FLASHW_ALL | FLASHW_TIMERNOFG
	fi.Tam = uint32(unsafe.Sizeof(fi))
	pFlash.Call(uintptr(unsafe.Pointer(&fi)))
}

func prepararInstagram(datos string) { datosWebView = filepath.Join(datos, "WebView2") }
