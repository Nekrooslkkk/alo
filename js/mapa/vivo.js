"use strict";
/* ALÓ! · js/mapa/vivo.js — las micros en vivo sobre el mapa (0.9.9; rehecho en la 0.9.12.3: a Vicente le pasó una micro por delante y no salió en el mapa).
   Tres cosas hacen que no se escape ninguna:
   1. A QUIÉN se le pregunta. red.cl dice, por paradero, las dos micros que VIENEN. La que va pasando frente a ti ya no viene a tu paradero, pero sí al de más adelante:
      esos se eligen en js/mapa/hilo.js ▸ vigilar. Cada paradero se pide por su cuenta, y sus micros aparecen apenas contesta (antes había que esperar a los ocho).
   2. DÓNDE se dibuja. El GPS de cada micro sale cada 30 s y demora unos 15 en llegar a red.cl. La 0.9.12.2 la dibujaba donde ESTABA: 200 m atrás. Aquí cada una anda por su
      recorrido a la velocidad que de verdad lleva entre un dato y otro, y se dibuja donde va AHORA (Rastro). Es un cálculo: puede errar unos 100 m.
   3. CUÁNDO se borra. Al pasar el último paradero que la nombraba no desaparece: sigue por su camino hasta casi un minuto. */
(function (raiz) {
  const KX = 93000, KY = 111000, TOPE = 50, DURA = 58000, A_LA_VEZ = 5, RITMO = 1.1, RAFAGA = 18;
  /* cuántos segundos de atraso trae el GPS de las micros cuando red.cl lo muestra. Parte en 15 (el ejemplo oficial del DTPM dice 9 hasta su sistema, más lo de red.cl), y se
     corrige solo: cuando vas arriba de una, el GPS de tu celu dice dónde va de verdad (aprender) */
  let DEMORA = 15;
  const largo = (a, b) => Math.hypot((b[0] - a[0]) * KX, (b[1] - a[1]) * KY);

  /* el rastro de UNA micro: lo que ha ido diciendo red.cl, y a qué metro de su recorrido va ahora. Los números salen de comparar con micros de verdad, grabadas el
     28 dic 2026 (test/prueba_rastro.js): la mitad de las veces queda a menos de 112 m, y nunca atrasada; con la 0.9.12.2, a más de 200, siempre atrás */
  class Rastro {
    constructor(b, t) { this.par = new Map(); this.v0 = b.v0 || 6; this.vel = this.v0; this.dato = null; this.anotar(b, t); }
    anotar(b, t) {
      const u = this.par.get(b.c), d = this.dato, cambio = !!u && Math.abs(u.m - b.m) > 2; this.par.set(b.c, { m: b.m, t }); this.visto = t; if (b.v0) this.v0 = b.v0;
      if (!d) { this.dato = { s: b.s, m: b.m, c: b.c, t0: t - 12000 }; return; } /* la primera vez no se sabe hace cuánto es: en promedio, medio ciclo */
      if (cambio || (!u && Math.abs(b.s - d.s) > Math.max(70, b.m * .06))) {
        const t0 = cambio ? t - Math.min(30000, t - u.t) / 2 : t - 8000;
        if ((b.s < d.s - 30 || b.s > this.metro(t) + 250) && b.m > d.m * 1.3 + 100 && b.c !== d.c && t - d.t0 < 40000) return; /* ese paradero la ve de más lejos, y peor */
        if (t0 - d.t0 > 6000 && b.s > d.s - 60) { const v = Math.max(0, Math.min(16, (b.s - d.s) * 1000 / (t0 - d.t0))); this.vel = Math.max(.4, this.vel * .2 + v * .2 + this.v0 * .6); } /* el horario de ese pedazo pesa más que lo último que hizo: una luz roja no dice cómo sigue */
        if (t0 > d.t0 - 4000) this.dato = { s: b.s, m: b.m, c: b.c, t0 };
      } else if (b.m < d.m - 40) { d.s = b.s; d.m = b.m; d.c = b.c; } /* el mismo dato, visto desde más cerca: es más exacto */
      else if (b.c === d.c && t - d.t0 > 44000) { this.dato = { s: b.s, m: b.m, c: b.c, t0: t - 10000 }; this.vel *= .5; } /* pasó más de un ciclo y no se movió: está parada */
    }
    metro(t) { const d = this.dato; return d.s + this.vel * Math.min(TOPE, (t - d.t0) / 1000 + DEMORA); }
  }

  /* la regla de UN recorrido. red.cl y el horario oficial no siempre miden igual: hay desvíos, y vueltas que la micro no da (a la 404 le sobran 1.600 m entre PA350 y PA345).
     Se nota porque la misma micro, vista desde dos paraderos, sale en dos partes: por eso saltaba. Entonces manda el paradero que la ve de más cerca, y con cada micro que ven
     dos a la vez se aprende cuánto mide red.cl entre ellos; dentro de ese pedazo, la diferencia se reparte */
  class Regla {
    constructor() { this.atras = new Map(); this.leido = new Map(); } /* atras: paradero → los que están antes que él, y a cuánto · leido: patente → lo último que dijo cada paradero */
    anotar(pat, c, a, m, t) {
      let l = this.leido.get(pat); if (!l) { if (this.leido.size > 40) this.leido.forEach((x, k) => { if (![...x.values()].some(y => t - y.t < 90000)) this.leido.delete(k); }); this.leido.set(pat, l = new Map()); }
      const antes = l.get(c), igual = !!antes && Math.abs(antes.m - m) <= 2 && t - antes.t < 40000; /* sigue diciendo lo mismo: lo que dijeron los otros entremedio es del mismo dato de GPS */
      l.forEach((o, d) => { if (d !== c && ((igual && o.t >= antes.t) || t - o.t < 4000)) { const seguro = igual && o.t >= antes.t; if (a < o.a) this.pedazo(c, a, d, o.a, o.m - m, seguro); else this.pedazo(d, o.a, c, a, m - o.m, seguro); } });
      l.set(c, { a, m, t });
    }
    pedazo(c0, a0, c1, a1, largo, seguro) {
      if (a1 - a0 < 30 || largo < 30) return; let x = this.atras.get(c1); if (!x) this.atras.set(c1, x = new Map()); let y = x.get(c0); if (!y) x.set(c0, y = { a: a0, l: [], casi: 0, van: 0 });
      if (seguro) { y.l.push(largo); if (y.l.length > 9) y.l.shift(); if (this.alMedir) this.alMedir(c0, c1, a1 - a0, alMedio(y.l), y.l.length); } else if (Math.abs(a1 - a0 - largo) > 300) { y.van = Math.abs(y.casi - largo) < 120 ? y.van + 1 : 1; y.casi = largo; } /* contestaron casi juntos: si la diferencia es grande y dos micros dicen lo mismo, ya sirve */
    }
    /* a qué metro de NUESTRO recorrido va la que está a m metros (de los de red.cl) del paradero c, que queda en el metro a */
    metro(c, a, m) {
      for (let i = 0; i < 8; i++) { let y = null, largo = 0; (this.atras.get(c) || []).forEach((o, d) => { const x = o.l.length ? alMedio(o.l) : o.van > 1 ? o.casi : 0; if (x && (!y || o.a > y.a)) { y = { c: d, a: o.a }; largo = x; } }); if (!y) break; if (m <= largo) return a - m * (a - y.a) / largo; m -= largo; c = y.c; a = y.a; }
      return Math.max(0, a - m);
    }
  }

  /* una línea es { g: [[lon, lat]…], ac: [metros hasta cada punto] } */
  function enMetro(l, m) {
    m = Math.max(0, Math.min(l.ac[l.ac.length - 1], m)); let a = 0, b = l.ac.length - 1; while (b - a > 1) { const c = (a + b) >> 1; if (l.ac[c] <= m) a = c; else b = c; }
    const p = l.g[a], q = l.g[b] || p, u = (m - l.ac[a]) / (l.ac[b] - l.ac[a] || 1); return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, Math.atan2((q[0] - p[0]) * KX, (q[1] - p[1]) * KY) * 180 / Math.PI];
  }
  /* al revés: a qué altura de la línea queda un punto, buscando entre dos metros → [a cuánto le queda, altura] */
  function alturaDe(l, p, m0, m1) {
    let md = 1e9, r = 0; for (let i = 0; i < l.g.length - 1; i++) { if (l.ac[i + 1] < m0) continue; if (l.ac[i] > m1) break; const ax = l.g[i][0] * KX, ay = l.g[i][1] * KY, dx = l.g[i + 1][0] * KX - ax, dy = l.g[i + 1][1] * KY - ay, L = dx * dx + dy * dy || 1e-9, u = Math.max(0, Math.min(1, ((p[0] * KX - ax) * dx + (p[1] * KY - ay) * dy) / L)), d = Math.hypot(ax + u * dx - p[0] * KX, ay + u * dy - p[1] * KY); if (d < md) { md = d; r = l.ac[i] + u * Math.sqrt(L); } }
    return [md, r];
  }

  /* 0.9.12.3 · vas arriba: ¿a qué hora pasó tu celu por donde red.cl dice que va la micro? La diferencia es la demora. camino: [[hora, metro]…] del celu */
  function demoraDe(dato, camino) {
    for (let i = camino.length - 1; i > 0; i--) { const [t1, s1] = camino[i], [t0, s0] = camino[i - 1]; if (s0 <= dato.s && s1 >= dato.s && s1 - s0 > .5 && t1 - t0 < 15000) { const x = (dato.t0 - (t0 + (t1 - t0) * (dato.s - s0) / (s1 - s0))) / 1000; return x > -5 && x < 75 ? x : null; } }
    return null;
  }
  const alMedio = l => { const x = l.slice().sort((a, b) => a - b); return x[x.length >> 1]; };

  function crear({ pedir, mapa, nodo, alTocar, guardado, cuaderno = () => null }) { /* cuaderno: el del observatorio, si la persona quiso (js/mapa/observatorio.js) */
    let revise = 0; const nomDe = c => ((crudo[c] || {}).nombre || ""), apuntar = (v, b, t) => { const C = cuaderno(), l = lineas.get(v.k); if (C && l && v.k === b.k && v.r.dato.c === b.c) C.dato({ pat: b.pat, n: b.n, hacia: b.hacia, k: b.k, s: b.s, m: b.m, c: b.c, nom: nomDe(b.c) }, t, l.ac[l.ac.length - 1]); };
    const vivas = new Map(), lineas = new Map(), reglas = new Map(), par = new Map(); /* lineas: recorrido → su dibujo · reglas: recorrido → cómo lo mide red.cl · par: paradero → cuándo toca preguntarle, y cómo le fue */
    let q = null, reloj = 0, cuadro = 0, antes = 0, volando = 0, fichas = RAFAGA, latio = 0, plan = 0, crudo = {}, avisoT = 0, nPedido = 0, atento = false, seguidas = 0, tanteo = 0; const pedidos = new Map();
    /* lo aprendido se guarda en este equipo: las últimas 40 medidas, y vale la del medio */
    let medidas = (guardado && guardado.leer()) || []; const camino = { pat: "", l: [], ult: 0 }, usar = () => { if (medidas.length >= 6) DEMORA = Math.max(5, Math.min(45, alMedio(medidas))); }; usar();
    function aprender(pat, lon, lat, t) {
      const v = vivas.get(pat), l = v && lineas.get(v.k); if (!l) return; if (camino.pat !== pat) { camino.pat = pat; camino.l = []; camino.ult = v.r.dato.t0; }
      const [d, s] = alturaDe(l, [lon, lat], v.r.dato.s - 500, v.r.dato.s + 2500); if (d < 40) { camino.l.push([t, s]); if (camino.l.length > 400) camino.l.shift(); }
      const dato = v.r.dato; if (dato.t0 === camino.ult) return; camino.ult = dato.t0; const quieta = Math.abs(dato.s - (camino.s || 0)) < 30; camino.s = dato.s; if (quieta) return; /* parada no enseña nada */ const x = demoraDe(dato, camino.l); if (x == null) return; medidas = medidas.concat(Math.round(x)).slice(-40); if (guardado) guardado.escribir(medidas); usar();
    }
    const aLaVista = () => { const m = mapa(); return ((m && m.getContainer().ownerDocument) || document).visibilityState === "visible"; }; /* en Windows el mapa puede vivir en su propia ventana */

    /* ---------- preguntar ---------- */
    /* en Android el celu le pregunta directo a red.cl (MicrosRed.java): sin PC y sin cuenta. En el PC y el iPhone pregunta tu servidor (servidor/micros.go) */
    const directo = () => !!(window.AloAndroid && window.AloAndroid.micros);
    function delCelu(cods) {
      window.AloMicros = (id, r) => { const f = pedidos.get(id); if (f) { pedidos.delete(id); f(r); } };
      return new Promise((ok, no) => { const id = "m" + (++nPedido); pedidos.set(id, r => (r && r.paraderos ? ok(r.paraderos) : no(new Error("red.cl")))); setTimeout(() => { if (pedidos.delete(id)) no(new Error("se demoró mucho")); }, 20000); window.AloAndroid.micros(id, cods.join(",")); });
    }
    function traer(cods) { return directo() ? delCelu(cods) : Matrix.sesion() ? Matrix.alo("GET", "/_alo/micros?p=" + cods.join(",")).then(r => r.paraderos) : Promise.reject(Object.assign(new Error("sin servidor"), { sin: true })); }
    /* por qué no se pudo. «apk»: un celu con la app vieja, que todavía pasa por el PC */
    const porQue = e => (window.AloAndroid && !directo() ? "apk" : e.sin ? "sin" : e.status === 404 ? "viejo" : "no");

    /* se dibujan solo las que caben en la pantalla, y un poco más allá: con medio Santiago a la vista son más de cien */
    function asomar() {
      const m = mapa(); if (!m || !vivas.size) return; const b = m.getBounds(), w = (b.getEast() - b.getWest()) * .25, h = (b.getNorth() - b.getSouth()) * .25, x0 = b.getWest() - w, x1 = b.getEast() + w, y0 = b.getSouth() - h, y1 = b.getNorth() + h;
      vivas.forEach(v => { const si = v.p[0] > x0 && v.p[0] < x1 && v.p[1] > y0 && v.p[1] < y1; if (si !== v.puesta) { v.puesta = si; if (si) v.marca.addTo(m); else v.marca.remove(); } });
    }
    /* un latido por segundo: le pregunta a los que les toca, de a pocos. A lo más un paradero por segundo (sostenido); al empezar, una ráfaga para que salgan al tiro */
    function latir() {
      const ya = Date.now(); if (!q) return; if (!reloj) reloj = setInterval(latir, 1000); if (ya - revise > 10000) { revise = ya; const C = cuaderno(); if (C) C.revisar(ya); }
      vivas.forEach((v, k) => { const edad = ya - v.r.visto; if (edad > DURA) { v.marca.remove(); vivas.delete(k); } else v.e.classList.toggle("vieja", edad > 42000); }); asomar();
      if (!q.siempre && !aLaVista()) { latio = ya; return; } /* «siempre»: vas en camino, con otra app abierta */
      fichas = Math.min(RAFAGA, fichas + (ya - (latio || ya)) / 1000 * RITMO); latio = ya;
      if (q.seguido) avisar(); /* la lista de las que están cerca se mueve sola */
      const libres = [...par.values()].filter(p => !p.va).sort((a, b) => a.prox - b.prox), l = libres.filter(p => ya >= p.prox), junta = directo() ? 1 : 4;
      /* seis fallas seguidas: no hay señal, o red.cl no está. Se tantea con un paradero solo, cada vez más espaciado (4 s, 6, 9… hasta 45); apenas uno contesta, vuelven todos */
      if (seguidas >= 6) { if (volando || ya < tanteo || !libres.length) return; tanteo = ya + Math.min(45, 4 * Math.pow(1.5, seguidas - 6)) * 1000; return void preguntar([libres[0]]); }
      while (l.length && fichas >= 1 && volando < (directo() ? A_LA_VEZ : 2)) { const tanda = l.splice(0, Math.min(junta, Math.floor(fichas))); fichas -= tanda.length; preguntar(tanda); }
    }
    async function preguntar(tanda) {
      const de = q; volando++; tanda.forEach(p => { p.va = true; p.prox = Date.now() + p.cada * 1000; }); let r = null, falla = "";
      try { r = await traer(tanda.map(p => p.c)); } catch (e) { falla = porQue(e); }
      volando--; tanda.forEach(p => { p.va = false; const d = r && r[p.c]; p.falla = falla || (!d || d.falla ? "no" : ""); if (p.falla) { p.malas = (p.malas || 0) + 1; p.prox = Date.now() + (p.falla === "no" ? [4, 9, 15, 30][p.malas - 1] || 45 : 20) * 1000; } else { p.malas = 0; p.visto = Date.now(); } });
      if (tanda.some(p => !p.falla)) { if (seguidas >= 6) otraVez(); seguidas = 0; } else seguidas++;
      if (!q) return; if (r) { Object.assign(crudo, r); await llego(r, de); } avisar(); latir(); /* el que sigue, sin esperar al otro latido */
    }
    /* volvió la señal, o moviste el mapa: lo que había fallado se pide de nuevo, sin esperar su turno */
    const otraVez = () => { const ya = Date.now(); tanteo = 0; par.forEach(p => { if (p.falla && !p.va) { p.malas = 0; p.prox = Math.min(p.prox, ya); } }); };
    async function llego(r, de) {
      const t = Date.now(), x = await pedir("enVivo", { paraderos: r, solo: de.solo, hacia: de.hacia, lineas: de.lineas && de.lineas.length ? de.lineas : undefined, todo: Object.keys(r).filter(c => (par.get(c) || { todo: true }).todo), tengo: [...lineas.keys()] }).catch(() => null);
      if (!x || !q || q.filtro !== de.filtro) return; Object.keys(x.g).forEach(k => lineas.set(+k, x.g[k])); const C = cuaderno(); if (C) Object.keys(r).forEach(c => { if (r[c] && !r[c].falla) C.paradero(c, r[c].nombre || "", r[c].servicios || [], t); }); x.l.forEach(b => anotar(b, t)); asomar();
      if (!cuadro && vivas.size) { antes = 0; cuadro = requestAnimationFrame(andar); }
    }

    /* ---------- cada micro ---------- */
    function anotar(b, t) {
      const m = mapa(), l = lineas.get(b.k); if (!m || !l) return; let v = vivas.get(b.pat), re = reglas.get(b.k); if (!re) { reglas.set(b.k, re = new Regla()); re.alMedir = (c0, c1, oficial, real, veces) => { const C = cuaderno(); if (C) C.desvio(b.n, c0, c1, oficial, real, veces, nomDe(c1), Date.now()); }; }
      re.anotar(b.pat, b.c, b.a, b.m, t); const s = re.metro(b.c, b.a, b.m); if (Math.abs(s - b.s) > 5) { b.s = s; [b.lon, b.lat] = enMetro(l, s); }
      if (v && v.k !== b.k) { /* otra variante del mismo recorrido (o cambió de sentido): si va por la misma calle, sigue en la suya */
        const suya = lineas.get(v.k), [d, s] = suya && v.b.n === b.n ? alturaDe(suya, [b.lon, b.lat], v.m - 900, v.m + 3000) : [1e9, 0];
        if (d < 45) b = Object.assign({}, b, { k: v.k, hacia: v.b.hacia, s });
        else if (v.b.n === b.n && t - v.r.visto < 20000 && b.m > v.r.dato.m + 200) { v.r.visto = t; return; } /* la ve de más lejos: se le cree al otro */
        else { const [d2, s2] = alturaDe(l, v.p, b.s - 1200, b.s + 1200), vel = v.r.vel; v.k = b.k; v.m = d2 < 60 ? s2 : b.s; v.r = new Rastro(b, t); v.r.vel = vel; v.b = b; return vestir(v); }
      }
      if (!v) {
        const e = nodo('<button type="button" class="rt-bus"><i></i><b></b></button>'), r = new Rastro(b, t), s = r.metro(t), p = enMetro(l, s);
        v = { r, k: b.k, b, m: s, p: [p[0], p[1]], giro: p[2], e, marca: new maplibregl.Marker({ element: e, anchor: "center" }).setLngLat([p[0], p[1]]), puesta: false };
        e.addEventListener("click", ev => { ev.stopPropagation(); alTocar(foto(v), v); }); vivas.set(b.pat, v); vestir(v); apuntar(v, b, t); return;
      }
      const era = v.b; v.r.anotar(b, t); v.b = b; apuntar(v, b, t); if (era.mia !== b.mia || era.n !== b.n) vestir(v);
    }
    function vestir(v) { const b = v.b; v.e.style.setProperty("--c", b.color); v.e.style.setProperty("--t", b.texto); v.e.setAttribute("aria-label", "Micro " + b.n + " hacia " + b.hacia); v.e.lastChild.textContent = b.n; v.e.classList.toggle("otra", !!(q && q.lineas && q.lineas.length) && !b.mia); }
    /* lo que se sabe de ella AHORA: dónde va, y cuánto le falta para el paradero que la nombró */
    const foto = v => Object.assign({}, v.b, { lon: v.p[0], lat: v.p[1], m: Math.round(v.r.dato.m - (v.m - v.r.dato.s)), mia: !!v.b.mia, hace: Math.max(0, Math.round((Date.now() - v.r.dato.t0) / 1000 + DEMORA)), vel: v.r.vel, giro: v.giro });
    function andar(t) {
      cuadro = 0; const m = mapa(); if (!m || !vivas.size) return; const dt = antes ? (t - antes) / 1000 : .1;
      if (dt >= (vivas.size > 45 ? .22 : .09) && aLaVista()) {
        antes = t; const ya = Date.now(), giro = m.getBearing(), u = Math.min(1, dt), px = 65300 / Math.pow(2, m.getZoom()); /* metros por píxel: si no alcanza a notarse, no se toca */
        vivas.forEach(v => {
          const l = lineas.get(v.k); if (!l) return; const meta = Math.max(0, Math.min(l.ac[l.ac.length - 1], v.r.metro(ya))), falta = meta - v.m;
          /* se acerca a donde tiene que ir sin saltos: si quedó atrás apura, y si se adelantó un poco espera (no anda para atrás por un detalle) */
          v.m = Math.abs(falta) > 900 ? meta : v.m + (falta >= 0 ? Math.min(falta, (v.r.vel + falta / 4) * u) : falta < -160 ? Math.max(falta, -18 * u) : 0);
          const p = enMetro(l, v.m); v.giro = p[2]; if (largo(v.p, p) > px * .5) { v.p = [p[0], p[1]]; v.marca.setLngLat(v.p); if (v.globo && v.globo.isOpen()) v.globo.setLngLat(v.p); }
          const g = Math.round(v.giro - giro); if (g !== v.g) { v.g = g; v.e.firstChild.style.transform = `rotate(${g}deg)`; }
        });
      }
      cuadro = requestAnimationFrame(andar);
    }
    const lista = () => [...vivas.values()].map(foto);
    /* se le avisa a la pantalla sin apurarla: varias respuestas seguidas son un solo aviso */
    function avisar() {
      if (avisoT || !q || !q.listo) return; avisoT = setTimeout(() => { avisoT = 0; if (!q || !q.listo) return; const l = [...par.values()], hechos = l.filter(p => p.visto || p.falla); if (l.length && !hechos.length) return; /* todavía no contesta nadie */ q.listo(crudo, lista(), hechos.length && hechos.every(p => p.falla) ? hechos[0].falla : null); }, 220);
    }

    /* ---------- qué se mira ---------- */
    async function planear() {
      const n = ++plan, de = q, l = await pedir("vigilar", { focos: de.focos || [], lineas: de.lineas || [], fijos: de.fijos || [], tope: 24, deTuLinea: !!de.solo }).catch(() => null); if (n !== plan || !q || !l) return;
      const quedan = new Set(l.map(x => x.c)); par.forEach((p, c) => { if (!quedan.has(c)) { par.delete(c); delete crudo[c]; } });
      l.forEach((x, i) => { const p = par.get(x.c); if (p) { p.cada = x.cada; p.todo = x.todo; if (!p.malas) p.prox = Math.min(p.prox, Date.now() + x.cada * 1000); } else par.set(x.c, Object.assign({ prox: Date.now() - 1000 + i }, x)); });
      if (l.length) latir(); else if (q.listo) q.listo({}, lista(), null);
    }
    const alMirar = () => { if (!q || !aLaVista()) return; fichas = Math.max(fichas, 10); antes = 0; latio = Date.now(); tanteo = 0; latir(); }, conSenal = () => { if (!q) return; seguidas = 0; otraVez(); latir(); };
    return {
      /* mientras el mapa carga: red.cl le da una llave a cada visita, y pedirla demora más de un segundo. Así ya está lista cuando hace falta */
      calentar() { if (directo() || (Matrix.sesion() && !window.AloAndroid)) traer(["PA433"]).catch(() => { /* se pide después */ }); },
      /* n: focos [{ lat, lon, radio }] · lineas: las de tu viaje · fijos: paraderos que sí o sí · solo + hacia: nada más que esa línea · siempre: también con la pantalla apagada ·
         seguido: avisar cada segundo · listo(crudo, micros, falla) */
      mirar(n) {
        const filtro = JSON.stringify([n.solo || "", n.hacia || ""]), clave = JSON.stringify([n.focos, n.lineas, n.fijos, filtro]), igual = !!q && q.clave === clave;
        if (q && q.filtro !== filtro) { vivas.forEach(v => v.marca.remove()); vivas.clear(); par.clear(); crudo = {}; }
        const otras = !!q && JSON.stringify(q.lineas || []) !== JSON.stringify(n.lineas || []); q = Object.assign({}, n, { filtro, clave });
        if (otras) { const l = n.lineas || []; vivas.forEach(v => { v.b.mia = l.some(x => x.n === v.b.n && (!x.hacia || x.hacia === v.b.hacia)); vestir(v); }); }
        if (!atento) { atento = true; document.addEventListener("visibilitychange", alMirar); window.addEventListener("online", conSenal); }
        const pronto = Date.now() + 2500; par.forEach(p => { if (p.falla && !p.va && p.prox > pronto) p.prox = pronto; }); /* moviste el mapa: lo que falló se intenta de nuevo sin esperar tanto */
        if (!igual) planear(); asomar(); avisar();
      },
      /* con la pantalla apagada el reloj de la página se duerme: el GPS la despierta */
      pulso() { if (q && Date.now() - latio > 1500) latir(); },
      parar() { q = null; plan++; clearInterval(reloj); reloj = 0; clearTimeout(avisoT); avisoT = 0; if (cuadro) cancelAnimationFrame(cuadro); cuadro = 0; latio = 0; vivas.forEach(v => v.marca.remove()); vivas.clear(); par.clear(); crudo = {}; if (atento) { atento = false; document.removeEventListener("visibilitychange", alMirar); window.removeEventListener("online", conSenal); } seguidas = 0; tanteo = 0; },
      aprender, demora: () => ({ segundos: DEMORA, medidas: medidas.length }), como: () => (directo() ? "directo" : Matrix.sesion() ? "por el PC" : "sin cuenta"),
      cuantas: mias => (mias ? [...vivas.values()].filter(v => v.b.mia).length : vivas.size), lista, una: pat => vivas.get(pat), paraderos: () => [...par.values()],
      donde: () => [...vivas.values()].map(v => ({ n: v.b.n, p: v.p, pat: v.b.pat, b: foto(v) })),
    };
  }
  const llega = b => (b.max === undefined || b.max === 0 ? (b.min ? "más de " + b.min + " min" : "ahora") : b.min === 0 ? (b.max <= 1 ? "llegando" : "menos de " + b.max + " min") : b.min === b.max ? b.min + " min" : b.min + " a " + b.max + " min");
  const lejos = m => (m < 1000 ? "a " + Math.round(m / 10) * 10 + " m" : "a " + (m / 1000).toFixed(1).replace(".", ",") + " km");
  raiz.MicrosVivo = { crear, llega, lejos, Rastro, Regla, demoraDe };
})(typeof window === "undefined" ? globalThis : window);
