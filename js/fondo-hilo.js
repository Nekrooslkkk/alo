/* ALÓ! · fondo-hilo.js — el dibujo animado del fondo: cuadrícula, mallas de alambre, cintas de luz infinitas y las
   chispas que viajan por ellas. Corre en un HILO APARTE (Web Worker + OffscreenCanvas): así el fondo se mueve siempre
   y nunca le quita tiempo a la app (escribir, abrir chats, deslizar). Es el mismo truco de Windows Vista: lo que se
   anima no lo espera nadie. Si el navegador no tiene OffscreenCanvas, este mismo código dibuja en la página.
   Calidad que se acomoda sola: si a un PC le cuesta, baja la resolución interna de las cintas (son luz difusa: no se
   nota) o dibuja un poco menos seguido; nunca se congela ni se ve más feo de lo necesario. */
"use strict";
const Pintor = (() => {
  /* datos fijos: cada malla y cada cinta entra y sale FUERA de la pantalla (nunca quedan colgando) */
  const MALLAS = [
    { o: [-.18, -.08], a: [.26, .02], b: [.12, .56], e: [.68, 1.18], s: [.01, .016], n: 20, f: 0 },
    { o: [1.18, -.1], a: [.68, .18], b: [.96, .58], e: [.48, 1.18], s: [-.012, .014], n: 18, f: 2.1 },
    { o: [-.18, .86], a: [.22, .56], b: [.64, .86], e: [1.18, .22], s: [.008, -.013], n: 16, f: 4.2 },
    { o: [.14, 1.18], a: [.34, .68], b: [.74, .44], e: [1.18, -.14], s: [.014, .009], n: 15, f: 1.3 }
  ];
  const CINTAS = [
    { p: [[-.16, .76], [.26, .34], [.62, 1.04], [1.16, .48]], ab: .078, n: 18, v: .00011, f: 0 },
    { p: [[-.16, .52], [.32, .86], [.64, .36], [1.16, .62]], ab: .058, n: 16, v: .00013, f: 1.7 },
    { p: [[-.16, .92], [.34, .62], [.72, .88], [1.16, .72]], ab: .048, n: 14, v: .00015, f: 3.1 },
    { p: [[-.16, .22], [.28, .08], [.68, .44], [1.16, .14]], ab: .044, n: 14, v: .00012, f: 4.8 }
  ];
  function crear(ctx) {
    let W = 0, H = 0, dpr = 1, os = true, pocoV = false, quieto = false;
    const poco = () => pocoV;
    const oscuro = () => os;

    /* ---------- curvas ---------- */
    const bez = (p0, p1, p2, p3, s) => { const u = 1 - s; return u * u * u * p0 + 3 * u * u * s * p1 + 3 * u * s * s * p2 + s * s * s * p3; };
    const dbez = (p0, p1, p2, p3, s) => { const u = 1 - s; return 3 * u * u * (p1 - p0) + 6 * u * s * (p2 - p1) + 3 * s * s * (p3 - p2); };

    /* chispa: punto luminoso pre-dibujado (barato para CPU) */
    const chispas = {};
    function chispa(color) {
      if (chispas[color]) return chispas[color];
      const c = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(36, 36) : Object.assign(document.createElement("canvas"), { width: 36, height: 36 });
      const g = c.getContext("2d"), r = g.createRadialGradient(18, 18, 0, 18, 18, 18);
      r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.2, color); r.addColorStop(.55, "rgba(255,40,60,.16)"); r.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = r; g.fillRect(0, 0, 36, 36);
      return (chispas[color] = c);
    }

    /* ---------- cuadrícula técnica sutil Y2K (solo Dark Aero en PC) ---------- */
    function cuadricula(os) {
      if (!os || poco()) return;
      const paso = 54;
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "rgba(255,65,85,.045)";
      ctx.lineWidth = .7;
      ctx.beginPath();
      for (let x = paso; x < W; x += paso) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      for (let y = paso; y < H; y += paso) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      ctx.stroke();
      ctx.restore();
    }

    /* ---------- mallas de alambre infinitas (entran y salen siempre fuera del borde) ---------- */
    function mallas(t, color) {
      MALLAS.forEach(m => {
        const n = poco() ? Math.round(m.n * .5) : m.n;
        for (let i = 0; i < n; i++) {
          const k = i / (n - 1) - .5;
          const onda = Math.sin(t * .00028 + m.f + k * 4.5) * .035;
          const onda2 = Math.cos(t * .00022 + m.f * 1.4 + k * 3.2) * .03;
          const alfa = .05 + .18 * Math.pow(Math.cos(k * Math.PI), 1.4);
          ctx.strokeStyle = color(alfa);
          ctx.lineWidth = .65 + Math.cos(k * Math.PI) * .35;
          ctx.beginPath();
          ctx.moveTo((m.o[0] + k * m.s[0] * 10) * W, (m.o[1] + k * m.s[1] * 10) * H);
          ctx.bezierCurveTo(
            (m.a[0] + k * .22 + onda) * W, (m.a[1] + k * .2 + onda2) * H,
            (m.b[0] - k * .18 + onda2) * W, (m.b[1] + k * .18 + onda) * H,
            (m.e[0] + k * m.s[0] * 10) * W, (m.e[1] + k * m.s[1] * 10) * H
          );
          ctx.stroke();
        }
      });
    }

    /* ---------- cintas de luz INFINITAS: cada extremo vive fuera del lienzo (<= -0.14 o >= 1.14) ---------- */
    const PALETAS = {
      oscuro: [
        ["#ff1f3a", "#ff5e3a", "#ffd466", "#ff2a4d"],
        ["#ff2442", "#ff7a1a", "#3aa8ff", "#48f2ff"],
        ["#d40e28", "#ff3b5c", "#ff9e44", "#ffe596"],
        ["#ff1e42", "#c82664", "#46d8ff", "#74ffae"]
      ],
      claro: [
        ["#ffffff", "#e2fbff", "#ffffff"],
        ["#c9f6ff", "#ffffff", "#d8ffbd"],
        ["#ffffff", "#b8eeff", "#ffffff"],
        ["#e6fff6", "#ffffff", "#c2f2ff"]
      ]
    };
    function puntosCinta(c, t) {
      const xs = [], ys = [];
      c.p.forEach(([x, y], j) => {
        const interior = j === 1 || j === 2;
        xs.push((x + (interior ? Math.sin(t * c.v * (1 + j * .42) + c.f + j) * .07 : 0)) * W);
        ys.push((y + Math.sin(t * c.v * (1.25 + j * .32) + c.f * (j + 1)) * (interior ? .06 : .03)) * H);
      });
      return { xs, ys };
    }
    function cinta(c, cols, t, geo, fuerza) {
      const { xs, ys } = geo;
      const g = ctx.createLinearGradient(Math.min(xs[0], xs[3]), 0, Math.max(xs[0], xs[3]), 0);
      cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
      const lineas = poco() ? Math.max(8, Math.round(c.n * .5)) : c.n, ab = c.ab * H;
      const tw = [
        Math.sin(t * c.v * 1.9 + c.f),
        Math.cos(t * c.v * 1.45 + c.f * 2),
        Math.sin(t * c.v * 1.2 + c.f * 3),
        Math.cos(t * c.v * 1.05 + c.f)
      ];
      ctx.strokeStyle = g;
      for (let i = 0; i < lineas; i++) {
        const s = i / (lineas - 1) - .5, centro = 1 - Math.abs(s) * 2;
        ctx.globalAlpha = Math.min(1, (.06 + centro * .26) * fuerza);
        ctx.lineWidth = .65 + centro * .75;
        ctx.beginPath();
        ctx.moveTo(xs[0], ys[0] + ab * s * (1 + .45 * tw[0]));
        ctx.bezierCurveTo(
          xs[1], ys[1] + ab * s * 2.1 * tw[1],
          xs[2], ys[2] + ab * s * 2.1 * tw[2],
          xs[3], ys[3] + ab * s * (1 + .45 * tw[3])
        );
        ctx.stroke();
      }
      /* núcleo de luz: halo ancho, vena viva y filo especular blanco */
      ctx.beginPath(); ctx.moveTo(xs[0], ys[0]); ctx.bezierCurveTo(xs[1], ys[1], xs[2], ys[2], xs[3], ys[3]);
      ctx.globalAlpha = Math.min(1, .12 * fuerza); ctx.lineWidth = 14; ctx.stroke();
      ctx.globalAlpha = Math.min(1, .84 * fuerza); ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.85)";
      ctx.globalAlpha = Math.min(1, .35 * fuerza); ctx.lineWidth = .8; ctx.stroke();
      ctx.globalAlpha = 1;
    }

    let parts = null;
    function particulas() {
      const n = poco() ? 30 : 64;
      parts = Array.from({ length: n }, (_, i) => ({
        k: i % CINTAS.length, s: Math.random(), o: (Math.random() * 2 - 1) * 1.45,
        v: .000024 + Math.random() * .000058, ph: Math.random() * 6.28,
        tam: 4.5 + Math.random() * 10, cruz: i % 7 === 0
      }));
    }
    /* chispas y estrellas de 4 puntas que viajan a lo largo de las cintas */
    function viajeras(t, geos, paleta, fuerza) {
      if (!parts) particulas();
      parts.forEach(p => {
        const c = CINTAS[p.k], { xs, ys } = geos[p.k], cols = paleta[p.k];
        if (!quieto) p.s = (p.s + p.v * 33) % 1;
        const x = bez(xs[0], xs[1], xs[2], xs[3], p.s), y = bez(ys[0], ys[1], ys[2], ys[3], p.s);
        const dx = dbez(xs[0], xs[1], xs[2], xs[3], p.s), dy = dbez(ys[0], ys[1], ys[2], ys[3], p.s), l = Math.hypot(dx, dy) || 1;
        const px = x - dy / l * p.o * c.ab * H, py = y + dx / l * p.o * c.ab * H;
        const brillo = (.35 + .65 * Math.abs(Math.sin(t * .0024 + p.ph))) * fuerza;
        ctx.globalAlpha = brillo;
        ctx.drawImage(chispa(cols[Math.min(cols.length - 1, Math.floor(p.s * cols.length))]), px - p.tam / 2, py - p.tam / 2, p.tam, p.tam);
        if (p.cruz) {
          const r = p.tam * 1.65;
          ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.05; ctx.globalAlpha = brillo * .9;
          ctx.beginPath();
          ctx.moveTo(px - r, py); ctx.lineTo(px + r, py);
          ctx.moveTo(px, py - r); ctx.lineTo(px, py + r);
          ctx.stroke();
          ctx.globalAlpha = brillo * .42;
          ctx.beginPath();
          ctx.moveTo(px - r * .52, py - r * .52); ctx.lineTo(px + r * .52, py + r * .52);
          ctx.moveTo(px + r * .52, py - r * .52); ctx.lineTo(px - r * .52, py + r * .52);
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;
    }

    function dibujar(t) {
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, W, H);
      const os = oscuro(), paleta = os ? PALETAS.oscuro : PALETAS.claro;
      cuadricula(os);
      ctx.globalCompositeOperation = os ? "lighter" : "source-over";
      mallas(t, os ? a => "rgba(255,175,185," + a + ")" : a => "rgba(255,255,255," + Math.min(1, a * 2.1) + ")");
      const geos = CINTAS.map(c => puntosCinta(c, t));
      CINTAS.forEach((c, i) => cinta(c, paleta[i], t, geos[i], os ? 1.15 : 1.5));
      viajeras(t, geos, paleta, os ? 1.1 : .95);
      ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    }


    function medir(w, h, d) {
      W = w; H = h; dpr = d;
      ctx.canvas.width = Math.max(1, Math.round(W * dpr));
      ctx.canvas.height = Math.max(1, Math.round(H * dpr));
    }
    function poner(o) {
      if ("oscuro" in o) os = o.oscuro;
      if ("poco" in o) pocoV = o.poco;
      if ("quieto" in o) quieto = o.quieto;
    }
    return { medir, poner, dibujar };
  }
  return { crear, CINTAS, MALLAS };
})();

