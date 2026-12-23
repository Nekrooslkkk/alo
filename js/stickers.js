/* ALÓ! · stickers.js — que un sticker o un GIF se vea IGUAL en la app que sea (0.8.1, pedido de Vicente).
   Cada app los quiere a su manera, y si no vienen así los muestra como foto o los rechaza:
     · WhatsApp: WebP de 512×512 (con movimiento también), hasta 500 KB.
     · Instagram y Messenger: GIF con fondo transparente (así los manda su propio teclado: salen sueltos, sin marco de foto).
     · Telegram: WebP quieto; con movimiento, GIF.
     · Aló!: cualquiera.
   Aló! los convierte aquí mismo, en tu equipo, sin programas aparte ni mandárselos a nadie. Lo convertido se recuerda. */
"use strict";
const Stickers = (() => {
  const LADO = 512, MAX_CUADROS = 60, MAX_MS = 6000, TOPE_WA = 480 * 1024;
  const lienzo = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

  /* ---------- abrir: cualquier imagen, GIF, WebP con movimiento o video cortito → sus cuadros ---------- */
  async function deVerdad(blob) {
    const b = new Uint8Array(await blob.slice(0, 16).arrayBuffer()), t = String.fromCharCode(...b);
    if (t.startsWith("RIFF") && t.slice(8, 12) === "WEBP") return "image/webp"; if (t.startsWith("GIF8")) return "image/gif"; if (t.slice(1, 4) === "PNG") return "image/png"; if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
    if (t.slice(4, 8) === "ftyp") return /avif|avis/.test(t) ? "image/avif" : "video/mp4"; if (b[0] === 0x1a && b[1] === 0x45) return "video/webm"; if ((b[0] === 0x1f && b[1] === 0x8b) || t.startsWith("PK")) throw new Error("Ese sticker es una animación que solo entiende su propia app");
    return "";
  }
  async function cuadros(blob, tipo = blob.type) {
    tipo = await deVerdad(blob) || tipo;
    if (/^video\//.test(tipo)) return deVideo(blob);
    if (typeof ImageDecoder !== "undefined" && await ImageDecoder.isTypeSupported(tipo).catch(() => false)) {
      const d = new ImageDecoder({ data: await blob.arrayBuffer(), type: tipo });
      try {
        await d.tracks.ready;
        const n = d.tracks.selectedTrack ? d.tracks.selectedTrack.frameCount : 1, l = [];
        let ms = 0;
        const salto = Math.max(1, Math.ceil(n / MAX_CUADROS));
        for (let i = 0; i < n && ms < MAX_MS; i++) {
          const { image } = await d.decode({ frameIndex: i }), dura = Math.max(20, Math.round((image.duration || 100000) / 1000));
          ms += dura;
          if (i % salto === 0) { const c = lienzo(image.displayWidth, image.displayHeight); c.getContext("2d").drawImage(image, 0, 0); l.push({ c, ms: dura }); } else l[l.length - 1].ms += dura;
          image.close();
        }
        return l;
      } finally { d.close(); }
    }
    const b = await createImageBitmap(blob), c = lienzo(b.width, b.height); /* navegador viejo: el primer cuadro */
    c.getContext("2d").drawImage(b, 0, 0);
    return [{ c, ms: 100 }];
  }
  /* los GIF de Instagram y WhatsApp en verdad son videos mudos: se les sacan 12 cuadros por segundo */
  async function deVideo(blob) {
    const v = document.createElement("video"), url = URL.createObjectURL(blob);
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    try {
      await new Promise((ok, mal) => { v.onloadeddata = ok; v.onerror = () => mal(new Error("Ese video no se pudo abrir")); setTimeout(() => mal(new Error("Ese video no abrió")), 10000); });
      const dura = Math.min(v.duration || 1, MAX_MS / 1000), n = Math.max(1, Math.min(MAX_CUADROS, Math.round(dura * 12))), l = [];
      for (let i = 0; i < n; i++) {
        await new Promise(ok => { const t = setTimeout(ok, 1500); v.onseeked = () => { clearTimeout(t); ok(); }; v.currentTime = Math.min(dura - .001, i * dura / n + .001); });
        const c = lienzo(v.videoWidth, v.videoHeight); c.getContext("2d").drawImage(v, 0, 0);
        l.push({ c, ms: Math.round(dura * 1000 / n) });
      }
      return l;
    } finally { URL.revokeObjectURL(url); v.removeAttribute("src"); }
  }
  /* centrado en un cuadrado transparente, sin deformar ni cortar */
  function encajar(c, lado) {
    const o = lienzo(lado, lado), k = Math.min(lado / c.width, lado / c.height), w = Math.max(1, Math.round(c.width * k)), h = Math.max(1, Math.round(c.height * k)), g = o.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingQuality = "high";
    g.drawImage(c, Math.round((lado - w) / 2), Math.round((lado - h) / 2), w, h);
    return o;
  }

  /* ---------- WebP con movimiento: el navegador hace cada cuadro y aquí se juntan (formato RIFF de WebP) ---------- */
  const u24 = n => [n & 255, n >> 8 & 255, n >> 16 & 255], u32 = n => [n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24], letras = t => [...t].map(x => x.charCodeAt(0));
  const trozo = (id, d) => { const o = new Uint8Array(8 + d.length + (d.length & 1)); o.set(letras(id)); o.set(u32(d.length), 4); o.set(d, 8); return o; };
  const pegar = l => { const o = new Uint8Array(l.reduce((n, x) => n + x.length, 0)); let p = 0; l.forEach(x => { o.set(x, p); p += x.length; }); return o; };
  const aBlob = (c, tipo, q) => new Promise((ok, mal) => c.toBlob(b => (b && b.type === tipo ? ok(b) : mal(new Error("Este equipo no sabe hacer " + tipo))), tipo, q));
  async function webp(l, lado, q) {
    const ch = l.map(f => encajar(f.c, lado));
    if (ch.length === 1) return aBlob(ch[0], "image/webp", q);
    const partes = [];
    for (let i = 0; i < ch.length; i++) {
      const b = new Uint8Array(await (await aBlob(ch[i], "image/webp", q)).arrayBuffer()), dv = new DataView(b.buffer), datos = [];
      for (let p = 12; p + 8 <= b.length;) { const id = String.fromCharCode(...b.subarray(p, p + 4)), n = dv.getUint32(p + 4, true), fin = p + 8 + n + (n & 1); if (/^(ALPH|VP8 |VP8L)$/.test(id)) datos.push(b.subarray(p, fin)); p = fin; }
      /* posición 0,0 · tamaño · cuánto dura · reemplaza lo anterior (sin mezclar) */
      partes.push(trozo("ANMF", pegar([new Uint8Array([...u24(0), ...u24(0), ...u24(lado - 1), ...u24(lado - 1), ...u24(l[i].ms), 2]), ...datos])));
    }
    const cuerpo = pegar([new Uint8Array(letras("WEBP")), trozo("VP8X", new Uint8Array([0x12, 0, 0, 0, ...u24(lado - 1), ...u24(lado - 1)])), trozo("ANIM", new Uint8Array([0, 0, 0, 0, 0, 0])), ...partes]);
    return new Blob([new Uint8Array(letras("RIFF")), new Uint8Array(u32(cuerpo.length)), cuerpo], { type: "image/webp" });
  }
  /* para WhatsApp: baja la calidad y después los cuadros hasta que quepa */
  async function aWebp(l) {
    let ultimo = null;
    for (const [q, cada] of [[.86, 1], [.7, 1], [.5, 1], [.5, 2], [.35, 2], [.25, 3], [.15, 4]]) {
      const m = cada === 1 || l.length < 8 ? l : l.filter((x, i) => i % cada === 0).map((x, i) => ({ c: x.c, ms: l.slice(i * cada, i * cada + cada).reduce((n, y) => n + y.ms, 0) }));
      ultimo = await webp(m, LADO, q);
      if (ultimo.size <= TOPE_WA) break;
    }
    return ultimo;
  }

  /* ---------- GIF con fondo transparente (Instagram): paleta por corte de medianas y compresión LZW ---------- */
  function paleta(cuadrosRGBA) {
    const cuenta = new Uint32Array(32768);
    cuadrosRGBA.forEach(d => { const paso = d.length > 600000 ? 8 : 4; for (let i = 0; i < d.length; i += paso) if (d[i + 3] > 110) cuenta[(d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3]++; });
    const usados = []; for (let i = 0; i < 32768; i++) if (cuenta[i]) usados.push(i);
    if (!usados.length) usados.push(0);
    const canal = [x => x >> 10, x => x >> 5 & 31, x => x & 31];
    const medir = l => { let mejor = 0, k = 0, peso = 0; canal.forEach((f, i) => { let a = 31, b = 0; l.forEach(x => { const v = f(x); if (v < a) a = v; if (v > b) b = v; }); if (b - a > mejor) { mejor = b - a; k = i; } }); l.forEach(x => { peso += cuenta[x]; }); return { l, ancho: mejor, k, peso }; };
    const cajas = [medir(usados)];
    while (cajas.length < 255) {
      let i = -1, mejor = 0;
      cajas.forEach((c, j) => { const v = c.ancho * Math.sqrt(c.peso); if (c.l.length > 1 && v > mejor) { mejor = v; i = j; } });
      if (i < 0) break;
      const c = cajas[i], f = canal[c.k]; c.l.sort((a, b) => f(a) - f(b));
      let s = 0, m = 0; while (m < c.l.length - 1 && s < c.peso / 2) s += cuenta[c.l[m++]];
      m = Math.max(1, m);
      cajas.splice(i, 1, medir(c.l.slice(0, m)), medir(c.l.slice(m)));
    }
    return cajas.map(c => { const t = [0, 0, 0]; let n = 0; c.l.forEach(x => { const w = cuenta[x]; canal.forEach((f, i) => { t[i] += (f(x) * 8 + 4) * w; }); n += w; }); return t.map(v => Math.min(255, Math.round(v / (n || 1)))); });
  }
  function lzw(indices, bits) {
    const sal = [], limpiar = 1 << bits, fin = limpiar + 1; let ancho = bits + 1, sig = fin + 1, buf = 0, nb = 0, tabla = new Map();
    const echar = c => { buf |= c << nb; nb += ancho; while (nb >= 8) { sal.push(buf & 255); buf >>>= 8; nb -= 8; } };
    echar(limpiar);
    let pre = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = pre << 8 | indices[i], ya = tabla.get(k);
      if (ya !== undefined) { pre = ya; continue; }
      echar(pre);
      if (sig < 4096) { tabla.set(k, sig); if (sig === 1 << ancho && ancho < 12) ancho++; sig++; } else { echar(limpiar); tabla = new Map(); ancho = bits + 1; sig = fin + 1; }
      pre = indices[i];
    }
    echar(pre); echar(fin); if (nb) sal.push(buf & 255);
    return sal;
  }
  async function aGif(l, lado = 320) {
    /* uno quieto va con dos cuadros iguales: Instagram trata como sticker lo que tiene movimiento */
    const ch = (l.length === 1 ? [{ c: l[0].c, ms: 1000 }, { c: l[0].c, ms: 1000 }] : l), rgba = [];
    ch.forEach((f, i) => { rgba.push(i && ch[i - 1].c === f.c ? rgba[i - 1] : encajar(f.c, lado).getContext("2d").getImageData(0, 0, lado, lado).data); });
    const pal = paleta(rgba), cache = new Int16Array(32768).fill(-1);
    const cerca = (r, g, b) => { const k = (r >> 3) << 10 | (g >> 3) << 5 | b >> 3; if (cache[k] >= 0) return cache[k]; let m = 1e9, q = 0; for (let i = 0; i < pal.length; i++) { const p = pal[i], a = p[0] - r, c = p[1] - g, e = p[2] - b, d = 2 * a * a + 4 * c * c + 3 * e * e; if (d < m) { m = d; q = i; } } return (cache[k] = q); };
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; /* tramado ordenado: degradados sin franjas y que no tiemblan entre cuadros */
    const u16 = n => [n & 255, n >> 8], partes = [new Uint8Array([...letras("GIF89a"), ...u16(lado), ...u16(lado), 0xf7, 255, 0]), new Uint8Array(768), new Uint8Array([0x21, 0xff, 11, ...letras("NETSCAPE2.0"), 3, 1, 0, 0, 0])];
    pal.forEach((p, i) => partes[1].set(p, i * 3));
    const acotar = v => (v < 0 ? 0 : v > 255 ? 255 : v), idx = new Uint8Array(lado * lado);
    for (let f = 0; f < ch.length; f++) {
      const d = rgba[f];
      for (let i = 0, y = 0; y < lado; y++) for (let x = 0; x < lado; x++, i++) { const p = i * 4; if (d[p + 3] <= 110) { idx[i] = 255; continue; } const t = (B[(y & 3) * 4 + (x & 3)] - 7.5) * .9; idx[i] = cerca(acotar(d[p] + t), acotar(d[p + 1] + t), acotar(d[p + 2] + t)); }
      const c = lzw(idx, 8), sub = [];
      for (let i = 0; i < c.length; i += 255) { const s = c.slice(i, i + 255); sub.push(s.length, ...s); }
      partes.push(new Uint8Array([0x21, 0xf9, 4, 0x09, ...u16(Math.max(2, Math.round(ch[f].ms / 10))), 255, 0, 0x2c, 0, 0, 0, 0, ...u16(lado), ...u16(lado), 0, 8]), new Uint8Array(sub), new Uint8Array([0]));
      if (f % 6 === 5) await new Promise(ok => setTimeout(ok)); /* que la app no se congele */
    }
    partes.push(new Uint8Array([0x3b]));
    return new Blob(partes, { type: "image/gif" });
  }

  /* ---------- el sticker como lo quiere cada app ---------- */
  /* ¿ya viene como corresponde? (no se toca, se manda tal cual) */
  function sirve(red, st) {
    const mime = st.mime || "image/webp";
    if (st.puente && ((red === "ig" && st.puente.network === "instagram") || (red === "wa" && st.puente.network === "whatsapp"))) return true; /* sticker original de esa misma app */
    if (red === "wa") return mime === "image/webp" && st.w === st.h && st.w >= 96 && (st.tam || 0) <= 1024 * 1024;
    if (red === "ig" || red === "fb") return mime === "image/gif";
    if (red === "tg") return false;
    return /^image\//.test(mime);
  }
  async function para(red, blob, tipo = blob.type) {
    const l = await cuadros(blob, tipo), mueve = l.length > 1;
    const b = red === "ig" || red === "fb" || (red === "tg" && mueve) ? await aGif(l) : await aWebp(l), lado = b.type === "image/gif" ? 320 : LADO;
    return { archivo: new File([b], "sticker." + (b.type === "image/gif" ? "gif" : "webp"), { type: b.type }), mime: b.type, w: lado, h: lado, tam: b.size, mueve };
  }
  return { cuadros, aWebp, aGif, para, sirve };
})();
