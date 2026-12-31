"use strict";
/* ALÓ! · js/mapa/feriados.js — los feriados de Chile, calculados con sus leyes: sirven para cualquier año desde el 2022, sin lista que actualizar (0.9.14.2).
   En un feriado las micros y el Metro andan como un domingo, el Metro cobra tarifa valle, las calles reversibles no se dan vuelta, y casi todo el comercio
   cierra si es irrenunciable. Lo usan la ventana (rutas.js, iconos.js) y el hilo que calcula (hilo.js).
   No están los que se decretan por una vez (elecciones, un duelo nacional): se agregan en EXTRA. */
(function (raiz) {
  const EXTRA = {}; /* "2028-06-09": ["Nombre", ¿irrenunciable?] */
  const dos = n => String(n).padStart(2, "0"), clave = d => d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate());
  /* domingo de Resurrección (algoritmo de Meeus, Jones y Butcher) */
  function pascua(a) {
    const b = a % 19, c = Math.floor(a / 100), d = a % 100, e = Math.floor(c / 4), f = c % 4, g = Math.floor((c + 8) / 25), h = Math.floor((c - g + 1) / 3), i = (19 * b + c - e - h + 15) % 30,
      k = Math.floor(d / 4), l = d % 4, m = (32 + 2 * f + 2 * k - i - l) % 7, n = Math.floor((b + 11 * i + 22 * m) / 451), x = i + m - 7 * n + 114;
    return new Date(a, Math.floor(x / 31) - 1, x % 31 + 1);
  }
  const hechos = {};
  function del(a) {
    if (hechos[a]) return hechos[a]; const l = {}, dia = (m, d, nom, irr) => { l[clave(new Date(a, m - 1, d))] = [nom, !!irr]; }, sem = (m, d) => new Date(a, m - 1, d).getDay();
    dia(1, 1, "Año Nuevo", true); dia(5, 1, "Día del Trabajo", true); dia(5, 21, "Día de las Glorias Navales"); dia(7, 16, "Virgen del Carmen"); dia(8, 15, "Asunción de la Virgen");
    dia(9, 18, "Fiestas Patrias", true); dia(9, 19, "Glorias del Ejército", true); dia(11, 1, "Día de Todos los Santos"); dia(12, 8, "Inmaculada Concepción"); dia(12, 25, "Navidad", true);
    const p = pascua(a); l[clave(new Date(a, p.getMonth(), p.getDate() - 2))] = ["Viernes Santo", false]; l[clave(new Date(a, p.getMonth(), p.getDate() - 1))] = ["Sábado Santo", false];
    dia(6, a % 4 < 2 ? 20 : 21, "Día de los Pueblos Indígenas"); /* ley 21.357: el solsticio de invierno, en hora de Chile */
    /* ley 19.668: si caen de martes a jueves, se adelantan al lunes; si es viernes, se atrasan al lunes */
    const corrido = (m, d, nom) => { const s = sem(m, d); dia(m, s >= 2 && s <= 4 ? d - (s - 1) : s === 5 ? d + 3 : d, nom); }; corrido(6, 29, "San Pedro y San Pablo"); corrido(10, 12, "Encuentro de Dos Mundos");
    const e = sem(10, 31); dia(10, e === 2 ? 27 : e === 3 ? 33 : 31, "Día de las Iglesias Evangélicas"); /* ley 20.299: martes, al viernes anterior; miércoles, al viernes siguiente */
    if (sem(1, 1) === 0) dia(1, 2, "Año Nuevo"); /* ley 20.983: si el 1 es domingo, el lunes 2 también */
    const f = sem(9, 18); if (f === 2 || f === 6) dia(9, 17, "Fiestas Patrias"); if (f === 3) dia(9, 20, "Fiestas Patrias"); /* leyes 20.215 y 20.983 */
    return hechos[a] = Object.assign(l, Object.fromEntries(Object.entries(EXTRA).filter(([k]) => k.startsWith(a + "-"))));
  }
  const es = (d = new Date()) => (del(d.getFullYear())[clave(d)] || [""])[0], irrenunciable = (d = new Date()) => !!(del(d.getFullYear())[clave(d)] || [])[1];
  /* qué día es para el transporte: 0 lunes … 6 domingo o feriado */
  const dia = (d = new Date()) => (es(d) ? 6 : (d.getDay() + 6) % 7);
  /* y con qué horario anda: l de lunes a jueves · v viernes · s sábado · d domingo y feriados */
  const tipo = n => (n === 6 ? "d" : n === 5 ? "s" : n === 4 ? "v" : "l");
  const NOMBRE = { l: "de lunes a jueves", v: "de un viernes", s: "de un sábado", d: "de un domingo" };
  raiz.Feriados = { es, irrenunciable, dia, tipo, del, clave, nombre: (n, feriado) => (feriado ? "de un feriado" : NOMBRE[tipo(n)]) };
})(typeof self !== "undefined" ? self : globalThis);
