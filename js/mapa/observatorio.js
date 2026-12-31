"use strict";
/* ALÓ! · js/mapa/observatorio.js — el cuaderno de las micros (0.9.13.1, idea de Vicente: «me gustaría recopilar movimientos raros, salidas de ruta, etc. Sería loco medirlo»).
   Mira lo mismo que ya mira el mapa (js/mapa/vivo.js): no le pregunta nada más a nadie. Y anota SOLO cosas de las micros, nunca de la persona:
     detenida   su GPS no se movió en 5 minutos o más, lejos de los terminales
     fantasma   venía al paradero, le faltaban entre 500 m y 4,5 km, y desapareció de la lista sin llegar
     pegadas    dos del mismo recorrido, a menos de 150 m una de la otra
     rapida     más de 85 km/h, dos medidas seguidas
     cambio     la misma patente pasó de un recorrido a otro lejos de los terminales
     desvio     entre dos paraderos anda bastante más, o bastante menos, de lo que dice su recorrido oficial
   Además cuenta, por recorrido: cuántas micros vio, a qué velocidad andaban a cada hora, y cada cuánto pasaron de verdad.
   Sin pantalla y sin red: se prueba con noches grabadas (test/prueba_observatorio.js). Los números son de red.cl: si el GPS de una micro falla, aquí también. */
