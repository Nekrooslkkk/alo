/* ALÓ! · fondo.js — UN solo fondo por tema, que mezcla las cinco referencias del autor:
   cubos de vidrio flotando en 3D (el fondo rojo de cubos), mallas de alambre que ondulan, cintas de luz de colores
   con chispas (el logo de Windows rodeado de luz) y destellos.
   oscuro → negro con brasa carmesí, cubos rojos, cintas multicolor.
   claro  → cielo y pasto Frutiger, cubos de vidrio celeste, cintas de seda blanca y globos de chat.
   Liviano: se dibuja una vez y no se anima. "Quieto": se congela (en el celular, mientras la app tapa el fondo). */
"use strict";
const Fondo = (() => {
  let cv = null, ctx = null, W = 0, H = 0, dpr = 1, raf = 0, ultimo = 0, quieto = false;
  const raiz = document.documentElement;
  const movil = () => window.matchMedia("(max-width: 760px)").matches;
  const poco = () => movil() || (navigator.hardwareConcurrency || 4) <= 4;
  const oscuro = () => raiz.dataset.tema !== "claro";
  const liviano = () => raiz.classList.contains("liviano");

  /* cubos: [izq %, arriba %, tamaño px, giro s, deriva s, inclinación] */
  const CUBOS = [[7, 16, 70, 46, 13, 18], [21, 62, 124, 70, 17, -12], [34, 7, 36, 38, 11, 30], [58, 42, 104, 58, 15, 8], [67, 72, 78, 52, 19, -24],
    [80, 11, 56, 44, 12, 40], [89, 50, 40, 34, 14, 14], [46, 85, 48, 40, 16, -30], [12, 88, 30, 36, 10, 22], [72, 28, 28, 30, 9, 50], [40, 30, 22, 28, 8, -40]];

  function montar() {
    const f = $("#fondo");
    if (!f) return;
    const cubos = (movil() ? CUBOS.slice(0, 6) : CUBOS).map(([x, y, s, r, d, ax], i) =>
      `<div class="cubo-env" style="left:${x}%;top:${y}%;--s:${s}px;--d:${d}s;--dx:${(i % 2 ? -1 : 1) * (20 + i * 4)}px;--dy:${(i % 3 ? -1 : 1) * (26 + i * 3)}px">` +
      `<div class="cubo" style="--r:${r}s;--ax:${ax}deg;--az:${i * 11}deg;animation-delay:-${i * 7}s">${'<i class="cara"></i>'.repeat(6)}</div></div>`).join("");
    const pix = Array.from({ length: 18 }, (_, i) => `<i style="left:${52 + (i % 6) * 1.5 + (i > 11 ? 3 : 0)}%;top:${40 + Math.floor(i / 6) * 2.3}%;width:${9 + (i * 7) % 12}px;height:${9 + (i * 7) % 12}px;opacity:${.2 + (i % 4) * .14}"></i>`).join("");
    f.innerHTML = '<div class="fo-base"></div><div class="fo-brasa"></div><div class="fo-suelo"></div><div class="pix">' + pix + '</div><div class="cubos">' + cubos + "</div>" +
      '<canvas id="cintas"></canvas><div class="globos"></div><div class="chispas"></div><div class="fo-vineta"></div>';
    const semillas = [[6, 8, 54, "gl"], [14, 30, 22, "go"], [22, 60, 80, "gl"], [31, 12, 16, "go"], [40, 44, 40, "gl"], [49, 78, 26, "go"], [57, 20, 64, "gl"],
      [64, 52, 18, "go"], [72, 88, 46, "gl"], [79, 34, 30, "go"], [87, 66, 72, "gl"], [93, 16, 20, "go"]];
    $(".globos", f).innerHTML = (movil() ? semillas.filter((_, i) => i % 2 === 0) : semillas).map((s, i) => {
      const alto = s[3] === "gl" ? Math.round(s[2] * .83) : s[2];
      return `<i class="${s[3]}" style="left:${s[0]}%;top:${100 + s[1] * .2}%;width:${s[2]}px;height:${alto}px;animation-duration:${38 + (i % 5) * 9}s;animation-delay:-${(s[1] / 100) * 40 + i * 3}s"></i>`;
    }).join("");
    $(".chispas", f).innerHTML = Array.from({ length: movil() ? 14 : 34 }, (_, i) => `<b style="left:${(i * 37) % 100}%;top:${(i * 53) % 100}%;animation-delay:-${i * .7}s"></b>`).join("");
    cv = $("#cintas", f);
    ctx = cv.getContext("2d");
    medir();
    window.addEventListener("resize", () => { clearTimeout(medir.t); medir.t = setTimeout(medir, 140); }, { passive: true });
    document.addEventListener("visibilitychange", () => (document.hidden ? detener() : iniciar()));
    new MutationObserver(() => { dibujar(performance.now()); iniciar(); }).observe(raiz, { attributes: true, attributeFilter: ["data-tema", "class"] });
    iniciar();
  }

  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, movil() ? 1 : 1.25);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    dibujar(performance.now());
  }

  /* ---------- curvas ---------- */
  const bez = (p0, p1, p2, p3, s) => { const u = 1 - s; return u * u * u * p0 + 3 * u * u * s * p1 + 3 * u * s * s * p2 + s * s * s * p3; };
  const dbez = (p0, p1, p2, p3, s) => { const u = 1 - s; return 3 * u * u * (p1 - p0) + 6 * u * s * (p2 - p1) + 3 * s * s * (p3 - p2); };

  /* chispa: un punto de luz pre-dibujado (más barato que shadowBlur) */
  const chispas = {};
  function chispa(color) {
    if (chispas[color]) return chispas[color];
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const g = c.getContext("2d"), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.18, color); r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    return (chispas[color] = c);
  }

  /* ---------- mallas de alambre (abanicos de líneas finas que ondulan) ---------- */
  const MALLAS = [
    { o: [-.05, .1], a: [.45, -.05], b: [.1, .5], e: [.35, .3], n: 34, f: 0 },
    { o: [1.05, .05], a: [.6, .25], b: [1.0, .5], e: [.72, .0], n: 30, f: 2 },
    { o: [.55, 1.05], a: [.4, .7], b: [.9, .75], e: [1.05, .95], n: 32, f: 4 },
    { o: [-.05, .7], a: [.2, .95], b: [.05, .55], e: [.3, 1.05], n: 26, f: 1 }
  ];
  function mallas(t, color) {
    MALLAS.forEach(m => {
      const n = poco() ? Math.round(m.n * .55) : m.n;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1), onda = Math.sin(t * .00025 + m.f + k * 3) * .03;
        ctx.strokeStyle = color(.05 + .12 * Math.sin(k * Math.PI));
        ctx.lineWidth = .6;
        ctx.beginPath();
        ctx.moveTo(m.o[0] * W, m.o[1] * H);
        ctx.bezierCurveTo((m.a[0] + k * .12 + onda) * W, (m.a[1] + k * .18) * H, (m.b[0] - k * .1) * W, (m.b[1] + k * .1 + onda) * H, (m.e[0] + k * .06) * W, (m.e[1] - k * .08) * H);
        ctx.stroke();
      }
    });
  }

  /* ---------- cintas de luz ---------- */
  /* cada cinta: 4 puntos (x,y en proporción), cuánto se abre el haz, líneas, velocidad y fase */
  const CINTAS = [
    { p: [[-.08, .74], [.28, .38], [.6, 1.0], [1.08, .54]], ab: .07, n: 22, v: .00009, f: 0 },
    { p: [[-.08, .56], [.3, .82], [.62, .44], [1.08, .64]], ab: .05, n: 20, v: .00011, f: 1.7 },
    { p: [[-.08, .88], [.35, .64], [.7, .84], [1.08, .72]], ab: .04, n: 16, v: .00013, f: 3.1 },
    { p: [[1.08, .18], [.72, .08], [.66, .42], [.38, .34]], ab: .025, n: 10, v: .0001, f: 5.6 }
  ];
  const PALETAS = {
    oscuro: [["#ff7a1a", "#ffd23a", "#5cff7a"], ["#7a5cff", "#3aa0ff", "#3ff0ff"], ["#ff3a5a", "#ff9a3a", "#ffe07a"], ["#40e0ff", "#56ff9e", "#ffffff"]],
    claro: [["#ffffff", "#f4fffb", "#ffffff"], ["#d6fbff", "#ffffff", "#e8ffd2"], ["#ffffff", "#c9f3ff", "#ffffff"], ["#ffffff", "#ffffff", "#e6fff0"]]
  };
  function puntosCinta(c, t) {
    const xs = [], ys = [];
    c.p.forEach(([x, y], j) => {
      xs.push((x + (j === 1 || j === 2 ? Math.sin(t * c.v * (1 + j * .4) + c.f + j) * .06 : 0)) * W);
      ys.push((y + Math.sin(t * c.v * (1.3 + j * .3) + c.f * (j + 1)) * .045) * H);
    });
    return { xs, ys };
  }
  function cinta(c, cols, t, geo, fuerza) {
    const { xs, ys } = geo;
    const g = ctx.createLinearGradient(Math.min(xs[0], xs[3]), 0, Math.max(xs[0], xs[3]), 0);
    cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
    const lineas = poco() ? Math.max(6, Math.round(c.n * .5)) : c.n, ab = c.ab * H;
    const tw = [Math.sin(t * c.v * 1.7 + c.f), Math.cos(t * c.v * 1.3 + c.f * 2), Math.sin(t * c.v * 1.1 + c.f * 3), Math.cos(t * c.v * .9 + c.f)];
    ctx.strokeStyle = g;
    for (let i = 0; i < lineas; i++) {
      const s = i / (lineas - 1) - .5, centro = 1 - Math.abs(s) * 2;
      ctx.globalAlpha = Math.min(1, (.05 + centro * .22) * fuerza);
      ctx.lineWidth = .6 + centro * .6;
      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0] + ab * s * tw[0]);
      ctx.bezierCurveTo(xs[1], ys[1] + ab * s * 2 * tw[1], xs[2], ys[2] + ab * s * 2 * tw[2], xs[3], ys[3] + ab * s * tw[3]);
      ctx.stroke();
    }
    /* el alma de la cinta: un trazo ancho y suave y uno fino y brillante */
    ctx.beginPath(); ctx.moveTo(xs[0], ys[0]); ctx.bezierCurveTo(xs[1], ys[1], xs[2], ys[2], xs[3], ys[3]);
    ctx.globalAlpha = Math.min(1, .08 * fuerza); ctx.lineWidth = 10; ctx.stroke();
    ctx.globalAlpha = Math.min(1, .75 * fuerza); ctx.lineWidth = 1.4; ctx.stroke();
    ctx.globalAlpha = 1;
  }

  let parts = null;
  function particulas() {
    const n = poco() ? 34 : 80;
    parts = Array.from({ length: n }, (_, i) => ({ k: i % CINTAS.length, s: Math.random(), o: (Math.random() * 2 - 1) * 1.4, v: .00002 + Math.random() * .00005, ph: Math.random() * 6.28, tam: 4 + Math.random() * 9, cruz: i % 11 === 0 }));
  }
  /* chispas que viajan a lo largo de las cintas, con destellos en cruz */
  function viajeras(t, geos, paleta, fuerza) {
    if (!parts) particulas();
    parts.forEach(p => {
      const c = CINTAS[p.k], { xs, ys } = geos[p.k], cols = paleta[p.k];
      if (!quieto) p.s = (p.s + p.v * 33) % 1;
      const x = bez(xs[0], xs[1], xs[2], xs[3], p.s), y = bez(ys[0], ys[1], ys[2], ys[3], p.s);
      const dx = dbez(xs[0], xs[1], xs[2], xs[3], p.s), dy = dbez(ys[0], ys[1], ys[2], ys[3], p.s), l = Math.hypot(dx, dy) || 1;
      const px = x - dy / l * p.o * c.ab * H, py = y + dx / l * p.o * c.ab * H;
      const brillo = (.35 + .65 * Math.abs(Math.sin(t * .002 + p.ph))) * fuerza;
      ctx.globalAlpha = brillo;
      ctx.drawImage(chispa(cols[Math.min(cols.length - 1, Math.floor(p.s * cols.length))]), px - p.tam / 2, py - p.tam / 2, p.tam, p.tam);
      if (p.cruz) {
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.globalAlpha = brillo * .8;
        ctx.beginPath(); ctx.moveTo(px - p.tam * 1.4, py); ctx.lineTo(px + p.tam * 1.4, py); ctx.moveTo(px, py - p.tam * 1.4); ctx.lineTo(px, py + p.tam * 1.4); ctx.stroke();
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
    ctx.globalCompositeOperation = os ? "lighter" : "source-over";
    mallas(t, os ? a => "rgba(255,215,215," + a + ")" : a => "rgba(255,255,255," + Math.min(1, a * 2.2) + ")");
    const geos = CINTAS.map(c => puntosCinta(c, t));
    CINTAS.forEach((c, i) => cinta(c, paleta[i], t, geos[i], os ? 1 : 1.5));
    viajeras(t, geos, paleta, os ? 1 : .9);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }

  const puede = () => !document.hidden && !liviano() && !quieto;
  function bucle(t) {
    raf = 0;
    if (!puede()) return;
    const intervalo = movil() ? 50 : poco() ? 55 : 33;
    if (t - ultimo >= intervalo) { ultimo = t; dibujar(t); }
    raf = requestAnimationFrame(bucle);
  }
  function iniciar() { if (puede() && !raf) raf = requestAnimationFrame(bucle); }
  function detener() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  /* congelar: el celular no gasta batería animando lo que la app tapa */
  function congelar(on) {
    quieto = !!on;
    raiz.classList.toggle("fondo-quieto", quieto);
    if (quieto) detener(); else iniciar();
  }
  return { montar, congelar, dibujar: () => dibujar(performance.now()) };
})();
