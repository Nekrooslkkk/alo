"use strict";
/* ALÓ! · js/mapa/direcciones.js — encontrar direcciones como las escribe la gente (0.9.3): sin tildes, con faltas, «Av.», «#», «depto 302»,
   la comuna al final o adelante… y decir siempre si el punto es exacto o aproximado. Corre en el hilo del mapa: nadie sabe qué buscas.
   Los datos los arma scripts/mapa/direcciones.py. Direcciones: © INE (CC BY 4.0) y © colaboradores de OpenStreetMap (ODbL). */
(function (raiz) {
  const KX = 93000, KY = 111000, metros = (a, b) => Math.hypot((a.lon - b.lon) * KX, (a.lat - b.lat) * KY);

  /* ---------- las palabras ---------- */
  const TILDES = { á: "a", é: "e", í: "i", ó: "o", ú: "u", ü: "u", ñ: "n" };
  const norm = t => String(t).toLowerCase().replace(/[áéíóúüñ]/g, c => TILDES[c]).replace(/[^a-z0-9]+/g, " ").trim();
  /* lo mismo que hace scripts/mapa/direcciones.py ▸ clave(): si cambias una, cambia la otra */
  const TIPO = /^(?:(?:avda?|av|avenida|ave|calle|cll|pasaje|pasajes|psje|pje|psj|pj|camino|cno)\s+)+(?=\S)/;
  const CORTAS = { gral: "general", pdte: "presidente", pres: "presidente", sta: "santa", sto: "santo", dr: "doctor", dra: "doctora", alm: "almirante", almte: "almirante", alte: "almirante", cap: "capitan", cdte: "comandante", cmte: "comandante", cmdte: "comandante", tte: "teniente", cnel: "coronel", crl: "coronel", sgto: "sargento", ing: "ingeniero", prof: "profesor", hno: "hermano", hnos: "hermanos", mons: "monsenor", pdre: "padre", fco: "francisco", arz: "arzobispo", diag: "diagonal", gob: "gobernador", mcal: "mariscal", bdo: "bernardo", lib: "libertador", ote: "oriente", pte: "poniente", nte: "norte", ntra: "nuestra", sra: "senora", int: "intendente", esc: "escritor", pob: "poblacion", alc: "alcalde", card: "cardenal", pto: "puerto", sn: "san" };
  const PALABRAS = {};
  "uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve treinta".split(" ").forEach((p, i) => { PALABRAS[p] = String(i + 1); });
  const NADA = new Set(["de", "del", "y"]), FLOJAS = new Set(["la", "las", "los", "el", "lo", "en", "a", "e"]);
  function clave(t) {
    t = norm(t).replace("o higgins", "ohiggins").replace(TIPO, "");
    return t.split(" ").filter(x => !NADA.has(x)).map(x => CORTAS[x] || PALABRAS[x] || (/^\d+$/.test(x) ? String(+x) : x)).join(" ") || t;
  }
  /* cómo suena: v/b, s/c/z, ll/y, h muda, letras dobles. «Vicuña Makena» y «Vicuña Mackenna» suenan igual */
  const suena = t => t.replace(/ph/g, "f").replace(/ch/g, "1").replace(/sh/g, "1").replace(/h/g, "").replace(/ck|qu(?=[ei])|q/g, "k").replace(/c(?=[ei])|z/g, "s").replace(/c/g, "k").replace(/g(?=[ei])/g, "j").replace(/gu(?=[ei])/g, "g").replace(/v|w/g, "b").replace(/ll|y/g, "i").replace(/x/g, "s").replace(/(.)\1+/g, "$1");
  /* cuántas letras cambian (con dos vecinas dadas vuelta = una); null si son más de «max» */
  function cambios(a, b, max) {
    const n = a.length, m = b.length;
    if (Math.abs(n - m) > max) return null;
    let p2 = null, p = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) {
      const f = [i]; let min = i;
      for (let j = 1; j <= m; j++) {
        let v = Math.min(p[j] + 1, f[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        f.push(v); if (v < min) min = v;
      }
      if (min > max) return null;
      p2 = p; p = f;
    }
    return p[m] <= max ? p[m] : null;
  }

  /* ---------- un índice de nombres: qué nombres calzan con lo que escribiste, y cuánto ---------- */
  class Indice {
    constructor(claves) {
      this.k = claves; this.pal = new Map(); this.n = claves.length; this.tk = claves.map(c => c.split(" "));
      this.tk.forEach((l, i) => l.forEach(w => { const x = this.pal.get(w); if (x) { if (x[x.length - 1] !== i) x.push(i); } else this.pal.set(w, [i]); }));
      this.lista = [...this.pal.keys()].sort(); this.son = this.lista.map(suena); this.memo = new Map();
    }
    peso(w) { const x = this.pal.get(w); return (Math.log((this.n + 1) / ((x ? x.length : 0) + 1)) + .6) * (FLOJAS.has(w) ? .15 : 1); }
    /* las palabras del mapa que se parecen a una tuya: [palabra, 0 a 1] */
    parecidas(w, abierta, suelta) {
      const mk = w + (abierta ? "*" : "") + (suelta ? "~" : ""); if (this.memo.has(mk)) return this.memo.get(mk);
      const r = [], s = suena(w), num = /^\d+$/.test(w), max = num || w.length < 4 ? 0 : w.length < 8 ? 1 : 2, hay = this.pal.has(w) && !suelta;
      for (let i = 0; i < this.lista.length; i++) {
        const x = this.lista[i];
        if (x === w) r.push([x, 1]);
        else if (num) continue;
        else if (x.startsWith(w) && (abierta || w.length > 3)) r.push([x, (abierta ? .9 : .75) + .08 * w.length / x.length]);
        else if (this.son[i] === s) r.push([x, .93]);
        else if (abierta && s.length > 3 && this.son[i].startsWith(s)) r.push([x, .82]);
        else if (max && !hay) { const c1 = cambios(s, this.son[i], max), c2 = cambios(w, x, max), c = c1 == null ? c2 : c2 == null ? c1 : Math.min(c1 || 9, c2 || 9); if (c && c < 9) r.push([x, c === 1 ? .8 : .62]); }
      }
      if (suelta && this.pal.has(w)) r.forEach(x => { if (x[1] < 1) x[1] *= .82; }); /* la palabra existe tal cual: otra parecida vale menos */
      if (this.memo.size > 400) this.memo.clear();
      this.memo.set(mk, r); return r;
    }
    /* → [[i, nota de 0 a 10]…] sin ordenar */
    buscar(q, abierta, suelta) {
      const l = q.split(" ").filter(Boolean); if (!l.length) return [];
      const pes = l.map(w => (this.pal.has(w) ? this.peso(w) : FLOJAS.has(w) ? .3 : 6)), tot = pes.reduce((a, b) => a + b, 0), m = new Map();
      l.forEach((w, j) => {
        const v = new Map();
        this.parecidas(w, abierta && j === l.length - 1, suelta).forEach(([x, s]) => { for (const i of this.pal.get(x)) if (!(v.get(i) >= s)) v.set(i, s); });
        v.forEach((s, i) => { const y = m.get(i) || [0, 0, 0]; y[0] += s * pes[j]; y[1]++; if (j === 0 && s > .7) y[2] = 1; m.set(i, y); });
      });
      const o = [];
      m.forEach(([s, n], i) => {
        const c = s / tot; if (c < .58) return;
        const t = this.tk[i]; let todo = 0; t.forEach(w => { todo += this.peso(w); });
        const de = Math.min(1, s / Math.max(todo, .1)); /* cuánto del nombre escribiste */
        o.push([i, 6 * c * c + 2.6 * de * c + (this.k[i] === q ? 1.4 : 0) + (n >= l.length && t[0] === l[0] ? .4 : 0) - (de < .42 ? 1.6 : 0)]);
      });
      return o;
    }
  }

  /* ---------- entender lo que se escribió ---------- */
  const RUIDO = /(?:^|\s)(?:depto|dpto|deptos|dep|departamento|depa|dp|oficina|of|ofi|ofic|piso|block|blok|blocks|torre|local|lote|interior|letra|casa|condominio|edificio|edif)\s*\.?\s*(?:n\s*[°ºo]\s*)?(?:[a-z]?\d+\s*-?\s*[a-z]?|[a-z])(?=\s|,|$)/gi;
  /* «pasjae», «caye», «abenida»: el tipo de calle también se escribe mal */
  const TIPOS = ["avenida", "pasaje", "calle", "camino"];
  const sinTipoMal = (k, idx) => { const [p, ...r] = k.split(" "); return r.length && p.length > 3 && !(idx.pal.has(p) && idx.pal.get(p).length > 40) && TIPOS.some(x => suena(x) === suena(p) || cambios(p, x, x.length > 5 ? 2 : 1) != null) ? r.join(" ") : ""; };
  const APODO = { stgo: "santiago", scl: "santiago", "santiago centro": "santiago", "stgo centro": "santiago", pac: "pedro aguirre cerda", "pte alto": "puente alto", "pto alto": "puente alto", "est central": "estacion central", "san jose maipo": "san jose de maipo", "til til": "tiltil" };
  const ANTES = /^(metro|estacion|plaza|municipalidad|mall|parque|hospital|calle|camino|villa|poblacion|barrio|cerro|comuna|liceo|colegio|cesfam|universidad|terminal|portal|avenida|av|avda|pasaje|la|lo|los|san|gran|nueva|.* (?:con|y|esq|esquina))( de| a| la)*$/;
  function entender(q, comunas) {
    const r = { calle: "", num: null, cero: false, com: -1, ciudad: false, todo: norm(q) };
    let t = " " + String(q).toLowerCase().replace(/\s+/g, " ").replace(/([a-záéíóúñü]{3,})\s*[/&]\s*(?=[a-záéíóúñü]{3})/g, "$1 con ") + " ";
    t = t.replace(/\b\d{7}\b/g, " ").replace(/\b(\d{1,2})\.(\d{3})\b/g, "$1$2").replace(/(?:\bn\s*[°º]|\bn[ºo]\.|\bnro\.?|\bnumero\b|\bnúmero\b|\bnum\.?|#)\s*(?=\d)/g, " ");
    /* «depto 302» se bota solo si ya vino un número (o si es lo primero): «Martín de Zamora Interior» es una calle */
    const pri = t.search(/[a-z]\S*\s+\d/i), cor = pri < 0 ? 0 : pri + /^\S*\s+\d+/.exec(t.slice(pri))[0].length;
    t = /^\s*(depto|dpto|departamento|depa|oficina|of|piso|block|torre)\b/.test(t) ? t.replace(RUIDO, " ") : t.slice(0, cor) + t.slice(cor).replace(RUIDO, " ");
    const lug = norm(t);
    let seg = t.split(/[,;\n]| - /).map(norm).filter(Boolean).filter(s => !/^(chile|rm|region metropolitana( de santiago)?|r m)$/.test(s)).map(s => s.replace(/\s(chile|region metropolitana( de santiago)?)$/, ""));
    const una = s => { const x = APODO[s] || s, i = comunas.indexOf(x); return i; };
    const pon = i => { if (comunas[i] === "santiago") { r.ciudad = true; if (r.com < 0) r.sant = i; } else r.com = i; };
    /* un pedazo entre comas que es una comuna */
    if (seg.length > 1) seg = seg.filter((s, k) => { const i = una(s); if (i >= 0 && (k || seg.some((y, j) => j !== k && una(y) < 0))) { pon(i); return false; } return true; });
    let c = seg.shift() || "", cola = seg.join(" ");
    /* la comuna pegada al final: «los leones 500 providencia». Puede venir con la ciudad después: «… providencia santiago» */
    for (let v = 0; v < 2; v++) {
      let mejor = null;
      const prueba = (s, i) => { if (c.endsWith(" " + s) && (!mejor || s.length > mejor[0].length) && !ANTES.test(c.slice(0, -s.length - 1))) mejor = [s, i]; };
      comunas.forEach((s, i) => prueba(s, i)); Object.keys(APODO).forEach(s => prueba(s, una(s)));
      if (!mejor || mejor[1] < 0) break;
      const queda = c.slice(0, -mejor[0].length - 1);
      if (/^\d+$/.test(queda)) break;
      pon(mejor[1]); c = queda;
    }
    if (r.com < 0 && r.sant != null) r.suave = r.sant;
    /* el número: el último que no sea parte del nombre («10 de julio», «4 norte», «calle 5») */
    const p = c.split(" "), nombre = i => (NADA.has(p[i + 1]) && p[i + 2]) || /^(norte|sur|oriente|poniente|ote|pte|nte)$/.test(p[i + 1] || "") || p.slice(0, i).every(x => /^(calle|pasaje|psje|pje|av|avda|avenida|camino|ruta|sitio|parcela)$/.test(x));
    for (let i = p.length - 1; i > 0; i--) if (/^\d{1,5}[a-h]?$/.test(p[i]) && !nombre(i)) { const h = /^\d+/.exec(p[i])[0]; if (+h) { r.num = +h; r.cero = h[0] === "0"; cola += " " + p.slice(i + 1).join(" "); c = p.slice(0, i).join(" "); break; } }
    /* «4500 apoquindo» */
    if (r.num == null) { const g = /^(\d{2,5}) ([a-z]{3}.*)$/.exec(c); if (g && !/^de /.test(g[2]) && !/^(norte|sur|oriente|poniente)$/.test(g[2])) r.alReves = { num: +g[1], cero: g[1][0] === "0", calle: g[2] }; }
    r.calle = c; r.cola = norm(cola); r.lugar = lug;
    return r;
  }

  /* cómo le dice la gente ↔ cómo se llama */
  const TAMBIEN = [[/^alameda$/, "libertador bernardo ohiggins"], [/^(av )?bernardo ohiggins$/, "libertador bernardo ohiggins"], [/^gran avenida$/, "gran avenida jose miguel carrera"], [/^costanera$/, "andres bello"], [/^vespucio( norte| sur)?$/, "americo vespucio$1"], [/^norte sur$/, "autopista central"], [/^diez julio$/, "10 julio"]];
  const LUGAR = [[/^plaza (italia|dignidad)\b/, "plaza baquedano"], [/^(aeropuerto|scl)$/, "aeropuerto arturo merino benitez"], [/^(estadio )?monumental$/, "estadio monumental"], [/^usach$/, "universidad de santiago de chile"], [/^colo ?colo$/, "estadio monumental"], [/^la u$/, "universidad de chile"], [/^la (cato|catolica|puc)$/, "pontificia universidad catolica"]];

  /* ---------- las calles y sus números ---------- */
  class Direcciones {
    constructor(d, traerNumeros) {
      this.d = d; this.traer = traerNumeros; this.com = d.comunas.map(norm); this.nums = new Map(); this.pos = [];
      const n = new Map(); d.calles.forEach((c, i) => { const k = n.get(c[1]) || 0; this.pos[i] = k; n.set(c[1], k + 1); });
      this.idx = new Indice(d.calles.map(c => clave(c[0])));
    }
    numeros(com) { /* los de una comuna: se bajan una vez */
      if (!this.nums.has(com)) this.nums.set(com, Promise.resolve(this.traer(com)).catch(() => { this.nums.delete(com); return null; }));
      return this.nums.get(com);
    }
    /* [[número × 2 (+ 1 si lleva cero), lon, lat]…] ordenados */
    async deCalle(i) {
      const c = this.d.calles[i]; if (!c[6]) return [];
      if (!this.abiertas) this.abiertas = new Map();
      if (this.abiertas.has(i)) return this.abiertas.get(i);
      const f = await this.numeros(c[1]); if (!f) return null;
      const s = f[this.pos[i]] || "", o = []; let k = 0, a = 0, x = c[2], y = c[3];
      const lee = () => { let r = 0, d = 0, b; do { b = s.charCodeAt(k++) - 63; r |= (b & 31) << d; d += 5; } while (b >= 32); return r & 1 ? ~(r >> 1) : r >> 1; };
      while (k < s.length) { a += lee(); x += lee(); y += lee(); o.push([a, x / 1e5, y / 1e5]); }
      this.abiertas.set(i, o); return o;
    }
    comuna(i) { return this.d.comunas[i] || ""; }
    /* dónde queda ese número: exacto, entre dos vecinos de la misma vereda, o lo más cerca que se sabe */
    ubicar(l, num, cero) {
      const v = num * 2 + (cero ? 1 : 0), sale = x => (x & 1 ? "0" : "") + (x >> 1);
      const e = l.find(x => x[0] === v); if (e) return { ok: "exacta", lon: e[1], lat: e[2], p: 6, num: sale(v) };
      const lado = l.filter(x => (x[0] & 3) === (v & 3)), a = lado.filter(x => x[0] < v).pop(), b = lado.find(x => x[0] > v);
      if (a && b) {
        const m = metros({ lon: a[1], lat: a[2] }, { lon: b[1], lat: b[2] }), f = (v - a[0]) / (b[0] - a[0]);
        if (m < 420 && b[0] - a[0] < 1200) return { ok: "aprox", lon: a[1] + (b[1] - a[1]) * f, lat: a[2] + (b[2] - a[2]) * f, p: m < 130 ? 4.6 : 3.6, num: sale(v), nota: "entre el " + sale(a[0]) + " y el " + sale(b[0]), margen: Math.round(m / 2) };
      }
      const o = l.find(x => x[0] === (v ^ 1)); /* existe, pero con el cero cambiado */
      if (o) return { ok: "exacta", lon: o[1], lat: o[2], p: 3, num: sale(v ^ 1), nota: cero ? "sin el cero adelante" : "con cero adelante" };
      const mismo = l.filter(x => (x[0] & 1) === (v & 1)); if (!mismo.length) return null;
      const c = mismo.reduce((x, y) => (Math.abs(y[0] - v) < Math.abs(x[0] - v) ? y : x)), d = Math.abs(c[0] - v) / 2;
      return { ok: "aprox", lon: c[1], lat: c[2], p: d < 25 ? 3 : d < 120 ? 1 : -3.5, num: sale(v), nota: "lo más cerca que conozco es el " + sale(c[0]), margen: Math.min(900, Math.round(d)) };
    }
    async buscarCalle(texto, e, cerca, abierta, suelta) {
      const alt = [clave(texto)]; TAMBIEN.forEach(([r, v]) => { if (r.test(alt[0])) alt.push(alt[0].replace(r, v).trim()); });
      const mal = sinTipoMal(alt[0], this.idx); if (mal) alt.push(mal);
      const m = new Map(); alt.forEach((k, j) => this.idx.buscar(k, abierta, suelta).forEach(([i, n]) => { if (!(m.get(i) >= n)) m.set(i, n + (j ? .3 : 0)); }));
      let l = [];
      m.forEach((n, i) => {
        const c = this.d.calles[i]; let p = n + Math.log10(c[4] + 10) * .5 - Math.min(2.2, metros({ lon: c[2] / 1e5, lat: c[3] / 1e5 }, cerca) / 9000);
        if (e.com >= 0) p += c[1] === e.com ? 4 : -4; else if (e.suave != null && c[1] === e.suave) p += 1.2;
        if (e.num != null) p += !c[6] ? -2.5 : e.num >= c[5] - 10 && e.num <= c[6] + 20 ? 2.5 : -2;
        l.push([i, p]);
      });
      l.sort((a, b) => b[1] - a[1]);
      /* «Aloso de Ojeda»: la falta formó otra palabra que sí existe. Si nada calza bien, se busca de nuevo sin creerle a la letra */
      if (!suelta && (!l.length || l[0][1] < 9 || (e.com >= 0 && this.d.calles[l[0][0]][1] !== e.com))) { const o = await this.buscarCalle(texto, e, cerca, abierta, true); if (o.length && (!l.length || o[0].p0 > l[0][1] + 1)) return o; }
      const mejor = l.length ? l[0][1] : 0; l = l.slice(0, e.num != null ? 26 : 14);
      if (e.num != null && l.length) l = l.filter(x => x[1] > l[0][1] - 7);
      const o = await Promise.all(l.map(async ([i, p]) => {
        const c = this.d.calles[i], sub = this.comuna(c[1]) + (c[7] ? " · cerca de " + c[7] : ""), b = { tipo: "calle", i, com: c[1], calle: c[0], nom: c[0], sub, lat: c[3] / 1e5, lon: c[2] / 1e5, p, p0: mejor };
        if (e.num == null) return b;
        const n = await this.deCalle(i), u = n && n.length ? this.ubicar(n, e.num, e.cero) : null; b.p -= c[6] ? 2.5 : 0;
        if (!u) return Object.assign(b, { ok: "calle", nota: n ? "no tengo los números de esta calle" : "sin internet no pude ver los números", p: b.p - 1 });
        return Object.assign(b, { ok: u.ok, nom: c[0] + " " + u.num, num: u.num, lat: u.lat, lon: u.lon, nota: u.nota || "", margen: u.margen || 0, p: b.p + u.p, clave: clave(c[0]) + "|" + u.num + "|" + c[1] });
      }));
      return o;
    }
    /* → lista ordenada de { nom, sub, lat, lon, ok: exacta | aprox | calle, nota, p } */
    async buscar(q, cerca, abierta = true) {
      const e = entender(q, this.com); if (e.calle.length < 2) return { e, l: [] };
      let l = await this.buscarCalle(e.calle, e, cerca, abierta && e.num == null);
      if (e.alReves) { const r = Object.assign({}, e, e.alReves); l = l.concat(await this.buscarCalle(r.calle, r, cerca, false)); }
      l.sort((a, b) => b.p - a.p);
      const v = []; /* la misma dirección contada dos veces (las dos orillas de un límite, un nombre largo y uno corto) */
      l.forEach(x => { if (!v.some(y => metros(x, y) < 70 && (x.ok ? x.num === y.num : clave(x.nom) === clave(y.nom)))) v.push(x); });
      if (e.com >= 0) v.forEach(x => { if (x.com !== e.com) x.nota = "ojo: no es en " + this.comuna(e.com) + (x.nota ? " · " + x.nota : ""); });
      return { e, l: v };
    }
    /* los números que se ven en un pedazo de mapa: [["728", lon, lat]…] */
    async numerosEn({ o, e, s, n }) {
      const c = this.d.calles, lat = (s + n) / 2, lon = (o + e) / 2, r = [], medio = Math.hypot((e - o) * KX, (n - s) * KY) / 2;
      const l = []; for (let i = 0; i < c.length; i++) if (c[i][6] && metros({ lon: c[i][2] / 1e5, lat: c[i][3] / 1e5 }, { lat, lon }) < c[i][4] * .75 + medio + 60) l.push(i);
      const cerca = new Set(l.map(i => [c[i][1], metros({ lon: c[i][2] / 1e5, lat: c[i][3] / 1e5 }, { lat, lon })]).sort((a, b) => a[1] - b[1]).slice(0, 12).map(x => x[0]));
      for (const i of l) { if (!cerca.has(c[i][1])) continue; for (const x of await this.deCalle(i) || []) if (x[1] > o && x[1] < e && x[2] > s && x[2] < n) { r.push([(x[0] & 1 ? "0" : "") + (x[0] >> 1), x[1], x[2]]); if (r.length > 1500) return r; } }
      return r;
    }
    /* la dirección más cerca de un punto (a menos de 90 m) */
    async en(lat, lon) {
      const c = this.d.calles, l = []; let min = [1e9, -1];
      for (let i = 0; i < c.length; i++) { const m = metros({ lon: c[i][2] / 1e5, lat: c[i][3] / 1e5 }, { lat, lon }); if (m < min[0]) min = [m, c[i][1]]; if (c[i][6] && m < c[i][4] * .75 + 160) l.push([i, m]); }
      const com = new Set([min[1]]); l.sort((a, b) => a[1] - b[1]).slice(0, 10).forEach(x => com.add(c[x[0]][1]));
      let o = null, d = 90;
      for (const [i] of l) { if (!com.has(c[i][1])) continue; for (const n of await this.deCalle(i) || []) { const m = Math.hypot((n[1] - lon) * KX, (n[2] - lat) * KY); if (m < d) { d = m; o = { nom: c[i][0] + " " + (n[0] & 1 ? "0" : "") + (n[0] >> 1), sub: this.comuna(c[i][1]), m }; } } }
      return o || { nom: "", sub: this.comuna(min[1]) };
    }
  }
  /* de otra región: mejor decirlo que inventar un punto en Santiago */
  const FUERA = /(?:^|\s|,)(viña del mar|vina del mar|viña|valpara[ií]so|valpo|rancagua|concepci[oó]n|temuco|la serena|coquimbo|antofagasta|iquique|arica|puerto montt|talca|chill[aá]n|valdivia|osorno|punta arenas|quilpu[eé]|villa alemana|curic[oó]|calama|copiap[oó]|conc[oó]n|puerto varas|talcahuano)\s*(?:,?\s*chile)?\s*$/i;
  raiz.Direcciones = { FUERA, Direcciones, Indice, norm, clave, suena, cambios, entender, TAMBIEN, LUGAR, metros };
})(typeof self !== "undefined" ? self : globalThis);