(function (raiz) {
  const MIN = 60000, TOPE_RARAS = 400, alMedio = l => { const x = l.slice().sort((a, b) => a - b); return x.length ? x[x.length >> 1] : 0; };
  class Cuaderno {
    constructor(guardado) {
      this.g = guardado || null; const x = (this.g && this.g.leer()) || {}; this.desde = x.desde || 0; this.l = x.l || {}; this.raras = x.raras || [];
      this.m = new Map(); this.par = new Map(); this.pasos = new Map(); this.sospecha = new Map(); this.dichas = new Map(); this.sucio = false; this.ult = 0; this.nuevas = [];
    }
    linea(n) { return this.l[n] || (this.l[n] = { v: 0, d: "", p: [], h: {}, c: [], r: 0 }); } /* v: micros distintas vistas · d y p: las de hoy · h: hora → [metros, segundos] · c: cada cuántos minutos pasó · r: rarezas */
    rara(q, n, t, o, clave, cada = 20 * MIN) {
      const k = q + "|" + clave, antes = this.dichas.get(k); if (antes && t - antes.t < cada) { if (o.v > antes.x.v) { Object.assign(antes.x, o); this.sucio = true; } return antes.x; }
      const x = Object.assign({ q, n, t: Math.round(t / MIN) * MIN }, o); this.dichas.set(k, { t, x }); this.raras.push(x); if (this.raras.length > TOPE_RARAS) this.raras.splice(0, this.raras.length - TOPE_RARAS); this.nuevas.push(x); this.linea(n).r++; this.sucio = true; return x;
    }

    /* un dato nuevo de una micro. b: { pat, n, hacia, k, s (metro de su recorrido), m (metros que le faltan al paradero c), c, nom } · largo: cuánto mide su recorrido */
    dato(b, t, largo) {
      if (!this.desde) { this.desde = t; this.sucio = true; } const L = this.linea(b.n), hoy = new Date(t).toDateString(); if (L.d !== hoy) { L.d = hoy; L.p = []; } if (!L.p.includes(b.pat)) { L.p.push(b.pat); L.v++; this.sucio = true; }
      let v = this.m.get(b.pat); const lejosDeLaPunta = b.s > 700 && b.s < largo - 700; this.sospecha.delete(b.pat);
      if (v && v.n !== b.n && t - v.t < 40 * MIN) { if (v.medio && lejosDeLaPunta && t - v.t < 10 * MIN) this.rara("cambio", b.n, t, { v: 1, de: v.n, pat: b.pat, en: b.nom || "" }, b.pat, 60 * MIN); v = null; }
      if (!v || t - v.t > 6 * MIN) { this.m.set(b.pat, { n: b.n, k: b.k, s: b.s, t, medio: lejosDeLaPunta, ancla: { s: b.s, m: b.m, c: b.c, t }, ant: { m: b.m, c: b.c, t }, rap: 0 }); return; }
      /* ¿se movió? Con el mismo paradero la medida es la de red.cl, exacta; con otro, la nuestra, con holgura */
      const a = v.ancla, quieta = a.c === b.c ? Math.abs(a.m - b.m) <= 20 : Math.abs(a.s - b.s) <= 130;
      if (!quieta) v.ancla = { s: b.s, m: b.m, c: b.c, t }; else { if (a.c !== b.c && b.m < a.m) Object.assign(a, { m: b.m, c: b.c }); if (lejosDeLaPunta && t - a.t >= 5 * MIN) this.rara("detenida", b.n, t, { v: Math.round((t - a.t) / MIN), pat: b.pat, en: b.nom || "" }, b.pat + "|" + Math.round(a.t / MIN), 90 * MIN); }
      /* velocidad: solo entre dos datos distintos del mismo paradero */
      const u = v.ant; if (u.c !== b.c || t - u.t > 4 * MIN) v.ant = { m: b.m, c: b.c, t };
      else if (Math.abs(u.m - b.m) > 2 && t - u.t >= 55000) { /* el GPS llega cada 30 s: con menos tiempo, la cuenta miente */
        const d = u.m - b.m, s = (t - u.t) / 1000, kmh = d / s * 3.6; if (d > 0 && kmh < 130) { const h = L.h[new Date(t).getHours()] || (L.h[new Date(t).getHours()] = [0, 0]); h[0] += Math.round(d); h[1] += Math.round(s); this.sucio = true; }
        if (kmh > 85 && kmh < 130) { if (++v.rap >= 2) this.rara("rapida", b.n, t, { v: Math.round(kmh), pat: b.pat, en: b.nom || "" }, b.pat, 30 * MIN); } else v.rap = 0; v.ant = { m: b.m, c: b.c, t };
      }
      /* ¿viene otra pegada? Los datos de las dos no son del mismo segundo: a la otra se la adelanta lo que anduvo esta en ese rato */
      if (lejosDeLaPunta) this.m.forEach((o, pat) => { if (pat === b.pat || o.k !== b.k || !o.medio || Math.abs(t - o.t) > 45000 || t - o.ancla.t > 4 * MIN || t - v.ancla.t > 4 * MIN) return; const ritmo = t > v.t ? Math.max(0, Math.min(20, (b.s - v.s) / (t - v.t) * 1000)) : 0, d = Math.abs(o.s + ritmo * (t - o.t) / 1000 - b.s); if (d < 150) this.rara("pegadas", b.n, t, { v: 2, a: Math.max(10, Math.round(d / 10) * 10), pat: [pat, b.pat].sort().join(" y "), en: b.nom || "" }, [pat, b.pat].sort().join()); });
      v.s = b.s; v.t = t; v.medio = lejosDeLaPunta;
    }

    /* lo que dijo un paradero. nom: su nombre · servicios: [{ n, micros: [{ pat, m }] }] */
    paradero(c, nom, servicios, t) {
      const antes = this.par.get(c), ahora = new Map(); servicios.forEach(s => { const l = ahora.get(s.n) || []; s.micros.forEach(x => l.push({ pat: x.pat, m: x.m })); ahora.set(s.n, l); }); this.par.set(c, { t, l: ahora });
      const todas = new Set(); ahora.forEach(l => l.forEach(x => { todas.add(x.pat); this.sospecha.delete(x.pat); })); if (!antes || t - antes.t > 75000) return;
      antes.l.forEach((l, n) => { const ya = ahora.get(n); if (!ya) return; /* el recorrido entero no salió: no dice nada de una micro */ const dt = (t - antes.t) / 1000; l.forEach(x => {
        if (todas.has(x.pat)) return; if (x.m < 250 + 9 * dt) { this.paso(c, n, x.pat, t); return; } /* alcanzó a pasar */
        const tapada = ya.length >= 2 && ya.every(y => y.m < x.m); /* red.cl muestra solo dos: si hay dos más cerca, sigue viniendo */ if (!tapada && x.m > 500 + 17 * dt && x.m < 4500) this.sospecha.set(x.pat, { t, c, nom, n, m: x.m });
      }); });
    }
    paso(c, n, pat, t) { const k = c + "|" + n, u = this.pasos.get(k); if (u && u.pat === pat) return; if (u && t - u.t > 20000 && t - u.t < 90 * MIN && u.mira) { const l = this.linea(n).c; l.push(Math.round((t - u.t) / 6000) / 10); if (l.length > 60) l.shift(); this.sucio = true; } this.pasos.set(k, { t, pat, mira: true }); }
    /* de vez en cuando: las que se esfumaron de verdad son las que nadie más volvió a ver en tres minutos */
    revisar(t) {
      this.sospecha.forEach((x, pat) => { if (t - x.t < 3 * MIN) return; this.sospecha.delete(pat); const v = this.m.get(pat); if (v && v.t > x.t + 20000) return; const p = this.par.get(x.c); if (!p || t - p.t > 90000) return; /* dejamos de mirar ese paradero: no se sabe */ this.rara("fantasma", x.n, x.t, { v: Math.round(x.m / 10) * 10, pat, en: x.nom || "" }, pat, 60 * MIN); });
      this.pasos.forEach((u, k) => { const p = this.par.get(k.split("|")[0]); if (!p || t - p.t > 90000) u.mira = false; }); /* si dejamos de mirar, el próximo intervalo no vale */
      this.m.forEach((v, k) => { if (t - v.t > 45 * MIN) this.m.delete(k); }); this.dichas.forEach((d, k) => { if (t - d.t > 120 * MIN) this.dichas.delete(k); }); if (this.sucio && t - this.ult > 30000) this.guardar(t);
    }
    /* lo que la regla de un recorrido aprendió: entre dos paraderos, red.cl mide otra cosa que el recorrido oficial */
    desvio(n, c0, c1, oficial, real, veces, nom, t) { const d = real - oficial; if (veces < 3 || Math.abs(d) < 300 || Math.abs(d) < oficial * .2) return; this.rara("desvio", n, t, { v: Math.round(Math.abs(d) / 10) * 10, mas: d > 0, de: c0, a: c1, en: nom || "" }, n + c0 + c1, 24 * 60 * MIN); }

    guardar(t) { this.ult = t || Date.now(); this.sucio = false; if (this.g) this.g.escribir({ desde: this.desde, l: this.l, raras: this.raras }); }
    borrar() { this.desde = 0; this.l = {}; this.raras = []; this.nuevas = []; this.m.clear(); this.par.clear(); this.pasos.clear(); this.sospecha.clear(); this.dichas.clear(); this.guardar(); }
  }

  /* ---------- juntar cuadernos (el tuyo, los de tu servidor, un aporte que te mandaron) ---------- */
  const NUM = x => (typeof x === "number" && isFinite(x) ? x : 0), TXT = (x, n = 60) => String(x == null ? "" : x).slice(0, n), QUE = ["detenida", "fantasma", "pegadas", "rapida", "cambio", "desvio"];
  /* viene de afuera: se copia campo por campo, y lo que no calza se bota */
  function limpio(x) {
    const o = { desde: NUM(x && x.desde), l: {}, raras: [] }; Object.entries((x && x.l) || {}).slice(0, 800).forEach(([n, y]) => { if (!/^[A-Za-z0-9]{1,8}$/.test(n) || !y) return; const h = {}; Object.entries(y.h || {}).forEach(([k, z]) => { if (+k >= 0 && +k < 24 && Array.isArray(z)) h[+k] = [Math.max(0, NUM(z[0])), Math.max(0, NUM(z[1]))]; }); o.l[n] = { v: Math.max(0, NUM(y.v)), d: "", p: [], h, c: (Array.isArray(y.c) ? y.c : []).map(NUM).filter(z => z > 0 && z < 120).slice(-60), r: Math.max(0, NUM(y.r)) }; });
    ((x && x.raras) || []).slice(-2000).forEach(r => { if (!r || !QUE.includes(r.q) || !/^[A-Za-z0-9]{1,8}$/.test(r.n) || !NUM(r.t)) return; const z = { q: r.q, n: r.n, t: r.t, v: NUM(r.v), en: TXT(r.en) }; if (r.pat) z.pat = TXT(r.pat, 24).replace(/[^A-Za-z0-9 -]/g, ""); if (r.de) z.de = TXT(r.de, 10); if (r.a) z.a = typeof r.a === "number" ? r.a : TXT(r.a, 10); if (r.mas) z.mas = true; o.raras.push(z); }); return o;
  }
  function juntar(a, b) {
    const o = limpio(a), y = limpio(b); o.desde = Math.min(o.desde || Infinity, y.desde || Infinity); if (o.desde === Infinity) o.desde = 0; Object.entries(y.l).forEach(([n, x]) => { const z = o.l[n]; if (!z) { o.l[n] = x; return; } z.v += x.v; z.r += x.r; z.c = z.c.concat(x.c).slice(-60); Object.entries(x.h).forEach(([h, q]) => { const w = z.h[h] || (z.h[h] = [0, 0]); w[0] += q[0]; w[1] += q[1]; }); });
    const ya = new Set(o.raras.map(r => r.q + r.n + r.t + (r.pat || ""))); y.raras.forEach(r => { const k = r.q + r.n + r.t + (r.pat || ""); if (!ya.has(k)) { ya.add(k); o.raras.push(r); } }); o.raras.sort((p, q) => p.t - q.t); return o;
  }
  /* el cuadro: cada recorrido con sus números */
  function cuadro(x) { return Object.entries(x.l).map(([n, y]) => { let m = 0, s = 0; Object.values(y.h).forEach(h => { m += h[0]; s += h[1]; }); return { n, micros: y.v, raras: y.r, kmh: s > 240 ? Math.round(m / s * 3.6) : 0, cada: y.c.length > 2 ? Math.round(alMedio(y.c)) : 0, h: y.h }; }).sort((a, b) => b.raras - a.raras || b.micros - a.micros); }
  const metros = m => (m < 1000 ? m + " metros" : (m / 1000).toFixed(1).replace(".", ",").replace(",0", "") + " km"), donde = r => (r.en ? " cerca de " + r.en : "");
  /* en una frase, como se lo contarías a alguien */
  function frase(r) {
    return { detenida: () => `Una ${r.n} se quedó ${r.v} minutos sin moverse${donde(r)}`, fantasma: () => `Una ${r.n} venía a ${metros(r.v)}${r.en ? " de " + r.en : ""} y desapareció`, pegadas: () => `Dos ${r.n} venían pegadas${typeof r.a === "number" ? ", a " + r.a + " metros" : ""}${donde(r)}`, rapida: () => `Una ${r.n} iba a ${r.v} km/h${donde(r)}`, cambio: () => `Una ${r.de || "micro"} se cambió a ${r.n} a mitad de camino${donde(r)}`, desvio: () => `La ${r.n} anda ${metros(r.v)} ${r.mas ? "más" : "menos"} que su recorrido oficial${donde(r)}` }[r.q]();
  }
  raiz.Observatorio = { Cuaderno, juntar, limpio, cuadro, frase, QUE };
})(typeof window === "undefined" ? globalThis : window);
