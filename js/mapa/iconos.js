"use strict";
/* ALÓ! · js/mapa/iconos.js — los lugares en el mapa (0.9.9): sus dibujos (propios, de vidrio y cuadrados), la capa, y si están abiertos ahora. */
(function (raiz) {
  /* clase → [color, dibujo en 24×24]. «r» = solo la línea */
  const D = {
    comida: ["#e8710a", "M7 3v7a2.500 2.500 0 0 0 1.700 2.400V21h2V12.400A2.500 2.500 0 0 0 12.400 10V3h-1.300v6h-1V3H8.700v6h-.7V3zM15 3c2 1 3 3.500 3 6.500S17 13.500 16.500 14v7h-2V3z"], cafe: ["#a0522d", "M4 7h13v2h1.500a3.200 3.200 0 0 1 0 6.400H16.700A6 6 0 0 1 11 19.500H10A6 6 0 0 1 4 13.500zM17 11v2.400h1.500a1.200 1.200 0 0 0 0-2.400z"],
    bar: ["#8e24aa", "M4 4h16l-7 8v6h4v2H7v-2h4v-6z"], super: ["#188038", "M3 4h3l1 3h14l-2.500 8.500H8.500L5 6H3zM9.500 17.500a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600zm8 0a1.800 1.800 0 1 1 0 3.600 1.800 1.800 0 0 1 0-3.600z"], tienda: ["#1a73e8", "M5 8h14l1 13H4zM8 8a4 4 0 0 1 8 0h-1.700a2.300 2.300 0 0 0-4.600 0z"],
    mall: ["#c2185b", "M3 9 5 4h14l2 5v2.500a2.500 2.500 0 0 1-2 1V20H5v-7.500a2.500 2.500 0 0 1-2-1zM9 14v6h6v-6z"], farmacia: ["#1e8e3e", "M9.500 4h5v5.500H20v5h-5.500V20h-5v-5.500H4v-5h5.500z"], salud: ["#d93025", "M6 4h3.500v6h5V4H18v16h-3.500v-6.500h-5V20H6z"], banco: ["#3c64c9", "M12 3 3 8v2h18V8zM5 11h2.500v6H5zm5.700 0h2.600v6h-2.600zm5.800 0H19v6h-2.500zM3 18.500h18V21H3z"],
    bencina: ["#5f6368", "M5 4a1.500 1.500 0 0 1 1.500-1.500h6A1.500 1.500 0 0 1 14 4v7h1.500a2 2 0 0 1 2 2v3.500a1 1 0 0 0 2 0V9.500l-2.500-2.300 1-1.200 3 2.800v7.700a2.500 2.500 0 0 1-5 0V13H14v8H5zM7 5v4h5V5z"], dormir: ["#c2459b", "M3 6h2v7h16v6h-2v-3H5v3H3zM7 9.500a2 2 0 1 1 0 .1zM11 8h7a3 3 0 0 1 3 3v1H11z"], estudio: ["#7a3fb0", "M12 4 1.500 9 12 14l8-3.800V16h1.700V9zM6 12.500V17c1.500 1.700 3.500 2.500 6 2.500s4.500-.8 6-2.500v-4.500l-6 2.900z"],
    cultura: ["#129eaf", "M4 4h16v9a8 8 0 0 1-16 0zM7.500 8.500h3v1.800h-3zm6 0h3v1.800h-3zM8 13a4.200 4.200 0 0 0 8 0z"], verde: ["#2e9e3f", "M12 2.500a6 6 0 0 1 4.500 10A4.500 4.500 0 0 1 13 17v4.500h-2V17a4.500 4.500 0 0 1-3.500-4.500A6 6 0 0 1 12 2.500z"], deporte: ["#00897b", "M2 10h2.500V7H8v3.500h8V7h3.500v3H22v4h-2.500v3H16v-3.500H8V17H4.500v-3H2z"], iglesia: ["#6b7280", "M10.800 3h2.400v4H17v2.400h-3.800V21h-2.400V9.400H7V7h3.800z"],
    oficial: ["#455a75", "M5 3h2v18H5zM8 4h11l-2.500 4L19 12H8z"], belleza: ["#d6498f", "M6.500 3 12 11l5.500-8L19 4.500 13.300 13l1.500 2.200a3 3 0 1 1-1.700 1.200L12 14.800l-1.100 1.600a3 3 0 1 1-1.700-1.200L10.700 13 5 4.500z"], auto: ["#546e7a", "M6.500 6h11l2 5a2 2 0 0 1 1.500 2V19h-3v-2H6v2H3v-6a2 2 0 0 1 1.500-2zM7.800 8l-1 3h10.400l-1-3zM6 13a1.200 1.200 0 1 0 .1 0zm12 0a1.200 1.200 0 1 0 .1 0z"], otro: ["#7a8896", "M12 6a6 6 0 1 1 0 12 6 6 0 0 1 0-12z"],
  };
  const LADO = 22;
  function dibujo(c, r) {
    const [color, d] = D[c] || D.otro, n = LADO * r, cv = document.createElement("canvas"); cv.width = cv.height = n; const x = cv.getContext("2d"); x.scale(r, r);
    const caja = (a, b, l, q) => { x.beginPath(); if (x.roundRect) x.roundRect(a, b, l, l, q); else x.rect(a, b, l, l); };
    x.fillStyle = "rgba(0,0,0,.45)"; caja(.5, 1, 21, 4); x.fill(); x.fillStyle = "#fff"; caja(.5, .3, 21, 4); x.fill(); x.fillStyle = color; caja(1.800, 1.600, 18.400, 3); x.fill();
    const g = x.createLinearGradient(0, 1.600, 0, 11); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,.1)"); x.fillStyle = g; x.save(); caja(1.800, 1.600, 18.400, 3); x.clip(); x.fillRect(0, 0, 22, 10.500); x.restore();
    x.save(); x.translate(4, 3.800); x.scale(14 / 24, 14 / 24); x.shadowColor = "rgba(0,0,0,.4)"; x.shadowBlur = 1.500; x.fillStyle = "#fff"; x.fill(new Path2D(d), "evenodd"); x.restore();
    return x.getImageData(0, 0, n, n);
  }
  function capa(m, oscuro) {
    Object.keys(D).forEach(c => { if (!m.hasImage("l-" + c)) m.addImage("l-" + c, dibujo(c, 2), { pixelRatio: 2 }); });
    if (!m.getSource("lugares")) m.addSource("lugares", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    /* los del dibujo de fondo se apagan: eran los que traían el Ekono. Quedan cerros, playas y el aeropuerto */
    if (m.getLayer("pois")) m.setFilter("pois", ["all", ["in", ["get", "kind"], ["literal", ["peak", "beach", "marina", "aerodrome", "forest"]]], [">=", ["zoom"], ["+", ["get", "min_zoom"], 0]]]);
    if (!m.getLayer("lugares")) m.addLayer({ id: "lugares", type: "symbol", source: "lugares", minzoom: 12.5, layout: { "icon-image": ["concat", "l-", ["get", "c"]], "icon-size": ["interpolate", ["linear"], ["zoom"], 13, .75, 17, 1], "icon-padding": 1, "text-field": ["get", "n"], "text-font": ["Noto Sans Medium"], "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10.500, 17, 12.500], "text-anchor": "top", "text-offset": [0, .95], "text-max-width": 8, "text-optional": true, "symbol-sort-key": ["get", "p"] },
      paint: { "text-color": oscuro ? ["match", ["get", "c"], "comida", "#ffb26b", "cafe", "#e6b08a", "bar", "#d9a0ee", "super", "#7fdc9a", "farmacia", "#7fdc9a", "salud", "#ff9a90", "mall", "#ff9ac0", "tienda", "#8ec4ff", "banco", "#a9bcff", "verde", "#7fdc8a", "#c3d2e0"] : ["match", ["get", "c"], "comida", "#b4540a", "cafe", "#7d3f20", "bar", "#6f1b88", "super", "#0f6a2a", "farmacia", "#0f6a2a", "salud", "#b01f16", "mall", "#96123f", "tienda", "#1257b8", "banco", "#2c4a9c", "verde", "#1d7a2c", "#4a5663"], "text-halo-color": oscuro ? "#0b1520" : "#fff", "text-halo-width": 1.500 } }, m.getLayer("est-nom") ? "est-nom" : undefined);
  }
  /* «Mo-Fr 09:00-21:00; Sa 10:00-14:00; PH off» → { ab: ¿abierto?, a: "21:00" (cuándo cambia), dia: "mañana" } | null si no se entiende */
  const DIA = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], NOM = ["el lunes", "el martes", "el miércoles", "el jueves", "el viernes", "el sábado", "el domingo"];
  function semana(t) {
    if (!t) return null; if (/^24\/7$/.test(t.trim())) return DIA.map(() => [[0, 1440]]);
    const s = DIA.map(() => []), horas = x => [...x.matchAll(/(\d{1,2}):(\d\d)\s*-\s*(\d{1,2}):(\d\d)/g)].map(h => [h[1] * 60 + +h[2], h[3] * 60 + +h[4]]);
    for (const r of t.split(/\s*;\s*/)) {
      if (/^PH\b/.test(r)) { s.ph = /\b(off|closed)\b/.test(r) ? [] : horas(r); continue; } /* 0.9.14.2: lo que hace en los feriados, si lo dice */
      if (!r || /^SH\b/.test(r)) continue; const m = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:,\s*(?=[MTWFS]))?)*)(?:,?\s*PH)?\s*(.*)$/.exec(r); if (!m) return null;
      const dias = new Set(); (m[1] || "Mo-Su").split(/,\s*/).forEach(x => { const [a, b] = x.split("-"), i = DIA.indexOf(a), j = b ? DIA.indexOf(b) : i; if (i < 0 || j < 0) return; for (let k = i; ; k = (k + 1) % 7) { dias.add(k); if (k === j) break; } });
      if (/^(off|closed)$/.test(m[2])) { dias.forEach(d => { s[d] = []; }); continue; }
      const hs = horas(m[2]); if (!hs.length) return null; dias.forEach(d => { s[d] = hs; }); if (/^[^\d]*\bPH\b/.test(r)) s.ph = hs;
    }
    return s;
  }
  const hora = m => String(Math.floor(m / 60) % 24).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  /* duda: es feriado y el lugar no dice qué hace ese día */
  function abierto(t, cuando = new Date()) {
    const s = semana(t); if (!s) return null; const d = (cuando.getDay() + 6) % 7, m = cuando.getHours() * 60 + cuando.getMinutes(), feriado = k => { const f = new Date(cuando); f.setDate(f.getDate() + k); return !!(raiz.Feriados && raiz.Feriados.es(f)); };
    const el = k => (s.ph && feriado(k) ? s.ph : s[(d + k + 7) % 7]), r = elEstado(s, el, d, m); if (r && !r.siempre && !s.ph && feriado(0)) r.duda = true; return r;
  }
  function elEstado(s, el, d, m) {
    if (s.every(x => x.length === 1 && x[0][0] === 0 && x[0][1] === 1440)) return { ab: true, siempre: true };
    for (const [a, b] of el(-1)) if (b <= a && m < b) return { ab: true, a: hora(b) };
    for (const [a, b] of el(0)) if (m >= a && (m < b || b <= a)) return { ab: true, a: hora(b), pronto: b > a && b - m <= 45 };
    for (let k = 0; k < 8; k++) { const h = el(k).map(x => x[0]).filter(a => k || a > m).sort((x, y) => x - y)[0]; if (h != null) return { ab: false, a: hora(h), dia: k === 0 ? "" : k === 1 ? "mañana" : NOM[(d + k) % 7] }; }
    return { ab: false };
  }
  raiz.LugaresMapa = { capa, abierto, D };
})(typeof window !== "undefined" ? window : globalThis);
