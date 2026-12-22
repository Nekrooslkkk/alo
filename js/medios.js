/* ALÓ! · medios.js — audio y formatos, hechos a mano (sin librerías):
   - Notas de voz: se graban con el micrófono y se mandan en OGG/Opus, el formato que exige WhatsApp para que llegue
     como nota de voz (el navegador graba en WebM: aquí se cambia de "caja" sin volver a comprimir, así no pierde calidad).
   - Ogg: arma archivos .ogg con Opus (páginas, granulos y la suma de control CRC de Ogg).
   - WAV: el audio de un video o una nota, sin comprimir, para abrirlo en cualquier programa.
   - Opus con WebCodecs: comprime audio a .ogg directo en el equipo (para "Guardar solo el audio"). */
"use strict";
const Medios = (() => {
  /* ---------- Ogg (RFC 3533) con Opus (RFC 7845) ---------- */
  const TABLA = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let r = i << 24;
      for (let j = 0; j < 8; j++) r = (r & 0x80000000) ? ((r << 1) ^ 0x04c11db7) : (r << 1);
      t[i] = r >>> 0;
    }
    return t;
  })();
  function crc(b) {
    let c = 0;
    for (let i = 0; i < b.length; i++) c = ((c << 8) ^ TABLA[((c >>> 24) ^ b[i]) & 0xff]) >>> 0;
    return c >>> 0;
  }
  /* una página de Ogg con varios paquetes enteros */
  function pagina(paquetes, granulo, serie, secuencia, banderas) {
    const segs = [];
    paquetes.forEach(p => { let n = p.length; while (n >= 255) { segs.push(255); n -= 255; } segs.push(n); });
    const b = new Uint8Array(27 + segs.length + paquetes.reduce((a, p) => a + p.length, 0));
    const dv = new DataView(b.buffer);
    b.set([0x4f, 0x67, 0x67, 0x53], 0); // "OggS"
    b[5] = banderas;
    dv.setUint32(6, granulo % 4294967296, true);
    dv.setUint32(10, Math.floor(granulo / 4294967296), true);
    dv.setUint32(14, serie, true);
    dv.setUint32(18, secuencia, true);
    b[26] = segs.length;
    b.set(segs, 27);
    let o = 27 + segs.length;
    paquetes.forEach(p => { b.set(p, o); o += p.length; });
    dv.setUint32(22, crc(b), true);
    return b;
  }
  /* cuántas muestras (a 48 kHz) trae un paquete Opus, según su primer byte (TOC) */
  function muestras(p) {
    if (!p || !p.length) return 0;
    const toc = p[0], cfg = toc >> 3;
    const ms = cfg < 12 ? [10, 20, 40, 60][cfg & 3] : cfg < 16 ? [10, 20][cfg & 1] : [2.5, 5, 10, 20][cfg & 3];
    const c = toc & 3, n = c === 0 ? 1 : c === 3 ? (p.length > 1 ? p[1] & 0x3f : 1) : 2;
    return Math.round(ms * 48 * n);
  }
  function cabezaOpus(canales, preskip, tasa) {
    const b = new Uint8Array(19), dv = new DataView(b.buffer);
    b.set([79, 112, 117, 115, 72, 101, 97, 100], 0); // "OpusHead"
    b[8] = 1; b[9] = canales;
    dv.setUint16(10, preskip, true);
    dv.setUint32(12, tasa || 48000, true);
    return b;
  }
  function etiquetasOpus() {
    const v = new TextEncoder().encode("Alo!"), b = new Uint8Array(8 + 4 + v.length + 4), dv = new DataView(b.buffer);
    b.set([79, 112, 117, 115, 84, 97, 103, 115], 0); // "OpusTags"
    dv.setUint32(8, v.length, true);
    b.set(v, 12);
    return b;
  }
  /* paquetes Opus → archivo .ogg */
  function oggOpus(paquetes, cabeza) {
    const serie = (Math.random() * 4294967295) >>> 0, partes = [];
    let sec = 0, gran = 0;
    const head = cabeza && cabeza.length >= 19 && String.fromCharCode(...cabeza.slice(0, 8)) === "OpusHead" ? cabeza : cabezaOpus(1, 312, 48000);
    partes.push(pagina([head], 0, serie, sec++, 0x02));
    partes.push(pagina([etiquetasOpus()], 0, serie, sec++, 0));
    let actual = [], segs = 0;
    const cerrar = ultima => { partes.push(pagina(actual, gran, serie, sec++, ultima ? 0x04 : 0)); actual = []; segs = 0; };
    paquetes.forEach((p, i) => {
      const s = Math.floor(p.length / 255) + 1;
      if (segs + s > 255 || actual.length >= 50) cerrar(false);
      actual.push(p); segs += s; gran += muestras(p);
      if (i === paquetes.length - 1) cerrar(true);
    });
    if (!paquetes.length) partes.push(pagina([], 0, serie, sec++, 0x04));
    return new Blob(partes, { type: "audio/ogg" });
  }

  /* ---------- WebM (lo que graba Chrome / WebView2) → paquetes Opus ---------- */
  function leerId(b, o) {
    const x = b[o];
    let n = 1, m = 0x80;
    while (n <= 4 && !(x & m)) { n++; m >>= 1; }
    let id = 0;
    for (let i = 0; i < n; i++) id = id * 256 + b[o + i];
    return { id, n };
  }
  function leerTam(b, o) {
    const x = b[o];
    let n = 1, m = 0x80;
    while (n <= 8 && !(x & m)) { n++; m >>= 1; }
    let v = x & (m - 1), unos = v === m - 1;
    for (let i = 1; i < n; i++) { v = v * 256 + b[o + i]; if (b[o + i] !== 255) unos = false; }
    return { v, n, desconocido: unos };
  }
  /* entra a Segment, Cluster, Tracks, TrackEntry y BlockGroup; de lo demás salta el contenido */
  const ADENTRO = new Set([0x18538067, 0x1F43B675, 0x1654AE6B, 0xAE, 0xA0]);
  function opusDeWebm(buf) {
    const b = new Uint8Array(buf), paquetes = [];
    let o = 0, cabeza = null;
    while (o < b.length - 2) {
      const { id, n } = leerId(b, o);
      o += n;
      const t = leerTam(b, o);
      o += t.n;
      if (ADENTRO.has(id)) continue;
      if (t.desconocido) return null;
      const fin = Math.min(b.length, o + t.v);
      if (id === 0x63A2) cabeza = b.slice(o, fin); // CodecPrivate = OpusHead
      else if (id === 0x86 && String.fromCharCode(...b.slice(o, fin)) !== "A_OPUS") return null; // CodecID: solo Opus
      else if (id === 0xA3 || id === 0xA1) { // SimpleBlock / Block
        const pista = leerTam(b, o), banderas = b[o + pista.n + 2];
        if (((banderas >> 1) & 3) !== 0) return null; // con "lacing": no se usa en Chrome, así que no se maneja
        paquetes.push(b.slice(o + pista.n + 3, fin));
      }
      o = fin;
    }
    return paquetes.length ? { cabeza, paquetes } : null;
  }

  /* ---------- WAV (PCM de 16 bits) ---------- */
  function wav(buffer) {
    const canales = Math.min(2, buffer.numberOfChannels), n = buffer.length, tasa = buffer.sampleRate;
    const b = new ArrayBuffer(44 + n * canales * 2), dv = new DataView(b);
    const txt = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    txt(0, "RIFF"); dv.setUint32(4, 36 + n * canales * 2, true); txt(8, "WAVE"); txt(12, "fmt ");
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, canales, true); dv.setUint32(24, tasa, true);
    dv.setUint32(28, tasa * canales * 2, true); dv.setUint16(32, canales * 2, true); dv.setUint16(34, 16, true);
    txt(36, "data"); dv.setUint32(40, n * canales * 2, true);
    const datos = [];
    for (let c = 0; c < canales; c++) datos.push(buffer.getChannelData(c));
    let o = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < canales; c++) { const x = Math.max(-1, Math.min(1, datos[c][i])); dv.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true); o += 2; }
    return new Blob([b], { type: "audio/wav" });
  }
  /* el audio de un archivo (video o audio) ya decodificado, a 48 kHz */
  async function decodificar(blob) {
    const datos = await blob.arrayBuffer();
    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new Ctx(1, 1, 48000);
    return await new Promise((ok, no) => { const p = ctx.decodeAudioData(datos, ok, no); if (p && p.then) p.then(ok, no); });
  }

  /* ---------- Opus con WebCodecs (comprime en el equipo, sin servidor) ---------- */
  const hayOpus = () => typeof window.AudioEncoder === "function" && typeof window.AudioData === "function";
  async function opusDeAudio(buffer, kbps = 48) {
    if (!hayOpus()) throw new Error("Este equipo no sabe comprimir a Opus");
    const canales = Math.min(2, buffer.numberOfChannels), paquetes = [];
    let cabeza = null, fallo = null;
    const enc = new AudioEncoder({
      output: (trozo, meta) => {
        const p = new Uint8Array(trozo.byteLength);
        trozo.copyTo(p);
        paquetes.push(p);
        if (meta && meta.decoderConfig && meta.decoderConfig.description && !cabeza) cabeza = new Uint8Array(meta.decoderConfig.description.buffer || meta.decoderConfig.description);
      },
      error: e => { fallo = e; }
    });
    enc.configure({ codec: "opus", sampleRate: 48000, numberOfChannels: canales, bitrate: kbps * 1000 });
    const paso = 960, n = buffer.length;
    for (let i = 0; i < n; i += paso) {
      const k = Math.min(paso, n - i), datos = new Float32Array(k * canales);
      for (let c = 0; c < canales; c++) datos.set(buffer.getChannelData(c).subarray(i, i + k), c * k);
      const ad = new AudioData({ format: "f32-planar", sampleRate: 48000, numberOfFrames: k, numberOfChannels: canales, timestamp: Math.round(i / 48000 * 1e6), data: datos });
      enc.encode(ad);
      ad.close();
      if (fallo) throw fallo;
      if (enc.encodeQueueSize > 50) await new Promise(r => setTimeout(r, 0));
    }
    await enc.flush();
    enc.close();
    if (fallo) throw fallo;
    return oggOpus(paquetes, cabeza || cabezaOpus(canales, 312, 48000));
  }

  /* ---------- notas de voz ---------- */
  /* graba hasta que se llame a detener(); devuelve { blob (ogg), duracion (ms), onda (0–1024) } */
  async function grabar(alNivel) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("Este equipo no deja grabar audio");
    const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const tipo = ["audio/ogg;codecs=opus", "audio/webm;codecs=opus", "audio/webm"].find(t => MediaRecorder.isTypeSupported(t)) || "";
    const rec = new MediaRecorder(flujo, Object.assign({ audioBitsPerSecond: 32000 }, tipo ? { mimeType: tipo } : {}));
    const trozos = [], onda = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) trozos.push(e.data); };
    /* la onda: el volumen cada 100 ms (lo que dibuja WhatsApp en la nota) */
    let ctx = null, an = null, t = 0;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      an = ctx.createAnalyser(); an.fftSize = 512;
      ctx.createMediaStreamSource(flujo).connect(an);
      const datos = new Uint8Array(an.fftSize);
      t = setInterval(() => {
        an.getByteTimeDomainData(datos);
        let s = 0;
        for (let i = 0; i < datos.length; i++) { const x = (datos[i] - 128) / 128; s += x * x; }
        const nivel = Math.min(1, Math.sqrt(s / datos.length) * 3.2);
        onda.push(Math.round(nivel * 1024));
        if (alNivel) alNivel(nivel, onda.length * 100);
      }, 100);
    } catch (e) { /* sin onda */ }
    const inicio = performance.now();
    rec.start(250);
    const apagar = () => { clearInterval(t); flujo.getTracks().forEach(x => x.stop()); if (ctx) ctx.close().catch(() => {}); };
    return {
      cancelar() { try { rec.stop(); } catch (e) { /* ya estaba */ } apagar(); },
      detener() {
        return new Promise((ok, no) => {
          rec.onstop = async () => {
            apagar();
            const duracion = performance.now() - inicio;
            const crudo = new Blob(trozos, { type: rec.mimeType || tipo || "audio/webm" });
            try { ok({ blob: await aOgg(crudo), duracion, onda: reducirOnda(onda, 64) }); } catch (e) { no(e); }
          };
          try { rec.stop(); } catch (e) { no(e); }
        });
      }
    };
  }
  /* lo grabado → .ogg (Opus). Si ya es ogg, tal cual; si es WebM, se cambia de caja; si no, se vuelve a comprimir */
  async function aOgg(blob) {
    if (/ogg/.test(blob.type)) return new Blob([blob], { type: "audio/ogg" });
    const r = opusDeWebm(await blob.arrayBuffer());
    if (r) return oggOpus(r.paquetes, r.cabeza);
    return opusDeAudio(await decodificar(blob), 32);
  }
  function reducirOnda(l, n) {
    if (!l.length) return [];
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * l.length / n), b = Math.max(a + 1, Math.floor((i + 1) * l.length / n));
      out.push(Math.max(...l.slice(a, b)));
    }
    return out;
  }
  const minutos = ms => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

  /* bajar un blob con nombre (sirve para todo lo que se guarda) */
  function guardar(blob, nombre) {
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = nombre;
    docActivo().body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  return { oggOpus, opusDeWebm, muestras, crc, wav, decodificar, hayOpus, opusDeAudio, grabar, aOgg, minutos, guardar, reducirOnda };
})();