/* ---------- en el hilo aparte ---------- */
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  let p = null, w = 0, h = 0, dprBase = 1, escala = 1, intervalo = 33, minimo = 33, pausa = true, ultimo = 0, id = 0, tiempos = [];
  const pedir = f => (self.requestAnimationFrame ? self.requestAnimationFrame(f) : setTimeout(() => f(performance.now()), 16));
  const medir = () => p.medir(w, h, dprBase * escala);
  /* si dibujar cuesta mucho, primero baja la resolución interna y después la frecuencia; si sobra, las vuelve a subir */
  function acomodar(ms) {
    tiempos.push(ms);
    if (tiempos.length < 30) return;
    const prom = tiempos.reduce((a, b) => a + b, 0) / tiempos.length;
    tiempos = [];
    if (prom > 9) {
      if (escala > 0.55) { escala = Math.max(0.55, escala - 0.15); medir(); }
      else if (intervalo < 50) intervalo += 6;
    } else if (prom < 3.5) {
      if (intervalo > minimo) intervalo = Math.max(minimo, intervalo - 6);
      else if (escala < 1) { escala = Math.min(1, escala + 0.1); medir(); }
    }
  }
  function bucle(t) {
    id = 0;
    if (pausa || !p) return;
    if (t - ultimo >= intervalo) {
      ultimo = t;
      const a = performance.now();
      p.dibujar(t);
      acomodar(performance.now() - a);
    }
    id = pedir(bucle);
  }
  self.onmessage = e => {
    const m = e.data || {};
    if (m.tipo === "iniciar") {
      p = Pintor.crear(m.canvas.getContext("2d", { alpha: true }));
      minimo = intervalo = m.intervalo || 33;
    }
    if (!p) return;
    if (m.tipo === "iniciar" || m.tipo === "tam") { w = m.w; h = m.h; dprBase = m.dpr; p.poner(m); medir(); p.dibujar(performance.now()); }
    else if (m.tipo === "tema") { p.poner(m); p.dibujar(performance.now()); }
    else if (m.tipo === "pausa") {
      pausa = !!m.on;
      p.poner({ quieto: pausa });
      if (!pausa && !id) id = pedir(bucle);
    }
  };
}
