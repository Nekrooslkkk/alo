"use strict";
/* ALÓ! · js/mapa/vivo.js — las micros en vivo sobre el mapa (0.9.9). El servidor le pregunta a red.cl por unos pocos paraderos (servidor/micros.go), el hilo
   calcula dónde va cada una en su recorrido (js/mapa/hilo.js ▸ enVivo), y aquí se dibujan y avanzan por la calle entre una respuesta y la otra. */
(function (raiz) {
  const CADA = 15000, KX = 93000, KY = 111000;
  function crear({ pedir, mapa, nodo, alTocar }) {
    const vivas = new Map(); let pregunta = null, reloj = 0, cuadro = 0, vuelta = 0, antes = 0, hecho = 0, dormida = false, ultima = null;
    const largo = (a, b) => Math.hypot((b[0] - a[0]) * KX, (b[1] - a[1]) * KY);
    /* 0.9.12.1 · en Android el celu le pregunta directo a red.cl (MicrosRed.java): sin PC y sin cuenta. En el PC y el iPhone pregunta tu servidor */
    let nPedido = 0; const pedidos = new Map();
    function directo(cods) {
      window.AloMicros = (id, r) => { const f = pedidos.get(id); if (f) { pedidos.delete(id); f(r); } };
      return new Promise((ok, no) => { const id = "m" + (++nPedido); pedidos.set(id, r => (r && r.paraderos ? ok(r.paraderos) : no(new Error("red.cl")))); setTimeout(() => { if (pedidos.delete(id)) no(new Error("se demoró mucho")); }, 20000); window.AloAndroid.micros(id, cods.join(",")); });
    }
    function traer(cods) { return window.AloAndroid && window.AloAndroid.micros ? directo(cods) : Matrix.sesion() ? Matrix.alo("GET", "/_alo/micros?p=" + cods.join(",")).then(r => r.paraderos) : Promise.reject(Object.assign(new Error("sin servidor"), { sin: true })); }
    function poner(l) {
      const m = mapa(); if (!m) return; const hay = new Set(l.map(b => b.pat));
      vivas.forEach((v, k) => { if (!hay.has(k)) { v.marca.remove(); vivas.delete(k); } });
      l.forEach(b => {
        let v = vivas.get(b.pat);
        if (!v) { const e = nodo(`<button type="button" class="rt-bus" style="--c:${b.color};--t:${b.texto}" aria-label="Micro ${esc(b.n)} hacia ${esc(b.hacia)}"><i></i><b>${esc(b.n)}</b></button>`); v = { marca: new maplibregl.Marker({ element: e, anchor: "center" }).setLngLat([b.lon, b.lat]).addTo(m), e, p: [b.lon, b.lat] }; e.addEventListener("click", ev => { ev.stopPropagation(); alTocar(v.b); }); vivas.set(b.pat, v); }
        v.b = b; v.camino = b.camino; v.k = 0; v.meta = [b.lon, b.lat]; v.salto = largo(v.p, v.meta); v.vel = b.vel; v.hecho = 0; if (v.salto > 900) { v.p = v.meta; v.salto = 0; }
      });
      if (!cuadro && vivas.size) { antes = performance.now(); cuadro = requestAnimationFrame(andar); }
    }
    /* entre respuesta y respuesta la micro avanza por su recorrido, a la velocidad que calza con la hora que dio red.cl */
    function andar(t) {
      cuadro = 0; const m = mapa(); if (!m || !vivas.size) return; const dt = Math.min(1, (t - antes) / 1000);
      if (dt > .09 && document.visibilityState === "visible") {
        antes = t; const giro = m.getBearing();
        vivas.forEach(v => {
          if (v.salto > 4) { const u = Math.min(1, dt * 1.600); v.p = [v.p[0] + (v.meta[0] - v.p[0]) * u, v.p[1] + (v.meta[1] - v.p[1]) * u]; v.salto = largo(v.p, v.meta); }
          else if (v.hecho < v.vel * CADA / 1000 * 1.200) { let q = v.vel * dt; v.hecho += q; while (q > 0 && v.k < v.camino.length - 1) { const s = v.camino[v.k + 1], d = largo(v.p, s); if (d <= q) { v.p = s; v.k++; q -= d; } else { v.p = [v.p[0] + (s[0] - v.p[0]) * q / d, v.p[1] + (s[1] - v.p[1]) * q / d]; q = 0; } } }
          const s = v.camino[Math.min(v.camino.length - 1, v.k + 1)]; if (s && largo(v.p, s) > 1) v.rumbo = Math.atan2((s[0] - v.p[0]) * KX, (s[1] - v.p[1]) * KY) * 180 / Math.PI;
          v.marca.setLngLat(v.p); if (v.rumbo != null) v.e.firstChild.style.transform = `rotate(${Math.round(v.rumbo - giro)}deg)`;
        });
      }
      cuadro = requestAnimationFrame(andar);
    }
    async function tocar() {
      const q = pregunta, n = ++vuelta; clearTimeout(reloj); dormida = false; if (!q) return;
      if (document.visibilityState === "visible" || q.siempre) { /* «siempre»: vas en camino, con otra app abierta */
        hecho = Date.now(); let r = null, falla = null;
        try { r = await traer(q.cods); } catch (e) { falla = e.sin ? "sin" : e.status === 404 ? "viejo" : "no"; }
        if (n !== vuelta || pregunta !== q) return;
        if (r) { const l = await pedir("enVivo", { paraderos: r, solo: q.solo, hacia: q.hacia, lineas: q.lineas }).catch(() => []); if (n !== vuelta || pregunta !== q) return; const f = Object.values(r).every(p => p.falla) ? "no" : null; poner(l); ultima = [r, l, f]; if (q.listo) q.listo(r, l, f); } else if (q.listo) q.listo(null, [], falla);
        if (falla === "sin" || falla === "viejo") { dormida = true; return; }
      }
      reloj = setTimeout(tocar, CADA);
    }
    return {
      mirar(q) { if (pregunta && JSON.stringify([pregunta.cods, pregunta.solo, pregunta.hacia, pregunta.lineas]) === JSON.stringify([q.cods, q.solo, q.hacia, q.lineas])) { pregunta.listo = q.listo; pregunta.siempre = q.siempre; if (dormida || !ultima) tocar(); else if (q.listo) setTimeout(() => { if (pregunta && pregunta.listo === q.listo) q.listo(...ultima); }, 0); return; } pregunta = q; ultima = null; tocar(); },
      /* con la pantalla apagada el reloj de la página se duerme: el GPS la despierta */
      pulso() { if (pregunta && Date.now() - hecho > CADA * 1.2) tocar(); },
      parar() { pregunta = null; vuelta++; clearTimeout(reloj); if (cuadro) cancelAnimationFrame(cuadro); cuadro = 0; vivas.forEach(v => v.marca.remove()); vivas.clear(); },
      cuantas: () => vivas.size, donde: () => [...vivas.values()].map(v => ({ n: v.b.n, p: v.p, pat: v.b.pat, b: v.b })),
    };
  }
  const llega = b => (b.max === undefined || b.max === 0 ? (b.min ? "más de " + b.min + " min" : "ahora") : b.min === 0 ? (b.max <= 1 ? "llegando" : "menos de " + b.max + " min") : b.min === b.max ? b.min + " min" : b.min + " a " + b.max + " min");
  const lejos = m => (m < 1000 ? "a " + Math.round(m / 10) * 10 + " m" : "a " + (m / 1000).toFixed(1).replace(".", ",") + " km");
  raiz.MicrosVivo = { crear, llega, lejos };
})(window);
