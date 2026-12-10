/* ALÓ! · fondo.js — los fondos de escritorio (data-fondo en <html>):
   aurora    → negro profundo, el logo de Aló! brillando al centro y cintas de luz de colores con chispas que lo rodean.
   rubi      → rojo profundo, cubos 3D flotando, mallas de alambre que ondulan y cuadritos.
   horizonte → el Dark Aero verde de la 0.1: piso de hexágonos, horizonte de luz y disco de teléfono de neón.
   cielo     → el Frutiger Aero verde: cielo, pasto, globos de chat de vidrio y cintas de seda.
   Liviano: se dibuja una vez y no se anima (para equipos papa). */
"use strict";
const Fondo = (() => {
  let cv = null, ctx = null, W = 0, H = 0, dpr = 1, raf = 0, ultimo = 0;
  const movil = () => window.matchMedia("(max-width: 760px)").matches;
  const poco = () => movil() || (navigator.hardwareConcurrency || 4) <= 4;
  const tipo = () => document.documentElement.dataset.fondo || "aurora";
  const liviano = () => document.documentElement.classList.contains("liviano");

  function discoNeon() {
    const bolas = Array.from({ length: 10 }, (_, i) => {
      const a = (95 + i * 31.1) * Math.PI / 180;
      return `<circle cx="${(100 + 70 * Math.cos(a)).toFixed(1)}" cy="${(100 + 70 * Math.sin(a)).toFixed(1)}" r="11" fill="rgba(80,255,160,.08)" stroke="#8dffb8" stroke-width="1.6"/>`;
    }).join("");
    return `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="92" fill="none" stroke="#6dff8a" stroke-width="2" stroke-opacity=".85"/>
      <circle cx="100" cy="100" r="86" fill="none" stroke="#46dcff" stroke-width=".8" stroke-opacity=".6"/>
      <circle cx="100" cy="100" r="50" fill="rgba(40,255,140,.05)" stroke="#6dff8a" stroke-width="1.4" stroke-opacity=".7"/>
      <circle cx="100" cy="100" r="44" fill="none" stroke="#46dcff" stroke-width=".6" stroke-dasharray="3 5" stroke-opacity=".7"/>${bolas}
      <path d="M140 157 L157 182" stroke="#c8ffd8" stroke-width="4" stroke-linecap="round" stroke-opacity=".8"/></svg>`;
  }

  /* cubos de Rubí: [izq %, arriba %, tamaño px, giro s, deriva s, inclinación] */
  const CUBOS = [[8, 18, 64, 46, 13, 18], [22, 62, 118, 70, 17, -12], [33, 8, 34, 38, 11, 30], [57, 44, 96, 58, 15, 8], [66, 70, 74, 52, 19, -24],
    [78, 12, 52, 44, 12, 40], [88, 52, 38, 34, 14, 14], [46, 84, 46, 40, 16, -30], [14, 88, 30, 36, 10, 22], [70, 30, 26, 30, 9, 50]];

  function montar() {
    const f = $("#fondo");
    if (!f) return;
    const cubos = (movil() ? CUBOS.slice(0, 5) : CUBOS).map(([x, y, s, r, d, ax], i) =>
      `<div class="cubo-env" style="left:${x}%;top:${y}%;--s:${s}px;--d:${d}s;--dx:${(i % 2 ? -1 : 1) * (20 + i * 4)}px;--dy:${(i % 3 ? -1 : 1) * (26 + i * 3)}px">` +
      `<div class="cubo" style="--r:${r}s;--ax:${ax}deg;--az:${i * 11}deg;animation-delay:-${i * 7}s">${"<i class=\"cara\"></i>".repeat(6)}</div></div>`).join("");
    const pix = Array.from({ length: 16 }, (_, i) => `<i style="left:${50 + (i % 5) * 1.6 + (i > 9 ? 3 : 0)}%;top:${42 + Math.floor(i / 5) * 2.4}%;width:${10 + (i * 7) % 12}px;height:${10 + (i * 7) % 12}px;opacity:${.25 + (i % 4) * .15}"></i>`).join("");
    f.innerHTML =
      '<div class="capa f-cielo"><div class="cielo"></div><div class="sol"></div><div class="globos"></div></div>' +
      '<div class="capa f-horizonte"><div class="noche"></div><div class="piso"></div><div class="horizonte"></div><div class="disco-luz">' + discoNeon() + "</div></div>" +
      '<div class="capa f-aurora"><div class="au-base"></div><div class="au-humo"></div><div class="au-logo"><div class="au-halo"></div><img src="img/logo.svg" alt=""></div></div>' +
      '<div class="capa f-rubi"><div class="ru-base"></div><div class="ru-brillo"></div><div class="pix">' + pix + '</div><div class="cubos">' + cubos + "</div></div>" +
      '<canvas id="cintas"></canvas><div class="chispas"></div>';
    const semillas = [[6, 8, 54, "gl"], [14, 30, 22, "go"], [22, 60, 80, "gl"], [31, 12, 16, "go"], [40, 44, 40, "gl"], [49, 78, 26, "go"], [57, 20, 64, "gl"],
      [64, 52, 18, "go"], [72, 88, 46, "gl"], [79, 34, 30, "go"], [87, 66, 72, "gl"], [93, 16, 20, "go"], [11, 92, 34, "gl"], [45, 98, 14, "go"], [68, 5, 36, "gl"]];
    const visibles = movil() ? semillas.filter((_, i) => i % 2 === 0) : semillas;
    $(".globos", f).innerHTML = visibles.map((s, i) => {
      const alto = s[3] === "gl" ? Math.round(s[2] * .83) : s[2];
      return `<i class="${s[3]}" style="left:${s[0]}%;top:${100 + s[1] * .2}%;width:${s[2]}px;height:${alto}px;animation-duration:${38 + (i % 5) * 9}s;animation-delay:-${(s[1] / 100) * 40 + i * 3}s"></i>`;
    }).join("");
    $(".chispas", f).innerHTML = Array.from({ length: movil() ? 14 : 34 }, (_, i) => `<b style="left:${(i * 37) % 100}%;top:${(i * 53) % 100}%;animation-delay:-${i * .7}s"></b>`).join("");
    cv = $("#cintas", f);
    ctx = cv.getContext("2d");
    medir();
    window.addEventListener("resize", () => { clearTimeout(medir.t); medir.t = setTimeout(medir, 140); }, { passive: true });
    document.addEventListener("visibilitychange", () => (document.hidden ? detener() : iniciar()));
    new MutationObserver(() => { dibujar(performance.now()); iniciar(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema", "data-fondo", "class"] });
    iniciar();
  }

  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, movil() ? 1 : 1.25);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    dibujar(performance.now());
  }

  /* ---------- utilidades de curvas ---------- */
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

  /* ---------- AURORA ---------- */
  /* cada cinta: 4 puntos (x,y en proporción de la pantalla), cuánto se abre el haz, colores de izquierda a derecha */
  const AURORA = [
    { p: [[-.08, .72], [.28, .36], [.6, .98], [1.08, .52]], ab: .07, c: ["#ff7a1a", "#ffd23a", "#5cff7a"], n: 22, v: .00009, f: 0 },
    { p: [[-.08, .55], [.3, .8], [.62, .42], [1.08, .62]], ab: .05, c: ["#7a5cff", "#3aa0ff", "#3ff0ff"], n: 20, v: .00011, f: 1.7 },
    { p: [[-.08, .86], [.35, .62], [.7, .82], [1.08, .7]], ab: .04, c: ["#3dff7a", "#3ad0ff", "#b06cff"], n: 16, v: .00013, f: 3.1 },
    { p: [[.18, -.08], [.58, .22], [.3, .5], [.82, .62]], ab: .03, c: ["#9a6cff", "#ff5ab4", "#ffb14a"], n: 12, v: .00008, f: 4.4 },
    { p: [[1.08, .2], [.72, .1], [.66, .44], [.38, .36]], ab: .025, c: ["#40e0ff", "#56ff9e", "#ffffff"], n: 10, v: .0001, f: 5.6 }
  ];
  let parts = null;
  function particulas() {
    const n = poco() ? 34 : 80;
    parts = Array.from({ length: n }, (_, i) => ({ k: i % AURORA.length, s: Math.random(), o: (Math.random() * 2 - 1) * 1.4, v: .00002 + Math.random() * .00005, ph: Math.random() * 6.28, tam: 4 + Math.random() * 9, cruz: i % 11 === 0 }));
  }
  function puntosCinta(c, t) {
    const xs = [], ys = [];
    c.p.forEach(([x, y], j) => {
      xs.push((x + (j === 1 || j === 2 ? Math.sin(t * c.v * (1 + j * .4) + c.f + j) * .06 : 0)) * W);
      ys.push((y + Math.sin(t * c.v * (1.3 + j * .3) + c.f * (j + 1)) * .045) * H);
    });
    return { xs, ys };
  }
  function cintaAurora(c, t) {
    const { xs, ys } = puntosCinta(c, t);
    const g = ctx.createLinearGradient(Math.min(xs[0], xs[3]), 0, Math.max(xs[0], xs[3]), 0);
    c.c.forEach((col, i) => g.addColorStop(i / (c.c.length - 1), col));
    const lineas = poco() ? Math.max(6, Math.round(c.n * .5)) : c.n, ab = c.ab * H;
    const tw = [Math.sin(t * c.v * 1.7 + c.f), Math.cos(t * c.v * 1.3 + c.f * 2), Math.sin(t * c.v * 1.1 + c.f * 3), Math.cos(t * c.v * .9 + c.f)];
    ctx.strokeStyle = g;
    for (let i = 0; i < lineas; i++) {
      const s = i / (lineas - 1) - .5, centro = 1 - Math.abs(s) * 2;
      ctx.globalAlpha = .05 + centro * .22;
      ctx.lineWidth = .6 + centro * .6;
      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0] + ab * s * tw[0]);
      ctx.bezierCurveTo(xs[1], ys[1] + ab * s * 2 * tw[1], xs[2], ys[2] + ab * s * 2 * tw[2], xs[3], ys[3] + ab * s * tw[3]);
      ctx.stroke();
    }
    /* el alma de la cinta: un trazo ancho y suave y uno fino y brillante */
    ctx.beginPath(); ctx.moveTo(xs[0], ys[0]); ctx.bezierCurveTo(xs[1], ys[1], xs[2], ys[2], xs[3], ys[3]);
    ctx.globalAlpha = .08; ctx.lineWidth = 10; ctx.stroke();
    ctx.globalAlpha = .75; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.globalAlpha = 1;
  }
  function humo(t) {
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = "rgba(170,180,200,1)";
    [[.0, .9, .45, .2, .7, .3, 1.1, .1, 120], [-.1, .2, .3, .7, .6, .1, 1.1, .4, 90]].forEach(([a, b, c, d, e, f, g, h, w], i) => {
      const m = Math.sin(t * .00006 + i * 2) * .05;
      ctx.globalAlpha = .035; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(a * W, (b + m) * H); ctx.bezierCurveTo(c * W, (d - m) * H, e * W, (f + m) * H, g * W, h * H); ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
  function aurora(t) {
    if (!parts) particulas();
    humo(t);
    ctx.globalCompositeOperation = "lighter";
    const geo = AURORA.map(c => puntosCinta(c, t));
    AURORA.forEach(c => cintaAurora(c, t));
    /* chispas que viajan a lo largo de las cintas */
    parts.forEach(p => {
      const c = AURORA[p.k], { xs, ys } = geo[p.k];
      p.s = (p.s + p.v * 33) % 1;
      const x = bez(xs[0], xs[1], xs[2], xs[3], p.s), y = bez(ys[0], ys[1], ys[2], ys[3], p.s);
      const dx = dbez(xs[0], xs[1], xs[2], xs[3], p.s), dy = dbez(ys[0], ys[1], ys[2], ys[3], p.s), l = Math.hypot(dx, dy) || 1;
      const px = x - dy / l * p.o * c.ab * H, py = y + dx / l * p.o * c.ab * H;
      const brillo = .35 + .65 * Math.abs(Math.sin(t * .002 + p.ph));
      const col = c.c[Math.min(c.c.length - 1, Math.floor(p.s * c.c.length))];
      ctx.globalAlpha = brillo;
      ctx.drawImage(chispa(col), px - p.tam / 2, py - p.tam / 2, p.tam, p.tam);
      if (p.cruz) {
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.globalAlpha = brillo * .8;
        ctx.beginPath(); ctx.moveTo(px - p.tam * 1.4, py); ctx.lineTo(px + p.tam * 1.4, py); ctx.moveTo(px, py - p.tam * 1.4); ctx.lineTo(px, py + p.tam * 1.4); ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;
  }

  /* ---------- RUBÍ: mallas de alambre ---------- */
  const MALLAS = [
    { o: [-.05, .1], a: [.45, -.05], b: [.1, .5], e: [.35, .3], n: 34, f: 0 },
    { o: [1.05, .05], a: [.6, .25], b: [1.0, .5], e: [.72, .0], n: 30, f: 2 },
    { o: [.55, 1.05], a: [.4, .7], b: [.9, .75], e: [1.05, .95], n: 32, f: 4 },
    { o: [-.05, .7], a: [.2, .95], b: [.05, .55], e: [.3, 1.05], n: 26, f: 1 }
  ];
  function rubi(t) {
    ctx.globalCompositeOperation = "lighter";
    MALLAS.forEach(m => {
      const n = poco() ? Math.round(m.n * .55) : m.n;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1), onda = Math.sin(t * .00025 + m.f + k * 3) * .03;
        ctx.strokeStyle = "rgba(255,225,225," + (.05 + .12 * Math.sin(k * Math.PI)) + ")";
        ctx.lineWidth = .6;
        ctx.beginPath();
        ctx.moveTo(m.o[0] * W, m.o[1] * H);
        ctx.bezierCurveTo((m.a[0] + k * .12 + onda) * W, (m.a[1] + k * .18) * H, (m.b[0] - k * .1) * W, (m.b[1] + k * .1 + onda) * H, (m.e[0] + k * .06) * W, (m.e[1] - k * .08) * H);
        ctx.stroke();
      }
    });
    if (!parts) particulas();
    parts.slice(0, poco() ? 14 : 26).forEach((p, i) => {
      const x = ((i * 0.137 + t * .000004 * (i % 3 + 1)) % 1) * W, y = ((i * 0.291 + Math.sin(t * .0002 + i) * .01) % 1) * H;
      ctx.globalAlpha = .3 + .7 * Math.abs(Math.sin(t * .0015 + p.ph));
      ctx.drawImage(chispa("rgba(255,210,210,.9)"), x - 5, y - 5, 10, 10);
    });
    ctx.globalAlpha = 1;
  }

  /* ---------- HORIZONTE y CIELO: las cintas de seda de la 0.1 ---------- */
  const CINTAS = [
    { y: [.78, .52, .66, .30], esp: [.10, -.16, .14, -.08], vel: .00011, fase: 0, n: 26 },
    { y: [.40, .70, .38, .62], esp: [-.08, .12, -.12, .10], vel: .00008, fase: 2.1, n: 22 },
    { y: [.95, .80, .92, .70], esp: [.06, -.10, .08, -.12], vel: .00014, fase: 4.2, n: 18 }
  ];
  function cinta(c, t, k, color, brillo, mezcla) {
    const ondas = c.y.map((y, j) => (y + Math.sin(t * c.vel * (1 + j * .35) + c.fase + j) * .06) * H);
    const esp = c.esp.map((e, j) => e * H * Math.sin(t * c.vel * 1.7 + c.fase * (j + 1)));
    const xs = [-.1 * W, .3 * W + Math.sin(t * c.vel + c.fase) * W * .08, .68 * W + Math.cos(t * c.vel * 1.2 + c.fase) * W * .08, 1.1 * W];
    ctx.globalCompositeOperation = mezcla;
    const lineas = poco() ? Math.max(8, Math.round(c.n * .55)) : c.n;
    for (let i = 0; i < lineas; i++) {
      const s = i / (lineas - 1) - .5, centro = 1 - Math.abs(s) * 2;
      ctx.strokeStyle = color(.1 + centro * .32);
      ctx.lineWidth = .7 + centro * .5;
      ctx.beginPath();
      ctx.moveTo(xs[0], ondas[0] + esp[0] * s);
      ctx.bezierCurveTo(xs[1], ondas[1] + esp[1] * s, xs[2], ondas[2] + esp[2] * s, xs[3], ondas[3] + esp[3] * s);
      ctx.stroke();
    }
    ctx.save();
    ctx.setLineDash([W * .12, W * 1.4]);
    ctx.lineDashOffset = -((t * .18 + k * 700) % (W * 1.52));
    ctx.strokeStyle = brillo; ctx.lineWidth = 2.4; ctx.shadowColor = brillo; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(xs[0], ondas[0]); ctx.bezierCurveTo(xs[1], ondas[1], xs[2], ondas[2], xs[3], ondas[3]); ctx.stroke();
    ctx.restore();
  }

  function dibujar(t) {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    const f = tipo();
    if (f === "aurora") aurora(t);
    else if (f === "rubi") rubi(t);
    else if (f === "horizonte") {
      cinta(CINTAS[0], t, 0, a => "rgba(130,255,90," + a + ")", "rgba(220,255,160,.95)", "lighter");
      cinta(CINTAS[1], t, 1, a => "rgba(70,230,255," + a * .8 + ")", "rgba(170,255,255,.9)", "lighter");
      cinta(CINTAS[2], t, 2, a => "rgba(160,255,120," + a * .7 + ")", "rgba(230,255,190,.9)", "lighter");
    } else {
      cinta(CINTAS[0], t, 0, a => "rgba(255,255,255," + a * 1.1 + ")", "rgba(255,255,255,.95)", "source-over");
      cinta(CINTAS[1], t, 1, a => "rgba(10,80,20," + a * .5 + ")", "rgba(235,255,200,.9)", "source-over");
      cinta(CINTAS[2], t, 2, a => "rgba(230,255,200," + a + ")", "rgba(255,255,255,.95)", "source-over");
    }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }

  const puede = () => !document.hidden && !liviano();
  function bucle(t) {
    raf = 0;
    if (!puede()) return;
    const intervalo = movil() ? 50 : poco() ? 55 : 33;
    if (t - ultimo >= intervalo) { ultimo = t; dibujar(t); }
    raf = requestAnimationFrame(bucle);
  }
  function iniciar() { if (puede() && !raf) raf = requestAnimationFrame(bucle); }
  function detener() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  return { montar, dibujar: () => dibujar(performance.now()) };
})();
