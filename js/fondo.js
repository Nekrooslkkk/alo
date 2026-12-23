/* ALÓ! · fondo.js — UN solo fondo por tema, que mezcla las referencias del autor:
   cubos de vidrio rubí flotando en 3D, mallas de alambre finas, cuadrícula técnica sutil, cintas de luz
   infinitas (siempre entran y salen fuera de la pantalla, nunca quedan colgando) y destellos en estrella.
   oscuro → rubí profundo sobre negro, cubos de vidrio rojo/negro, mallas y cintas luminosas infinitas.
   claro  → cielo y pasto Frutiger, cubos de vidrio celeste, mallas de seda blanca, cintas suaves y globos de chat.
   Liviano: se dibuja una vez y no se anima. "Quieto": se congela (en el celular, mientras la app tapa el fondo).
   Las cintas, mallas y chispas viajeras se dibujan en un hilo aparte (fondo-hilo.js): el fondo se mueve sin dar lag.
   Los cubos, globos y destellos son CSS que solo mueve la tarjeta de video (transform y opacity). */
"use strict";
const Fondo = (() => {
  let cv = null, hilo = null, pintor = null, raf = 0, ultimo = 0, quieto = false, sinMirar = false;
  const pesados = new Set(); /* 0.9.3 · quién necesita la tarjeta de video para él solo (el mapa) */
  const raiz = document.documentElement;
  const movil = () => window.matchMedia("(max-width: 760px)").matches;
  const poco = () => movil() || (navigator.hardwareConcurrency || 4) <= 4;
  const oscuro = () => raiz.dataset.tema !== "claro";
  const liviano = () => raiz.classList.contains("liviano");

  /* cubos: [izq %, arriba %, tamaño px, giro s, deriva s, inclinación] */
  const CUBOS = [
    [6, 15, 76, 46, 13, 18], [18, 60, 128, 68, 17, -14], [33, 6, 42, 38, 11, 30],
    [57, 38, 112, 56, 15, 8], [66, 72, 84, 52, 19, -24], [80, 10, 62, 44, 12, 38],
    [89, 49, 44, 34, 14, 14], [44, 84, 54, 40, 16, -30], [11, 86, 34, 36, 10, 22],
    [73, 27, 34, 30, 9, 48], [39, 28, 28, 28, 8, -40]
  ];

  function montar() {
    const f = $("#fondo");
    if (!f) return;
    const cubos = (movil() ? CUBOS.slice(0, 6) : CUBOS).map(([x, y, s, r, d, ax], i) =>
      `<div class="cubo-env" style="left:${x}%;top:${y}%;--s:${s}px;--d:${d}s;--dx:${(i % 2 ? -1 : 1) * (22 + i * 4)}px;--dy:${(i % 3 ? -1 : 1) * (28 + i * 3)}px">` +
      `<div class="cubo" style="--r:${r}s;--ax:${ax}deg;--az:${i * 11}deg;animation-delay:-${i * 7}s">${'<i class="cara"></i>'.repeat(6)}</div></div>`).join("");
    const pix = Array.from({ length: 24 }, (_, i) =>
      `<i style="left:${48 + (i % 8) * 1.45 + (i > 15 ? 2.5 : 0)}%;top:${34 + Math.floor(i / 8) * 2.5}%;width:${8 + (i * 7) % 14}px;height:${8 + (i * 7) % 14}px;opacity:${.22 + (i % 4) * .15}"></i>`).join("");
    f.innerHTML = '<div class="fo-base"></div><div class="fo-brasa"></div><div class="fo-suelo"></div><div class="pix">' + pix + '</div><div class="cubos">' + cubos + "</div>" +
      '<canvas id="cintas"></canvas><div class="globos"></div><div class="chispas"></div><div class="fo-vineta"></div>';
    const semillas = [[6, 8, 54, "gl"], [14, 30, 22, "go"], [22, 60, 80, "gl"], [31, 12, 16, "go"], [40, 44, 40, "gl"], [49, 78, 26, "go"], [57, 20, 64, "gl"],
      [64, 52, 18, "go"], [72, 88, 46, "gl"], [79, 34, 30, "go"], [87, 66, 72, "gl"], [93, 16, 20, "go"]];
    $(".globos", f).innerHTML = (movil() ? semillas.filter((_, i) => i % 2 === 0) : semillas).map((s, i) => {
      const alto = s[3] === "gl" ? Math.round(s[2] * .83) : s[2];
      return `<i class="${s[3]}" style="left:${s[0]}%;top:${100 + s[1] * .2}%;width:${s[2]}px;height:${alto}px;animation-duration:${38 + (i % 5) * 9}s;animation-delay:-${(s[1] / 100) * 40 + i * 3}s"></i>`;
    }).join("");
    $(".chispas", f).innerHTML = Array.from({ length: movil() ? 16 : 40 }, (_, i) =>
      `<b class="${i % 5 === 0 ? "estrella" : ""}" style="left:${(i * 37 + 11) % 100}%;top:${(i * 53 + 7) % 100}%;animation-delay:-${(i * .63).toFixed(2)}s"></b>`).join("");
    cv = $("#cintas", f);
    /* el dibujo va a un hilo aparte si el navegador puede (Edge/WebView2, Chrome y Android sí) */
    if (cv.transferControlToOffscreen && window.Worker && typeof Pintor !== "undefined") {
      try {
        const off = cv.transferControlToOffscreen();
        hilo = new Worker("js/fondo-hilo.js?v=" + VERSION);
        hilo.postMessage(Object.assign({ tipo: "iniciar", canvas: off, intervalo: movil() ? 55 : 33 }, datos()), [off]);
      } catch (e) { hilo = null; }
    }
    if (!hilo) pintor = Pintor.crear(cv.getContext("2d"));
    medir();
    window.addEventListener("resize", () => { clearTimeout(medir.t); medir.t = setTimeout(medir, 140); }, { passive: true });
    document.addEventListener("visibilitychange", () => (document.hidden ? detener() : iniciar()));
    new MutationObserver(() => { enviar({ tipo: "tema", oscuro: oscuro(), poco: poco() }); if (!hilo) pintor.dibujar(performance.now()); actualizar(); })
      .observe(raiz, { attributes: true, attributeFilter: ["data-tema", "class"] });
    iniciar();
  }

  /* las cintas son luz difusa: se dibujan a un poco menos de resolución y nadie lo nota */
  const datos = () => ({ w: window.innerWidth, h: window.innerHeight, dpr: Math.min(window.devicePixelRatio || 1, movil() ? 1 : 1.25) * .85, oscuro: oscuro(), poco: poco() });
  const enviar = m => { if (hilo) hilo.postMessage(m); };
  function medir() {
    const d = datos();
    cv.style.width = d.w + "px"; cv.style.height = d.h + "px";
    if (hilo) return enviar(Object.assign({ tipo: "tam" }, d));
    pintor.poner(d);
    pintor.medir(d.w, d.h, d.dpr);
    pintor.dibujar(performance.now());
  }

  const puede = () => !document.hidden && !liviano() && !quieto && !sinMirar && !pesados.size;
  /* sin hilo aparte (navegadores viejos): se dibuja aquí, más espaciado */
  function bucle(t) {
    raf = 0;
    if (!puede()) return;
    const intervalo = movil() ? 55 : poco() ? 58 : 42;
    if (t - ultimo >= intervalo) { ultimo = t; pintor.dibujar(t); }
    raf = requestAnimationFrame(bucle);
  }
  function actualizar() {
    if (hilo) return enviar({ tipo: "pausa", on: !puede() });
    if (puede()) { if (!raf) raf = requestAnimationFrame(bucle); } else detener();
  }
  const iniciar = actualizar;
  function detener() { if (hilo) return enviar({ tipo: "pausa", on: true }); if (raf) cancelAnimationFrame(raf); raf = 0; }
  /* congelar: el celular no gasta batería animando lo que la app tapa */
  function congelar(on) {
    quieto = !!on;
    raiz.classList.toggle("fondo-quieto", quieto || sinMirar || !!pesados.size);
    actualizar();
  }
  /* 0.9.2 · estás en otro programa: el fondo se queda quieto donde iba, y sigue apenas vuelves. Medido en el PC de Vicente: se gastaba 2/3 de un
     núcleo dibujando algo que nadie miraba */
  function ceder(quien, on) { pesados[on ? "add" : "delete"](quien); raiz.classList.toggle("fondo-quieto", quieto || sinMirar || !!pesados.size); actualizar(); }
  function mirar(on) { if (sinMirar === !on) return; sinMirar = !on; raiz.classList.toggle("fondo-quieto", quieto || sinMirar || !!pesados.size); actualizar(); }
  /* ¿el equipo aguanta la animación? cuenta los cuadros por segundo un par de segundos */
  function medirFluidez(cb, ms = 2400) {
    if (document.hidden || liviano() || quieto) return cb(60);
    let n = 0;
    const ini = performance.now();
    const paso = t => { n++; if (t - ini < ms) requestAnimationFrame(paso); else cb(n / ((t - ini) / 1000)); };
    requestAnimationFrame(paso);
  }
  return { montar, congelar, mirar, ceder, quieto: () => !puede(), medirFluidez, enHilo: () => !!hilo, _CINTAS: Pintor.CINTAS, _MALLAS: Pintor.MALLAS, dibujar: () => (hilo ? enviar({ tipo: "tema", oscuro: oscuro(), poco: poco() }) : pintor && pintor.dibujar(performance.now())) };
})();
