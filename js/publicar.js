/* ALÓ! · publicar.js — subir tu estado DE VERDAD a cada app (0.9.1; antes solo salía en WhatsApp y decía «publicado» en todas).
   Una sola foto de 1080×1920 hecha aquí (tu foto con su texto, o el fondo con el emoji) y se la mandamos al puente de cada app, que la publica
   como lo hace el celu. Solo dice ✓ cuando la app contestó con el número de la historia. Si una falla, dice por qué y se puede reintentar. */
"use strict";
const Publicar = (() => {
  const W = 1080, H = 1920;
  const FONDOS = { f1: ["#c8f3ff", "#59b6f0", "#1d6fb8"], f2: ["#eaffc8", "#8fe05a", "#2f9e1a"], f3: ["#ffe8c8", "#ffae5a", "#d96a12"], f4: ["#ffd6ec", "#f07ab6", "#b02a74"], f5: ["#e6dcff", "#a98af0", "#5a37b8"],
    f6: ["#d0fff3", "#4fd8b8", "#0e8a72"], f7: ["#fff6c8", "#f2d24a", "#b88a0a"], f8: ["#e3ecef", "#9fb3bc", "#51656e"], f9: ["#d8202c", "#6a0610", "#140103"] };
  const LETRA = '"Segoe UI Semibold","Segoe UI","Noto Sans",system-ui,sans-serif', EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

  /* ---------- la foto ---------- */
  function renglones(x, texto, ancho) {
    const l = [];
    String(texto).split("\n").forEach(p => {
      let r = "";
      p.split(/\s+/).forEach(w => {
        while (x.measureText(w).width > ancho) { let n = w.length; while (n > 1 && x.measureText(w.slice(0, n)).width > ancho) n--; if (r) { l.push(r); r = ""; } l.push(w.slice(0, n)); w = w.slice(n); }
        const t = r ? r + " " + w : w; if (x.measureText(t).width > ancho) { l.push(r); r = w; } else r = t;
      });
      l.push(r);
    });
    return l;
  }
  const abrir = fuente => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("No se pudo leer la foto.")); i.src = typeof fuente === "string" ? fuente : URL.createObjectURL(fuente); });
  async function imagen(h, archivo) {
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.textAlign = "center"; x.textBaseline = "middle";
    if (h.foto || archivo) {
      const i = await abrir(archivo || h.foto), an = i.naturalWidth, al = i.naturalHeight, lleno = Math.max(W / an, H / al), entero = Math.min(W / an, H / al);
      /* de fondo la misma foto borrosa: se achica muchísimo y se estira (funciona en todos los navegadores) */
      const chico = document.createElement("canvas"); chico.width = 27; chico.height = 48; const y = chico.getContext("2d"); y.imageSmoothingQuality = "high"; const k = Math.max(27 / an, 48 / al); y.drawImage(i, (27 - an * k) / 2, (48 - al * k) / 2, an * k, al * k);
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(chico, 0, 0, W, H); x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(0, 0, W, H);
      const z = lleno / entero < 1.12 ? lleno : entero; x.drawImage(i, (W - an * z) / 2, (H - al * z) / 2, an * z, al * z); /* si es casi vertical, que llene */
      if (h.texto) {
        x.font = "600 54px " + LETRA; const l = renglones(x, h.texto, 860).slice(0, 7), a = l.length * 70 + 46, arriba = Math.min(H - 330 - a, H - 640), ancho = Math.min(960, Math.max(...l.map(t => x.measureText(t).width)) + 90);
        x.fillStyle = "rgba(0,0,0,.6)"; x.beginPath(); if (x.roundRect) x.roundRect((W - ancho) / 2, arriba, ancho, a, 14); else x.rect((W - ancho) / 2, arriba, ancho, a); x.fill();
        x.fillStyle = "#fff"; l.forEach((t, n) => x.fillText(t, W / 2, arriba + 23 + 35 + n * 70));
      }
    } else {
      const f = FONDOS[h.fondo] || FONDOS.f9, g = h.fondo === "f9" || !FONDOS[h.fondo] ? x.createRadialGradient(W * .62, H * .38, 0, W * .62, H * .38, H * .72) : x.createLinearGradient(W * .2, 0, W * .8, H);
      g.addColorStop(0, f[0]); g.addColorStop(.55, f[1]); g.addColorStop(1, f[2]); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const b = x.createLinearGradient(0, 0, 0, H * .44); b.addColorStop(0, "rgba(255,255,255,.3)"); b.addColorStop(1, "rgba(255,255,255,.03)"); x.fillStyle = b; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, H * .3); x.quadraticCurveTo(W / 2, H * .47, 0, H * .36); x.fill(); /* el brillo de Aló! */
      const t = String(h.texto || ""), tam = t.length < 40 ? 100 : t.length < 90 ? 80 : 66; x.font = "600 " + tam + "px " + LETRA;
      const l = t ? renglones(x, t, 880) : [], alto = (h.emoji ? 330 : 0) + l.length * tam * 1.28; let y = (H - alto) / 2;
      if (h.emoji) { x.font = "260px " + EMOJI; x.fillStyle = "#fff"; x.fillText(h.emoji, W / 2, y + 140); y += 330; }
      x.font = "600 " + tam + "px " + LETRA; x.shadowColor = "rgba(0,0,0,.65)"; x.shadowBlur = 16; x.shadowOffsetY = 4; x.fillStyle = "#fff"; l.forEach((r, n) => x.fillText(r, W / 2, y + tam * .64 + n * tam * 1.28));
    }
    return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("No se pudo armar la foto."))), "image/jpeg", .9));
  }

  /* ---------- mandarla ---------- */
  const puente = r => { const p = Puentes.deRed(r); return p && (p.cuentas || []).length ? p : null; };
  const conectada = r => (r === "alo" ? true : !!(Matrix.sesion() && puente(r)));
  async function alPuente(r, h, foto, texto = "") {
    const s = Matrix.sesion(), p = puente(r); if (!s || !p) throw new Error(red(r) + " no está conectado.");
    const q = new URLSearchParams({ ancho: W, alto: H, texto });
    let resp; try { resp = await fetch(s.hs + "/_alo/puentes/" + p.id + "/v3/alo/publicar?" + q, { method: "POST", headers: { Authorization: "Bearer " + s.token, "Content-Type": "image/jpeg" }, body: foto }); }
    catch (e) { throw new Error("No hay conexión con tu servidor. Revisa que el PC esté prendido."); }
    const j = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(resp.status === 404 ? "El puente todavía es el antiguo: se está actualizando solo. Prueba en un par de minutos." : j.error || "Contestó con un error " + resp.status + ".");
    if (!j.id) throw new Error(red(r) + " no confirmó que quedó publicada.");
    return String(j.id);
  }
  const red = r => (REDES[r] || REDES.otro).nombre;
  async function aUna(r, h, archivo) {
    if (r === "alo") return Matrix.sesion() ? Matrix.publicarEstadoAlo(h) : "";
    if (r === "wa") { /* con la sala de estados va como un estado normal de WhatsApp; si todavía no existe, directo */
      try { await Matrix.publicarEstadoWa(h); return ""; } catch (e) { if (!e.sinSala) throw e; }
      return h.foto ? alPuente(r, h, await imagen({ foto: h.foto }, archivo), h.texto || "") : alPuente(r, h, await imagen(h));
    }
    return alPuente(r, h, await imagen(h, archivo));
  }
  /* h.envio = { ig: { e: "va" | "listo" | "mal", msj } }: queda guardado con el estado. alCambiar() se llama con cada novedad */
  async function mandar(h, redes, alCambiar, archivo) {
    h.envio = h.envio || {};
    redes.forEach(r => { h.envio[r] = { e: "va" }; }); alCambiar();
    await Promise.all(redes.map(async r => {
      try { const id = await aUna(r, h, archivo); h.envio[r] = { e: "listo" }; if (id && r !== "alo") (h.enRed = h.enRed || {})[r] = r + ":" + id; }
      catch (e) { h.envio[r] = { e: "mal", msj: String(e.message || e).slice(0, 300) }; }
      alCambiar(r);
    }));
    return redes.filter(r => h.envio[r].e === "mal");
  }

  return { imagen, mandar, conectada };
})();
