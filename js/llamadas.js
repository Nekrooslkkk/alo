/* ALÓ! · llamadas.js — el audio de las llamadas de WhatsApp dentro de Aló! (voz).
   El micrófono y el parlante hablan con el servidor de Aló! por un WebSocket; el servidor se lo pasa a «alo-llamadas»
   (meowcaller), que habla con WhatsApp. Todo va en 16 kHz mono, de a 60 ms (960 muestras float32), el formato del
   códec MLow de WhatsApp: así no hay que convertir nada en el camino (menos lag).
   El procesamiento corre en AudioWorklets (otro hilo): la ventana de Aló! no se traba durante la llamada. */
"use strict";
const Llamadas = (() => {
  const MUESTRAS = 960;
  let audio = null;

  /* el micrófono necesita un origen seguro (Aló! para Windows, localhost o https) */
  const disponible = () => !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof AudioWorkletNode !== "undefined");

  const PROCESADORES = `
class Captura extends AudioWorkletProcessor {
  constructor() { super(); this.b = new Float32Array(${MUESTRAS}); this.n = 0; this.pico = 0; }
  process(entradas) {
    const c = entradas[0] && entradas[0][0];
    if (c) for (let k = 0; k < c.length; k++) {
      const v = c[k]; this.b[this.n++] = v; if (Math.abs(v) > this.pico) this.pico = Math.abs(v);
      if (this.n === ${MUESTRAS}) { this.port.postMessage({ f: this.b.slice(0), p: this.pico }); this.n = 0; this.pico = 0; }
    }
    return true;
  }
}
class Salida extends AudioWorkletProcessor {
  constructor() {
    super(); this.cola = []; this.act = null; this.i = 0;
    /* si se atrasa más de ~0,6 s se bota lo viejo: mejor un saltito que conversar con eco de satélite */
    this.port.onmessage = e => { if (this.cola.length > 10) this.cola.splice(0, this.cola.length - 4); this.cola.push(e.data); };
  }
  process(_, salidas) {
    const s = salidas[0][0];
    for (let k = 0; k < s.length; k++) {
      if (!this.act || this.i >= this.act.length) { this.act = this.cola.shift() || null; this.i = 0; }
      s[k] = this.act ? this.act[this.i++] : 0;
    }
    return true;
  }
}
registerProcessor("alo-captura", Captura);
registerProcessor("alo-salida", Salida);`;

  /* url: ws(s)://…/_alo/llamadas/audio?access_token=… · nivel(mio, suyo): para la luz del micrófono
     opc.opus: Telegram (48 kHz, el navegador codifica y decodifica Opus con WebCodecs); si no, WhatsApp (PCM 16 kHz) */
  async function empezarAudio(url, nivel = () => {}, opc = {}) {
    pararAudio();
    if (opc.opus) return empezarAudioOpus(url, nivel);
    const ctx = new AudioContext({ sampleRate: 16000, latencyHint: "interactive" });
    const mod = URL.createObjectURL(new Blob([PROCESADORES], { type: "text/javascript" }));
    await ctx.audioWorklet.addModule(mod);
    URL.revokeObjectURL(mod);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    const fuente = ctx.createMediaStreamSource(stream);
    const cap = new AudioWorkletNode(ctx, "alo-captura");
    const sal = new AudioWorkletNode(ctx, "alo-salida", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
    const mudo = ctx.createGain();
    mudo.gain.value = 0; // la captura corre pero tu voz no sale por tu propio parlante
    fuente.connect(cap); cap.connect(mudo); mudo.connect(ctx.destination);
    sal.connect(ctx.destination);
    const ws = new WebSocket(url);
    ws.binaryType = "arraybuffer";
    const a = { ctx, ws, stream, mudo: false, recibidos: 0, enviados: 0 };
    cap.port.onmessage = e => {
      if (ws.readyState === 1 && !a.mudo) { ws.send(e.data.f.buffer); a.enviados++; }
      nivel(a.mudo ? 0 : e.data.p, null);
    };
    ws.onmessage = e => {
      if (!(e.data instanceof ArrayBuffer) || e.data.byteLength !== MUESTRAS * 4) return;
      const f = new Float32Array(e.data);
      sal.port.postMessage(f, [f.buffer]);
      a.recibidos++;
      let p = 0; for (let k = 0; k < f.length; k += 8) p = Math.max(p, Math.abs(f[k]));
      nivel(null, p);
    };
    if (ctx.state === "suspended") await ctx.resume();
    /* en el celu: pantalla encendida, modo llamada (cancelación de eco del teléfono) y que no se pause */
    if (window.AloAndroid && window.AloAndroid.enLlamada) try { window.AloAndroid.enLlamada(true); } catch (e) { /* APK vieja */ }
    audio = a;
    return a;
  }
  /* Telegram: Opus de 20 ms (960 muestras a 48 kHz) */
  async function empezarAudioOpus(url, nivel) {
    const ctx = new AudioContext({ sampleRate: 48000, latencyHint: "interactive" });
    const mod = URL.createObjectURL(new Blob([PROCESADORES], { type: "text/javascript" }));
    await ctx.audioWorklet.addModule(mod);
    URL.revokeObjectURL(mod);
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    const fuente = ctx.createMediaStreamSource(stream);
    const cap = new AudioWorkletNode(ctx, "alo-captura");
    const sal = new AudioWorkletNode(ctx, "alo-salida", { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
    const cero = ctx.createGain(); cero.gain.value = 0;
    fuente.connect(cap); cap.connect(cero); cero.connect(ctx.destination); sal.connect(ctx.destination);
    const ws = new WebSocket(url);
    ws.binaryType = "arraybuffer";
    const a = { ctx, ws, stream, mudo: false, recibidos: 0, enviados: 0, opus: true };
    const enc = new AudioEncoder({
      output: chunk => { if (ws.readyState === 1 && !a.mudo) { const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b); ws.send(b.buffer); a.enviados++; } },
      error: () => {}
    });
    enc.configure({ codec: "opus", sampleRate: 48000, numberOfChannels: 1, bitrate: 32000, opus: { frameDuration: 20000 } });
    const dec = new AudioDecoder({
      output: d => { const f = new Float32Array(d.numberOfFrames); d.copyTo(f, { planeIndex: 0, format: "f32-planar" }); d.close(); sal.port.postMessage(f, [f.buffer]); let p = 0; for (let k = 0; k < f.length; k += 16) p = Math.max(p, Math.abs(f[k])); nivel(null, p); },
      error: () => {}
    });
    dec.configure({ codec: "opus", sampleRate: 48000, numberOfChannels: 1 });
    let t = 0, tr = 0;
    cap.port.onmessage = e => { /* 960 muestras a 48 kHz = 20 ms: un paquete Opus */
      nivel(a.mudo ? 0 : e.data.p, null);
      if (enc.state !== "configured") return;
      enc.encode(new AudioData({ format: "f32", sampleRate: 48000, numberOfFrames: e.data.f.length, numberOfChannels: 1, timestamp: t, data: e.data.f }));
      t += 20000;
    };
    ws.onmessage = e => {
      if (!(e.data instanceof ArrayBuffer) || !e.data.byteLength || dec.state !== "configured") return;
      dec.decode(new EncodedAudioChunk({ type: "key", timestamp: tr, data: e.data })); tr += 20000; a.recibidos++;
    };
    a.enc = enc; a.dec = dec;
    if (ctx.state === "suspended") await ctx.resume();
    if (window.AloAndroid && window.AloAndroid.enLlamada) try { window.AloAndroid.enLlamada(true); } catch (e) { /* APK vieja */ }
    audio = a;
    return a;
  }
  function pararAudio() {
    if (!audio) return;
    const a = audio; audio = null;
    try { if (a.enc && a.enc.state !== "closed") a.enc.close(); if (a.dec && a.dec.state !== "closed") a.dec.close(); } catch (e) { /* nada */ }
    if (window.AloAndroid && window.AloAndroid.enLlamada) try { window.AloAndroid.enLlamada(false); } catch (e) { /* APK vieja */ }
    try { a.ws.close(); } catch (e) { /* ya cerrado */ }
    a.stream.getTracks().forEach(t => t.stop());
    a.ctx.close().catch(() => {});
  }
  function silenciar(on) { if (audio) audio.mudo = !!on; }

  /* el timbre (sin archivos: dos tonos como los teléfonos de antes) */
  let timbre = null;
  function sonar(on) {
    if (!on) { if (timbre) { clearInterval(timbre.t); timbre.ctx.close().catch(() => {}); timbre = null; } return; }
    if (timbre) return;
    const ctx = new AudioContext(), t = { ctx };
    const ring = () => {
      const ahora = ctx.currentTime;
      [0, 0.45].forEach(d => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 440; o.type = "sine";
        const o2 = ctx.createOscillator(); o2.frequency.value = 480; o2.connect(g);
        g.gain.setValueAtTime(0, ahora + d); g.gain.linearRampToValueAtTime(0.12, ahora + d + 0.02); g.gain.setValueAtTime(0.12, ahora + d + 0.38); g.gain.linearRampToValueAtTime(0, ahora + d + 0.4);
        o.connect(g); g.connect(ctx.destination); o.start(ahora + d); o2.start(ahora + d); o.stop(ahora + d + 0.42); o2.stop(ahora + d + 0.42);
      });
    };
    ring(); t.t = setInterval(ring, 2600);
    timbre = t;
  }
  /* ---------- VIDEO (videollamadas): cámara → H.264 (WebCodecs) → WhatsApp; su H.264 → pantalla ----------
     WhatsApp usa H.264 (Annex B). meowcaller no codifica imágenes: lo hace el navegador (WebCodecs, por hardware
     cuando hay). 640×480, 15 cuadros por segundo: liviano para el PC y para el celu. */
  let video = null;
  const CODEC = "avc1.42E01F"; // H.264 Baseline 3.1: lo que entiende cualquier WhatsApp
  const hayVideo = () => typeof VideoEncoder !== "undefined" && typeof VideoDecoder !== "undefined" && disponible();
  const esClave = au => { // ¿trae SPS (7) o IDR (5)? → cuadro completo
    for (let i = 0; i + 4 < au.length; i++) {
      if (au[i] === 0 && au[i + 1] === 0 && (au[i + 2] === 1 || (au[i + 2] === 0 && au[i + 3] === 1))) {
        const t = au[i + (au[i + 2] === 1 ? 3 : 4)] & 31;
        if (t === 5 || t === 7) return true;
      }
    }
    return false;
  };
  /* url: ws(s)://…/_alo/llamadas/video?access_token=… · local: <video> (tu cámara) · lienzo: <canvas> (su video) */
  /* 0.9.5 · hay cámaras (y celus) que mandan la imagen achicada dentro de un cuadro negro. Aquí se busca ese borde y se recorta: devuelve qué
     pedazo es imagen de verdad, en fracciones, o null si no hay borde. Si está todo oscuro no se toca nada */
  const LUPA = 48;
  let lupa = null;
  function marcoNegro(fuente) {
    if (!lupa) { lupa = document.createElement("canvas"); lupa.width = lupa.height = LUPA; lupa.x = lupa.getContext("2d", { willReadFrequently: true }); }
    lupa.x.drawImage(fuente, 0, 0, LUPA, LUPA);
    const d = lupa.x.getImageData(0, 0, LUPA, LUPA).data, negro = (x, y) => { const i = (y * LUPA + x) * 4; return d[i] < 20 && d[i + 1] < 20 && d[i + 2] < 20; };
    const fila = y => { for (let x = 0; x < LUPA; x++) if (!negro(x, y)) return false; return true; }, col = x => { for (let y = 0; y < LUPA; y++) if (!negro(x, y)) return false; return true; };
    let a = 0, b = LUPA - 1, i = 0, e = LUPA - 1;
    while (a < b && fila(a)) a++; while (b > a && fila(b)) b--; while (i < e && col(i)) i++; while (e > i && col(e)) e--;
    const an = e - i + 1, al = b - a + 1;
    if (an < LUPA * .25 || al < LUPA * .25) return null;
    const par = (m, n) => Math.abs(m - n) <= 3 && Math.min(m, n) >= 2, lados = par(i, LUPA - 1 - e), arriba = par(a, LUPA - 1 - b); /* un marco es parejo a los dos lados; una sombra no */
    if (!lados && !arriba) return null;
    return { x: lados ? (i + .5) / LUPA : 0, y: arriba ? (a + .5) / LUPA : 0, w: lados ? (an - 1) / LUPA : 1, h: arriba ? (al - 1) / LUPA : 1 };
  }
  const casi = (a, b) => (!a && !b) || !!(a && b && ["x", "y", "w", "h"].every(k => Math.abs(a[k] - b[k]) < .05));
  /* solo cambia si lo ve igual dos veces seguidas (que no salte la imagen) */
  function vigia() { let n = 0, visto = null, corte = null; return f => { if (n++ % 20 === 0) { try { const m = marcoNegro(f); if (casi(m, visto) && !casi(m, corte)) corte = m; visto = m; } catch (e) { /* sin recorte */ } } return corte; }; }

  async function empezarVideo(url, local, lienzo, opc = {}) {
    pararVideo();
    const vp8 = !!opc.vp8, codec = vp8 ? "vp8" : CODEC, clave = vp8 ? (au => (au[0] & 1) === 0) : esClave; // Telegram: VP8
    const v = { ws: null, stream: null, enc: null, dec: null, t: 0, n: 0, clave: true, recibidos: 0, enviados: 0, camara: true, giro: 0 };
    video = v;
    const ws = new WebSocket(url);
    ws.binaryType = "arraybuffer";
    v.ws = ws;
    /* el video de cada persona en una llamada grupal: un decodificador por cuadro. opc.cuadro(con) da el lienzo donde va */
    v.varios = new Map();
    const deUno = b => {
      const con = new TextDecoder().decode(b.subarray(3, 3 + b[2])), au = b.subarray(3 + b[2]); let q = v.varios.get(con);
      if (!q) {
        const l = opc.cuadro && opc.cuadro(con); if (!l || v.varios.size >= 12) return; const x = l.getContext("2d"); q = { n: 0, espera: true, giro: 0 }; v.varios.set(con, q);
        const armar = () => { q.dec = new VideoDecoder({ output: f => { const lado = q.giro % 2, an = lado ? f.displayHeight : f.displayWidth, al = lado ? f.displayWidth : f.displayHeight; if (l.width !== an || l.height !== al) { l.width = an; l.height = al; } x.setTransform(1, 0, 0, 1, an / 2, al / 2); x.rotate(q.giro * Math.PI / 2); x.drawImage(f, -f.displayWidth / 2, -f.displayHeight / 2); f.close(); if (!q.visto) { q.visto = true; if (opc.alVer) opc.alVer(con); } }, error: e => { if (opc.alError) opc.alError("decodificar (grupo): " + e.message); q.espera = true; armar(); } }); q.dec.configure({ codec, optimizeForLatency: true }); }; armar();
      }
      q.giro = b[1]; const k = clave(au); if (q.espera && !k) return; q.espera = false; try { q.dec.decode(new EncodedVideoChunk({ type: k ? "key" : "delta", timestamp: q.n++ * 66666, data: au })); v.recibidos++; } catch (er) { q.espera = true; }
    };
    /* su video */
    const ctx = lienzo.getContext("2d"), suMarco = vigia();
    v.dec = new VideoDecoder({
      output: f => {
        /* se gira y se recorta AQUÍ, al dibujar: girar el cuadro entero con CSS lo dejaba chico en medio de lo negro */
        const c = suMarco(f) || { x: 0, y: 0, w: 1, h: 1 }, sw = Math.round(f.displayWidth * c.w), sh = Math.round(f.displayHeight * c.h), lado = v.giro % 2, an = lado ? sh : sw, al = lado ? sw : sh;
        if (lienzo.width !== an || lienzo.height !== al) { lienzo.width = an; lienzo.height = al; if (opc.alMedir) opc.alMedir(an, al); }
        ctx.setTransform(1, 0, 0, 1, an / 2, al / 2); ctx.rotate(v.giro * Math.PI / 2);
        ctx.drawImage(f, f.displayWidth * c.x, f.displayHeight * c.y, sw, sh, -sw / 2, -sh / 2, sw, sh); f.close();
        if (opc.alVer) opc.alVer();
      },
      error: e => { if (opc.alError) opc.alError("decodificar: " + e.message); v.esperaClave = true; try { v.dec.reset(); v.dec.configure({ codec, optimizeForLatency: true }); } catch (er) { /* nada */ } }
    });
    v.dec.configure({ codec, optimizeForLatency: true });
    v.esperaClave = true;
    ws.onmessage = e => {
      if (typeof e.data === "string") { try { const m = JSON.parse(e.data); if (m.keyframe) v.clave = true; } catch (er) { /* nada */ } return; }
      const au = new Uint8Array(e.data); if (au[0] === 0xAA && !vp8) return deUno(au); const esK = clave(au);
      if (v.esperaClave && !esK) return; // el decodificador parte con un cuadro completo
      v.esperaClave = false;
      try { v.dec.decode(new EncodedVideoChunk({ type: esK ? "key" : "delta", timestamp: v.recibidos * 66666, data: au })); v.recibidos++; } catch (er) { v.esperaClave = true; }
    };
    /* tu cámara */
    v.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 15, max: 20 }, facingMode: "user" } });
    local.srcObject = v.stream; local.muted = true; local.playsInline = true;
    await local.play().catch(() => {});
    v.enc = new VideoEncoder({
      output: chunk => {
        if (ws.readyState !== 1) return;
        const b = new Uint8Array(chunk.byteLength); chunk.copyTo(b);
        ws.send(b.buffer); v.enviados++;
      },
      error: e => { if (opc.alError) opc.alError("codificar: " + e.message); }
    });
    /* la tuya va sin marco negro y llenando su cuadro, a lo más de 640 de largo (lo que aguanta la llamada) */
    const miMarco = vigia(), salida = document.createElement("canvas"), sx = salida.getContext("2d"), k0 = Math.min(1, 640 / Math.max(local.videoWidth || 640, local.videoHeight || 480));
    const ancho = Math.round((local.videoWidth || 640) * k0 / 2) * 2, alto = Math.round((local.videoHeight || 480) * k0 / 2) * 2;
    salida.width = ancho; salida.height = alto;
    v.enc.configure(Object.assign({ codec, width: ancho - (ancho % 2), height: alto - (alto % 2), bitrate: 600000, framerate: 15, latencyMode: "realtime" }, vp8 ? {} : { avc: { format: "annexb" } }));
    /* 15 cuadros por segundo desde el <video> (anda igual en el PC y en el celu) */
    v.t = setInterval(() => {
      if (!v.camara || local.readyState < 2 || v.enc.encodeQueueSize > 2) return;
      const c = miMarco(local) || { x: 0, y: 0, w: 1, h: 1 }, vw = local.videoWidth * c.w, vh = local.videoHeight * c.h, k = Math.min(vw / ancho, vh / alto), rw = ancho * k, rh = alto * k;
      sx.drawImage(local, local.videoWidth * c.x + (vw - rw) / 2, local.videoHeight * c.y + (vh - rh) / 2, rw, rh, 0, 0, ancho, alto);
      local.style.transform = c.w < 1 || c.h < 1 ? "scale(" + (1 / Math.min(c.w, c.h)).toFixed(3) + ")" : "";
      const f = new VideoFrame(salida, { timestamp: v.n * 66666 });
      v.enc.encode(f, { keyFrame: v.clave || v.n % 90 === 0 });
      v.clave = false; v.n++;
      f.close();
    }, 66);
    return v;
  }
  function pararVideo() {
    if (!video) return;
    const v = video; video = null;
    clearInterval(v.t);
    try { v.ws.close(); } catch (e) { /* ya cerrado */ }
    if (v.stream) v.stream.getTracks().forEach(t => t.stop());
    try { if (v.enc && v.enc.state !== "closed") v.enc.close(); } catch (e) { /* nada */ }
    try { if (v.dec && v.dec.state !== "closed") v.dec.close(); } catch (e) { /* nada */ }
    if (v.varios) v.varios.forEach(q => { try { if (q.dec.state !== "closed") q.dec.close(); } catch (e) { /* nada */ } });
  }
  function camara(on) { if (video) { video.camara = !!on; if (on) video.clave = true; if (video.stream) video.stream.getVideoTracks().forEach(t => { t.enabled = !!on; }); } }
  function girar(n) { if (video) video.giro = n || 0; }

  /* ---------- ALÓ! A ALÓ! (WebRTC directo; las señales van por tu servidor como eventos m.call.* de Matrix) ----------
     manda(tipo, contenido): publica el evento en el chat · ui: { alEstado(e), local: <video>, remoto: <video> } */
  let rtc = null;
  const ICE = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
  const nuevoId = () => "alo" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  function armarRTC(callId, manda, ui, video) {
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const r = { pc, callId, party: nuevoId(), manda, ui, video, cands: [], t: 0, stream: null, estado: "llamando", desde: Date.now() };
    pc.onicecandidate = e => {
      if (!e.candidate) return;
      r.cands.push({ candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex });
      clearTimeout(r.t); /* de a tandas (menos eventos en el chat) */
      r.t = setTimeout(() => { const c = r.cands.splice(0); if (c.length) manda("m.call.candidates", { call_id: callId, party_id: r.party, version: "1", candidates: c }); }, 150);
    };
    pc.ontrack = e => { if (ui.remoto && e.streams[0]) { ui.remoto.srcObject = e.streams[0]; ui.remoto.play().catch(() => {}); } };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState;
      if (s === "connected" && r.estado !== "en-llamada") { r.estado = "en-llamada"; r.activa = Date.now(); ui.alEstado({ estado: "en-llamada", activa: r.activa }); medirRTC(r); }
      if (s === "failed") colgarRTC("ice_failed");
    };
    rtc = r;
    return r;
  }
  /* las luces de voz de Aló! a Aló!: mide tu micrófono y lo que llega (10 veces por segundo) */
  function medirRTC(r) {
    if (!r.ui.nivel || !r.stream || r.medidor) return;
    try {
      const ctx = new AudioContext(), oido = s => { const a = ctx.createAnalyser(); a.fftSize = 512; ctx.createMediaStreamSource(s).connect(a); return a; };
      const yo = oido(r.stream), suyo = r.ui.remoto && r.ui.remoto.srcObject ? oido(r.ui.remoto.srcObject) : null, b = new Float32Array(512);
      const pico = a => { a.getFloatTimeDomainData(b); let p = 0; for (let i = 0; i < b.length; i += 4) p = Math.max(p, Math.abs(b[i])); return p; };
      r.medidor = { ctx, t: setInterval(() => r.ui.nivel(pico(yo), suyo ? pico(suyo) : 0), 100) };
    } catch (e) { /* sin luces: la llamada sigue igual */ }
  }
  async function medios(r, video) {
    r.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      video: video ? { width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 20 } } : false });
    if (rtc !== r) { r.stream.getTracks().forEach(t => t.stop()); throw new Error("colgada"); } /* colgaste mientras se prendía el micrófono */
    r.stream.getTracks().forEach(t => r.pc.addTrack(t, r.stream));
    if (r.ui.local && video) { r.ui.local.srcObject = r.stream; r.ui.local.muted = true; r.ui.local.play().catch(() => {}); }
    if (window.AloAndroid && window.AloAndroid.enLlamada) try { window.AloAndroid.enLlamada(true); } catch (e) { /* APK vieja */ }
  }
  async function llamarRTC(manda, ui, video) {
    const r = armarRTC(nuevoId(), manda, ui, video);
    await medios(r, video);
    const oferta = await r.pc.createOffer();
    await r.pc.setLocalDescription(oferta);
    await manda("m.call.invite", { call_id: r.callId, party_id: r.party, version: "1", lifetime: 60000, offer: { type: "offer", sdp: oferta.sdp }, "cl.alo.video": !!video });
    r.vence = setTimeout(() => { if (rtc === r && r.estado !== "en-llamada") colgarRTC("invite_timeout"); }, 60000);
    return r;
  }
  /* señal que llegó del otro (por el servidor) */
  async function senalRTC(e, alSonar) {
    const c = e.content || {};
    if (e.type === "m.call.invite") {
      if (rtc) return; // ocupado
      const pend = { callId: c.call_id, oferta: c.offer, video: !!c["cl.alo.video"] || /m=video/.test((c.offer || {}).sdp || ""), cands: [], de: e.sender };
      senalRTC.pendiente = pend;
      return alSonar(pend);
    }
    const p = senalRTC.pendiente;
    if (e.type === "m.call.candidates") {
      if (rtc && rtc.callId === c.call_id) { for (const x of c.candidates || []) await rtc.pc.addIceCandidate(x).catch(() => {}); }
      else if (p && p.callId === c.call_id) p.cands.push(...(c.candidates || []));
      return;
    }
    if (e.type === "m.call.answer" && rtc && rtc.callId === c.call_id && c.answer) {
      await rtc.pc.setRemoteDescription({ type: "answer", sdp: c.answer.sdp });
      rtc.estado = "conectando"; rtc.ui.alEstado({ estado: "conectando" });
      return;
    }
    if ((e.type === "m.call.hangup" || e.type === "m.call.reject") && ((rtc && rtc.callId === c.call_id) || (p && p.callId === c.call_id))) {
      senalRTC.pendiente = null;
      if (rtc && rtc.callId === c.call_id) terminarRTC(c.reason || "colgó");
      else if (p && p.ui) p.ui.alEstado({ estado: "terminada", motivo: "colgó" });
      if (p && p.alTerminar) p.alTerminar();
    }
  }
  async function contestarRTC(manda, ui) {
    const p = senalRTC.pendiente;
    if (!p) return;
    senalRTC.pendiente = null;
    const r = armarRTC(p.callId, manda, ui, p.video);
    await r.pc.setRemoteDescription({ type: "offer", sdp: p.oferta.sdp });
    for (const x of p.cands) await r.pc.addIceCandidate(x).catch(() => {});
    await medios(r, p.video);
    const resp = await r.pc.createAnswer();
    await r.pc.setLocalDescription(resp);
    await manda("m.call.answer", { call_id: r.callId, party_id: r.party, version: "1", answer: { type: "answer", sdp: resp.sdp } });
    r.estado = "conectando"; ui.alEstado({ estado: "conectando" });
  }
  function rechazarRTC(manda) {
    const p = senalRTC.pendiente;
    senalRTC.pendiente = null;
    if (p) manda("m.call.reject", { call_id: p.callId, party_id: nuevoId(), version: "1" });
  }
  function terminarRTC(motivo) {
    const r = rtc;
    if (!r) return;
    rtc = null;
    clearTimeout(r.vence);
    if (r.medidor) { clearInterval(r.medidor.t); r.medidor.ctx.close().catch(() => {}); }
    try { r.pc.close(); } catch (e) { /* ya cerrada */ }
    if (r.stream) r.stream.getTracks().forEach(t => t.stop());
    if (window.AloAndroid && window.AloAndroid.enLlamada) try { window.AloAndroid.enLlamada(false); } catch (e) { /* APK vieja */ }
    r.ui.alEstado({ estado: "terminada", motivo });
  }
  function colgarRTC(motivo = "user_hangup") {
    const r = rtc;
    if (!r) return;
    r.manda("m.call.hangup", { call_id: r.callId, party_id: r.party, version: "1", reason: motivo });
    terminarRTC(motivo);
  }
  function silenciarRTC(on) { if (rtc && rtc.stream) rtc.stream.getAudioTracks().forEach(t => { t.enabled = !on; }); }
  function camaraRTC(on) { if (rtc && rtc.stream) rtc.stream.getVideoTracks().forEach(t => { t.enabled = !!on; }); }

  return { disponible, empezarAudio, pararAudio, silenciar, sonar, enCurso: () => audio, MUESTRAS, hayVideo, empezarVideo, pararVideo, camara, girar, marcoNegro, videoEnCurso: () => video,
    llamarRTC, senalRTC, contestarRTC, rechazarRTC, colgarRTC, silenciarRTC, camaraRTC, rtc: () => rtc, pendienteRTC: () => senalRTC.pendiente };
})();
