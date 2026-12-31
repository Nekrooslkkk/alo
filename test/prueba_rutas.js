/* ALÓ! · test/prueba_rutas.js — el cerebro del mapa con los datos de verdad (mapa/), sin navegador:   node test/prueba_rutas.js */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const R = path.join(__dirname, ".."), leer = u => { const b = fs.readFileSync(path.join(R, "mapa", u.replace("x:/", ""))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
globalThis.self = globalThis;
globalThis.fetch = async u => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => JSON.parse(new TextDecoder().decode(leer(u))), body: new Blob([leer(u)]).stream() });
["guardado", "feriados", "autos", "calles", "motor", "direcciones", "hilo"].forEach(f => vm.runInThisContext(fs.readFileSync(path.join(R, "js/mapa", f + ".js"), "utf8"), f));
let mal = 0;
const ok = (c, t) => { console.log((c ? "  ✓ " : "  ✗ ") + t); if (!c) mal++; }, H = HiloMapa.HACE, min = s => Math.round(s / 60);
{ /* las dos voces de Aló! traen todas las frases: las del camino y las del Paseo */
  const lista = eval(/LISTA = (\[[^\]]*\])/.exec(fs.readFileSync(path.join(R, "js/mapa/copiloto.js"), "utf8"))[1]), paseo = [...fs.readFileSync(path.join(R, "js/paseo.js"), "utf8").matchAll(/\{ id: "([\w-]+)", cap/g)].map(m => m[1]), falta = [];
  ["voz/", "voz/el/", "voz/vicente/"].forEach(d => { if (d !== "voz/vicente/") lista.forEach(k => { if (!fs.existsSync(path.join(R, d + "mapa", k + ".mp3"))) falta.push(d + "mapa/" + k); }); paseo.forEach(k => { if (!fs.existsSync(path.join(R, d + k + ".mp3"))) falta.push(d + k); }); });
  ok(!falta.length && lista.length > 30 && paseo.length > 30, "ella, él y Vicente: " + lista.length + " frases del camino y " + paseo.length + " del Paseo, completas " + falta.slice(0, 5)); }
