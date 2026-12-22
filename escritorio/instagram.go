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
	"net/url"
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
	igDestino      = "https://www.instagram.com/direct/inbox/"
	igUsuario      string // de quién es la sesión de Instagram que se usa
	igMostrable    = true // false: la ventana nace escondida (precargada para que suenen las llamadas que llegan)
)

/*
lo que corre dentro de instagram.com: entra con tu sesión, toca el botón de llamar (si se pidió) y avisa cuando te llaman.

	Si cambias algo aquí, cámbialo también en android/…/LlamadaInstagram.java (es el mismo)
*/
const scriptIG = `(function () {
  if (window.top !== window || !/(^|\.)instagram\.com$/.test(location.hostname) || window.__aloIg) return;
  window.__aloIg = 1;
  try {
    var q = new URLSearchParams(location.search), pide = q.get("alo_llamar");
    if (pide) { sessionStorage.setItem("aloLlamar", pide + "|" + Date.now()); sessionStorage.setItem("aloDestino", location.href); sessionStorage.setItem("aloNombre", q.get("alo_nombre") || ""); }
  } catch (e) {}
  function quiere() {
    var v = (sessionStorage.getItem("aloLlamar") || "").split("|");
    return v[0] && Date.now() - (+v[1] || 0) < 60000 ? v[0] : "";
  }
  /* Instagram pide entrar: Aló! ya tiene tu sesión (la del puente), se la pone y vuelve al mismo chat. Una sola vez */
  if (/^\/accounts\/login/.test(location.pathname)) {
    setTimeout(function () { if (!sessionStorage.getItem("aloEntro") && window.aloIgEntrar) { sessionStorage.setItem("aloEntro", "1"); window.aloIgEntrar(sessionStorage.getItem("aloDestino") || ""); } }, 300);
    return;
  }
  sessionStorage.removeItem("aloEntro");
  var enLlamada = /^\/call/.test(location.pathname);
  var AUDIO = /(audio call|voice call|llamada de audio|llamada de voz|llamar|chamada de voz|appel audio)/i, VIDEO = /(video call|videollamada|video chat|chamada de vídeo|appel vidéo)/i;
  /* mientras se arma la llamada se ve Aló!, no la página de Instagram */
  var cortina = null;
  function tapar() {
    if (cortina || !document.body || !quiere() || quiere() === "ver") return;
    cortina = document.createElement("div");
    cortina.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;color:#fff;font:300 24px 'Segoe UI',Tahoma,sans-serif;text-align:center;background:radial-gradient(90% 60% at 50% 40%,#8c1626,#2a0209 55%,#000)";
    var b = document.createElement("b"); b.style.cssText = "font-weight:300;font-size:30px"; b.textContent = sessionStorage.getItem("aloNombre") || "Instagram";
    var s = document.createElement("span"); s.style.cssText = "font-size:15px;opacity:.85"; s.textContent = quiere() === "video" ? "Videollamada por Instagram…" : "Llamando por Instagram…";
    var r = document.createElement("i"); r.style.cssText = "width:220px;height:14px;border:1px solid #050607;border-radius:2px;background:linear-gradient(90deg,#1d1f23 0,#1d1f23 30%,#7dea4c 45%,#7dea4c 55%,#1d1f23 70%) 0 0/300% 100%"; if (r.animate) r.animate([{ backgroundPosition: "150% 0" }, { backgroundPosition: "-50% 0" }], { duration: 1800, iterations: Infinity });
    var v = document.createElement("button"); v.style.cssText = "margin-top:18px;padding:7px 14px;border:1px solid #000;border-radius:2px;color:#fff;background:linear-gradient(#4e535b,#202327 50%,#2c3035);font:13px Tahoma"; v.textContent = "Ver la página"; v.onclick = destapar;
    cortina.append(b, s, r, v); document.body.appendChild(cortina);
  }
  function destapar() { if (cortina) { cortina.remove(); cortina = null; } }
  var n = 0, t = setInterval(function () {
    var cual = enLlamada ? "entrar" : quiere();
    if (!cual || cual === "ver" || ++n > 120) { clearInterval(t); destapar(); return; }
    if (!enLlamada) tapar();
    var l = document.querySelectorAll("svg[aria-label], [role=button], button");
    for (var i = 0; i < l.length; i++) {
      var et = l[i].getAttribute("aria-label") || (enLlamada ? l[i].textContent : "") || "";
      if (cortina && cortina.contains(l[i])) continue;
      var calza = enLlamada ? /^(start call|join call|iniciar (la )?llamada|unirse( a la llamada)?|empezar llamada)$/i.test(et.trim()) : (cual === "video" ? VIDEO : AUDIO).test(et) && !(cual !== "video" && VIDEO.test(et));
      if (calza) {
        var b = l[i].closest("[role=button],button,a") || l[i];
        sessionStorage.removeItem("aloLlamar");
        clearInterval(t);
        b.click();
        setTimeout(destapar, 3500);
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
	/* Instagram pidió entrar: se le pone la sesión que ya tiene el puente (0.9). Solo si la página es de Instagram */
	_ = a.Bind("aloIgEntrar", func(destino string) {
		if destino == "" { // Instagram mandó directo a entrar, sin pasar por la página pedida: se vuelve a la que pidió Aló!
			destino = igDestino
		}
		if !strings.HasPrefix(destino, "https://www.instagram.com/") {
			return
		}
		go func() {
			r := pedirAdmin("/_alo/admin/instagram", map[string]string{"usuario": igUsuario})
			c, _ := r["cookies"].(map[string]any)
			if c["sessionid"] == nil {
				anotar("instagram: el puente no tiene sesión para la ventana (%v): se entra a mano", r["error"])
				return
			}
			b, _ := json.Marshal(c)
			d, _ := json.Marshal(destino)
			a.Dispatch(func() {
				a.Eval(`if(/(^|\.)instagram\.com$/.test(location.hostname)){var c=` + string(b) + `;for(var k in c)document.cookie=k+"="+c[k]+";domain=.instagram.com;path=/;secure;max-age=31536000";location.replace(` + string(d) + `)}`)
			})
		}()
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
		URL     string `json:"url"`
		Video   bool   `json:"video"`
		Nombre  string `json:"nombre"`
		Usuario string `json:"usuario"`
		Solo    bool   `json:"solo"` // solo mirar el chat, sin llamar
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
	if d.Solo {
		cual = "ver"
	}
	igUsuario = d.Usuario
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
		igDestino = d.URL + sep + "alo_llamar=" + cual + "&alo_nombre=" + url.QueryEscape(d.Nombre)
		igW.Navigate(d.URL + sep + "alo_llamar=" + cual + "&alo_nombre=" + url.QueryEscape(d.Nombre))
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
