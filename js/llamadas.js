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

  /* url: ws(s)://…/_alo/llamadas/audio?access_token=… · nivel(mio, suyo): para la luz del micrófono */
  async function empezarAudio(url, nivel = () => {}) {
    pararAudio();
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
  function pararAudio() {
    if (!audio) return;
    const a = audio; audio = null;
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
  async function empezarVideo(url, local, lienzo, opc = {}) {
    pararVideo();
    const v = { ws: null, stream: null, enc: null, dec: null, t: 0, n: 0, clave: true, recibidos: 0, enviados: 0, camara: true, giro: 0 };
    video = v;
    const ws = new WebSocket(url);
    ws.binaryType = "arraybuffer";
    v.ws = ws;
    /* su video */
    const ctx = lienzo.getContext("2d");
    v.dec = new VideoDecoder({
      output: f => {
        if (lienzo.width !== f.displayWidth || lienzo.height !== f.displayHeight) { lienzo.width = f.displayWidth; lienzo.height = f.displayHeight; }
        ctx.drawImage(f, 0, 0); f.close();
        lienzo.style.transform = v.giro ? "rotate(" + v.giro * 90 + "deg)" : "";
        if (opc.alVer) opc.alVer();
      },
      error: e => { if (opc.alError) opc.alError("decodificar: " + e.message); v.esperaClave = true; try { v.dec.reset(); v.dec.configure({ codec: CODEC, optimizeForLatency: true }); } catch (er) { /* nada */ } }
    });
    v.dec.configure({ codec: CODEC, optimizeForLatency: true });
    v.esperaClave = true;
    ws.onmessage = e => {
      if (typeof e.data === "string") { try { const m = JSON.parse(e.data); if (m.keyframe) v.clave = true; } catch (er) { /* nada */ } return; }
      const au = new Uint8Array(e.data), clave = esClave(au);
      if (v.esperaClave && !clave) return; // el decodificador parte con un cuadro completo
      v.esperaClave = false;
      try { v.dec.decode(new EncodedVideoChunk({ type: clave ? "key" : "delta", timestamp: v.recibidos * 66666, data: au })); v.recibidos++; } catch (er) { v.esperaClave = true; }
    };
    /* tu cámara */
    v.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 15, max: 20 }, facingMode: "user" } });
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
    const ancho = local.videoWidth || 640, alto = local.videoHeight || 480;
    v.enc.configure({ codec: CODEC, width: ancho - (ancho % 2), height: alto - (alto % 2), bitrate: 600000, framerate: 15, latencyMode: "realtime", avc: { format: "annexb" } });
    /* 15 cuadros por segundo desde el <video> (anda igual en el PC y en el celu) */
    v.t = setInterval(() => {
      if (!v.camara || local.readyState < 2 || v.enc.encodeQueueSize > 2) return;
      const f = new VideoFrame(local, { timestamp: v.n * 66666 });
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
  }
  function camara(on) { if (video) { video.camara = !!on; if (on) video.clave = true; if (video.stream) video.stream.getVideoTracks().forEach(t => { t.enabled = !!on; }); } }
  function girar(n) { if (video) video.giro = n || 0; }

  return { disponible, empezarAudio, pararAudio, silenciar, sonar, enCurso: () => audio, MUESTRAS, hayVideo, empezarVideo, pararVideo, camara, girar, videoEnCurso: () => video };
})();
