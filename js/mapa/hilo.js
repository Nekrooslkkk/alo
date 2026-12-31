"use strict";
/* ALÓ! · js/mapa/hilo.js — el cerebro del mapa, en un hilo aparte para que la app no se trabe nunca. Todo se calcula AQUÍ, en tu
   equipo: ningún servidor sabe adónde vas. Habla con js/rutas.js por mensajes { n, que, d } → { n, r } o { n, error }. */
if (typeof importScripts === "function") importScripts(...["guardado.js", "feriados.js", "autos.js", "calles.js", "motor.js", "direcciones.js"].map(f => f + location.search)); /* con su ?v=: al actualizar no se mezclan versiones */
(function (raiz) {
  const { Guardado, Autos, Motor, Calles, Feriados } = raiz, KX = Motor.KX, KY = Motor.KY;
  let base = "", autos = null, red = null, crudo = null, pies = null, calles = null, lugares = null, precios = null, cole = [], cerradas = [], cerradasT = new Set(), avisar = () => {};
  const listo = {};
  const una = (k, f) => listo[k] || (listo[k] = f().catch(e => { delete listo[k]; throw e; }));
  const metros = (a, b) => Math.hypot((a.lon - b.lon) * KX, (a.lat - b.lat) * KY);

  /* ---------- traer los datos (con su avance de verdad) ---------- */
  const RED = "red-2612.json.gz", PESOS = { [RED]: 884583, "pies.json.gz": 515417, "autos.bin.gz": 7214641, "direcciones.json.gz": 1920803, "lugares-2612.json.gz": 1209000 }, van = {};
  const traer = (f, json) => Guardado[json ? "traerJson" : "traerGz"](base + f, n => { van[f] = n; avisar({ carga: { hecho: Object.values(van).reduce((a, b) => a + b, 0), total: Object.keys(van).reduce((a, k) => a + PESOS[k], 0) } }); });
  const micros = () => una("micros", async () => {
    [crudo, pies, precios] = await Promise.all([traer(RED, true), traer("pies.json.gz", true), fetch(base + "precios.json").then(r => r.json()).catch(() => null)]);
    crudo.patrones.forEach(p => { p.h = p.h.replace(/^©\s*/, "").replace(/\s+/g, " "); }); /* así vienen 125 del GTFS */
    calles = new Calles.Calles(await Guardado.traerJson(base + "calles/indice.json"), n => Guardado.traerJson(base + "calles/" + n));
    rehacer();
  });
  const ruedas = () => una("ruedas", async () => { autos = Autos.abrir(await traer("autos.bin.gz")); ponerCerradas(); });
  /* 0.9.9 · los lugares vienen aparte (scripts/mapa/lugares.py: OpenStreetMap + las listas de las cadenas, sin las marcas que ya cerraron). Si no se pudieron
     bajar, sirven los de antes */
  const LUGARES = "lugares-2612.json.gz"; let corregidos = {};
  const nombres = () => una("nombres", async () => {
    const [d, l] = await Promise.all([traer("direcciones.json.gz", true), traer(LUGARES, true).catch(() => null)]);
    if (l) { d.tipos = l.tipos; d.lugares = l.lugares; d.hecho = l.hecho; } lugares = preparar(d);
  });
  const claveLug = l => l[0] + "|" + l[3] + "|" + l[4];
  const nombreDe = l => { const c = corregidos[claveLug(l)]; return c === undefined ? l[0] : c; }; /* null: tú dijiste que ya no está */
  /* qué tan importante es para dibujarlo de lejos, y con qué dibujo */
  const CLASE = {}; Object.entries({
    comida: "restaurant fast_food food_court ice_cream", cafe: "cafe bakery pastry", bar: "bar pub nightclub", super: "supermarket wholesale", tienda: "convenience kiosk clothes shoes electronics books hardware doityourself furniture department_store variety_store gift toys sports stationery jewelry optician mobile_phone butcher greengrocer florist pet alcohol",
    mall: "mall marketplace", farmacia: "pharmacy chemist", salud: "hospital clinic doctors dentist veterinary", banco: "bank bureau_de_change", bencina: "fuel charging_station", dormir: "hotel hostel motel guest_house apartment", estudio: "school university college kindergarten library language_school",
    cultura: "museum theatre cinema arts_centre gallery attraction monument castle zoo theme_park viewpoint stadium", verde: "park garden nature_reserve playground square", deporte: "sports_centre fitness_centre swimming_pool pitch", iglesia: "place_of_worship", oficial: "townhall courthouse police fire_station post_office government embassy", belleza: "hairdresser beauty", auto: "car car_repair tyres car_parts car_wash motorcycle",
  }).forEach(([c, l]) => l.split(" ").forEach(k => { CLASE[k] = c; }));
  const PESO = { mall: 9, hospital: 9, university: 8, stadium: 8, museum: 8, zoo: 8, theatre: 7, supermarket: 7, townhall: 7, cinema: 7, park: 6.5, marketplace: 6, attraction: 6, department_store: 6, clinic: 5, police: 5, fire_station: 5, pharmacy: 5, fuel: 5, bank: 5, library: 5, hotel: 4.5, college: 4.5, square: 4, cafe: 3.500, restaurant: 3, fast_food: 3.500, school: 3 };
  async function lugaresEn({ o, e, s, n, z }) {
    await nombres(); const a = o * 1e5, b = e * 1e5, c = s * 1e5, d = n * 1e5, min = z < 14 ? 7 : z < 15 ? 5 : z < 16 ? 2.900 : 0, r = [];
    lugares.lugares.forEach((l, i) => {
      if (l[3] < a || l[3] > b || l[4] < c || l[4] > d || l[7] === 0) return; const [q, k] = lugares.tipos[l[1]].split("/"); if (q === "place" || q === "railway") return;
      const p = (PESO[k] || 1) + (l[6] === 1 ? 1.2 : 0) + (l[5] >= 2024 ? .4 : 0); if (p < min) return; const nom = nombreDe(l); if (nom) r.push([p, i, nom, CLASE[k] || "otro", l[3], l[4]]);
    });
    return r.sort((x, y) => y[0] - x[0]).slice(0, 420).map(([p, i, nom, c, x, y]) => ({ type: "Feature", properties: { i, n: nom, c, p: -p }, geometry: { type: "Point", coordinates: [x / 1e5, y / 1e5] } }));
  }

  /* ---------- las micros en vivo: el paradero dice «la 507 viene a 402 metros»; el recorrido dice dónde queda eso ---------- */
  const lineas = new Map(); /* patrón → su línea, con los metros que lleva en cada punto */
  function lineaDe(p) {
    let l = lineas.get(p); if (l) return l; const g = red.geo(p), ac = [0]; for (let i = 1; i < g.length; i++) ac.push(ac[i - 1] + Math.hypot((g[i][0] - g[i - 1][0]) * KX, (g[i][1] - g[i - 1][1]) * KY));
    l = { g, ac }; lineas.set(p, l); if (lineas.size > 260) lineas.delete(lineas.keys().next().value); return l;
  }
  const enMetro = (l, m) => { m = Math.max(0, Math.min(l.ac[l.ac.length - 1], m)); let a = 0, b = l.ac.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (l.ac[c] <= m) a = c; else b = c; } const u = (m - l.ac[a]) / (l.ac[b] - l.ac[a] || 1), p = l.g[a], q = l.g[b] || p; return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, a]; };
  let porCodigo = null; const AVISAN = /^P[A-J]\d+$/; /* los paraderos de los que red.cl sabe */
  const codigos = () => { if (!porCodigo) { porCodigo = new Map(); red.cod.forEach((c, s) => { if (c && !porCodigo.has(c)) porCodigo.set(c, s); }); } return porCodigo; };
  /* red.cl escribe «Metro U. de Chile» y el horario oficial «(M) U. De Chile»: de 0 a 1, cuánto se parecen dos destinos */
  const trozos = x => norm(String(x).replace(/\(m\)/gi, " metro ")).split(" ").filter(y => y && !/^(de|del|la|el|los|las|y)$/.test(y));
  function seParecen(a, b) { const x = trozos(a), y = trozos(b); if (!x.length || !y.length) return 0; let n = 0; x.forEach(q => { if (y.some(w => w === q || (q.length > 1 && w.length > 1 && (w.startsWith(q.slice(0, 5)) || q.startsWith(w.slice(0, 5)))))) n++; }); return n / x.length; }
  /* a qué recorrido nuestro corresponde lo que dijo red.cl, y a qué altura queda ese paradero. Si pasa dos veces por ahí, la primera que calza con la distancia */
  function calza(s, x, h, m, solo) {
    let mejor = null; for (let e = red.spIni[s]; e < red.spIni[s + 1]; e++) {
      const p = red.pat[red.spPat[e]]; if (red.ruta(p)[0].toLowerCase() !== x.n.toLowerCase() || (solo && !solo(p))) continue;
      const k = red.spPos[e], l = lineaDe(p), aqui = l.ac[p.i[k]], v = seParecen(x.hacia, p.h) * 2 + (p.f[h] > 0 ? .3 : 0) + p.p.length / 1000 + (aqui - m > -150 ? .5 : 0) - k / 1e5; if (!mejor || v > mejor.v) mejor = { v, p, k, l, aqui };
    }
    return mejor;
  }
  /* a cuánto va una micro por ese pedazo, según el horario (m/s, contando las paradas). En la calle van un poco más rápido que el horario: medido el 28 dic 2026 */
  function deHorario(p, l, s, h) { let j = 0; while (j < p.p.length - 2 && l.ac[p.i[j + 1]] < s) j++; const a = Math.max(0, j - 1), b = Math.min(p.p.length - 1, j + 2), seg = (p.t[b] - p.t[a]) * (p.v[h] || 1); return Math.max(3, Math.min(13, seg > 0 ? (l.ac[p.i[b]] - l.ac[p.i[a]]) / seg * 1.15 : 6)); }
  /* lo que dijo red.cl de uno o varios paraderos → cada micro, con los metros que lleva en su recorrido (js/mapa/vivo.js la hace andar desde ahí): s, dónde va · m, cuánto
     le falta para el paradero · a, a qué metro del recorrido queda ese paradero.
     lineas: las de tu viaje · todo: paraderos de los que interesan TODAS las líneas (de los demás, solo las de tu viaje) · tengo: recorridos que ya se le mandaron.
     → l: las micros · g: el dibujo de los recorridos que faltaban */
  async function enVivo({ paraderos, solo, hacia, lineas, todo, tengo }) {
    await micros(); const cods = codigos(), h = new Date().getHours(), ya = new Set(tengo || []), entero = new Set(todo || []), l = [], g = {};
    const mia = (n, d) => !!lineas && lineas.some(x => norm(x.n) === norm(n) && (!x.hacia || norm(x.hacia) === norm(d) || seParecen(x.hacia, d) > .6));
    for (const [cod, d] of Object.entries(paraderos)) {
      const s = cods.get(cod); if (s == null) continue;
      for (const x of d.servicios || []) {
        if (!x.micros || !x.micros.length || (solo && x.n.toLowerCase() !== solo.toLowerCase()) || (lineas && !entero.has(cod) && !lineas.some(y => norm(y.n) === norm(x.n)))) continue;
        for (const b of x.micros) {
          const c = calza(s, x, h, b.m); if (!c || (hacia && norm(c.p.h) !== norm(hacia) && seParecen(hacia, c.p.h) < .6)) continue;
          const esMia = mia(x.n, c.p.h); if (lineas && !esMia && !entero.has(cod)) continue;
          const donde = c.aqui - b.m; if (donde < -400) continue; /* todavía no parte */
          const [lon, lat] = enMetro(c.l, donde), r = red.ruta(c.p);
          l.push({ pat: b.pat, n: r[0], color: "#" + r[2], texto: "#" + r[3], hacia: c.p.h, k: c.p.k, s: Math.max(0, donde), a: c.aqui, m: b.m, min: b.min, max: b.max, c: cod, en: d.nombre, v0: deHorario(c.p, c.l, donde, h), mia: esMia, lat, lon });
          if (!ya.has(c.p.k)) { ya.add(c.p.k); g[c.p.k] = c.l; }
        }
      }
    }
    return { l, g };
  }
  /* 0.9.12 · las micros que andan por donde estás mirando: unos pocos paraderos que entre todos cubran la mayor cantidad de recorridos */
  /* 0.9.12.1 · las micros de tu viaje, a lo largo de TODO su recorrido: tu paradero primero, y de ahí uno cada tantos (cada paradero cuenta las dos que le vienen) */
  async function paraderosDe({ lineas, tope = 8 }) {
    await micros(); const cods = codigos(), l = lineas.slice(0, 3).map(x => {
      const s = cods.get(x.cod); let mejor = null; if (s != null) for (let e = red.spIni[s]; e < red.spIni[s + 1]; e++) { const p = red.pat[red.spPat[e]]; if (norm(red.ruta(p)[0]) === norm(x.n) && (!x.hacia || norm(p.h) === norm(x.hacia)) && (!mejor || p.p.length > mejor.p.p.length)) mejor = { p, k: red.spPos[e] }; }
      if (!mejor) return [x.cod]; const c = [...mejor.p.p].map(q => red.cod[q]), sirve = k => { for (let i = 0; i < 6; i++) for (const j of [k - i, k + i]) if (j > 1 && j < c.length && AVISAN.test(c[j])) return c[j]; return ""; };
      /* las que vienen hacia ti (de tu paradero para atrás) importan más que las que ya pasaron */
      const atras = [.72, .45, .2].map(f => sirve(Math.round(mejor.k * f))), final = [.5, 1].map(f => sirve(Math.round(mejor.k + (c.length - 1 - mejor.k) * f))); return [x.cod, atras[0], final[0], atras[1], final[1], atras[2]];
    }), o = []; for (let i = 0; i < 6 && o.length < tope; i++) for (const x of l) if (x[i] && AVISAN.test(x[i]) && !o.includes(x[i]) && o.length < tope) o.push(x[i]); return o;
  }
  /* 0.9.12.3 · A QUIÉN preguntarle para que no se escape ninguna. A Vicente le pasó una micro por delante y no salió: red.cl dice, por paradero, las dos que VIENEN, y la
     que va pasando frente a ti ya no «viene» a tu paradero. Pero sí al de más adelante. Entonces, de cada línea que pasa cerca se busca un paradero un poco más allá, y otro
     a tu altura o justo antes (por si vienen varias seguidas; y porque con uno a cada lado tuyo se aprende si red.cl mide distinto ese pedazo: vivo.js ▸ Regla), y se eligen
     los que sirven para más líneas a la vez. Casi siempre bastan 5 a 9; en Estación Central, 24. A veces red.cl
     contesta «no viene ninguna» por error, unos segundos (medido: 8 de 117): por eso, si se puede, cada línea queda vigilada desde dos paraderos.
     → [{ c: paradero, cada: segundos, todo: interesan todas sus líneas }] */
  const cercano = (l, i0, i1, lat, lon) => { let md = 1e9, m = 0; for (let i = i0; i < i1; i++) { const ax = l.g[i][0] * KX, ay = l.g[i][1] * KY, dx = l.g[i + 1][0] * KX - ax, dy = l.g[i + 1][1] * KY - ay, L = dx * dx + dy * dy || 1e-9, u = Math.max(0, Math.min(1, ((lon * KX - ax) * dx + (lat * KY - ay) * dy) / L)), d = Math.hypot(ax + u * dx - lon * KX, ay + u * dy - lat * KY); if (d < md) { md = d; m = l.ac[i] + u * Math.sqrt(L); } } return [md, m]; };
  function elegir(falta, tope, corte) {
    const o = []; while (o.length < tope) { const g = new Map(); falta.forEach(f => { if (!f.ok) f.s.forEach(c => g.set(c, (g.get(c) || 0) + f.w)); }); let c = "", v = 0; g.forEach((x, k) => { if (x > v) { v = x; c = k; } }); if (v < corte) break; o.push(c); falta.forEach(f => { if (f.s.has(c)) f.ok = true; }); }
    return o;
  }
  function deCerca({ lat, lon, radio }, tope, h) {
    const pasa = new Map(), falta = new Map();
    red.cercaLL(lat, lon, radio).forEach(([s]) => { for (let e = red.spIni[s]; e < red.spIni[s + 1]; e++) { const p = red.spPat[e]; if (!pasa.has(p)) pasa.set(p, []); pasa.get(p).push(red.spPos[e]); } });
    pasa.forEach((ks, pk) => {
      const p = red.pat[pk]; if (red.ruta(p)[4]) return; const l = lineaDe(p); ks.sort((a, b) => a - b); const pasadas = []; ks.forEach(k => { const u = pasadas[pasadas.length - 1]; if (u && k - u[1] <= 4) u[1] = k; else pasadas.push([k, k]); }); /* hay recorridos que pasan dos veces por el mismo barrio */
      pasadas.forEach(([a, b], q) => {
        const [md, yo] = cercano(l, p.i[Math.max(0, a - 1)], p.i[Math.min(p.p.length - 1, b + 1)], lat, lon); if (md > radio) return;
        const key = p.r + "|" + p.h + "|" + q, w = p.f[h] > 0 ? 1 : .12, o = falta.get(key) || { mas: new Set(), otra: new Set(), aqui: new Set(), w: 0 }; o.w = Math.max(o.w, w); let hubo = false;
        for (let j = Math.max(0, a - 5); j < p.p.length; j++) { const x = l.ac[p.i[j]] - yo; if (x > 1700) break; const c = red.cod[p.p[j]]; if (!AVISAN.test(c || "")) continue; if (x >= 180 && x <= 950) { o.mas.add(c); hubo = true; } if (x >= 650) { o.otra.add(c); if (!hubo && x <= 1400) o.mas.add(c); } if (x >= -300 && x <= 200) o.aqui.add(c); }
        if (!hubo && !o.mas.size) for (let j = p.p.length - 1; j >= a; j--) { const c = red.cod[p.p[j]]; if (AVISAN.test(c || "")) { o.mas.add(c); break; } } /* aquí termina su recorrido */
        falta.set(key, o);
      });
    });
    const l = []; falta.forEach(o => { if (o.mas.size) l.push({ s: o.mas, w: o.w }); if (o.aqui.size) l.push({ s: o.aqui, w: o.w * .45 }); if (o.otra.size) l.push({ s: o.otra, w: o.w * .29 }); }); return elegir(l, tope, .3);
  }
  /* mirando medio Santiago: de cada línea, un paradero al final y otro a la mitad de lo que se ve de ella */
  function deLejos({ lat, lon, radio }, tope, h) {
    const pasa = new Map(), falta = new Map(); red.cercaLL(lat, lon, radio).forEach(([s]) => { if (!AVISAN.test(red.cod[s] || "")) return; for (let e = red.spIni[s]; e < red.spIni[s + 1]; e++) { const p = red.spPat[e]; if (!pasa.has(p)) pasa.set(p, []); pasa.get(p).push(red.spPos[e]); } });
    pasa.forEach((ks, pk) => { const p = red.pat[pk]; if (red.ruta(p)[4] || ks.length < 3) return; ks.sort((a, b) => a - b); const key = p.r + "|" + p.h, w = (p.f[h] > 0 ? 1 : .1) * Math.min(1, ks.length / 12), o = falta.get(key) || { fin: new Set(), mitad: new Set(), w: 0 }; o.w = Math.max(o.w, w); const n = ks.length; ks.forEach((k, i) => { const c = red.cod[p.p[k]]; if (i >= n * .72) o.fin.add(c); else if (i >= n * .32 && i <= n * .52) o.mitad.add(c); }); falta.set(key, o); });
    const l = []; falta.forEach(o => { l.push({ s: o.fin, w: o.w }); if (o.mitad.size) l.push({ s: o.mitad, w: o.w * .8 }); }); return elegir(l, tope, .2);
  }
  async function vigilar({ focos = [], lineas = [], fijos = [], tope = 24, deTuLinea = false }) {
    await micros(); const o = new Map(), h = new Date().getHours(), pon = (c, cada, todo) => { const y = o.get(c); if (y) { y.cada = Math.min(y.cada, cada); y.todo = y.todo || todo; } else if (c && o.size < tope) o.set(c, { c, cada, todo }); };
    fijos.forEach(c => pon(c, 15, !deTuLinea)); if (lineas.length) (await paraderosDe({ lineas })).forEach((c, i) => pon(c, i < lineas.length ? 15 : 28, false));
    focos.forEach(f => { const l = f.radio <= 900 ? deCerca(f, tope - Math.min(o.size, tope - 4), h) : deLejos(f, Math.min(16, tope - o.size), h); l.forEach((c, i) => pon(c, f.radio > 900 ? 28 : i < 8 ? 15 : 22, true)); });
    /* red.cl es de todos: a lo más, un paradero por segundo. Si son muchos, cada uno se mira más a lo lejos */
    const l = [...o.values()], ritmo = l.reduce((a, x) => a + 1 / x.cada, 0); if (ritmo > 1) l.forEach(x => { x.cada = Math.min(34, x.cada * ritmo); }); return l;
  }
  /* vas arriba de una micro: por dónde va en su recorrido, y los paraderos que vienen */
  async function siguientes({ n, hacia, lat, lon, cuantos = 5, baja = "" }) {
    await micros(); let mejor = null; const q = norm(n);
    for (const p of red.pat) {
      const r = red.ruta(p); if (norm(r[0]) !== q || (hacia && norm(p.h) !== norm(hacia))) continue; const l = lineaDe(p); let md = 1e9, mm = 0;
      for (let i = 0; i < l.g.length - 1; i++) { const ax = l.g[i][0] * KX, ay = l.g[i][1] * KY, dx = l.g[i + 1][0] * KX - ax, dy = l.g[i + 1][1] * KY - ay, L = dx * dx + dy * dy || 1e-9, u = Math.max(0, Math.min(1, ((lon * KX - ax) * dx + (lat * KY - ay) * dy) / L)), d = Math.hypot(ax + u * dx - lon * KX, ay + u * dy - lat * KY); if (d < md) { md = d; mm = l.ac[i] + u * Math.sqrt(L); } }
      const v = md - p.p.length / 50 - (baja && p.p.some(s => red.cod[s] === baja) ? 400 : 0); /* de noche y en expreso el mismo número tiene variantes: vale la que pasa por donde te bajas */ if (!mejor || v < mejor.v) mejor = { v, md, mm, p, r, l };
    }
    if (!mejor) return null; const { p, l, mm, md, r } = mejor, o = [];
    for (let k = 0; k < p.p.length; k++) { const m = l.ac[p.i[k]] - mm; if (m > 15) { const s = p.p[k]; o.push({ nom: red.nom[s], cod: red.cod[s] || "", m: Math.round(m), lat: red.lat[s], lon: red.lon[s] }); } }
    return { n: r[0], color: "#" + r[2], texto: "#" + r[3], hacia: p.h, lejos: Math.round(md), quedan: o.length, van: p.p.length, l: o.slice(0, cuantos), todos: o.map(x => x.cod) };
  }
  /* a qué paraderos preguntarle para ver todas las micros de una línea: uno cada tantos, y el último */
  async function preguntarA({ i, hacia }) { await micros(); const l = red.pat.filter(p => p.r === i && p.h === hacia).sort((a, b) => b.p.length - a.p.length)[0]; if (!l || red.rutas[i][4]) return []; const c = [...l.p].map(s => red.cod[s]), paso = Math.max(5, Math.ceil(c.length / 7)), o = []; for (let k = c.length - 1; k > 2 && o.length < 8; k -= paso) if (/^P[A-J]\d+$/.test(c[k])) o.push(c[k]); return o; }

  /* la red de micros, con tus colectivos adentro: así se combinan con todo lo demás */
  function rehacer() {
    const d = cole.length ? Object.assign({}, crudo, { rutas: crudo.rutas.slice(), patrones: crudo.patrones.slice() }) : crudo;
    cole.forEach(c => { const p = patronDe(c); if (p) { d.rutas.push([c.nombre, c.nombre, "111111", "FFD21F", 0, "COL"]); p.r = d.rutas.length - 1; d.patrones.push(p); } });
    red = new Motor.Red(d, pies); red.usarCalles(calles);
    red.precioCole = new Map(cole.map(c => [c.nombre, c.precio])); hoy();
  }
  /* un colectivo se sube en cualquier parte: se le ponen como «paraderos» los que hay al lado de su recorrido */
  function patronDe(c) {
    const l = c.linea, P = crudo.paraderos, p = [], i = [], m = [];
    let ac = 0, ult = -1e9;
    for (let k = 0; k < l.length; k++) {
      if (k) ac += Math.hypot((l[k][0] - l[k - 1][0]) * KX, (l[k][1] - l[k - 1][1]) * KY);
      if (ac - ult < 220 && k < l.length - 1) continue;
      let mejor = -1, md = 160;
      for (let s = 0; s < P.id.length; s++) { if (P.tipo[s]) continue; const dy = Math.abs(P.lat[s] / 1e5 - l[k][1]) * KY; if (dy > md) continue; const d = Math.hypot((P.lon[s] / 1e5 - l[k][0]) * KX, dy); if (d < md && !p.includes(s)) { md = d; mejor = s; } }
      if (mejor >= 0) { p.push(mejor); i.push(k); m.push(Math.round(ac)); ult = ac; }
    }
    if (p.length < 2) return null;
    return { r: 0, d: 0, h: c.hacia || "", x: 0, p, i, m, t: m.map(x => Math.round((x - m[0]) / 6.4)), f: new Array(24).fill(0).map((_, h) => (h >= 6 && h <= 22 ? 420 : 0)), v: new Array(24).fill(100), s: codificar(l) };
  }
  function codificar(l) {
    let o = "", a = 0, b = 0;
    const n = v => { v = v < 0 ? ~(v << 1) : v << 1; while (v >= 32) { o += String.fromCharCode((32 | v & 31) + 63); v >>= 5; } o += String.fromCharCode(v + 63); };
    l.forEach(([x, y]) => { const la = Math.round(y * 1e5), lo = Math.round(x * 1e5); n(la - a); n(lo - b); a = la; b = lo; });
    return o;
  }
  function ponerCerradas() { cerradasT = new Set(autos ? cerradas.map(c => autos.enganchar(c.lon, c.lat, "auto", 40, true)).filter(Boolean).map(e => e.s) : []); }

  /* ---------- buscar (las direcciones: js/mapa/direcciones.js) ---------- */
  const D = raiz.Direcciones, norm = D.norm;
  let dir = null, idxLug = null, idxAutos = null, idxMetro = null, estaciones = [];
  function preparar(d) {
    dir = new D.Direcciones(d, i => Guardado.traerJson(base + "numeros/" + String(i).padStart(2, "0") + ".json.gz"));
    idxLug = new D.Indice(d.lugares.map(l => D.clave(l[0])));
    return d;
  }
  const TIPO = { restaurant: "Restorán", cafe: "Café", fast_food: "Comida rápida", bar: "Bar", pub: "Pub", pharmacy: "Farmacia", hospital: "Hospital", clinic: "Consultorio", school: "Colegio", university: "Universidad", college: "Instituto", bank: "Banco", atm: "Cajero", fuel: "Bencinera", supermarket: "Supermercado", mall: "Mall", park: "Parque", museum: "Museo", library: "Biblioteca", police: "Comisaría", fire_station: "Bomberos", place_of_worship: "Iglesia", stadium: "Estadio", square: "Plaza", neighbourhood: "Barrio", suburb: "Barrio", city: "Ciudad", town: "Pueblo", hamlet: "Localidad", village: "Pueblo", station: "Estación", cinema: "Cine", theatre: "Teatro", marketplace: "Feria", convenience: "Almacén", bakery: "Panadería", hotel: "Hotel", viewpoint: "Mirador", kindergarten: "Jardín infantil", townhall: "Municipalidad", sports_centre: "Centro deportivo", playground: "Plaza de juegos" };
  const IMPORTA = { city: 9, town: 6, station: 5, mall: 4, hospital: 4, university: 4, stadium: 4, suburb: 3, townhall: 3, museum: 3, park: 2.5, theatre: 2.5, supermarket: 2, square: 2, clinic: 2, library: 2, cinema: 2, neighbourhood: 1.5, school: 1 };
  const RUBRO = {}; Object.entries(TIPO).forEach(([k, v]) => { (RUBRO[norm(v)] = RUBRO[norm(v)] || []).push(k); });
  Object.assign(RUBRO, { restaurante: ["restaurant"], bomba: ["fuel"], "bomba de bencina": ["fuel"], consultorio: ["clinic"], cesfam: ["clinic"], comisaria: ["police"], carabineros: ["police"], super: ["supermarket"], colegio: ["school"], iglesia: ["place_of_worship"], almacen: ["convenience"] });
  const cambia = (l, t) => l.reduce((x, [r, v]) => x.replace(r, v), t);
  /* las dos calles de un cruce, aunque vengan mal escritas */
  function cruce(e, cerca) {
    const cr = /^(.+?) (?:con|esquina(?: con)?|esq|y) (.+)$/.exec(e.calle); if (!cr || !autos || e.num != null) return [];
    if (!idxAutos) idxAutos = new D.Indice(autos.nombres.map(n => D.clave(n || "")));
    const ids = t => { const k = D.clave(t), l = idxAutos.buscar(k).concat(idxAutos.buscar(cambia(D.TAMBIEN, k))), m = Math.max(0, ...l.map(x => x[1])); return new Set(m < 5 ? [] : l.filter(x => x[1] > m - 1.6).map(x => x[0])); };
    const A = ids(cr[1]), B = ids(cr[2]); if (!A.size || !B.size) return [];
    return autos.cruce(A, B).map(x => ({ tipo: "cruce", nom: x.a + " con " + x.b, sub: comunaEn(x.p[1], x.p[0]), lat: x.p[1], lon: x.p[0] })).filter(x => x.nom.length > 8)
      .map(x => Object.assign(x, { p: 17 + (e.com >= 0 && norm(x.sub) === dir.com[e.com] ? 4 : 0) - Math.min(4, metros(x, cerca) / 6000) })).sort((a, b) => b.p - a.p).slice(0, 4);
  }
  async function buscar({ q, cerca }) {
    await nombres();
    const t = norm(q), c0 = cerca || { lat: -33.4417, lon: -70.6541 }; let o = [];
    if (t.length < 2) return o;
    /* 0.9.13 · si nombra el Metro, una estación o una línea, se espera la red: recién abierto el mapa, «Metro Vicente Valdés» caía en otro punto con ese nombre */
    if (!red && /^(metro|estacion|linea|micro|bus|recorrido|l\s?\d|p[a-j]\s?\d|[a-z]?\d{2,3}[a-z]?$)/.test(t)) await micros().catch(() => {});
    /* unas coordenadas, o un enlace de mapas que las traiga */
    const g = /(-?\d{1,2}\.\d{3,})\s*(?:,|%2C)\s*(-?\d{1,3}\.\d{3,})/i.exec(q);
    if (g) return [{ tipo: "punto", nom: "Ese punto del mapa", sub: g[1] + ", " + g[2], lat: +g[1], lon: +g[2] }];
    const cerquita = (lat, lon) => Math.min(3, metros({ lat, lon }, c0) / 7000);
    /* una micro o una línea: «210», «L5», «línea 4a» */
    if (red) {
      const r = t.replace(/^(micro|bus|recorrido|linea|l)\s*/, ""), l1 = /^(l|linea)\s*\d/.test(t);
      crudo.rutas.forEach((x, i) => { const n = x[0].toLowerCase(); if (n === t || (l1 && n === "l" + r) || (!l1 && n === r)) o.push({ tipo: "recorrido", nom: (x[4] === 1 ? "Metro " : x[4] === 2 ? "" : "Micro ") + x[0], sub: x[1], ruta: x[0], i, color: "#" + x[2], p: 40 }); });
      const pa = /^p[a-j]\s?\d+$/.test(t) ? t.replace(/\s/g, "").toUpperCase() : "";
      if (pa) red.cod.forEach((c, s) => { if (c === pa) o.push({ tipo: "paradero", nom: red.nom[s], sub: "Paradero " + c, stop: s, lat: red.lat[s], lon: red.lon[s], p: 38 }); });
    }
    const fu = D.FUERA.exec(q); if (fu && (/\d/.test(q) || q.includes(","))) return [{ tipo: "fuera", nom: "Eso queda en " + fu[1].replace(/(^|\s)(?!del\b)\S/g, x => x.toUpperCase()), sub: "Por ahora este mapa conoce la Región Metropolitana", p: 0 }];
    const { e, l } = await dir.buscar(q, c0);
    const cr = cruce(e, c0); o = o.concat(l.slice(0, 12), cr);
    const par = !cr.length && e.num == null && / (?:con|esquina) /.test(e.calle) ? e.calle.split(/ (?:con|esquina) /) : [];
    for (const s of par.slice(0, 2)) { const x = (await dir.buscar(s, c0)).l[0]; if (x) o.push(Object.assign(x, { p: 9, ok: "calle", nota: "no encontré dónde se cruzan" })); }
    /* «farmacia», «bencinera»: las que están más cerca de lo que miras */
    const que = [t, t.replace(/es$/, ""), t.replace(/s$/, "")].map(x => RUBRO[x]).find(Boolean);
    if (que) lugares.lugares.filter(l => nombreDe(l) && (l[7] !== 0 || l[6] === 2)).map(x => [x, metros({ lat: x[4] / 1e5, lon: x[3] / 1e5 }, c0)]).filter(([x]) => que.includes(lugares.tipos[x[1]].split("/")[1])).sort((a, b) => a[1] + (a[0][7] === 0 ? 900 : 0) - b[1] - (b[0][7] === 0 ? 900 : 0)).slice(0, 9).forEach(([x, m], i) => o.push(lugar(x, 24 - i * .1, m)));
    /* lugares con nombre: con la comuna y sin ella («jumbo maipú») */
    const con = D.clave(cambia(D.LUGAR, t)), sin = e.com >= 0 && e.num == null ? D.clave(cambia(D.LUGAR, e.calle)) : "", v = new Map();
    idxLug.buscar(con, true).forEach(([i, n]) => v.set(i, n));
    if (sin) idxLug.buscar(sin, true).forEach(([i, n]) => { if (lugares.lugares[i][2] === e.com && !(v.get(i) >= n + 3)) v.set(i, n + 3); });
    const lu = [];
    v.forEach((n, i) => { const x = lugares.lugares[i]; if (!nombreDe(x)) return; lu.push([x, (x[7] === 0 ? -1.6 : x[6] === 1 ? .8 : 0) + n + (IMPORTA[lugares.tipos[x[1]].split("/")[1]] || 0) * .55 - cerquita(x[4] / 1e5, x[3] / 1e5) - (e.num != null ? 4 : 0)]); });
    lu.sort((a, b) => b[1] - a[1]).slice(0, 9).forEach(([x, p]) => o.push(lugar(x, p)));
    /* el Metro */
    if (red) {
      if (!idxMetro) { const ya = new Set(); for (let s = 0; s < red.n; s++) if (red.tipo[s] === 1 && red.est[s] && !ya.has(red.est[s])) { ya.add(red.est[s]); estaciones.push(s); } idxMetro = new D.Indice(estaciones.map(s => D.clave(red.nom[s]))); }
      const dice = /^(metro|estacion)( de)? /.test(t);
      idxMetro.buscar(D.clave(t.replace(/^(metro|estacion)( de)?( metro)? /, "")), true).forEach(([i, n]) => { const s = estaciones[i]; if (e.num == null) o.push({ tipo: "metro", nom: "Metro " + red.nom[s], sub: [...new Set([...red.linea].filter((x, k) => x && red.est[k] === red.est[s]))].join(" · "), lat: red.lat[s], lon: red.lon[s], stop: s, p: n + (dice ? 12 : 3.4) }); });
    }
    o.sort((x, y) => y.p - x.p);
    const vis = []; /* la misma cosa dos veces (un mall dibujado y con su punto) */
    for (const x of o) { if (vis.length >= 9) break; if (x.p < o[0].p - 13) break; const k = norm(x.nom); if (x.lat && vis.some(y => y.lat && norm(y.nom) === k && metros(x, y) < 900)) continue; vis.push(x); }
    return vis;
  }
  function lugar(l, p, m) { const k = lugares.tipos[l[1]].split("/")[1]; return { tipo: "lugar", nom: nombreDe(l) || l[0], cl: CLASE[k] || "otro", lug: claveLug(l), anio: l[5] || 0, fu: l[6] || 0, viejo: l[7] === 0, abre: l[8] || "", dir: l[9] || "", sub: [TIPO[k], lugares.comunas[l[2]], m == null ? "" : "a " + (m < 1000 ? Math.round(m / 10) * 10 + " m" : (m / 1000).toFixed(1).replace(".", ",") + " km")].filter(Boolean).join(" · "), lat: l[4] / 1e5, lon: l[3] / 1e5, k, p }; }
  function comunaEn(lat, lon) { if (!lugares) return ""; let m = null, d = 1e9; for (const c of lugares.calles) { const x = Math.abs(c[3] / 1e5 - lat) + Math.abs(c[2] / 1e5 - lon); if (x < d) { d = x; m = c; } } return m ? lugares.comunas[m[1]] || "" : ""; }
  /* ¿qué hay en este punto? la calle con su número más cercano, y los paraderos al lado con lo que pasa ahí */
  async function queHay({ lat, lon, t }) {
    await Promise.all([nombres(), micros()]);
    const casa = await dir.en(lat, lon); let c = casa.nom;
    if (!c) { await ruedas(); const e = autos.enganchar(lon, lat, "bici", 200); c = e && autos.nombres[autos.sn[e.s]] || "Este punto"; }
    return { nom: c, sub: casa.sub || comunaEn(lat, lon), lat, lon, paraderos: red.cercaLL(lat, lon, 260).sort((a, b) => a[1] - b[1]).slice(0, 4).map(([s, m]) => paradero(s, t, m)) };
  }
  function paradero(s, t, m) {
    const h = Motor.hora(t == null ? 43200 : t), v = new Map();
    for (let e = red.spIni[s]; e < red.spIni[s + 1]; e++) { const p = red.pat[red.spPat[e]], r = red.ruta(p); if (red.spPos[e] === p.p.length - 1) continue; const f = p.f[h], k = r[0] + "|" + p.h, y = v.get(k); if (!y || (f && f < y.cada)) v.set(k, { n: r[0], color: "#" + r[2], texto: "#" + r[3], hacia: p.h, cada: f, tipo: r[4] }); }
    return { stop: s, nom: red.nom[s], cod: red.cod[s], tipo: red.tipo[s], lat: red.lat[s], lon: red.lon[s], m: m == null ? null : Math.round(m), pasan: [...v.values()].sort((a, b) => (a.cada || 9e9) - (b.cada || 9e9)) };
  }

  /* ---------- rutas ---------- */
  /* 0.9.14.2 · cada día con su horario. Lo normal es el de hoy; para un viaje de otro día se pone ese, se calcula de una vez y se devuelve */
  const hoy = () => { if (red) red.ponerDia(Feriados.tipo(Feriados.dia())); };
  function conDia(dia, f) { red.ponerDia(Feriados.tipo(dia == null ? Feriados.dia() : dia)); try { return f(); } finally { hoy(); } }
  /* cuánto taco hay a cada hora: se saca de cuánto se demoran de verdad las micros a esa hora y ese día (GTFS). La vara es la misma para todos los días: la noche
     más suelta y la hora más brava de la semana, que demora un 75 % más */
  let tacos = null;
  function taco(min, dia) {
    if (!red) return 1.15;
    if (!tacos) {
      tacos = {}; ["l", "v", "s", "d"].forEach(d => { const s = new Float64Array(24), n = new Float64Array(24); red.pat.forEach(p => { if (red.modo(p) === 0) for (let h = 0; h < 24; h++) if (p.F[d][h]) { s[h] += p.V[d][h]; n[h]++; } }); tacos[d] = [...s].map((x, h) => (n[h] ? x / n[h] : 1)); });
      const m = Math.min(...tacos.l), M = Math.max(...tacos.l); Object.keys(tacos).forEach(d => { tacos[d] = tacos[d].map(x => Math.max(1, 1 + (x - m) / (M - m || 1) * .75)); });
    }
    const t = tacos[Feriados.tipo(dia == null ? Feriados.dia() : dia)], h = Math.floor(min / 60) % 24; return t[h] + (t[(h + 1) % 24] - t[h]) * (min % 60) / 60;
  }
  const andar = (tr) => { /* el dibujo de una caminata, por la calle de verdad */
    const l = [];
    tr.piezas.forEach(p => { const c = calles && calles.cubre(p.desde.lat, p.desde.lon) && calles.cubre(p.hasta.lat, p.hasta.lon) ? calles.camino(p.desde, p.hasta, { max: 5000, aPub: p.desde.stop != null, bPub: p.hasta.stop != null }) : null; (c ? c.pts : [[p.desde.lon, p.desde.lat], [p.hasta.lon, p.hasta.lat]]).forEach(q => l.push(q)); });
    return l;
  };
  function vestir(op) { /* un viaje en micro/Metro listo para dibujar */
    return {
      modo: "micro", seg: Math.round(op.dur), t0: op.t0, t1: op.t1, m: Math.round((op.km + op.kmPie) * 1000), pie: Math.round(op.kmPie * 1000), veh: op.veh, comunas: op.comunas,
      tramos: op.tramos.map(t => (t.tipo === "pie" ? { tipo: "pie", dentro: t.desde.stop != null && t.hasta.stop != null && !!red.est[t.desde.stop] && red.est[t.desde.stop] === red.est[t.hasta.stop], seg: t.dur, m: Math.round(t.dist), t0: t.t0, hasta: t.hasta.nom, linea: andar(t) }
        : t.tipo === "espera" ? { tipo: "espera", seg: t.dur, t0: t.t0, linea: [] }
          : { tipo: red.precioCole.has(t.ruta) && red.ruta(red.pat[t.pat])[5] === "COL" ? "colectivo" : t.tipo, ruta: t.ruta, color: t.color, texto: t.texto, hacia: t.hacia, desde: t.desde.nom, cod: t.desde.stop == null ? "" : red.cod[t.desde.stop], codBaja: t.hasta.stop == null ? "" : red.cod[t.hasta.stop], hasta: t.hasta.nom, espera: t.espera, cada: t.intervalo, t0: t.t0, sube: t.tSub, baja: t.t1, seg: t.dur, paradas: t.paradas, m: Math.round(t.dist), linea: t.partes.reduce((a, q) => a.concat(red.tramo(red.pat[q.pat], q.i, q.j)), []), en: t.partes.reduce((a, q) => { for (let k = q.i; k <= q.j; k++) { const s = red.pat[q.pat].p[k]; a.push([red.lon[s], red.lat[s], red.nom[s]]); } return a; }, []) })),
    };
  }
  function cobrar(op, quien, dia) { /* tarifa integrada: 2 horas y hasta dos transbordos, sin repetir micro */
    if (!precios) return null;
    const plano = precios.personas[quien], H = precios.horas, en = (l, m) => l.some(([a, b]) => m >= a && m < b), metro = t => { const m = Math.floor(t / 60) % 1440; return dia >= 5 ? precios.metro.valle : en(H.punta, m) ? precios.metro.punta : en(H.valle, m) ? precios.metro.valle : precios.metro.baja; };
    let total = 0, ini = -1e9, et = 0, usados = new Set(), pagado = 0, previo = null, aparte = false;
    const de = [];
    op.tramos.forEach(t => {
      if (t.tipo === "espera") return;
      if (t.tipo === "pie") { if (t.m > 5 && !t.dentro) previo = null; return; } /* caminar por dentro de la estación no cobra de nuevo */
      if (t.tipo === "colectivo") { const p = red.precioCole.get(t.ruta) || 0; total += p; if (p) de.push([t.ruta, p]); previo = null; return; }
      if (t.ruta === "MTR") { aparte = true; previo = null; return; }
      if (t.tipo === "metro" && previo === "metro") return;
      const clave = t.tipo === "bus" ? t.ruta : t.tipo;
      if (t.sube - ini > 7200 || et >= 3 || usados.has(clave)) { ini = t.sube; et = 0; usados = new Set(); pagado = 0; if (plano != null) { total += plano; de.push(["pasaje", plano]); } }
      et++; usados.add(clave);
      if (plano == null) { const v = t.tipo === "bus" ? precios.micro : metro(t.sube); if (v > pagado) { total += v - pagado; de.push([t.tipo === "bus" ? "micro" : t.tipo === "tren" ? "tren" : "Metro", v - pagado]); pagado = v; } }
      previo = t.tipo;
    });
    return { total, de, aparte };
  }
  /* las otras líneas que te llevan del mismo paradero al mismo paradero: la que pase primero */
  function tambienSirven(t) {
    const a = t.desde.stop, b = t.hasta.stop, v = new Map(), hr = Motor.hora(t.t0); if (a == null || b == null || t.tipo !== "bus") return { n: [] };
    for (let e = red.spIni[a]; e < red.spIni[a + 1]; e++) { const p = red.pat[red.spPat[e]], n = red.ruta(p)[0]; if (n === t.ruta || red.ruta(p)[4] || !p.f[hr]) continue; const k = p.p.indexOf(b, red.spPos[e] + 1); if (k > 0 && k - red.spPos[e] <= t.paradas * 1.5 + 2) v.set(n, Math.min(v.get(n) || 1e9, p.f[hr])); }
    /* juntas: cada cuánto pasa ALGUNA de las que te sirven (js/mapa/juicio.js lo explica) */
    const n = [...v.keys()].slice(0, 6); return { n, juntas: n.length && t.intervalo ? Math.round(1 / (1 / t.intervalo + n.reduce((s, x) => s + 1 / v.get(x), 0))) : 0 };
  }
  const MEDIO = { bus: 0, colectivo: 0, metro: 1, tren: 2 };
  /* 0.9.12.1 · las etiquetas que dicen en qué gana cada forma de ir */
  function etiquetas(l) {
    if (!l.length) return; const min = f => Math.min(...l.map(f)), t = min(x => x.seg), pie = min(x => x.pie), con = l.filter(x => x.precio && x.precio.total), pl = con.length ? Math.min(...con.map(x => x.precio.total)) : 0;
    l.forEach(x => {
      const s = x.sellos = [], m = new Set(x.tramos.filter(y => y.ruta).map(y => y.tipo));
      if (x.seg === t) s.push("Más rápida"); if (l.length > 1 && x.pie === pie && l.some(y => y.pie > pie + 250)) s.push("Caminas menos"); if (x.veh === 1 && l.some(y => y.veh > 1)) s.push("Sin transbordos");
      if (l.length > 1 && x.precio && x.precio.total === pl && con.some(y => y.precio.total > pl)) s.push("Más barata"); if (m.size === 1) s.push(m.has("metro") ? "Solo Metro" : m.has("bus") ? "Solo micro" : m.has("tren") ? "Solo tren" : "Solo colectivo");
    });
  }
  async function ruta({ A, B, modo, min, dia, sinTag, quien, medios, sinEstas, mas }) {
    const o = { min, dia };
    if (modo === "micro") {
      await micros();
      await Promise.all([calles.asegurarCerca(A.lat, A.lon, 1900), calles.asegurarCerca(B.lat, B.lon, 1900)]).catch(() => {});
      const quita = new Set((sinEstas || []).map(x => String(x).toLowerCase())), prohibidas = new Set(); if (quita.size) red.rutas.forEach((r, i) => { if (quita.has(String(r[0]).toLowerCase())) prohibidas.add(i); });
      const tipos = new Set((medios && medios.length ? medios : ["bus", "metro", "tren"]).map(x => MEDIO[x]));
      const l = conDia(dia, () => Motor.formas(red, A, B, min * 60, { tipos, prohibidas, mas: mas ? 1 + mas * 2 : 1 })).slice(0, mas ? 7 + mas * 5 : 7);
      for (const x of l) for (const t of x.tramos) if (t.tipo === "pie") await calles.asegurarEntre(t.desde, t.hasta).catch(() => {});
      const r = conDia(dia, () => l.map(x => { const v = vestir(x); v.precio = cobrar(v, quien, dia); v.tramos.forEach((t, i) => { const y = tambienSirven(x.tramos[i]); if (y.n.length) { t.tambien = y.n; if (y.juntas) t.juntas = y.juntas; } }); return v; }));
      etiquetas(r); const m = red.aPie(A, B, 4200), pie = m < 1e8 ? Math.round(m / 1.25) : 0; /* si a pie llegas antes, se dice; igual eliges tú */
      return r.length ? { ops: r.map(x => (pie && pie <= x.seg ? Object.assign(x, { aPie: pie }) : x)) } : { error: metros(A, B) < 450 ? "al-lado" : "no-hay" };
    }
    if (modo === "pie") {
      await micros();
      if (metros(A, B) < 9000 && calles.cubre(A.lat, A.lon) && calles.cubre(B.lat, B.lon)) {
        await calles.asegurarEntre(A, B, 900).catch(() => {});
        const c = calles.camino(A, B, { max: 14000 });
        if (c) return { ops: [{ modo, seg: Math.round(c.m / 1.25), m: Math.round(c.m), linea: c.pts, pasos: [] }] };
      }
      await ruedas();
      const r = autos.ruta([A.lon, A.lat], [B.lon, B.lat], { modo: "bici", min, dia });
      return r.error ? r : { ops: [Object.assign(r, { modo, seg: Math.round(r.m / 1.25) })] };
    }
    await Promise.all([ruedas(), micros().catch(() => {})]);
    const f = Object.assign(o, { modo, cerradas: cerradasT, trafico: taco(min, dia) }), r = autos.ruta([A.lon, A.lat], [B.lon, B.lat], f);
    if (r.error) return r;
    const ops = [r];
    if (modo === "auto" && r.tag > 300) { const s = autos.ruta([A.lon, A.lat], [B.lon, B.lat], Object.assign({}, f, { sinTag: true })); if (!s.error && s.tag < r.tag * .3) { s.sinTag = true; ops.push(s); if (sinTag) ops.reverse(); } }
    ops.forEach(x => { x.litros = modo === "auto" ? +(x.m / 1000 / 11 * (1 + (f.trafico - 1) * .5)).toFixed(1) : 0; x.cerradas = cerradasT.size; });
    return { ops, taco: f.trafico };
  }

  /* ---------- lo que otros mapas no tienen ---------- */
  /* juntarse a la mitad: el lugar donde nadie se demora mucho más que los demás */
  async function mitad({ puntos, min, dia }) {
    await Promise.all([micros(), nombres()]);
    await Promise.all(puntos.map(p => calles.asegurarCerca(p.lat, p.lon, 1900).catch(() => {})));
    const T = conDia(dia, () => puntos.map(p => { const r = Motor.raptor(red, p, min * 60, { rondas: 4 }), m = new Float64Array(red.n).fill(1e9); r.R.forEach(x => { for (let s = 0; s < red.n; s++) if (x.any[s] < m[s]) m[s] = x.any[s]; }); return m; }));
    const l = [];
    for (let s = 0; s < red.n; s++) { let mx = 0, su = 0; for (const t of T) { const x = t[s] - min * 60; mx = Math.max(mx, x); su += x; } if (mx < 3 * 3600) l.push([mx + su / T.length * .5 - (red.tipo[s] === 1 ? 420 : 0), s, mx]); }
    l.sort((a, b) => a[0] - b[0]);
    const BUENOS = { park: 1, square: 1, mall: 1, cafe: 1, museum: 1, library: 1, marketplace: 1, theatre: 1, cinema: 1 }, o = [];
    for (const [, s] of l) {
      if (o.length >= 4) break;
      if (o.some(x => metros(x, { lat: red.lat[s], lon: red.lon[s] }) < 1300)) continue;
      const cerca = lugares.lugares.filter(x => BUENOS[lugares.tipos[x[1]].split("/")[1]] && Math.hypot((x[3] / 1e5 - red.lon[s]) * KX, (x[4] / 1e5 - red.lat[s]) * KY) < 420).map(x => ({ nom: x[0], k: TIPO[lugares.tipos[x[1]].split("/")[1]] }));
      const v = new Set();
      o.push({ nom: (red.tipo[s] === 1 ? "Metro " : "") + red.nom[s], sub: red.comunas[red.com[s]], lat: red.lat[s], lon: red.lon[s], tiempos: T.map(t => Math.round(t[s] - min * 60)), cerca: cerca.filter(x => !v.has(x.nom) && v.add(x.nom)).slice(0, 4) });
    }
    return o;
  }
  /* hasta dónde llego en tantos minutos, en micro + Metro + a pie: una mancha de colores */
  async function alcance({ A, min, tope, dia }) {
    await micros(); await calles.asegurarCerca(A.lat, A.lon, 1900).catch(() => {});
    const r = conDia(dia, () => Motor.raptor(red, A, min * 60, { rondas: 5 })), m = new Float64Array(red.n).fill(1e9);
    r.R.forEach(x => { for (let s = 0; s < red.n; s++) if (x.any[s] < m[s]) m[s] = x.any[s]; });
    const L = 160, seg = tope * 60, fu = [[A.lon * KX, A.lat * KY, 0]];
    for (let s = 0; s < red.n; s++) { const t = m[s] - min * 60; if (t < seg) fu.push([red.x[s], red.y[s], t]); }
    let x0 = 1e12, x1 = -1e12, y0 = 1e12, y1 = -1e12;
    fu.forEach(([x, y, t]) => { const R = Math.min(1500, (seg - t) * .95); x0 = Math.min(x0, x - R); x1 = Math.max(x1, x + R); y0 = Math.min(y0, y - R); y1 = Math.max(y1, y + R); });
    const w = Math.ceil((x1 - x0) / L) + 2, h = Math.ceil((y1 - y0) / L) + 2, g = new Float32Array(w * h).fill(1e9);
    fu.forEach(([x, y, t]) => { const R = Math.min(1500, (seg - t) * .95), a = Math.floor((x - R - x0) / L), b = Math.ceil((x + R - x0) / L), c = Math.floor((y - R - y0) / L), d = Math.ceil((y + R - y0) / L); for (let i = Math.max(0, a); i <= Math.min(w - 1, b); i++) for (let j = Math.max(0, c); j <= Math.min(h - 1, d); j++) { const q = Math.hypot(x0 + i * L - x, y0 + j * L - y); if (q <= R) { const v = t + q / .95; if (v < g[j * w + i]) g[j * w + i] = v; } } });
    const px = new Uint8ClampedArray(w * h * 4);
    let n = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = g[j * w + i] / seg, k = ((h - 1 - j) * w + i) * 4; if (v > 1) continue; n++; const c = v < .34 ? [70, 214, 60] : v < .67 ? [250, 206, 40] : [240, 110, 30]; px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; px[k + 3] = v > .94 ? 70 : 128; }
    return { px, w, h, esquinas: [[x0 / KX, (y0 + h * L) / KY], [(x0 + w * L) / KX, (y0 + h * L) / KY], [(x0 + w * L) / KX, y0 / KY], [x0 / KX, y0 / KY]], km2: Math.round(n * L * L / 1e6), paraderos: fu.length - 1 };
  }
  /* un paseo al azar */
  async function paseo({ A, B, min, dia, horas, estilo, semilla, quien }) {
    await micros(); await calles.asegurarCerca(A.lat, A.lon, 1900).catch(() => {});
    const s = conDia(dia, () => Motor.trollear(red, A, B || A, min * 60, horas * 3600, estilo, semilla));
    if (!s) return { error: "no-hay" };
    for (const t of s.tramos) if (t.tipo === "pie") await calles.asegurarEntre(t.desde, t.hasta).catch(() => {});
    const v = vestir(s); v.precio = cobrar(v, quien, dia); v.paseo = true;
    return { ops: [v] };
  }
  /* el dibujo de una línea entera, con sus paraderos */
  async function recorrido({ i, t }) {
    await micros();
    const h = Motor.hora(t), l = red.pat.filter(p => p.r === i).sort((a, b) => b.p.length - a.p.length), o = [];
    for (const d of [0, 1]) { const p = l.find(x => x.d === d); if (p) o.push({ hacia: p.h, linea: red.geo(p), cada: p.f[h], min: Math.round(p.t[p.t.length - 1] * p.v[h] / 60), en: [...p.p].map(s => [red.lon[s], red.lat[s], red.nom[s]]) }); }
    const r = red.rutas[i];
    return { nom: r[0], largo: r[1], color: "#" + r[2], texto: "#" + r[3], tipo: r[4], sentidos: o };
  }
  const HACE = {
    empezar: async d => { base = d.base; cole = d.cole || []; cerradas = d.cerradas || []; corregidos = d.corregidos || {}; Guardado.limpiar(); await Promise.all([micros(), nombres()]); return { dia: red.dia, feed: red.feed, precios, lugares: lugares.hecho || "" }; },
    lugaresEn, enVivo, preguntarA, paraderosDe, vigilar, siguientes, elLugar: async d => { await nombres(); return lugar(lugares.lugares[d.i], 0); }, corregir: async d => { corregidos = d.corregidos; return true; },
    base: async d => { base = base || d.base; await nombres(); return true; },
    ruedas: async () => { await ruedas(); return true; },
    /* los números de todas las comunas (3,6 MB): para buscar sin internet */
    numerosEn: async d => { await nombres(); return dir.numerosEn(d); },
    todosLosNumeros: async () => { await nombres(); for (let i = 0; i < lugares.comunas.length; i++) await dir.numeros(i); return true; },
    dibujo: async () => { /* las líneas de Metro y tren, y todos los paraderos, para la capa del mapa */
      await micros();
      const f = [], v = new Set();
      red.pat.forEach(p => { const r = red.ruta(p); if (r[4] && p.d === 0 && !v.has(r[0])) { v.add(r[0]); f.push({ type: "Feature", properties: { c: "#" + r[2], n: r[0] }, geometry: { type: "LineString", coordinates: red.geo(p) } }); } });
      const e = new Set(), p = [];
      for (let s = 0; s < red.n; s++) { const t = red.tipo[s]; if (t && red.est[s]) { if (e.has(red.est[s])) continue; e.add(red.est[s]); } p.push({ type: "Feature", properties: { s, n: red.nom[s], t }, geometry: { type: "Point", coordinates: [red.lon[s], red.lat[s]] } }); }
      return { metro: { type: "FeatureCollection", features: f }, paraderos: { type: "FeatureCollection", features: p } };
    },
    buscar, queHay, ruta, mitad, alcance, paseo, recorrido,
    paradero: async d => { await micros(); return paradero(d.s, d.t); },
    colectivos: async d => { cole = d.cole; await micros(); rehacer(); return cole.map(c => !!patronDe(c)); },
    cerradas: async d => { cerradas = d.cerradas; if (autos) ponerCerradas(); return cerradasT.size; },
    trazar: async d => { /* une los puntos de un colectivo por la calle */ await ruedas(); let l = []; for (let i = 1; i < d.puntos.length; i++) { const r = autos.ruta(d.puntos[i - 1], d.puntos[i], {}); if (r.error) return { error: r.error }; l = l.concat(i > 1 ? r.linea.slice(1) : r.linea); } return { linea: l }; },
  };
  raiz.HiloMapa = { HACE, poner: d => { if (d.traer) Guardado.traer = d.traer; } };
  if (typeof importScripts === "function") {
    avisar = x => raiz.postMessage(x);
    raiz.onmessage = async e => { const { n, que, d } = e.data; hoy(); /* puede haber pasado la medianoche */ try { raiz.postMessage({ n, r: await HACE[que](d || {}) }); } catch (er) { raiz.postMessage({ n, error: String(er && er.message || er) }); } };
  }
})(self);
