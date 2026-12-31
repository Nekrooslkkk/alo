"use strict";
/* ALÓ! · js/mapa/juicio.js — ¿tiene sentido esta ruta? (0.9.13, pedido de Vicente: «prefiero que siga dando rutas incoherentes, pero que avise en rojo… y un botón chico: ¿por qué?»)
   Aló! nunca esconde una ruta: la persona manda. Pero la mira como la miraría alguien que conoce la ciudad, y dice lo que piensa:
     mirar(op, o)    → { nivel: "bien" | "ojo" | "mal", frases: [por qué] }   o = { A, B, ops: todas las opciones, base: la mejor que hay sin sacar nada, sin: lo que sacaste }
     rival(op, ops)  → la otra que de verdad le hace collera (o null)
     comparar(a, b)  → { filas: [[qué, de a, de b, gana]…], frase }
   Son cuentas simples sobre lo que ya se calculó: cuánto te aleja, cuánto das de vuelta, cuánto demorarías a pie o por otro lado. No pregunta nada afuera, y se prueba sin navegador (prueba_juicio.js) */
(function (raiz) {
  const KX = 111320 * Math.cos(-33.45 * Math.PI / 180), KY = 110540, lejos = (p, B) => Math.hypot((p[0] - B.lon) * KX, (p[1] - B.lat) * KY);
  const min = s => Math.max(1, Math.round(s / 60)), mins = s => { const m = min(s); return m < 60 ? m + (m === 1 ? " minuto" : " minutos") : Math.floor(m / 60) + (m < 120 ? " hora" : " horas") + (m % 60 ? " y " + m % 60 : ""); };
  const largo = m => (m < 950 ? Math.max(10, Math.round(m / 10) * 10) + " metros" : (m / 1000).toFixed(m < 9950 ? 1 : 0).replace(".", ",").replace(/,0$/, "") + (Math.round(m / 100) === 10 ? " kilómetro" : " kilómetros"));
  const cuadras = m => { const c = Math.round(m / 110); return c <= 1 ? "una cuadra" : c === 2 ? "un par de cuadras" : c + " cuadras"; };
  const enLista = l => l.slice(0, -1).join(", ") + (l.length > 1 ? " y " : "") + l.slice(-1);
  const esMetro = t => t.tipo === "metro", nombre = t => (esMetro(t) ? "la " + t.ruta + " del Metro" : t.tipo === "tren" ? "el tren" : t.tipo === "colectivo" ? "el colectivo " + t.ruta : "la " + t.ruta);
  const viajes = op => (op.tramos || []).filter(t => t.ruta), lineasDe = op => viajes(op).map(t => t.ruta);
  /* «la L1 y la L5 del Metro», «la 225», «la 426 y la L5 del Metro» */
  const queEs = op => { const v = viajes(op); if (!v.length) return { pie: "ir a pie", auto: "ir en auto", bici: "ir en bici" }[op.m0 || op.modo] || "la otra"; return v.length > 1 && v.every(esMetro) ? enLista(v.map(t => "la " + t.ruta)) + " del Metro" : enLista(v.map(nombre)); };

  /* por dónde anda: hasta dónde te aleja, y si pasa por el lado de tu destino y sigue de largo */
  function camino(op, A, B) {
    const rec = Math.hypot((A.lon - B.lon) * KX, (A.lat - B.lat) * KY), pts = []; (op.tramos || []).forEach(t => { if (t.ruta) (t.en && t.en.length ? t.en : t.linea).forEach(p => pts.push(p)); });
    let max = rec, donde = "", cerca = 1e9, junto = "", vuelve = 0, sigue = "";
    pts.forEach(p => { const d = lejos(p, B); if (d > max) { max = d; donde = p[2] || donde; } if (d < cerca) { cerca = d; junto = p[2] || ""; vuelve = 0; } else if (d - cerca > vuelve) { vuelve = d - cerca; sigue = p[2] || ""; } });
    return { rec, aleja: max - rec, donde, cerca, junto, vuelve, sigue };
  }
  const limpio = n => String(n || "").replace(/^Parada \d+\s*\/\s*/i, "").replace(/\s*\/\s*/g, " con ").replace(/^\(M\)\s*/i, "Metro ").replace(/\(M\)\s*/gi, "Metro ").replace(/ con esq\. /i, " con ").trim();

  function mirar(op, { A, B, ops = [], base = null, sin = [] } = {}) {
    if (!op || !op.tramos || !A || !B || !viajes(op).length) return { nivel: "bien", frases: [] };
    const c = camino(op, A, B), mal = [], ojo = [], bien = [], otras = ops.filter(x => x && x !== op && x.seg), mejor = [base].concat(otras).filter(Boolean).reduce((a, x) => (!a || x.seg < a.seg ? x : a), null), extra = op.m - c.rec, f = op.m / Math.max(c.rec, 200);
    /* ---- lo que no tiene sentido ---- */
    if (c.aleja > Math.max(1200, c.rec * .5)) mal.push([c.aleja, `Te lleva hasta ${limpio(c.donde) || "el otro lado"}, a ${largo(c.rec + c.aleja)} de tu destino, y después te devuelve. Y tú partes a ${largo(c.rec)}.`]);
    if (c.cerca < 450 && c.vuelve > 900) mal.push([c.vuelve, `Pasa a ${largo(c.cerca)} de donde vas${c.junto ? " (por " + limpio(c.junto) + ")" : ""} y sigue de largo ${largo(c.vuelve)}, para volver después.`]);
    if (!mal.length && f > 2.6 && extra > 2500) mal.push([extra, `Recorre ${largo(op.m)} para llegar a un lugar que está a ${largo(c.rec)}.`]);
    if (mejor && op.seg > mejor.seg * 2 && op.seg - mejor.seg > 900) mal.push([(op.seg - mejor.seg) * 1.2, `Demora ${mins(op.seg)}, y con ${queEs(mejor)} son ${mins(mejor.seg)}.`]);
    if (op.aPie && op.seg > op.aPie * 1.6 && op.seg - op.aPie > 540) mal.push([(op.seg - op.aPie) * 1.5, `A pie llegas en ${mins(op.aPie)}; así, en ${mins(op.seg)}.`]);
    /* ---- lo que da para pensarlo ---- */
    if (!mal.length) {
      if (op.aPie) ojo.push([1e6, `A pie son ${mins(op.aPie)}, y así te demoras ${mins(op.seg)}.`]);
      if (c.aleja > Math.max(500, c.rec * .25)) ojo.push([c.aleja, `Primero te aleja ${largo(c.aleja)}${c.donde ? ", hasta " + limpio(c.donde) : ""}, y desde ahí se devuelve.`]);
      else if (f > 1.9 && extra > 1200) ojo.push([extra, `Da harta vuelta: recorre ${largo(op.m)}, y tu destino está a ${largo(c.rec)}.`]);
      if (mejor && op.seg > mejor.seg * 1.5 && op.seg - mejor.seg > 480) ojo.push([op.seg - mejor.seg, `Con ${queEs(mejor)} llegas ${mins(op.seg - mejor.seg)} antes.`]);
    }
    if (mal.length || ojo.length) {
      const l = (mal.length ? mal : ojo).sort((a, b) => b[0] - a[0]).map(x => x[1]); if (sin.length && mal.length) l.push(`Sale porque sacaste ${enLista(sin.map(x => "la " + x))}: si la${sin.length > 1 ? "s" : ""} vuelves a prender, hay mejores.`);
      return { nivel: mal.length ? "mal" : "ojo", frases: l.slice(0, 3), camino: c };
    }
    /* ---- por qué sí ---- */
    const v = viajes(op), p = v[0], pie = (op.tramos[0] || {}).tipo === "pie" ? op.tramos[0].m : 0, todas = [p.ruta].concat(p.tambien || []), cada = p.juntas || p.cada, donde = p.tipo === "bus" ? "un paradero" : p.tipo === "colectivo" ? "donde pasa el colectivo" : p.tipo === "tren" ? "la estación de tren" : "el Metro";
    const llega = pie > 60 ? `Caminando ${pie < 1000 ? cuadras(pie) + " (" + largo(pie) + ")" : largo(pie)} llegas ${donde === "el Metro" ? "al Metro" : "a " + donde}` : `Casi en la puerta tienes ${donde}`;
    if (p.tipo === "bus" && todas.length > 1) bien.push(`${llega} donde pasan ${todas.length} micros que te sirven (${enLista(todas)}). Tomas la que venga primero${cada ? ", y pasa una cada " + mins(cada) + " más o menos" : ""}: por eso esperas poco.`);
    else if (esMetro(p)) bien.push(`${llega}${cada ? ", que pasa cada " + mins(cada) : ""} y no se queda en el taco.`);
    else bien.push(`${llega}${p.tipo === "bus" ? " de " + nombre(p) : ""}${cada ? ", que pasa cada " + mins(cada) + " más o menos" : ""}.`);
    if (v.length === 1) bien.push(`Es directa: te subes una vez y te bajas ${op.tramos[op.tramos.length - 1].tipo === "pie" && op.tramos[op.tramos.length - 1].m > 60 ? "a " + largo(op.tramos[op.tramos.length - 1].m) + " de tu destino" : "en tu destino"}.`);
    else { const lento = otras.filter(x => viajes(x).length && viajes(x).length < v.length).sort((a, b) => a.seg - b.seg)[0]; bien.push(lento && lento.seg - op.seg > 120 ? `Tiene ${v.length - 1 === 1 ? "un transbordo" : v.length - 1 + " transbordos"}, pero llegas ${mins(lento.seg - op.seg)} antes que con ${queEs(lento)}, que ${viajes(lento).length === 1 ? "es directa" : "tiene menos"}.` : `Tiene ${v.length - 1 === 1 ? "un transbordo" : v.length - 1 + " transbordos"}: ${queEs(op)}.`); }
    if (f < 1.5) bien.push(`Va casi derecho: recorre ${largo(op.m)}, y tu destino está a ${largo(c.rec)} en línea recta.`);
    else if (mejor && op.seg > mejor.seg) bien.push(`Demora ${mins(op.seg - mejor.seg)} más que la más rápida${op.pie + 120 < mejor.pie ? ", pero caminas " + largo(mejor.pie - op.pie) + " menos" : ""}.`);
    return { nivel: "bien", frases: bien.slice(0, 3), camino: c };
  }

  /* la que le hace collera: la que le gana en algo o, si no hay, la que es casi lo mismo («similar, o que podría disputarse»). A una sin sentido se le pone al frente la mejor */
  function rival(op, ops, nivel) {
    const mias = lineasDe(op).join("|"), l = ops.filter(x => x && x !== op && x.seg && (x.tramos ? viajes(x).length && lineasDe(x).join("|") !== mias : true)); if (!l.length) return null;
    const vale = x => x.seg + x.pie * .35 + Math.max(0, viajes(x).length - 1) * 240; if (nivel === "mal") return l.slice().sort((a, b) => vale(a) - vale(b))[0];
    const gana = x => x.seg < op.seg - 45 || (x.pie || 0) < (op.pie || 0) - 100 || viajes(x).length < viajes(op).length || (x.precio && op.precio && x.precio.total < op.precio.total);
    const de = f => l.filter(f).sort((a, b) => vale(a) - vale(b))[0]; return de(x => gana(x) && x.seg < op.seg * 1.45 + 300) || de(x => x.seg < op.seg * 1.2 + 150) || null;
  }
  const espera = op => (op.tramos || []).reduce((a, t) => a + (t.ruta ? t.espera || 0 : 0), 0);
  function comparar(a, b) {
    const plata = n => (n ? "$" + n.toLocaleString("es-CL") : "gratis"), va = viajes(a).length, vb = viajes(b).length, filas = [], fila = (q, x, y, tx, ty, holgura = 0) => filas.push([q, tx, ty, x + holgura < y ? "a" : y + holgura < x ? "b" : ""]);
    fila("Demora", a.seg, b.seg, mins(a.seg), mins(b.seg), 45); fila("Caminas", a.pie || 0, b.pie || 0, largo(a.pie || 0), largo(b.pie || 0), 40);
    if (va || vb) { fila("Esperas", espera(a), espera(b), espera(a) ? "unos " + mins(espera(a)) : "nada", espera(b) ? "unos " + mins(espera(b)) : "nada", 60); fila("Transbordos", Math.max(0, va - 1), Math.max(0, vb - 1), va > 1 ? String(va - 1) : "ninguno", vb > 1 ? String(vb - 1) : "ninguno"); }
    if (a.precio && b.precio) fila("Pagas", a.precio.total, b.precio.total, plata(a.precio.total), plata(b.precio.total)); fila("Recorre", a.m, b.m, largo(a.m), largo(b.m), 150);
    /* en una frase, como se lo dirías a un amigo */
    const d = b.seg - a.seg, p = (b.pie || 0) - (a.pie || 0), nb = queEs(b), Nb = nb.charAt(0).toUpperCase() + nb.slice(1), mas = [], menos = [];
    if (Math.abs(d) > 45) (d < 0 ? mas : menos).push(d < 0 ? "llegas " + mins(-d) + " antes" : "te demoras " + mins(d) + " más"); if (Math.abs(p) > 60) (p < 0 ? mas : menos).push("caminas " + largo(Math.abs(p)) + (p < 0 ? " menos" : " más"));
    if (va !== vb && va && vb) (vb < va ? mas : menos).push(vb < va ? (vb === 1 ? "no cambias de micro" : "haces menos transbordos") : "haces " + (vb - 1 === 1 ? "un transbordo" : vb - 1 + " transbordos")); if (a.precio && b.precio && a.precio.total !== b.precio.total) (b.precio.total < a.precio.total ? mas : menos).push("pagas " + plata(Math.abs(a.precio.total - b.precio.total)) + (b.precio.total < a.precio.total ? " menos" : " más"));
    const con = `Con ${nb} `, gana = mas.length && !menos.length ? "b" : menos.length && !mas.length ? "a" : "";
    return { filas, gana, frase: !mas.length && !menos.length ? `${Nb} es prácticamente lo mismo: la que pase primero.` : con + (mas.length ? enLista(mas) : "") + (mas.length && menos.length ? ", pero " : "") + (menos.length ? enLista(menos) : "") + "." + (gana === "b" ? " Conviene." : gana === "a" ? " Quédate con esta." : "") };
  }
  raiz.Juicio = { mirar, rival, comparar, camino, queEs };
})(typeof window === "undefined" ? globalThis : window);