(async () => {
  let t = Date.now();
  await H.empezar({ base: "x:/" }); await H.ruedas(); console.log("abrir todo: " + (Date.now() - t) + " ms");
  const b = async (q, f) => { const t1 = Date.now(), l = await H.buscar({ q }); const ms = Date.now() - t1; ok(l[0] && f(l), `buscar «${q}» → ${l.slice(0, 3).map(x => x.nom + " (" + x.sub + ")").join(" | ")} · ${ms} ms`); return l[0]; };
  const moneda = await b("palacio de la moneda", l => /moneda/i.test(l[0].nom) && Math.abs(l[0].lat + 33.443) < .01);
  const costa = await b("costanera center", l => Math.abs(l[0].lon + 70.606) < .01);
  await b("apoquindo 4500", l => /Apoquindo 4500/.test(l[0].nom) && l[0].sub.startsWith("Las Condes"));
  await b("alameda con ahumada", l => l[0].tipo === "cruce");
  await b("los leones 500 providencia", l => l[0].sub.startsWith("Providencia"));
  await b("metro ñuñoa", l => l.some(x => x.tipo === "metro"));
  await b("210", l => l[0].tipo === "recorrido");
  /* 0.9.3 · como escribe la gente */
  const ex = n => l => l[0].ok === "exacta" && l[0].nom.endsWith(" " + n);
  await b("vicuña makena 3939", l => ex(3939)(l) && l[0].sub.startsWith("San Joaquín")); await b("Av. Lib. Bernardo O'Higgins N° 1058, depto 302, Santiago, Chile", ex(1058)); await b("gran avenida 8500 la cisterna", ex(8500));
  await b("abenida pajaritos 3000 maipu", l => ex(3000)(l) && l[0].sub === "Maipú"); await b("4500 apoquindo", l => /Apoquindo 4500/.test(l[0].nom)); await b("providencia / los leones", l => l[0].tipo === "cruce"); await b("gran avenida con lo ovalle", l => l[0].tipo === "cruce");
  await b("santa rosa 0728", l => /0728$/.test(l[0].nom)); await b("los aromos 123, viña del mar", l => l[0].tipo === "fuera"); await b("farmacia", l => l.length > 3 && /Farmacia/.test(l[0].sub)); await b("https://www.google.com/maps/@-33.4372,-70.6506,15z", l => l[0].tipo === "punto");
  const vecino = await H.queHay({ lat: -33.4533, lon: -70.594, t: 0 }); ok(/ \d+$/.test(vecino.nom) && vecino.sub, "al tocar el mapa dice la dirección: " + vecino.nom + ", " + vecino.sub);
  ok((await H.numerosEn({ o: -70.595, e: -70.592, s: -33.455, n: -33.452 })).length > 40, "de cerca se ven los números de las casas");
  const maipu = await b("plaza de maipú", l => Math.abs(l[0].lat + 33.51) < .02), melipilla = await b("melipilla", l => Math.abs(l[0].lon + 71.21) < .06);
  const val = { lat: -33.4540, lon: -70.5936 };
  const r = async (A, B, o, f, n) => { t = Date.now(); const x = await H.ruta(Object.assign({ A, B, min: 495, dia: 1, quien: "adulto" }, o)); const p = x.ops && x.ops[0]; ok(p && f(p, x), `${n}: ${p ? min(p.seg) + " min, " + (p.m / 1000).toFixed(1) + " km" + (p.precio ? ", $" + p.precio.total : "") + (p.tag ? ", TAG " + (p.tag / 1000).toFixed(1) + " km" : "") + (p.tramos ? " · " + p.tramos.map(q => q.ruta || q.tipo).join(" → ") : "") : JSON.stringify(x)} · ${Date.now() - t} ms`); return x; };
  await r(moneda, costa, { modo: "micro" }, p => p.seg < 3600 && p.precio.total === 895, "La Moneda → Costanera 8:15 en micro/Metro");
  await r(moneda, costa, { modo: "micro", quien: "estudiante" }, p => p.precio.total === 260, "lo mismo con TNE");
  await r(moneda, costa, { modo: "micro", min: 660 }, p => p.precio.total <= 815, "lo mismo a las 11:00");
  await r(val, maipu, { modo: "micro" }, p => p.seg < 7200 && p.precio.total === 895, "Ñuñoa → Maipú en micro/Metro (combinar por dentro no cobra dos veces)");
  const a1 = await r(val, maipu, { modo: "auto" }, p => p.seg > 1500 && p.pasos.length > 5, "Ñuñoa → Maipú en auto a las 8:15");
  const a2 = await r(val, maipu, { modo: "auto", min: 180 }, p => p.seg < a1.ops[0].seg, "lo mismo a las 3 de la mañana (menos taco)");
  ok(a1.ops.length > 1 && a1.ops[1].tag < 500, "también ofrece la ruta sin TAG");
  await r(moneda, melipilla, { modo: "auto", min: 660 }, p => p.m > 55000 && p.m < 85000, "La Moneda → Melipilla (toda la región)");
  await r(val, costa, { modo: "bici" }, p => p.seg < 2400, "en bici"); await r(val, costa, { modo: "pie" }, p => p.seg > 2400, "a pie");
  /* las calles que uno cierra se respetan */
  const p0 = a2.ops[0].linea[Math.floor(a2.ops[0].linea.length / 2)];
  await H.cerradas({ cerradas: [{ lon: p0[0], lat: p0[1] }] });
  const a3 = await H.ruta({ A: val, B: maipu, modo: "auto", min: 180, dia: 1 });
  ok(a3.ops && !a3.ops[0].linea.some(q => Math.hypot((q[0] - p0[0]) * 92900, (q[1] - p0[1]) * 110540) < 3), "una calle cerrada por ti: la ruta da la vuelta"); await H.cerradas({ cerradas: [] });
  /* ninguna ruta va contra el tránsito ni hace un giro prohibido: se revisa tramo por tramo */
  const g = Autos.abrir(await Guardado.traerGz("x:/autos.bin.gz")); let malos = 0, vistos = 0;
  const az = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
  for (let i = 0; i < 40; i++) {
    const A = [-70.75 + az() * .22, -33.56 + az() * .18], B = [-70.75 + az() * .22, -33.56 + az() * .18], x = g.ruta(A, B, { min: 540, dia: 2 }); if (x.error) continue;
    vistos++; let n = -1;
    x.arcos.forEach((y, k) => { const s = y >> 1, de = y & 1 ? g.sb[s] : g.sa[s]; if (!g.puede(y, "auto", 2, 540) || (k && de !== n) || (k && g.prohibido.has((x.arcos[k - 1] >> 1) * 67108864 + s))) malos++; n = y & 1 ? g.sa[s] : g.sb[s]; });
  }
  ok(vistos > 34 && !malos, `40 viajes al azar: ${vistos} con ruta, ${malos} faltas al tránsito`);
  t = Date.now(); const m = await H.mitad({ puntos: [maipu, val, { lat: -33.6107, lon: -70.5757 }], min: 1080 });
  ok(m.length >= 3 && Math.max(...m[0].tiempos) < 5400, `juntarse a la mitad: ${m.map(x => x.nom + " [" + x.tiempos.map(min) + "]").join(" · ")} · ${Date.now() - t} ms`);
  t = Date.now(); const al = await H.alcance({ A: val, min: 1080, tope: 30 }); ok(al.km2 > 5 && al.px.length === al.w * al.h * 4, `en 30 minutos llego a ${al.km2} km² y ${al.paraderos} paraderos · ${Date.now() - t} ms`);
  t = Date.now(); const pa = await H.paseo({ A: val, min: 660, dia: 1, horas: 2, estilo: "caos", semilla: 5, quien: "adulto" }); ok(pa.ops && pa.ops[0].seg < 9000, `paseo al azar de 2 horas: ${pa.ops && pa.ops[0].tramos.filter(x => x.ruta).map(x => x.ruta).join(" → ")} · ${Date.now() - t} ms`);
  const tz = await H.trazar({ puntos: [[-70.5936, -33.4540], [-70.6066, -33.4175]] }); const c = await H.colectivos({ cole: [{ nombre: "Colectivo 3001", precio: 900, linea: tz.linea }] }); ok(c[0], "un colectivo agregado por ti entra a la red"); 
  /* 0.9.12.1 · muchas formas de ir, y eliges tú */
  { const f = (d, A = moneda, B = costa) => H.ruta(Object.assign({ A, B, modo: "micro", min: 660, dia: 1, quien: "adulto" }, d)), que = o => o.tramos.filter(x => x.ruta), firma = o => que(o).map(x => x.ruta).join(">");
    const l = (await f({})).ops; ok(l.length >= 3 && new Set(l.map(firma)).size === l.length && l.some(o => que(o).every(x => x.tipo === "metro")) && l.some(o => que(o).every(x => x.tipo === "bus")), "La Moneda → Costanera: " + l.map(o => firma(o) + " " + min(o.seg) + " min").join(" | ")); ok(l[0].sellos.includes("Más rápida") || l.some(o => o.sellos.includes("Más rápida")), "y dice en qué gana cada una: " + l.map(o => o.sellos.join("+")).join(" | "));
    const m = (await f({ medios: ["bus"] })).ops; ok(m.length && m.every(o => que(o).every(x => x.tipo === "bus")), "solo micro: ni un Metro"); const quita = que(m[0])[0].ruta, s = (await f({ medios: ["bus"], sinEstas: [quita] })).ops; ok(s && s.length && !s.some(o => que(o).some(x => x.ruta === quita)), "sin la " + quita + ": sale otra"); const mm = (await f({ mas: 2 })).ops; ok(mm.length > l.length, "«Más formas»: de " + l.length + " a " + mm.length);
    const cerca = { lat: -33.4405, lon: -70.6460, nom: "cerca" }, c = (await f({}, moneda, cerca)).ops; ok(c && c.length && c.every(o => o.veh > 0) && c.some(o => o.aPie > 0 && o.aPie <= o.seg), "un viaje corto también muestra micros, y avisa que a pie son " + (c ? min(c[0].aPie || 0) : "?") + " min"); const al = await f({}, moneda, { lat: moneda.lat + .0012, lon: moneda.lon, nom: "al lado" }); ok(al.error === "al-lado" || (al.ops || []).every(o => o.pie <= 200), "a una cuadra: " + (al.error || "sale igual"));
    { let van = 0, mal = []; for (const hora of [30, 330, 480, 660, 1080, 1290, 1410]) for (const [A, B] of [[moneda, costa], [val, maipu], [costa, val]]) for (const o of (await H.ruta({ A, B, modo: "micro", min: hora, dia: 1, quien: "adulto", medios: ["bus"] })).ops || []) for (const x of que(o)) { if (!x.codBaja || x.en.length < 3) continue; van++; const p = x.en[1], s = await H.siguientes({ n: x.ruta, hacia: x.hacia, lat: p[1], lon: p[0], baja: x.codBaja }); if (!s || !s.todos.includes(x.codBaja)) mal.push(x.ruta + " a las " + Math.floor(hora / 60)); }
      ok(van > 30 && !mal.length, "arriba de la micro, a cualquier hora, sabe cuántos paraderos faltan para bajarte (" + van + " viajes) " + mal.slice(0, 6).join(", ")); }
    /* las micros de tu viaje, en todo su recorrido */
    const t1 = que(m[0])[0], cods = await H.paraderosDe({ lineas: [{ n: t1.ruta, hacia: t1.hacia, cod: t1.cod }] }); ok(cods[0] === t1.cod && cods.length >= 4 && cods.length <= 8, "para ver la " + t1.ruta + " se pregunta en " + cods.join(", ")); const van = {}; cods.forEach((x, i) => { van[x] = { nombre: x, hora: "", servicios: [{ n: t1.ruta, hacia: "como sea que lo escriba red.cl", micros: [{ m: 400, min: 1, max: 3, pat: "P" + i }] }, { n: "999", hacia: "Otra", micros: [{ m: 100, min: 1, max: 2, pat: "Q" + i }] }] }; });
    const vv = (await H.enVivo({ paraderos: van, lineas: [{ n: t1.ruta, hacia: t1.hacia }] })).l, ancho = Math.max(...vv.map(x => Math.hypot((x.lon - vv[0].lon) * 93000, (x.lat - vv[0].lat) * 111000))); ok(vv.length >= 3 && vv.every(x => x.n === t1.ruta) && ancho > 2500, vv.length + " micros a lo largo de " + (ancho / 1000).toFixed(1) + " km, y ninguna de otra línea"); }
  const cc = await H.ruta({ A: val, B: costa, modo: "micro", min: 660, dia: 1, quien: "adulto" }); ok(cc.ops.some(o => o.tramos.some(x => x.tipo === "colectivo") && o.precio.total === 900), "y sale como opción con su precio"); await H.colectivos({ cole: [] });
  const q = await H.queHay({ lat: moneda.lat, lon: moneda.lon, t: 43200 }); ok(q.nom && q.paraderos.length, `qué hay aquí: ${q.nom}, ${q.sub} · ${q.paraderos.map(x => x.nom + " (" + x.pasan.slice(0, 3).map(y => y.n) + ")").join(" · ")}`);
  const rr = await H.recorrido({ i: (await H.buscar({ q: "L1" }))[0].i, t: 43200 }); ok(rr.sentidos.length === 2, `la ${rr.largo}: ${rr.sentidos[0].en.length} estaciones, cada ${min(rr.sentidos[0].cada)} min`);
  console.log(mal ? `\n${mal} MAL` : "\nTODO BIEN"); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
