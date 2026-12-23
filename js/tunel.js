/* ALÓ! · tunel.js — Aló! en el iPhone (o en cualquier navegador) conectado DIRECTO a tu PC, desde donde estés y sin pagar (0.9.1).
   Contraparte de servidor/tunel.go (ahí está contado cómo funciona). Aquí:
     - con el código del PC, o con la llave propia que queda guardada, se arma la conexión WebRTC;
     - todo lo que Aló! le pide a «…/alo/pc/…» viaja por ese cable: los pedidos de la app pasan por fetch() y las fotos y videos por sw.js.
   Así el resto de Aló! no se entera: para él es un servidor como cualquier otro. */
"use strict";
const Tunel = (() => {
  const BUZONES = window.ALO_BUZON ? [window.ALO_BUZON] : ["https://ntfy.sh", "https://ntfy.envs.net", "https://ntfy.adminforge.de"];
  const ESTRELLAS = window.ALO_BUZON ? [] : [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];
  const BASE = new URL("pc", new URL("./", location.href)).href, PEDAZO = 16384; /* la dirección «de mentira» del PC */
  const te = new TextEncoder(), td = new TextDecoder();
  const b64 = u => { let s = ""; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const deB64 = t => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
  const puede = () => !!(window.RTCPeerConnection && window.isSecureContext && window.crypto && crypto.subtle && window.CompressionStream && "serviceWorker" in navigator);

  /* ---------- las mismas llaves que saca el PC ---------- */
  const limpiar = c => String(c || "").toUpperCase().replace(/[^A-HJKMNP-Z2-9]/g, "");
  async function claveDeCodigo(c) { const k = await crypto.subtle.importKey("raw", te.encode(limpiar(c)), "PBKDF2", false, ["deriveBits"]); return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: te.encode("alo-tunel-1"), iterations: 100000 }, k, 256)); }
  async function derivar(clave, que) { const k = await crypto.subtle.importKey("raw", clave, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return new Uint8Array(await crypto.subtle.sign("HMAC", k, te.encode(que))); }
  const buzonDe = async (clave, lado) => "a" + b64(await derivar(clave, "buzon-" + lado)).slice(0, 30);
  const pasar = async (b, via) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(via)).arrayBuffer());
  async function cerrar(clave, lado, o) { const n = crypto.getRandomValues(new Uint8Array(12)), k = await crypto.subtle.importKey("raw", await derivar(clave, "cifra-" + lado), "AES-GCM", false, ["encrypt"]), c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: n }, k, await pasar(te.encode(JSON.stringify(o)), new CompressionStream("gzip")))), r = new Uint8Array(12 + c.length); r.set(n); r.set(c, 12); return b64(r); }
  async function abrir(clave, lado, t) { const b = deB64(t), k = await crypto.subtle.importKey("raw", await derivar(clave, "cifra-" + lado), "AES-GCM", false, ["decrypt"]); return JSON.parse(td.decode(await pasar(new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12) }, k, b.subarray(12))), new DecompressionStream("gzip")))); }

  /* ---------- conectarse ---------- */
  async function conectar(clave, cuenta = () => {}) {
    const pc = new RTCPeerConnection({ iceServers: ESTRELLAS }), vivo = pc.createDataChannel("vivo"), abre = [];
    const listo = new Promise((ok, no) => { vivo.onopen = ok; const t = setTimeout(() => no(new Error("tope")), 24000); vivo.addEventListener("open", () => clearTimeout(t)); });
    listo.catch(() => {});
    try {
      cuenta("Buscando tu PC");
      await pc.setLocalDescription(await pc.createOffer());
      await new Promise(ok => { if (pc.iceGatheringState === "complete") return ok(); const t = setTimeout(ok, 2500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); ok(); } }; });
      const [ida, vuelta] = [await buzonDe(clave, "pc"), await buzonDe(clave, "celu")], n = b64(crypto.getRandomValues(new Uint8Array(12)));
      const txt = await cerrar(clave, "pc", { n, t: Date.now(), sdp: pc.localDescription.sdp });
      const sdp = await new Promise((ok, no) => {
        let malos = 0; const t = setTimeout(() => no(Object.assign(new Error("Tu PC no contesta"), { codigo: "PC_NO_CONTESTA" })), 14000);
        BUZONES.forEach((b, i) => setTimeout(() => { /* primero uno; si se demora, los otros */
          if (pc.signalingState === "stable" || pc.signalingState === "closed") return;
          const es = new EventSource(b + "/" + vuelta + "/sse"); abre.push(es);
          es.onopen = () => fetch.call(window, b + "/" + ida, { method: "POST", body: txt, headers: { Cache: "no" } }).then(r => { if (!r.ok) throw new Error(r.status); }).catch(() => { if (++malos === BUZONES.length) no(new Error("No hay internet")); });
          es.onmessage = async e => { try { const r = await abrir(clave, "celu", JSON.parse(e.data).message); if (r.n === n) { clearTimeout(t); ok(r.sdp); } } catch (er) { /* no era para mí */ } };
        }, i * 3500));
      });
      cuenta("Conectando directo con tu PC");
      await pc.setRemoteDescription({ type: "answer", sdp });
      await listo;
    } catch (e) { pc.close(); throw e.codigo || !/tope/.test(e.message) ? e : Object.assign(new Error("Esta red no deja conectarse directo con tu PC. Prueba con otra (WiFi o datos)."), { codigo: "RED_CERRADA" }); }
    finally { abre.forEach(x => x.close()); }
    return { pc, vivo, pedidos: new Set() };
  }

  /* ---------- el cable de este equipo: se arma solo, y si se corta se vuelve a armar ---------- */
  let mio = null, cable = null, armando = null, falla = 0, alCambiar = () => {};
  const sano = c => c && c.pc.connectionState === "connected" && c.vivo.readyState === "open";
  /* al cerrar la conexión el navegador no les avisa a los canales: los pedidos que quedaron a medias se cortan a mano, para que se repitan */
  function botar(c, motivo) { if (!c) return; if (cable === c) cable = null; c.pc.onconnectionstatechange = null; c.pedidos.forEach(f => f(new TypeError(motivo || "Se cortó la conexión con tu PC"))); c.pedidos.clear(); c.pc.close(); }
  function alCable() {
    if (sano(cable)) return Promise.resolve(cable);
    if (armando) return armando;
    if (!mio) return Promise.reject(new TypeError("sin túnel"));
    armando = (async () => {
      botar(cable);
      alCambiar("conectando");
      try {
        const c = await conectar(deB64(mio.clave)); cable = c; falla = 0; alCambiar("listo");
        let t = 0; const seCayo = () => { botar(c); alCambiar("cortado"); alCable().catch(() => {}); };
        c.pc.onconnectionstatechange = () => { clearTimeout(t); const e = c.pc.connectionState; if (e === "disconnected") t = setTimeout(seCayo, 3000); else if (e === "failed" || e === "closed") seCayo(); }; /* un parpadeo del WiFi se aguanta; más que eso, conexión nueva */
        return c;
      } catch (e) { falla++; alCambiar("cortado", e); throw new TypeError(e.message); }
      finally { armando = null; }
    })();
    return armando;
  }
  /* al volver a la app: iOS congela la conexión en el bolsillo. Se le pega un toque, y si no contesta al tiro, una nueva */
  async function revisar() {
    if (!mio || !sano(cable)) return;
    const c = cable, ok = await new Promise(si => { const t = setTimeout(() => si(false), 1800); c.vivo.onmessage = () => { clearTimeout(t); si(true); }; try { c.vivo.send("t"); } catch (e) { si(false); } });
    if (!ok && cable === c) { botar(c); alCable().catch(() => {}); }
  }

  /* un pedido = un canal. Devuelve { estado, cabezas, leer(alPedazo, alFin, alFallar) } */
  async function pedido(c, m, u, h, cuerpo, senal) {
    const d = c.pc.createDataChannel("p"); d.binaryType = "arraybuffer";
    let cabeza = null, fin = false, mal = null, falle = null, alPedazo = null, alFin = null, alFallar = null; const cola = [];
    const cortar = e => { c.pedidos.delete(cortar); if (fin || mal) return; mal = e; try { d.close(); } catch (er) { /* ya */ } if (falle) falle(e); if (alFallar) alFallar(e); };
    c.pedidos.add(cortar);
    if (senal) { if (senal.aborted) { d.close(); throw new DOMException("Cancelado", "AbortError"); } senal.addEventListener("abort", () => cortar(new DOMException("Cancelado", "AbortError"))); }
    const cab = new Promise((ok, no) => {
      d.onmessage = e => {
        if (typeof e.data !== "string") { if (alPedazo) alPedazo(new Uint8Array(e.data)); else cola.push(new Uint8Array(e.data)); return; }
        if (e.data === "fin") { fin = true; c.pedidos.delete(cortar); if (alFin) alFin(); d.close(); return; }
        cabeza = JSON.parse(e.data); ok(cabeza);
      };
      falle = no;
      d.onclose = () => { c.pedidos.delete(cortar); if (!fin && !mal) { mal = new TypeError("Se cortó la conexión con tu PC"); if (alFallar) alFallar(mal); } if (!cabeza) no(mal || new TypeError("cortado")); };
      d.onerror = () => {};
    });
    cab.catch(() => {});
    await new Promise((ok, no) => { if (d.readyState === "open") return ok(); d.onopen = ok; setTimeout(() => (d.readyState === "open" ? ok() : (cortar(new TypeError("El PC no contesta")), no(mal))), 12000); });
    d.send(JSON.stringify({ m, u, h, c: !!(cuerpo && cuerpo.byteLength) }));
    if (cuerpo && cuerpo.byteLength) { d.bufferedAmountLowThreshold = 262144; for (let i = 0; i < cuerpo.byteLength && !mal; i += PEDAZO) { if (d.bufferedAmount > 1048576) await new Promise(ok => { d.onbufferedamountlow = ok; setTimeout(ok, 1500); }); if (d.readyState !== "open") break; d.send(cuerpo.slice(i, i + PEDAZO)); } }
    if (d.readyState === "open") d.send("fin");
    const r = await cab;
    return { estado: r.s, cabezas: r.h || {}, cortar: () => cortar(new DOMException("Cancelado", "AbortError")), leer: (a, b, x) => { cola.splice(0).forEach(a); alPedazo = a; alFin = b; alFallar = x; if (mal) x(mal); else if (fin) b(); } };
  }
  async function pedir(m, u, h, cuerpo, senal) { return pedido(await alCable(), m, u, h, cuerpo, senal); }
  function aResponse(r) {
    const sin = [101, 204, 205, 304].includes(r.estado);
    const s = sin ? null : new ReadableStream({ start(c) { let cerrado = false; r.leer(p => { if (!cerrado) c.enqueue(p); }, () => { if (!cerrado) { cerrado = true; c.close(); } }, e => { if (!cerrado) { cerrado = true; c.error(e); } }); }, cancel() { r.cortar(); } });
    const h = new Headers(); Object.entries(r.cabezas).forEach(([k, v]) => { try { h.set(k, v); } catch (e) { /* cabeza rara */ } });
    return new Response(s, { status: r.estado, headers: h });
  }

  /* fetch() de siempre: lo que va para el PC se manda por el cable */
  let puesto = false;
  function instalar() {
    if (puesto) return; puesto = true;
    const deVerdad = window.fetch.bind(window);
    window.fetch = async (x, o) => {
      const url = typeof x === "string" ? x : x instanceof URL ? x.href : x.url;
      if (!url.startsWith(BASE + "/")) return deVerdad(x, o);
      const q = new Request(x, o), h = {}; q.headers.forEach((v, k) => { h[k] = v; });
      const cuerpo = q.method === "GET" || q.method === "HEAD" ? null : await q.arrayBuffer();
      return aResponse(await pedir(q.method, url.slice(BASE.length), h, cuerpo, (o && o.signal) || q.signal));
    };
    /* las fotos y los videos (<img>, <video>) los pide el navegador, no la app: sw.js los manda para acá */
    navigator.serviceWorker.addEventListener("message", async e => {
      const d = e.data; if (!d || !d.tunel || !e.ports[0]) return; const p = e.ports[0];
      try { const r = await pedir(d.m, d.u, d.h, d.c); p.onmessage = () => r.cortar(); p.postMessage({ s: r.estado, h: r.cabezas }); r.leer(x => p.postMessage(x), () => p.postMessage("fin"), () => p.postMessage("mal")); }
      catch (er) { p.postMessage({ s: 503, h: {} }); p.postMessage("fin"); }
    });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") revisar(); });
    window.addEventListener("online", () => { if (!sano(cable)) alCable().catch(() => {}); });
  }

  /* vincular con el código del PC: devuelve la sesión, y desde ahí este equipo tiene su propia llave */
  async function vincular(codigo, cuenta, mas) {
    const c = limpiar(codigo); if (c.length !== 12) throw new Error("El código tiene 12 letras y números: revísalo en tu PC.");
    const reg = await navigator.serviceWorker.ready.catch(() => null); if (!reg) throw new Error("Este navegador no deja guardar la app. En iPhone, ábrelo con Safari.");
    let x; try { x = await conectar(await claveDeCodigo(c), cuenta); } catch (e) { if (e.codigo === "PC_NO_CONTESTA" && mas) throw new Error("El PC de quien te invitó no contesta. Pídele que lo prenda con Aló! abierto, y prueba de nuevo. (Si pasaron más de 3 días, la invitación venció.)"); if (e.codigo === "PC_NO_CONTESTA") throw new Error("Tu PC no contesta. ¿El código está bien escrito y Aló! está abierto en el PC? El código dura 10 minutos."); throw e; }
    try {
      cuenta && cuenta("Entrando a tu cuenta");
      const r = await aResponse(await pedido(x, "POST", "/_alo/tunel/entrar", { "content-type": "application/json" }, te.encode(JSON.stringify(Object.assign({ equipo: equipo() }, mas))).buffer)).json();
      if (!r.access_token && mas) throw Object.assign(new Error(r.error || "No se pudo crear tu cuenta."), { codigo: r.errcode });
      if (!r.access_token) throw new Error(r.error || "Tu PC no aceptó el código.");
      mio = r.tunel; Almacen.escribir("tunel", mio); instalar();
      return r;
    } finally { x.pc.close(); }
  }
  const esIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const equipo = () => (esIphone() ? (/iPad/.test(navigator.userAgent) ? "iPad" : "iPhone") : "Navegador") + (instalada() ? " · app" : "");
  const instalada = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  function iniciar() { mio = Almacen.leer("tunel", null); if (mio && mio.clave && puede()) { instalar(); alCable().catch(() => {}); } }
  function olvidar() { mio = null; Almacen.escribir("tunel", null); botar(cable); }

  return { puede, iniciar, vincular, olvidar, esIphone, instalada, limpiar, BASE, enUso: () => !!mio, alCambiar: f => { alCambiar = f; }, _: { estado: () => ({ sano: !!sano(cable), falla }), cortar: () => botar(cable), revisar } };
})();
