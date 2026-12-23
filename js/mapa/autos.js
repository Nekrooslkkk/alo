"use strict";
/* ALÓ! · js/mapa/autos.js — rutas en auto y en bici que respetan la calle de verdad (0.9, pedido de Vicente).
   Lee mapa/autos.bin.gz (scripts/mapa/armar.py, datos de OpenStreetMap) y sabe:
     - los sentidos, y las calles que se dan vuelta según la hora y el día (Mo-Fr 07:30-10:00…);
     - las calles privadas: puedes salir de la tuya o llegar a la de destino, pero no cortar camino por una ajena;
     - los portones y los topes; los giros prohibidos; los semáforos; las autopistas con TAG;
     - las calles que TÚ dijiste que no se puede pasar (cerradas).
   Funciona igual en el navegador (dentro de un hilo aparte) y en Node (test/prueba_rutas.js). */
(function (raiz) {
  const KX = 111320 * Math.cos(-33.45 * Math.PI / 180), KY = 110540, INF = Infinity;
  const TIPOS = { "|u1": Uint8Array, "<u2": Uint16Array, "<u4": Uint32Array, "<i4": Int32Array };
  const CELDA = 0.002; // ~200 m: para saber qué calle tienes al lado

  function abrir(buf) {
    const largo = new DataView(buf).getUint32(0, true), c = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, largo))), g = { nombres: c.nombres, reglas: c.reglas, clases: c.clases };
    let p = 4 + largo;
    c.piezas.forEach(([n, t, k]) => { p = (p + 7) & ~7; g[n] = new TIPOS[t](buf, p, k); p += k * TIPOS[t].BYTES_PER_ELEMENT; });
    return new Autos(g);
  }

  class Cola { /* montículo binario con números sueltos: sin crear objetos (son cientos de miles) */
    constructor(n) { this.k = new Float64Array(n); this.v = new Int32Array(n); this.n = 0; }
    meter(k, v) {
      if (this.n === this.k.length) { const a = new Float64Array(this.n * 2), b = new Int32Array(this.n * 2); a.set(this.k); b.set(this.v); this.k = a; this.v = b; }
      let i = this.n++;
      while (i > 0) { const p = (i - 1) >> 1; if (this.k[p] <= k) break; this.k[i] = this.k[p]; this.v[i] = this.v[p]; i = p; }
      this.k[i] = k; this.v[i] = v;
    }
    sacar() {
      const v = this.v[0]; this.ultima = this.k[0]; const n = --this.n, k = this.k[n], x = this.v[n];
      let i = 0;
      for (;;) { let h = 2 * i + 1; if (h >= n) break; if (h + 1 < n && this.k[h + 1] < this.k[h]) h++; if (this.k[h] >= k) break; this.k[i] = this.k[h]; this.v[i] = this.v[h]; i = h; }
      this.k[i] = k; this.v[i] = x;
      return v;
    }
  }

  class Autos {
    constructor(g) {
      Object.assign(this, g);
      const n = this.nx.length, m = this.sa.length;
      this.n = n; this.m = m;
      /* arcos: 2·tramo = de a hacia b; 2·tramo+1 = de b hacia a. salidas de cada cruce, seguidas en una sola lista */
      const cab = this.cab = new Uint32Array(n + 1);
      for (let s = 0; s < m; s++) { cab[this.sa[s] + 1]++; cab[this.sb[s] + 1]++; }
      for (let i = 0; i < n; i++) cab[i + 1] += cab[i];
      const pos = cab.slice(), sal = this.sal = new Uint32Array(2 * m);
      for (let s = 0; s < m; s++) { sal[pos[this.sa[s]]++] = 2 * s; sal[pos[this.sb[s]]++] = 2 * s + 1; }
      this.prohibido = new Set();
      for (let i = 0; i < this.ga.length; i++) this.prohibido.add(this.ga[i] * 67108864 + this.gb[i] + this.gn[i] * 0); // el cruce queda implícito: dos tramos se tocan en uno
      this.costo = new Float64Array(2 * m); this.prev = new Int32Array(2 * m); this.marca = new Uint32Array(2 * m); this.vuelta = 0;
      this.grilla = new Map();
      for (let s = 0; s < m; s++) {
        let x0 = INF, x1 = -INF, y0 = INF, y1 = -INF;
        this.puntos(s).forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
        for (let i = Math.floor(x0 / CELDA); i <= Math.floor(x1 / CELDA); i++) for (let j = Math.floor(y0 / CELDA); j <= Math.floor(y1 / CELDA); j++) { const k = i * 1e6 + j, l = this.grilla.get(k); if (l) l.push(s); else this.grilla.set(k, [s]); }
      }
    }
    /* la forma del tramo: [[lon, lat]…] */
    puntos(s) {
      let x = this.nx[this.sa[s]], y = this.ny[this.sa[s]], i = this.sg[s];
      const f = this.sg[s + 1], o = [[x / 1e6, y / 1e6]], leer = () => { let r = 0, k = 0, b; do { b = this.geo[i++]; r |= (b & 0x7f) << k; k += 7; } while (b & 0x80); return r & 1 ? ~(r >>> 1) : r >>> 1; };
      while (i < f) { x += leer(); y += leer(); o.push([x / 1e6, y / 1e6]); }
      o.push([this.nx[this.sb[s]] / 1e6, this.ny[this.sb[s]] / 1e6]);
      return o;
    }
    /* ¿se puede ir por este arco, a esta hora? 0 no · 1 sí · 2 solo si vives ahí o vas para allá */
    puede(arco, modo, dia, min) {
      const s = arco >> 1, atras = arco & 1, f = this.sf[s];
      let ok = (f & (modo === "bici" ? (atras ? 8 : 4) : (atras ? 2 : 1))) !== 0, priv = (f & 16) !== 0;
      if (this.sr[s] && modo !== "bici") for (const [q, d, a, b] of this.reglas[this.sr[s] - 1]) {
        if (!(d >> dia & 1) || min < a || min >= b) continue;
        if (q === 0) return 0;
        if (q === 1) ok = !atras; else if (q === 2) ok = !!atras; else if (q === 3) ok = true; else if (q === 4) priv = true;
      }
      return ok ? (priv ? 2 : 1) : 0;
    }
    /* la calle más cercana a un punto, por la que se pueda andar: { s, t (0..1 del tramo), d (metros), p } */
    enganchar(lon, lat, modo, tope = 400, exacto = false) {
      let mejor = null;
      const ci = Math.floor(lon / CELDA), cj = Math.floor(lat / CELDA);
      for (let r = 0; r <= 3 && !(mejor && r > 1); r++) for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
        for (const s of this.grilla.get(i * 1e6 + j) || []) {
          if (!(this.sk[s] & (modo === "bici" ? 2 : 1))) continue; /* las islas (un estacionamiento suelto) no sirven para partir */
          const p = this.puntos(s);
          let ac = 0;
          for (let k = 0; k < p.length - 1; k++) {
            const ax = (p[k][0] - lon) * KX, ay = (p[k][1] - lat) * KY, bx = (p[k + 1][0] - lon) * KX, by = (p[k + 1][1] - lat) * KY, dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9;
            const u = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)), qx = ax + u * dx, qy = ay + u * dy, d = Math.hypot(qx, qy) + (!exacto && this.clases[this.sc[s]] === "motorway" ? 60 : 0), l = Math.sqrt(l2);
            if (d < tope && (!mejor || d < mejor.d)) mejor = { s, m: ac + u * l, d, p: [lon + qx / KX, lat + qy / KY] };
            ac += l;
          }
          if (mejor && mejor.s === s) mejor.t = Math.min(1, mejor.m / Math.max(1, ac));
        }
      }
      return mejor;
    }
    /* o = { modo: "auto"|"bici", dia: 0 lunes…6 domingo, min: minutos del día, sinTag, cerradas: Set de tramos, trafico: 1..2 }
       → { seg, m, linea, pasos, tag (metros de autopista con TAG), privada, tramos } o { error } */
    ruta(A, B, o = {}) {
      const modo = o.modo === "bici" ? "bici" : "auto", dia = o.dia || 0, min = o.min == null ? 720 : o.min, cerradas = o.cerradas || new Set(), traf = modo === "bici" ? 1 : o.trafico || 1;
      const a = this.enganchar(A[0], A[1], modo), b = this.enganchar(B[0], B[1], modo);
      if (!a || !b) return { error: a ? "destino" : "origen" };
      const { sa, sb, sl, sv, sf, sc, nf, cab, sal, costo, prev, marca, nx, ny } = this, V = ++this.vuelta, cola = new Cola(1 << 16);
      const vmax = (modo === "bici" ? 18 : 120) / 3.6, bx = B[0] * 1e6, by = B[1] * 1e6;
      const falta = n => Math.hypot((nx[n] - bx) * KX / 1e6, (ny[n] - by) * KY / 1e6) / vmax;
      const seg = arco => { /* cuánto demora ese tramo entero */
        const s = arco >> 1;
        if (modo === "bici") return sl[s] / (15 / 3.6) * (sf[s] & 64 ? .78 : sc[s] >= 13 ? 1.15 : sc[s] >= 10 ? 1 : sc[s] >= 8 ? 1.25 : sc[s] >= 6 ? 1.7 : 2.3);
        const v = Math.min(sv[s], [100, 60, 80, 50, 47, 38, 42, 34, 36, 30, 32, 26, 17, 13, 10, 10, 6][sc[s]]);
        return sl[s] / (v / 3.6) * (sc[s] <= 9 ? traf : 1 + (traf - 1) * .4);
      };
      const destino = n => n === sa[b.s] || n === sb[b.s];
      /* zona privada: 0 = todavía saliendo de la tuya · 1 = calle pública · 2 = entrando a la de destino. Se guarda en el costo del arco */
      const zona = new Uint8Array(2 * this.m);
      const empezar = (arco, parte) => { const p = this.puede(arco, modo, dia, min); if (!p || cerradas.has(arco >> 1)) return; const c = seg(arco) * parte; costo[arco] = c; marca[arco] = V; prev[arco] = -1; zona[arco] = p === 2 ? 0 : 1; cola.meter(c + falta(arco & 1 ? sa[arco >> 1] : sb[arco >> 1]), arco); };
      let fin = -1, mejor = INF;
      if (a.s === b.s) { /* en la misma cuadra */
        const ida = b.t >= a.t, arco = 2 * a.s + (ida ? 0 : 1);
        if (this.puede(arco, modo, dia, min)) { const m = Math.abs(b.t - a.t) * sl[a.s]; return this.armar([arco], a, b, modo, seg(arco) * Math.abs(b.t - a.t), m); }
      }
      empezar(2 * a.s, 1 - a.t); empezar(2 * a.s + 1, a.t);
      const hecho = new Uint8Array(2 * this.m);
      while (cola.n) {
        const x = cola.sacar();
        if (cola.ultima >= mejor) break;
        if (hecho[x]) continue;
        hecho[x] = 1;
        const s = x >> 1, n = x & 1 ? sa[s] : sb[s], c = costo[x], z = zona[x];
        if (destino(n)) for (const y of [2 * b.s, 2 * b.s + 1]) { /* ¿se puede entrar a la cuadra de destino desde aquí? */
          if ((y & 1 ? sb[b.s] : sa[b.s]) !== n || (y >> 1 === s && y !== x)) continue;
          if (!this.puede(y, modo, dia, min) || this.prohibido.has(s * 67108864 + b.s)) continue;
          const t = c + seg(y) * (y & 1 ? 1 - b.t : b.t);
          if (t < mejor) { mejor = t; fin = x; this.ultimo = y; }
        }
        const porton = nf[n] >> 1;
        if (porton === 2) continue; /* un tope: no se pasa */
        for (let i = cab[n]; i < cab[n + 1]; i++) {
          const y = sal[i], q = y >> 1;
          if (q === s && cab[n + 1] - cab[n] > 1) continue; /* vuelta en U solo en un fondo ciego */
          if (hecho[y] || cerradas.has(q)) continue;
          const p = this.puede(y, modo, dia, min);
          if (!p || (modo === "auto" && this.prohibido.has(s * 67108864 + q))) continue;
          let z2 = z;
          if (p === 2 || (porton === 1 && modo === "auto")) { if (z === 1) z2 = 2; } else if (z === 0) z2 = 1; else if (z === 2) continue; /* cortar camino por una privada ajena: no */
          let ex = 0;
          if (nf[n] & 1) ex += modo === "bici" ? 9 : 13;
          if (sc[q] !== sc[s] || this.sn[q] !== this.sn[s]) { /* doblar cuesta: a la izquierda más */
            const g = giro(this, x, y);
            if (Math.abs(g) > 35) ex += g > 0 ? (sc[s] <= 7 || sc[q] <= 7 ? 14 : 7) : 4;
          }
          if (o.sinTag && sf[q] & 32) ex += 4000;
          const t = c + seg(y) + ex;
          if (marca[y] !== V || t < costo[y]) { marca[y] = V; costo[y] = t; prev[y] = x; zona[y] = z2; cola.meter(t + falta(y & 1 ? sa[q] : sb[q]), y); }
        }
      }
      if (fin < 0) return { error: "no-hay" };
      const l = [this.ultimo];
      for (let x = fin; x >= 0; x = prev[x]) l.push(x);
      l.reverse();
      return this.armar(l, a, b, modo, mejor - (o.sinTag ? l.filter(x => sf[x >> 1] & 32).length * 4000 : 0));
    }
    armar(arcos, a, b, modo, seg) {
      const linea = [], trozos = [];
      let m = 0, tag = 0, privada = false;
      arcos.forEach((x, i) => {
        const s = x >> 1;
        let p = this.puntos(s), l = this.sl[s];
        const de = i === 0 ? a.t : (x & 1 ? 1 : 0), hasta = i === arcos.length - 1 ? b.t : (x & 1 ? 0 : 1);
        if (i === 0 || i === arcos.length - 1) { p = cortar(p, Math.min(de, hasta), Math.max(de, hasta)); l *= Math.abs(hasta - de); }
        if (x & 1) p.reverse();
        const ini = Math.max(0, linea.length - 1);
        p.forEach((q, k) => { if (k || !linea.length) linea.push(q); });
        m += l; if (this.sf[s] & 32) tag += l; if (this.sf[s] & 16 && l > 30) privada = true;
        trozos.push({ x, s, l, ini, nombre: this.nombres[this.sn[s]], rotonda: !!(this.sf[s] & 128), clase: this.clases[this.sc[s]], cicl: !!(this.sf[s] & 64) });
      });
      /* las indicaciones: una por cada vez que hay que hacer algo */
      const pasos = [];
      trozos.forEach((t, i) => {
        const u = pasos[pasos.length - 1], ant = trozos[i - 1];
        if (!u) return pasos.push({ que: "salir", calle: t.nombre, m: t.l, i: t.ini, s: t.s });
        const g = giro(this, ant.x, t.x), mismo = t.nombre === ant.nombre || (!t.nombre && t.l < 40);
        if (t.rotonda) { if (!ant.rotonda) pasos.push({ que: "rotonda", calle: "", m: t.l, i: t.ini, s: t.s, salida: 0 }); else u.m += t.l; if (salidas(this, t.x, t.s) > 0) pasos[pasos.length - 1].salida++; return; }
        if (ant.rotonda) { u.calle = t.nombre; u.m += t.l; return; }
        if (mismo && Math.abs(g) < 60) { u.m += t.l; return; }
        if (!mismo && Math.abs(g) < 30 && !/_link$/.test(t.clase) && !/_link$/.test(ant.clase)) { /* la calle cambia de nombre: se cuenta, no se dobla */ pasos.push({ que: "seguir", calle: t.nombre, m: t.l, i: t.ini, s: t.s }); return; }
        const que = /_link$/.test(t.clase) && !/_link$/.test(ant.clase) ? (g > 25 ? "salida-izq" : "salida-der") : /^(motorway|trunk)$/.test(t.clase) && !/^(motorway|trunk)$/.test(ant.clase) ? "entrar" : Math.abs(g) > 150 ? "u" : g > 0 ? (g < 45 ? "izq-suave" : "izq") : (g > -45 ? "der-suave" : "der");
        pasos.push({ que, calle: t.nombre, m: t.l, i: t.ini, s: t.s });
      });
      /* los pedacitos (menos de 25 m «siguiendo») se juntan con el anterior */
      const l = pasos.filter((p, i) => { if (i && p.que === "seguir" && (p.m < 25 || !p.calle)) { pasos[i - 1].m += p.m; return false; } return true; });
      l.push({ que: "llegar", calle: trozos.length ? trozos[trozos.length - 1].nombre : "", m: 0, i: linea.length - 1 });
      l.forEach(p => { p.m = Math.round(p.m); });
      return { modo, seg: Math.round(seg), m: Math.round(m), linea, pasos: l, tag: Math.round(tag), privada, arcos };
    }
    /* el cruce de dos calles por su nombre: «Alameda con Ahumada» → [lon, lat] */
    cruce(n1, n2, norm) {
      const a = new Set(), c = [];
      const ids = q => { if (q instanceof Set) return q; const r = new Set(); this.nombres.forEach((n, i) => { if (n && norm(n).includes(q)) r.add(i); }); return r; };
      const A = ids(n1), B = ids(n2);
      if (!A.size || !B.size) return [];
      for (let s = 0; s < this.m; s++) if (A.has(this.sn[s])) { a.add(this.sa[s]); a.add(this.sb[s]); }
      for (let s = 0; s < this.m; s++) if (B.has(this.sn[s])) for (const n of [this.sa[s], this.sb[s]]) if (a.has(n)) { const p = [this.nx[n] / 1e6, this.ny[n] / 1e6]; if (!c.some(q => Math.hypot((q.p[0] - p[0]) * KX, (q.p[1] - p[1]) * KY) < 250)) { const de = [...this.sal.slice(this.cab[n], this.cab[n + 1])].map(x => this.sn[x >> 1]); c.push({ p, a: this.nombres[de.find(i => A.has(i))] || "", b: this.nombres[de.find(i => B.has(i))] || "" }); } }
      /* no se tocan, pero casi: en la misma esquina la calle cambia de nombre o tiene dos pistas (Providencia con Los Leones) */
      if (!c.length) {
        const g = new Map(), k = (x, y) => Math.floor(x / 700) + "," + Math.floor(y / 600), pone = (n, s) => { const q = k(this.nx[n], this.ny[n]); if (!g.has(q)) g.set(q, []); g.get(q).push([n, s]); };
        for (let s = 0; s < this.m; s++) if (A.has(this.sn[s])) { pone(this.sa[s], s); pone(this.sb[s], s); }
        const l = [];
        for (let s = 0; s < this.m; s++) if (B.has(this.sn[s])) for (const n of [this.sa[s], this.sb[s]]) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [m, r] of g.get(k(this.nx[n] + i * 700, this.ny[n] + j * 600)) || []) { const d = Math.hypot((this.nx[n] - this.nx[m]) / 1e6 * KX, (this.ny[n] - this.ny[m]) / 1e6 * KY); if (d < 65) l.push([d, [(this.nx[n] + this.nx[m]) / 2e6, (this.ny[n] + this.ny[m]) / 2e6], r, s]); }
        l.sort((x, y) => x[0] - y[0]).forEach(([, p, r, s]) => { if (!c.some(q => Math.hypot((q.p[0] - p[0]) * KX, (q.p[1] - p[1]) * KY) < 250)) c.push({ p, a: this.nombres[this.sn[r]], b: this.nombres[this.sn[s]] }); });
      }
      return c;
    }
  }

  /* cuántos grados dobla al pasar de un arco a otro: + izquierda, − derecha */
  function giro(g, x, y) {
    const p = g.puntos(x >> 1), q = g.puntos(y >> 1);
    if (x & 1) p.reverse();
    if (y & 1) q.reverse();
    const n = p.length, r = (a, b) => Math.atan2((b[1] - a[1]) * KY, (b[0] - a[0]) * KX);
    let d = (r(q[0], q[1]) - r(p[n - 2], p[n - 1])) * 180 / Math.PI;
    while (d > 180) d -= 360; while (d < -180) d += 360;
    return d;
  }
  /* salidas que deja una rotonda en el cruce donde termina este arco */
  function salidas(g, x, s) {
    const n = x & 1 ? g.sa[s] : g.sb[s];
    let k = 0;
    for (let i = g.cab[n]; i < g.cab[n + 1]; i++) { const y = g.sal[i], q = y >> 1; if (q !== s && !(g.sf[q] & 128) && g.puede(y, "auto", 2, 660)) k++; }
    return k;
  }
  function cortar(p, a, b) {
    const L = [0];
    for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot((p[i][0] - p[i - 1][0]) * KX, (p[i][1] - p[i - 1][1]) * KY));
    const T = L[L.length - 1] || 1, en = t => { const m = t * T; let i = 1; while (i < L.length - 1 && L[i] < m) i++; const u = (m - L[i - 1]) / ((L[i] - L[i - 1]) || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u]; };
    return [en(a)].concat(p.filter((q, i) => L[i] > a * T && L[i] < b * T), [en(b)]);
  }

  raiz.Autos = { abrir };
  if (typeof module !== "undefined" && module.exports) module.exports = raiz.Autos;
})(typeof self !== "undefined" ? self : globalThis);
