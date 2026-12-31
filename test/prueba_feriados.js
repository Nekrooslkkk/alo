// ALÓ! · test/prueba_feriados.js — 0.9.14.2: el mapa sabe qué día es. Hasta la 0.9.14.1 un domingo a las 6:15 te mandaba a un Metro cerrado, y el 1 de enero era un viernes cualquiera.
// Compara el motor con el horario oficial (GTFS) y los feriados con las listas publicadas. Sin navegador.   Uso: node test/prueba_feriados.js
"use strict";
const fs = require('fs'), path = require('path'), zlib = require('zlib'), R = path.join(__dirname, '..'), fallas = [];
const revisar = (ok, q) => { console.log((ok ? 'OK   ' : 'FALLA') + ' ' + q); if (!ok) fallas.push(q); };
globalThis.window = undefined; require(R + '/js/mapa/feriados.js'); require(R + '/js/mapa/motor.js'); require(R + '/js/mapa/iconos.js');
const { Feriados: F, Motor: M, LugaresMapa: L } = globalThis, leer = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(R + '/mapa/' + f)));

/* ---------- los feriados, contra las listas publicadas (sin elecciones) ---------- */
const LISTAS = { 2023: '01-01 01-02 04-07 04-08 05-01 05-21 06-21 06-26 07-16 08-15 09-18 09-19 10-09 10-27 11-01 12-08 12-25', 2024: '01-01 03-29 03-30 05-01 05-21 06-20 06-29 07-16 08-15 09-18 09-19 09-20 10-12 10-31 11-01 12-08 12-25',
  2025: '01-01 04-18 04-19 05-01 05-21 06-20 06-29 07-16 08-15 09-18 09-19 10-12 10-31 11-01 12-08 12-25', 2026: '01-01 04-03 04-04 05-01 05-21 06-21 06-29 07-16 08-15 09-18 09-19 10-12 10-31 11-01 12-08 12-25',
  2027: '01-01 03-26 03-27 05-01 05-21 06-21 06-28 07-16 08-15 09-17 09-18 09-19 10-11 10-31 11-01 12-08 12-25' };
const malos = Object.entries(LISTAS).filter(([a, l]) => Object.keys(F.del(+a)).sort().map(k => k.slice(5)).join(' ') !== l).map(x => x[0]); revisar(!malos.length, 'los feriados del 2023 al 2027 son los de las listas publicadas' + (malos.length ? ': mal ' + malos : ''));
revisar(Object.values(F.del(2027)).filter(x => x[1]).length === 5 && F.irrenunciable(new Date(2027, 0, 1)) && !F.irrenunciable(new Date(2027, 2, 26)), 'los irrenunciables son cinco');
revisar(F.dia(new Date(2027, 0, 1)) === 6 && F.dia(new Date(2027, 0, 4)) === 0 && F.dia(new Date(2027, 0, 8)) === 4 && F.tipo(4) === 'v' && F.tipo(1) === 'l', 'el 1 de enero del 2027 (viernes) anda como domingo; el viernes 8, como viernes');

/* ---------- el horario: lo de lunes a jueves no cambió ni en un segundo ---------- */
const viejo = leer('red.json.gz'), nuevo = leer('red-2612.json.gz'), pies = leer('pies.json.gz');
revisar(viejo.patrones.every((p, i) => { const q = nuevo.patrones[i]; return p.f.join() === q.f.join() && p.v.join() === q.v.join() && p.p.join() === q.p.join(); }) && nuevo.patrones.length > viejo.patrones.length, `los ${viejo.patrones.length} recorridos siguen iguales de lunes a jueves (y ${nuevo.patrones.length - viejo.patrones.length} que solo corren otros días)`);
const red = new M.Red(nuevo, pies), antes = new M.Red(viejo, pies), hhmm = s => String(Math.floor(s / 3600) % 24).padStart(2, '0') + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0');
const P = { tobalaba: [-33.4183, -70.6019], maipu: [-33.5105, -70.7572], ulmo: [-33.4569, -70.6483], puentealto: [-33.6098, -70.5756], quilicura: [-33.3667, -70.7297] }, pto = k => ({ lat: P[k][0], lon: P[k][1], nom: k });
const viaje = (r, a, b, h, tipos) => M.formas(r, pto(a), pto(b), h * 3600, { tipos: tipos || new Set([0, 1, 2]) }), firma = l => l.map(x => x.firma + '@' + Math.round(x.t1)).join(' | ');
{ let iguales = 0, n = 0; for (const [a, b] of [['maipu', 'tobalaba'], ['puentealto', 'ulmo'], ['quilicura', 'maipu'], ['ulmo', 'quilicura']]) for (const h of [7.5, 13, 21]) { n++; if (firma(viaje(red, a, b, h)) === firma(viaje(antes, a, b, h))) iguales++; } revisar(iguales === n, `las rutas de un día de semana son las mismas que antes (${iguales} de ${n})`); }
{ const r = red.pat.filter(p => red.ruta(p)[0] === '101' && p.d === 0).sort((a, b) => b.p.length - a.p.length)[0]; revisar(r.F.l[8] === 771 && r.F.s[8] === 900 && r.F.d[8] === 990, 'la 101 a las 8: cada 12,9 min de lunes a jueves, 15 el sábado y 16,5 el domingo'); }

