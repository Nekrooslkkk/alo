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
    audio = a;
    return a;
  }
  function pararAudio() {
    if (!audio) return;
    const a = audio; audio = null;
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
  return { disponible, empezarAudio, pararAudio, silenciar, sonar, enCurso: () => audio, MUESTRAS };
})();
