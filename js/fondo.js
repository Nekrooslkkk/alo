/* ALÓ! · fondo.js
   Claro (Frutiger Aero): pasto y cielo verde, cintas de seda blanca y globos de chat de vidrio que suben.
   Oscuro (Dark Aero): negro, horizonte de luz, piso de hexágonos, un disco de teléfono de neón girando y cintas verde/cian.
   Liviano: se dibuja una vez y no se anima (para celulares papa). */
"use strict";
const Fondo = (() => {
  let cv = null, ctx = null, W = 0, H = 0, dpr = 1, raf = 0, ultimo = 0;
  const movil = () => window.matchMedia("(max-width: 760px)").matches;
  const poco = () => movil() || (navigator.hardwareConcurrency || 4) <= 4;
  const oscuro = () => document.documentElement.dataset.tema === "oscuro";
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

  function montar() {
    const f = $("#fondo");
    if (!f) return;
    f.innerHTML = '<div class="f-claro"><div class="cielo"></div><div class="sol"></div><div class="globos"></div></div>' +
      '<div class="f-oscuro"><div class="noche"></div><div class="piso"></div><div class="horizonte"></div><div class="disco-luz">' + discoNeon() + "</div></div>" +
      '<canvas id="cintas"></canvas><div class="destello"></div>';
    const semillas = [[6, 8, 54, "gl"], [14, 30, 22, "go"], [22, 60, 80, "gl"], [31, 12, 16, "go"], [40, 44, 40, "gl"], [49, 78, 26, "go"], [57, 20, 64, "gl"],
      [64, 52, 18, "go"], [72, 88, 46, "gl"], [79, 34, 30, "go"], [87, 66, 72, "gl"], [93, 16, 20, "go"], [11, 92, 34, "gl"], [45, 98, 14, "go"], [68, 5, 36, "gl"]];
    const visibles = movil() ? semillas.filter((_, i) => i % 2 === 0) : semillas;
    $(".globos", f).innerHTML = visibles.map((s, i) => {
      const alto = s[3] === "gl" ? Math.round(s[2] * .83) : s[2];
      return `<i class="${s[3]}" style="left:${s[0]}%;top:${100 + s[1] * .2}%;width:${s[2]}px;height:${alto}px;animation-duration:${38 + (i % 5) * 9}s;animation-delay:-${(s[1] / 100) * 40 + i * 3}s"></i>`;
    }).join("") + Array.from({ length: movil() ? 14 : 36 }, (_, i) => `<b style="left:${(i * 37) % 100}%;top:${(i * 53) % 100}%;animation-delay:-${i * .7}s"></b>`).join("");
    cv = $("#cintas", f);
    ctx = cv.getContext("2d");
    medir();
    window.addEventListener("resize", () => { clearTimeout(medir.t); medir.t = setTimeout(medir, 140); }, { passive: true });
    document.addEventListener("visibilitychange", () => (document.hidden ? detener() : iniciar()));
    new MutationObserver(() => { dibujar(performance.now()); iniciar(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema", "class"] });
    iniciar();
  }

  function medir() {
    dpr = Math.min(window.devicePixelRatio || 1, movil() ? 1 : 1.25);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    dibujar(performance.now());
  }

  /* muchas líneas finas que forman una cinta de seda que se tuerce, y un rayo de luz que la recorre */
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
    ctx.clearRect(0, 0, W, H);
    if (oscuro()) {
      cinta(CINTAS[0], t, 0, a => "rgba(130,255,90," + a + ")", "rgba(220,255,160,.95)", "lighter");
      cinta(CINTAS[1], t, 1, a => "rgba(70,230,255," + a * .8 + ")", "rgba(170,255,255,.9)", "lighter");
      cinta(CINTAS[2], t, 2, a => "rgba(160,255,120," + a * .7 + ")", "rgba(230,255,190,.9)", "lighter");
    } else {
      cinta(CINTAS[0], t, 0, a => "rgba(255,255,255," + a * 1.1 + ")", "rgba(255,255,255,.95)", "source-over");
      cinta(CINTAS[1], t, 1, a => "rgba(10,80,20," + a * .5 + ")", "rgba(235,255,200,.9)", "source-over");
      cinta(CINTAS[2], t, 2, a => "rgba(230,255,200," + a + ")", "rgba(255,255,255,.95)", "source-over");
    }
  }

  const puede = () => !document.hidden && !liviano();
  function bucle(t) {
    raf = 0;
    if (!puede()) return;
    const intervalo = movil() ? 50 : poco() ? 66 : 33;
    if (t - ultimo >= intervalo) { ultimo = t; dibujar(t); }
    raf = requestAnimationFrame(bucle);
  }
  function iniciar() { if (puede() && !raf) raf = requestAnimationFrame(bucle); }
  function detener() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  return { montar, dibujar: () => dibujar(performance.now()) };
})();
