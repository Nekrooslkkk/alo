/* ALÓ! · ver-aqui.js — el reel, el TikTok o el video de YouTube que te mandaron, visto aquí mismo (0.9.5, pedido de Vicente).
   · Instagram: si lo tienes conectado, el video de verdad llega por tu sesión (scripts/puentes-alo/igconnector/alo_reel.go) y se ve en el
     Reproductor de Aló!: con velocidad, pantalla completa y guardar. Si no, en el cuadro oficial que Instagram da para otras páginas.
   · YouTube y TikTok: siempre en su cuadro oficial. */
"use strict";
const VerAqui = (() => {
  const EN_TEXTO = /https:\/\/[^\s<>"')\]]+/g;
  function leer(t) {
    let u; try { u = new URL(String(t || "")); } catch (e) { return null; }
    if (u.protocol !== "https:") return null;
    const h = u.hostname.replace(/^(www|m)\./, ""), p = u.pathname; let m;
    if (h === "instagram.com" && (m = /^\/(?:[^/]+\/)?(p|reels?|tv)\/([\w-]{5,60})/.exec(p))) return { de: "ig", app: "Instagram", id: m[2], video: m[1] !== "p", url: u.href, cuadro: "https://www.instagram.com/" + (m[1] === "p" ? "p" : "reel") + "/" + m[2] + "/embed/" };
    if (h === "tiktok.com" && (m = /\/(?:video|player\/v1|embed\/v2)\/(\d{8,25})/.exec(p))) return { de: "tt", app: "TikTok", id: m[1], video: true, url: u.href, cuadro: "https://www.tiktok.com/player/v1/" + m[1] + "?autoplay=1&rel=0" };
    const yt = h === "youtu.be" ? /^\/([\w-]{11})/.exec(p) : /(^|\.)youtube(-nocookie)?\.com$/.test(h) ? /^\/(?:shorts|embed|live)\/([\w-]{11})/.exec(p) || (/^\/watch/.test(p) ? /^([\w-]{11})$/.exec(u.searchParams.get("v") || "") : null) : null;
    if (yt) { const s = /^(\d+)s?$/.exec(u.searchParams.get("t") || u.searchParams.get("start") || ""); return { de: "yt", app: "YouTube", id: yt[1], video: true, corto: /\/shorts\//.test(p), url: u.href, cuadro: "https://www.youtube-nocookie.com/embed/" + yt[1] + "?autoplay=1&rel=0&playsinline=1" + (s ? "&start=" + s[1] : "") }; }
    return null;
  }
  /* el primer enlace de un texto que se puede ver aquí */
  function enTexto(t) { for (const x of String(t || "").match(EN_TEXTO) || []) { const v = leer(x.replace(/[.,;!?]+$/, "")); if (v) return v; } return null; }
  const conInstagram = () => { try { const p = Matrix.sesion() && Puentes.deRed("ig"); return !!(p && (p.cuentas || []).length); } catch (e) { return false; } };
  const queEs = v => (v.de === "ig" ? (v.video ? "un reel de Instagram" : "una publicación de Instagram") : v.de === "tt" ? "un TikTok" : v.corto ? "un Short de YouTube" : "un video de " + v.app);

  function cuadro(v) {
    const alto = v.de === "ig" ? 660 : v.de === "tt" || v.corto ? 700 : 420, ancho = v.de === "ig" || v.de === "tt" || v.corto ? 400 : 720;
    Ventanas.abrir({ id: "ver:" + v.de + v.id, titulo: v.app + " · en Aló!", icono: icoRed(v.de === "ig" ? "ig" : "otro", false), ancho, alto, clase: "v-ver", contenido: c => {
      c.innerHTML = `<div class="va-marco"><span class="vista-progreso lenta"><i></i></span><iframe src="${esc(v.cuadro)}" title="${esc(queEs(v))}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen; clipboard-write" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div><div class="va-pie"><span>${esc(v.de === "ig" ? (conInstagram() ? "Instagram no soltó el video: este es su cuadro oficial." : "Conecta Instagram en Aló! y se ve en el Reproductor.") : "Cuadro oficial de " + v.app + ".")}</span><a href="${esc(v.url)}" target="_blank" rel="noopener">Abrir en el navegador</a></div>`;
      $("iframe", c).addEventListener("load", () => { const p = $(".vista-progreso", c); if (p) p.remove(); });
    } });
  }
  const pidiendo = new Map();
  async function abrir(t) {
    const v = typeof t === "string" ? leer(t) : t;
    if (!v) return false;
    if (v.de === "yt" && typeof Videos !== "undefined") { const s = /start=(\d+)/.exec(v.cuadro); Videos.abrir({ de: "yt", id: v.id, desde: s ? +s[1] : 0 }); return true; } /* con sus marcas, velocidad y donde quedaste */
    if (v.de !== "ig" || !conInstagram()) { cuadro(v); return true; }
    if (pidiendo.has(v.id)) return pidiendo.get(v.id);
    const p = (async () => {
      const espera = setTimeout(() => App.toast({ id: "reel", titulo: "Trayendo " + queEs(v).replace(/^un(a)? /, (x, a) => (a ? "la " : "el ")) + "…", texto: "Puedes seguir usando Aló! mientras llega.", red: "ig", dura: 30000 }), 350);
      try {
        const r = await Matrix.alo("GET", "/_alo/puentes/instagram/v3/alo/reel?url=" + encodeURIComponent(v.url));
        const url = Matrix.direccionMedio(r.mxc), nombre = r.autor ? "@" + r.autor + " en Instagram" : "Reel de Instagram";
        if (/^video\//.test(r.mime)) Visor.video({ url, nombre, mime: r.mime }); else Visor.fotos([{ nombre, mime: r.mime, url, traer: () => Matrix.bajarMedio(r.mxc) }], 0);
      } catch (e) { App.anotarError("ver un reel aquí: " + e.message); cuadro(v); }
      finally { clearTimeout(espera); App.quitarToast("reel"); pidiendo.delete(v.id); }
      return true;
    })();
    pidiendo.set(v.id, p);
    return p;
  }
  return { leer, enTexto, abrir, queEs };
})();
