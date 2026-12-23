/* ALÓ! · estudio.js — el Estudio del Reproductor (0.9): lo que Spotify no deja hacer con una canción, para quien la quiere cantar,
   sacar o estudiar. Quitar la voz, cambiar el tono sin cambiar la velocidad (y al revés), repetir un pedazo, ecualizador de 10 bandas,
   saber el BPM y la tonalidad, letra que avanza sola (la escribes tú o pegas un .lrc) y grabarte cantando encima.
   Todo con Web Audio, en tu equipo: la canción no sale de aquí. Sin librerías. */
"use strict";
const Estudio = (() => {
  const BANDAS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000], NORMAL = { voz: 0, tono: 0, vel: 1, eq: BANDAS.map(() => 0), sala: 0 };
  const PUESTAS = { "Plano": [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "Rock": [4, 3, 2, 0, -1, 0, 2, 3, 4, 4], "Cumbia": [5, 5, 3, 1, 0, 0, 1, 2, 3, 2], "Voz al frente": [-3, -2, -1, 1, 3, 4, 4, 3, 1, 0], "Más bajo": [7, 6, 4, 2, 0, 0, 0, 0, 0, 0], "Audífonos chicos": [6, 5, 3, 0, -1, 0, 1, 2, 3, 3], "Radio AM": [-12, -12, -8, 0, 4, 5, 3, -4, -12, -12] };
  const NOTAS = ["Do", "Do♯", "Re", "Mi♭", "Mi", "Fa", "Fa♯", "Sol", "La♭", "La", "Si♭", "Si"], CIFRA = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
  const A = Object.assign({}, NORMAL, { eq: NORMAL.eq.slice() }), bucle = { a: null, b: null, reloj: 0 };
  let api = null, ctx = null, N = null, caja = null, vista = "", puesta = "Plano";

  /* ---------- el sonido ----------
     canción → tono (js/tono.js) → 10 bandas → quitar voz → sala → parlantes. Si no tocas nada, va por el camino derecho. */
  /* 0.9.10 · se arma UNA sola vez aunque gires la perilla mientras tanto (antes quedaban varios circuitos cruzados: de ahí el pito y el silencio), y nunca más se
     desconecta nada: hay dos caminos, el derecho y el del Estudio, y se pasa de uno a otro subiendo y bajando su volumen */
  let armando = null;
  const armar = () => (N ? Promise.resolve(N) : (armando = armando || construir().finally(() => { armando = null; })));
  async function construir() {
    const { ctx: c, fuente, anal } = api.sonido(); if (!c || !fuente) return null;
    ctx = c; let hayTono = false; if (ctx.audioWorklet) hayTono = await ctx.audioWorklet.addModule("js/tono.js?v=" + VERSION).then(() => true, () => false);
    const g = v => { const x = ctx.createGain(); x.gain.value = v; return x; }, bq = (t, f, q) => { const x = ctx.createBiquadFilter(); x.type = t; x.frequency.value = f; if (q) x.Q.value = q; return x; };
    const n = { fuente, anal, sale: g(1), seco: g(1), mojado: g(0), tono: null, oreja: ctx.createAnalyser() }; Object.defineProperty(n, "derecho", { get: () => n.quiere === false || n.quiere === undefined });
    if (hayTono) try { n.tono = new AudioWorkletNode(ctx, "alo-tono", { outputChannelCount: [2] }); n.tono.onprocessorerror = () => curar("se cayó el cambio de tono"); } catch (e) { n.tono = null; } /* sin AudioWorklet: todo lo demás funciona */
    n.eq = BANDAS.map((f, i) => { const x = bq(i === 0 ? "lowshelf" : i === 9 ? "highshelf" : "peaking", f, 1.1); return x; });
    n.eq.reduce((a, b) => { a.connect(b); return b; });
    /* la voz casi siempre está al centro: se resta un lado del otro y se devuelven los bajos y los brillos del centro */
    const abre = ctx.createChannelSplitter(2), cierra = ctx.createChannelMerger(2), izq = g(1), der = g(-1), lado = g(1), medio1 = g(.5), medio2 = g(.5), centro = g(1), bajo = bq("lowpass", 130, .7), alto = bq("highpass", 9000, .7);
    n.limpio = g(1); n.sinVoz = g(0);
    n.eq[9].connect(n.limpio); n.eq[9].connect(abre);
    abre.connect(izq, 0); abre.connect(der, 1); izq.connect(lado); der.connect(lado); abre.connect(medio1, 0); abre.connect(medio2, 1); medio1.connect(centro); medio2.connect(centro); centro.connect(bajo); centro.connect(alto);
    const suma = g(1); lado.connect(suma); bajo.connect(suma); alto.connect(suma); suma.connect(cierra, 0, 0); suma.connect(cierra, 0, 1); cierra.connect(n.sinVoz);
    n.limpio.connect(n.sale); n.sinVoz.connect(n.sale);
    n.sala = g(0); const conv = ctx.createConvolver(); conv.buffer = eco(1.9); n.limpio.connect(conv); n.sinVoz.connect(conv); conv.connect(n.sala); n.sala.connect(n.sale);
    /* todo listo: se enchufa de una vez, sin cortar lo que suena */
    n.sale.connect(n.mojado); n.sale.connect(n.oreja); n.seco.connect(n.anal); n.mojado.connect(n.anal); if (n.tono) { n.fuente.connect(n.tono); n.tono.connect(n.eq[0]); } else n.fuente.connect(n.eq[0]); n.fuente.connect(n.seco); try { n.fuente.disconnect(n.anal); } catch (e) { /* no estaba */ }
    clearInterval(construir.ojo); construir.ojo = setInterval(vigilar, 1500); return (N = n);
  }
  function eco(s) { const l = Math.floor(ctx.sampleRate * s), b = ctx.createBuffer(2, l, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < l; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / l, 2.6) * .5; } return b; }
  const suave = (p, v) => p.setTargetAtTime(v, ctx.currentTime, .03);
  async function aplicar() {
    const m = api.medio();
    if (m) { m.preservesPitch = true; if (m.playbackRate !== A.vel) m.playbackRate = A.vel; }
    const algo = () => A.voz > 0 || A.tono !== 0 || A.sala > 0 || A.eq.some(x => x) || !!G.rec;
    if (!algo() && !N) return;
    const n = await armar(); if (!n) return; /* de aquí para abajo se lee lo que hay AHORA en las perillas */
    const quiere = n.quiere = algo(); suave(n.seco.gain, quiere ? 0 : 1); suave(n.mojado.gain, quiere ? 1 : 0);
    if (n.tono) n.tono.parameters.get("r").value = Math.pow(2, A.tono / 12); else if (A.tono && !aplicar.dicho) { aplicar.dicho = true; api.avisar("Sin cambio de tono", "Este equipo no tiene lo que se necesita para cambiar el tono. Lo demás del Estudio funciona."); }
    n.eq.forEach((x, i) => suave(x.gain, A.eq[i]));
    suave(n.sinVoz.gain, A.voz * 1.1); suave(n.limpio.gain, 1 - A.voz); suave(n.sala.gain, A.sala * .55);
  }

  /* si algo se echa a perder igual (un número roto en un filtro lo deja mudo para siempre), se nota solo y se arma de nuevo */
  let malas = 0;
  function vigilar() {
    const n = N, m = api.medio(); if (!n || n.derecho || !m || m.paused || m.muted || !m.volume || ctx.state !== "running") { malas = 0; return; }
    const d = new Float32Array(n.oreja.fftSize); n.oreja.getFloatTimeDomainData(d); if (d.some(x => !Number.isFinite(x))) return curar("sonido roto");
    const e = n.ojoFuente || (n.ojoFuente = ctx.createAnalyser()); if (!n.oida) { n.fuente.connect(e); n.oida = true; } const f = new Float32Array(e.fftSize); e.getFloatTimeDomainData(f); const p = x => Math.sqrt(x.reduce((s, y) => s + y * y, 0) / x.length);
    malas = p(f) > .01 && p(d) < 1e-5 && A.voz < .9 ? malas + 1 : 0; if (malas >= 3) curar("quedó mudo");
  }
  function curar(por) { const n = N; if (!n) return; malas = 0; N = null; clearInterval(construir.ojo); if (window.App && App.anotarError) App.anotarError("Estudio: " + por + ", se armó de nuevo"); try { n.fuente.disconnect(); n.seco.disconnect(); n.mojado.disconnect(); if (n.tono) n.tono.disconnect(); } catch (e) { /* ya estaba suelto */ } n.fuente.connect(n.anal); aplicar(); }

  /* ---------- repetir un pedazo ---------- */
  function ponerBucle() { clearInterval(bucle.reloj); if (bucle.a == null || bucle.b == null) return; bucle.reloj = setInterval(() => { const m = api.medio(); if (m && !m.paused && (m.currentTime >= bucle.b || m.currentTime < bucle.a - .4)) m.currentTime = bucle.a; }, 25); }

  /* ---------- BPM y tonalidad ---------- */
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let l = 2; l <= n; l <<= 1) { const a = -2 * Math.PI / l, cr = Math.cos(a), ci = Math.sin(a); for (let i = 0; i < n; i += l) { let wr = 1, wi = 0; for (let k = 0; k < l / 2; k++) { const u = i + k, v = u + l / 2, xr = re[v] * wr - im[v] * wi, xi = re[v] * wi + im[v] * wr; re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi; const t = wr * cr - wi * ci; wi = wr * ci + wi * cr; wr = t; } } }
  }
  function medir(x, fs) { /* x: la canción en mono. → { bpm, nota (0-11), menor } */
    const F = 512, S = 128, cuadros = Math.floor((x.length - F) / S), on = new Float32Array(Math.max(0, cuadros)), re = new Float64Array(F), im = new Float64Array(F);
    let antes = new Float32Array(F / 2);
    for (let c = 0; c < cuadros; c++) { for (let i = 0; i < F; i++) { re[i] = x[c * S + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / F)); im[i] = 0; } fft(re, im); const ya = new Float32Array(F / 2); let s = 0; for (let i = 1; i < F / 2; i++) { ya[i] = Math.log1p(40 * Math.hypot(re[i], im[i])); const d = ya[i] - antes[i]; if (d > 0) s += d; } on[c] = s; antes = ya; }
    const paso = fs / S, k = Math.round(paso * .4), lim = new Float32Array(cuadros); let ac = 0;
    for (let i = 0; i < cuadros; i++) { ac += on[i]; if (i >= k) ac -= on[i - k]; lim[i] = Math.max(0, on[i] - ac / Math.min(i + 1, k)); }
    const auto = l => { let s = 0; const a = Math.floor(l), z = l - a; for (let i = 0; i + a + 1 < cuadros; i++) s += lim[i] * (lim[i + a] * (1 - z) + lim[i + a + 1] * z); return s / (cuadros - a); };
    let bpm = 0, mejor = 0;
    for (let b = 60; b < 190; b += .5) { const l = paso * 60 / b, p = (auto(l) + .5 * auto(l * 2) + .25 * auto(l * 4)) * Math.exp(-.5 * Math.pow(Math.log2(b / 112) / .75, 2)); if (p > mejor) { mejor = p; bpm = b; } }
    const G2 = 4096, cr = new Float64Array(12), r2 = new Float64Array(G2), i2 = new Float64Array(G2);
    for (let p = 0; p + G2 < x.length; p += G2) { for (let i = 0; i < G2; i++) { r2[i] = x[p + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / G2)); i2[i] = 0; } fft(r2, i2); for (let i = 3; i < G2 / 2; i++) { const f = i * fs / G2; if (f < 60) continue; if (f > 1500) break; const m = Math.hypot(r2[i], i2[i]); if (m < Math.hypot(r2[i - 1], i2[i - 1]) || m < Math.hypot(r2[i + 1], i2[i + 1])) continue; cr[((Math.round(12 * Math.log2(f / 440)) + 9) % 12 + 12) % 12] += Math.sqrt(m); } }
    /* los perfiles de Krumhansl: cuánto «pesa» cada nota en una tonalidad mayor y en una menor */
    const MA = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], ME = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
    const corr = (p, t) => { const a = cr.reduce((s, v) => s + v, 0) / 12, b = p.reduce((s, v) => s + v, 0) / 12; let n = 0, u = 0, v = 0; for (let i = 0; i < 12; i++) { const x1 = cr[(i + t) % 12] - a, y1 = p[i] - b; n += x1 * y1; u += x1 * x1; v += y1 * y1; } return n / Math.sqrt(u * v || 1); };
    let q = { v: -2 }; for (let t = 0; t < 12; t++) [MA, ME].forEach((p, m) => { const v = corr(p, t); if (v > q.v) q = { v, nota: t, menor: !!m }; });
    return { bpm: Math.round(bpm), nota: q.nota, menor: q.menor, seguro: q.v > .55 };
  }
  async function analizar(blob) {
    const o = new OfflineAudioContext(1, 1, 11025), b = await o.decodeAudioData(await blob.arrayBuffer()), n = b.length, x = new Float32Array(n);
    for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) x[i] += d[i] / b.numberOfChannels; }
    const T = 11025 * 90, a = Math.max(0, Math.floor((n - T) / 2));
    await new Promise(ok => setTimeout(ok, 20));
    return medir(x.subarray(a, a + T), 11025);
  }
  const nombreNota = (r, t = 0) => { const n = ((r.nota + t) % 12 + 12) % 12; return NOTAS[n] + (r.menor ? " menor" : " mayor") + " (" + CIFRA[n] + (r.menor ? "m" : "") + ")"; };

  /* ---------- grabarte encima ---------- */
  const G = { rec: null, mic: null, trozos: [], t0: 0, reloj: 0, blob: null, oirme: false };
  async function grabar() {
    if (G.rec) return G.rec.stop();
    const m = api.medio(); if (!m) return api.avisar("Pon una canción", "Elige primero la canción sobre la que vas a cantar.");
    let mic; try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { return api.avisar("Sin micrófono", "Aló! necesita permiso para usar el micrófono."); }
    G.rec = {}; await aplicar(); if (!N) { G.rec = null; mic.getTracks().forEach(t => t.stop()); return api.avisar("No se pudo grabar", "Este equipo no deja mezclar el sonido."); }
    const dest = ctx.createMediaStreamDestination(), f = ctx.createMediaStreamSource(mic), g = ctx.createGain(), comp = ctx.createDynamicsCompressor(), pista = ctx.createGain(), sala = ctx.createConvolver(), hum = ctx.createGain();
    g.gain.value = 1.5; pista.gain.value = .75; hum.gain.value = .22; sala.buffer = eco(1.4); f.connect(g); g.connect(comp); comp.connect(dest); comp.connect(sala); sala.connect(hum); hum.connect(dest); N.sale.connect(pista); pista.connect(dest);
    if (G.oirme) comp.connect(ctx.destination);
    const tipo = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(t => MediaRecorder.isTypeSupported(t)) || "";
    G.trozos = []; G.blob = null; G.mic = mic; G.rec = new MediaRecorder(dest.stream, tipo ? { mimeType: tipo, audioBitsPerSecond: 160000 } : {});
    G.rec.ondataavailable = e => { if (e.data.size) G.trozos.push(e.data); };
    G.rec.onstop = () => { clearInterval(G.reloj); mic.getTracks().forEach(t => t.stop()); try { N.sale.disconnect(pista); comp.disconnect(); f.disconnect(); } catch (e) { /* ya estaba suelto */ } G.blob = new Blob(G.trozos, { type: (tipo || "audio/webm").split(";")[0] }); G.rec = null; if (!m.paused) m.pause(); aplicar(); pintar(true); };
    const nivel = ctx.createAnalyser(), d = new Uint8Array(256); nivel.fftSize = 256; g.connect(nivel);
    G.t0 = Date.now(); G.rec.start(1000); m.currentTime = bucle.a || 0; m.play().catch(() => {}); pintar(true);
    G.reloj = setInterval(() => { const x = caja && $(".es-rec-t", caja), v = caja && $(".es-nivel i", caja); nivel.getByteTimeDomainData(d); let p = 0; for (const y of d) p = Math.max(p, Math.abs(y - 128)); if (v) v.style.transform = "scaleX(" + Math.min(1, p / 100) + ")"; if (x) x.textContent = Musica.formatearTiempo((Date.now() - G.t0) / 1000); }, 90);
  }

  /* ---------- la letra ---------- */
  function leerLrc(t) { /* «[01:23.45]texto» → [{ t, x }]; sin marcas, t = null */
    return String(t || "").split(/\r?\n/).filter(l => !/^\[[a-z]+:.*\]$/i.test(l.trim())).map(l => { const m = /^\s*\[(\d+):(\d+(?:[.:]\d+)?)\]\s*(.*)$/.exec(l); return m ? { t: +m[1] * 60 + parseFloat(m[2].replace(":", ".")), x: m[3] } : { t: null, x: l.trim() }; }).filter((l, i, a) => l.x || (i && a[i - 1].x));
  }
  const aLrc = l => l.map(x => (x.t == null ? "" : "[" + String(Math.floor(x.t / 60)).padStart(2, "0") + ":" + (x.t % 60).toFixed(2).padStart(5, "0") + "]") + x.x).join("\n");
  const L = { modo: "ver", i: -1, reloj: 0 };
  function pintarLetra(p) {
    const l = p.letra || []; clearInterval(L.reloj);
    if (L.modo === "escribir" || !l.length) {
      caja.innerHTML = `<div class="es-letra"><h3>La letra de «${esc(p.titulo)}»</h3><p class="nota">Pégala o escríbela, una frase por línea. Si tienes un archivo .lrc, pega su texto y queda sincronizada al tiro.</p><textarea rows="12" aria-label="Letra" placeholder="La letra aquí…">${esc(aLrc(l))}</textarea><div class="es-bts"><button type="button" class="btn-aero" data-es="guardar-letra">Guardar</button>${l.length ? '<button type="button" class="btn" data-es="ver-letra">Cancelar</button>' : ""}</div></div>`; return;
    }
    const marcando = L.modo === "marcar", falta = l.some(x => x.t == null && x.x);
    caja.innerHTML = `<div class="es-letra"><div class="es-bts">${marcando ? '<button type="button" class="btn-aero es-toca" data-es="toca">Tócame cuando empiece cada frase (o la barra espaciadora)</button><button type="button" class="btn" data-es="ver-letra">Terminar</button>' : `<button type="button" class="btn${falta ? " btn-aero" : ""}" data-es="marcar">♪ ${falta ? "Sincronizar con la canción" : "Volver a sincronizar"}</button><button type="button" class="btn" data-es="escribir">Editar</button>`}</div><ol class="es-versos">${l.map((x, i) => `<li><button type="button" data-v="${i}"${x.t == null ? ' class="sin"' : ""}>${esc(x.x) || "♪"}</button></li>`).join("")}</ol></div>`;
    L.i = -1;
    L.reloj = setInterval(() => {
      const m = api.medio(); if (!m || !caja || !caja.isConnected) return clearInterval(L.reloj);
      let k = -1; if (marcando) k = L.sig - 1; else for (let i = 0; i < l.length; i++) if (l[i].t != null && l[i].t <= m.currentTime + .15) k = i;
      if (k === L.i) return; L.i = k; const v = $$(".es-versos button", caja); v.forEach((b, i) => b.classList.toggle("va", i === k)); if (v[k]) v[k].scrollIntoView({ block: "center", behavior: "smooth" });
    }, 90);
  }
  function tocaVerso(p) { const m = api.medio(); if (!m) return; const l = p.letra; while (L.sig < l.length && !l[L.sig].x) L.sig++; if (L.sig < l.length) { l[L.sig].t = +m.currentTime.toFixed(2); L.sig++; } if (L.sig >= l.length) { L.modo = "ver"; api.guardar(); pintar(true); } }

  /* ---------- la consola ---------- */
  const perilla = (k, n, v, min, max, paso, muestra) => `<div class="es-perilla"><span class="es-ruedita" role="slider" tabindex="0" data-k="${k}" data-min="${min}" data-max="${max}" data-paso="${paso}" aria-label="${n}" aria-valuemin="${min}" aria-valuemax="${max}" aria-valuenow="${v}" aria-valuetext="${muestra}" style="--g:${((v - min) / (max - min) * 270 - 135).toFixed(1)}deg;--p:${((v - min) / (max - min) * 75).toFixed(1)}%"><i></i></span><b>${n}</b><output>${muestra}</output></div>`;
  const dice = { tono: v => (v > 0 ? "+" + v : v) + (Math.abs(v) === 1 ? " semitono" : " semitonos"), vel: v => Math.round(v * 100) + " %", voz: v => (v ? "−" + Math.round(v * 100) + " %" : "normal"), sala: v => (v ? Math.round(v * 100) + " %" : "seco") };
  let pintada = "";
  function pintar(fuerza) {
    if (!caja) return; const p = api.pista(); if (!p) { caja.innerHTML = '<div class="vacio-lista">Agrega una canción para entrar al Estudio.</div>'; pintada = ""; return; }
    const huella = vista + p.id; if (!fuerza && pintada === huella && caja.firstChild && caja.firstChild.classList && /es-/.test(caja.firstChild.className)) return; pintada = huella;
    if (vista === "letra") return pintarLetra(p);
    clearInterval(L.reloj);
    const r = p.medida, t = x => (x == null ? "–:––" : Musica.formatearTiempo(x));
    caja.innerHTML = `<div class="es-mesa"><div class="es-fila">
      <div class="es-caja es-perillas">${perilla("voz", "Quitar la voz", A.voz, 0, 1, .05, dice.voz(A.voz))}${perilla("tono", "Tono", A.tono, -12, 12, 1, dice.tono(A.tono))}${perilla("vel", "Velocidad", A.vel, .5, 1.5, .05, dice.vel(A.vel))}${perilla("sala", "Sala", A.sala, 0, 1, .05, dice.sala(A.sala))}</div>
      <div class="es-caja es-datos"><div><small>PULSO</small><b>${r ? Math.round(r.bpm * A.vel) : "– –"}</b><small>BPM</small></div><div><small>TONALIDAD</small><b class="ch">${r ? nombreNota(r, A.tono) : "– –"}</b><small>${r ? (r.seguro ? "" : "no es segura") : ""}</small></div><button type="button" class="btn" data-es="medir">${r ? "Medir de nuevo" : "Medir la canción"}</button></div></div>
      <div class="es-caja"><div class="es-cab"><b>Ecualizador</b><select aria-label="Ajustes listos">${Object.keys(PUESTAS).concat(puesta === "Mío" ? ["Mío"] : []).map(k => `<option${k === puesta ? " selected" : ""}>${k}</option>`).join("")}</select></div><div class="es-eq">${BANDAS.map((f, i) => `<label><input type="range" min="-12" max="12" step="1" value="${A.eq[i]}" data-eq="${i}" aria-label="${f} hercios" style="--v:${(A.eq[i] + 12) / 24}"><small>${f < 1000 ? f : f / 1000 + "k"}</small></label>`).join("")}</div></div>
      <div class="es-fila"><div class="es-caja"><div class="es-cab"><b>Repetir un pedazo</b></div><div class="es-bts"><button type="button" class="btn" data-es="a" aria-pressed="${bucle.a != null}">A · ${t(bucle.a)}</button><button type="button" class="btn" data-es="b" aria-pressed="${bucle.b != null}">B · ${t(bucle.b)}</button><button type="button" class="btn" data-es="sin-bucle"${bucle.a == null ? " disabled" : ""}>Soltar</button></div><p class="nota">Toca A donde empieza y B donde termina: se repite solo, ideal para sacar un solo.</p></div>
      <div class="es-caja es-graba${G.rec ? " en" : ""}"><div class="es-cab"><b>Grábate encima</b><span class="es-rec-t">${G.rec ? "0:00" : ""}</span></div>${G.rec ? '<div class="es-nivel"><i></i></div>' : ""}<div class="es-bts"><button type="button" class="btn es-rec" data-es="grabar"><i></i>${G.rec ? "Terminar" : "Grabar mi voz"}</button>${G.rec ? "" : `<label class="es-chk"><input type="checkbox" data-es="oirme"${G.oirme ? " checked" : ""}> Escucharme (con audífonos)</label>`}</div>${G.blob ? `<audio controls src="${G.url = G.url || URL.createObjectURL(G.blob)}"></audio><div class="es-bts"><button type="button" class="btn-aero" data-es="a-biblioteca">Guardar en mi música</button><button type="button" class="btn" data-es="a-chat">Mandar a un chat</button><button type="button" class="btn" data-es="bajar">Bajar</button></div>` : G.rec ? "" : '<p class="nota">Baja la voz original con la primera perilla y canta tú. Queda tu voz mezclada con la canción.</p>'}</div></div>
      <div class="es-bts es-fin"><button type="button" class="btn" data-es="normal">Dejar todo normal</button></div></div>`;
  }
  function poner(k, v, el) { A[k] = v; if (el) { const a = +el.dataset.min, b = +el.dataset.max; el.style.setProperty("--g", ((v - a) / (b - a) * 270 - 135).toFixed(1) + "deg"); el.style.setProperty("--p", ((v - a) / (b - a) * 75).toFixed(1) + "%"); el.setAttribute("aria-valuenow", v); el.setAttribute("aria-valuetext", dice[k](v)); el.parentNode.querySelector("output").textContent = dice[k](v); } aplicar(); const r = (api.pista() || {}).medida; if (r && caja) { const b = $$(".es-datos b", caja); if (b[0]) b[0].textContent = Math.round(r.bpm * A.vel); if (b[1]) b[1].textContent = nombreNota(r, A.tono); } }
  const redondea = (v, el) => { const a = +el.dataset.min, b = +el.dataset.max, p = +el.dataset.paso; return +Math.max(a, Math.min(b, Math.round(v / p) * p)).toFixed(2); };
  function montar(el, que) {
    vista = que;
    if (caja === el) return pintar();
    caja = el; pintada = "";
    if (el._es) return pintar(true); el._es = true;
    const mia = () => caja === el && (vista === "estudio" || vista === "letra") && api.vista() === vista;
    el.addEventListener("pointerdown", e => { const r = e.target.closest(".es-ruedita"); if (!r || !mia()) return; e.preventDefault(); r.focus(); r.setPointerCapture(e.pointerId); const y = e.clientY, x = e.clientX, v = A[r.dataset.k], rango = +r.dataset.max - +r.dataset.min; const mueve = ev => poner(r.dataset.k, redondea(v + ((y - ev.clientY) + (ev.clientX - x)) / 170 * rango, r), r), fin = () => { r.removeEventListener("pointermove", mueve); r.removeEventListener("pointerup", fin); r.removeEventListener("pointercancel", fin); }; r.addEventListener("pointermove", mueve); r.addEventListener("pointerup", fin); r.addEventListener("pointercancel", fin); });
    el.addEventListener("dblclick", e => { const r = e.target.closest(".es-ruedita"); if (r) poner(r.dataset.k, NORMAL[r.dataset.k], r); });
    el.addEventListener("wheel", e => { const r = e.target.closest(".es-ruedita"); if (!r || docDe(r).activeElement !== r) return; e.preventDefault(); poner(r.dataset.k, redondea(A[r.dataset.k] + (e.deltaY < 0 ? 1 : -1) * +r.dataset.paso, r), r); }, { passive: false });
    el.addEventListener("keydown", e => { const r = e.target.closest(".es-ruedita"), d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (r && d) { e.preventDefault(); poner(r.dataset.k, redondea(A[r.dataset.k] + d * +r.dataset.paso, r), r); } });
    el.addEventListener("input", e => { const i = e.target.dataset.eq; if (i == null) return; A.eq[+i] = +e.target.value; e.target.style.setProperty("--v", (A.eq[+i] + 12) / 24); puesta = "Mío"; aplicar(); });
    el.addEventListener("change", e => { if (e.target.dataset.es === "oirme") G.oirme = e.target.checked; else if (e.target.tagName === "SELECT" && PUESTAS[e.target.value]) { puesta = e.target.value; A.eq = PUESTAS[puesta].slice(); aplicar(); pintar(true); } });
    el.addEventListener("click", async e => {
      const vr = e.target.closest("[data-v]"), p = api.pista(); if (vr && p && p.letra) { const x = p.letra[+vr.dataset.v], m = api.medio(); if (m && x.t != null && L.modo === "ver") m.currentTime = x.t; return; }
      const b = e.target.closest("button[data-es]"); if (!b || !mia()) return; const q = b.dataset.es, m = api.medio(), arch = () => new File([G.blob], (p.titulo + " (cantada por mí)").replace(/[\\/:*?"<>|]/g, "") + (/mp4/.test(G.blob.type) ? ".m4a" : /ogg/.test(G.blob.type) ? ".ogg" : ".webm"), { type: G.blob.type });
      if (q === "a" && m) { bucle.a = m.currentTime; if (bucle.b != null && bucle.b <= bucle.a) bucle.b = null; ponerBucle(); pintar(true); }
      else if (q === "b" && m) { if (bucle.a == null) bucle.a = 0; if (m.currentTime > bucle.a + .2) bucle.b = m.currentTime; ponerBucle(); pintar(true); }
      else if (q === "sin-bucle") { bucle.a = bucle.b = null; ponerBucle(); pintar(true); }
      else if (q === "normal") { Object.assign(A, NORMAL, { eq: NORMAL.eq.slice() }); puesta = "Plano"; bucle.a = bucle.b = null; ponerBucle(); aplicar(); pintar(true); }
      else if (q === "medir") { b.disabled = true; b.textContent = "Escuchando…"; try { const f = await api.archivo(p.id); p.medida = await analizar(f); api.guardar(); } catch (er) { api.avisar("No se pudo medir", "Este equipo no pudo abrir el sonido de «" + p.titulo + "»."); } pintar(true); }
      else if (q === "grabar") { if (G.url) { URL.revokeObjectURL(G.url); G.url = null; } grabar(); }
      else if (q === "a-biblioteca") { b.disabled = true; await api.agregar([arch()]); b.textContent = "Guardada ✓"; }
      else if (q === "a-chat") { if (window.aloMandarArchivo) window.aloMandarArchivo(arch()); }
      else if (q === "bajar") { const a = document.createElement("a"); a.href = G.url; a.download = arch().name; a.click(); }
      else if (q === "guardar-letra") { p.letra = leerLrc($("textarea", el).value); L.modo = "ver"; api.guardar(); pintar(true); }
      else if (q === "escribir") { L.modo = "escribir"; pintar(true); }
      else if (q === "ver-letra") { L.modo = "ver"; api.guardar(); pintar(true); }
      else if (q === "marcar") { L.modo = "marcar"; L.sig = 0; p.letra.forEach(x => { x.t = null; }); pintar(true); if (m) { m.currentTime = 0; m.play().catch(() => {}); } }
      else if (q === "toca") tocaVerso(p);
    });
    Afuera.enTodos(d => d.addEventListener("keydown", e => { if (e.code === "Space" && L.modo === "marcar" && vista === "letra" && caja && caja.isConnected && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); tocaVerso(api.pista()); } }));
    pintar(true);
  }
  /* al cambiar de canción: el pedazo que se repetía ya no vale; lo demás se queda como lo dejaste */
  function cambio() { bucle.a = bucle.b = null; ponerBucle(); L.modo = "ver"; aplicar(); if (caja && caja.isConnected && api.vista() === vista) pintar(); }
  return { usar: x => { api = x; }, montar, cambio, aplicar, soltar: () => { caja = null; clearInterval(L.reloj); }, _: { A, bucle, medir, leerLrc, aLrc, nombreNota, G, nodos: () => N, curar } };
})();