/* ---------- el Metro abre a su hora, según el día (metro.cl ▸ Horarios) ---------- */
const enMetro = (tipo, h) => { red.ponerDia(tipo); const l = viaje(red, 'maipu', 'tobalaba', h, new Set([1])), t = l[0] && l[0].tramos.find(x => x.tipo === 'metro'); red.ponerDia('l'); return t ? t.tSub : null; };
const casos = [['l', 5.5, 6 * 3600], ['v', 5.5, 6 * 3600], ['s', 5.5, 6.5 * 3600], ['s', 6.2, 6.5 * 3600], ['d', 6.2, 7.5 * 3600], ['d', 7, 7.5 * 3600]].map(([d, h, abre]) => [d, h, enMetro(d, h), abre]);
revisar(casos.every(([, , t, abre]) => t && t >= abre && t < abre + 900), 'si llegas antes, esperas a que abra: ' + casos.map(([d, h, t]) => `${d} ${hhmm(h * 3600)}→${t ? hhmm(t) : 'no hay'}`).join(' · '));
revisar(enMetro('d', 23.2) === null && enMetro('d', 3) === null, 'y a las 23:12 o a las 3 de la mañana, no hay Metro');
{ red.ponerDia('d'); const l = viaje(red, 'maipu', 'tobalaba', 6.2), x = l[0]; red.ponerDia('l'); const y = viaje(red, 'maipu', 'tobalaba', 6.2)[0]; revisar(x && x.t1 > y.t1 + 900, `domingo 6:12, de Maipú a Tobalaba: llegas a las ${hhmm(x.t1)} (en la semana, ${hhmm(y.t1)})`); }
{ red.ponerDia('d'); const malas = red.pat.filter(p => p.f.every(x => !x)).map(p => red.ruta(p)[0]); revisar(malas.includes('B12c') && !viaje(red, 'quilicura', 'ulmo', 8).some(o => o.tramos.some(t => t.ruta && malas.includes(t.ruta) && red.pat[t.pat].f.every(x => !x))), `las que no pasan los domingos (${new Set(malas).size}) no se ofrecen`); red.ponerDia('l'); }
{ const lineas = ['L1', 'L2', 'L3', 'L4', 'L4A', 'L5', 'L6'], sin = []; for (const d of ['l', 'v', 's', 'd']) { red.ponerDia(d); for (const l of lineas) for (const s of [0, 1]) if (!red.pat.some(p => red.ruta(p)[0] === l && p.d === s && p.f[12] > 0)) sin.push(l + d + s); } red.ponerDia('l'); revisar(!sin.length, 'todas las líneas del Metro andan al mediodía, todos los días' + (sin.length ? ': falta ' + sin : '')); }
/* el archivo oficial dejaba a San Pablo y Neptuno (Línea 1) sin trenes los domingos; el planificador del Metro dice que sí hay: Neptuno → Tobalaba, 20 estaciones contando las dos puntas, 26 minutos */
{ const mudas = [], de = {}; for (const d of ['l', 'v', 's', 'd']) { red.ponerDia(d); de[d] = new Set(); red.pat.forEach(p => { if (red.ruta(p)[4] && p.f.some(x => x)) p.p.forEach(s => de[d].add(red.ruta(p)[0] + ' ' + red.nom[s])); }); } for (const d of ['v', 's', 'd']) de.l.forEach(e => { if (!de[d].has(e)) mudas.push(e + ' (' + d + ')'); }); red.ponerDia('l'); revisar(de.l.size > 150 && !mudas.length, `ninguna de las ${de.l.size} estaciones de Metro y tren se queda sin trenes un día` + (mudas.length ? ': ' + mudas : '')); }
{ red.ponerDia('d'); const est = n => { const p = red.pat.find(p => red.ruta(p)[0] === 'L1' && p.p.length === 27), s = p.p.find(s => red.nom[s].includes(n)); return { lat: red.lat[s], lon: red.lon[s], nom: n }; }, o = M.formas(red, est('Neptuno'), est('Tobalaba'), 12 * 3600, { tipos: new Set([1]) })[0], m = o.tramos.filter(t => t.tipo === 'metro'); red.ponerDia('l'); revisar(m.length === 1 && m[0].ruta === 'L1' && m[0].paradas === 19 && Math.abs(m[0].dur / 60 - 26) < 3, `domingo, Neptuno → Tobalaba: directo por la ${m[0].ruta}, ${m[0].paradas + 1} estaciones y ${Math.round(m[0].dur / 60)} min (el planificador del Metro: 20 y 26)`); }
{ const n = { l: 0, v: 0, s: 0, d: 0 }; for (const d of Object.keys(n)) { red.ponerDia(d); red.pat.forEach(p => { if (!red.ruta(p)[4]) p.f.forEach(f => { if (f) n[d] += 3600 / f; }); }); } red.ponerDia('l'); revisar(n.l > n.s && n.s > n.d && n.d > n.l * .4, `micros que salen en un día: ${Object.entries(n).map(([k, x]) => k + ' ' + Math.round(x).toLocaleString('es-CL')).join(' · ')}`); }

/* ---------- los locales ---------- */
const A = new Date(2027, 0, 1, 12), B = new Date(2027, 0, 4, 12), q = (t, d) => { const h = L.abierto(t, d); return h && [h.ab, h.a || '', !!h.duda].join(); };
revisar(q('Mo-Sa 09:00-21:00; PH off', A) === 'false,09:00,false' && q('Mo-Fr 08:30-21:30; Su,PH 09:00-20:00', A) === 'true,20:00,false' && q('Mo-Fr 08:30-21:30; PH 09:00-19:00', A) === 'true,19:00,false', 'un local que dice qué hace en los feriados, se le cree');
revisar(q('Mo-Su 09:00-21:00', A) === 'true,21:00,true' && q('Mo-Su 09:00-21:00', B) === 'true,21:00,false' && q('24/7', A) === 'true,,false', 'y si no lo dice, avisa que puede cambiar (solo ese día)');
console.log(fallas.length ? '\nFALLAS: ' + fallas.length : '\nTODO BIEN'); process.exit(fallas.length ? 1 : 0);
