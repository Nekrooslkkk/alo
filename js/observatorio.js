/* ALÓ! · observatorio.js — la ventana del Observatorio de micros (0.9.13.1). La idea es de Vicente: medir los movimientos raros, y que ayude quien quiera.
   Es voluntario: sin tu sí, no se anota nada. El cuaderno (js/mapa/observatorio.js) mira lo mismo que ya mira el mapa. Si tienes servidor, tu cuaderno se junta ahí con los
   de los demás bajo un número al azar: el servidor no guarda de quién es (servidor/observatorio.go). A otra persona se le manda como un archivo, por cualquier chat. */
"use strict";
const Cuadernos = (() => {
  const TIPOS = { detenida: ["Detenidas", "g-pausa"], fantasma: ["Fantasmas", "g-silencio"], pegadas: ["Pegadas", "g-playlist"], rapida: ["Rápidas", "g-zumbido"], cambio: ["Se cambiaron", "g-aleatorio"], desvio: ["Desvíos", "g-flecha"] };
  let C = null, de = "mio", deTodos = null, ver = "raras", solo = "", abierta = "", mandado = 0;
  const si = () => Almacen.leer("obs.si", false) === true, guardado = { leer: () => Almacen.leer("obs", null), escribir: x => { Almacen.escribir("obs", x); mandar(); } };
  const cargar = () => (window.Observatorio ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement("script"); s.src = "js/mapa/observatorio.js?v=" + VERSION; s.onload = ok; s.onerror = () => { s.remove(); no(new Error("No se pudo abrir.")); }; document.head.appendChild(s); }));
  const cuaderno = () => (si() && window.Observatorio ? C || (C = new Observatorio.Cuaderno(guardado)) : null);
  const mio = () => Observatorio.limpio(C ? { desde: C.desde, l: C.l, raras: C.raras } : guardado.leer() || {});
  /* cada diez minutos, a tu servidor. El número es al azar y no se junta con tu cuenta */
  function mandar(ya) {
    if (!si() || !Matrix.sesion() || !window.Observatorio || (!ya && Date.now() - mandado < 600000)) return; mandado = Date.now();
    return Matrix.alo("PUT", "/_alo/observatorio/" + miId(), mio()).catch(() => { /* servidor de antes, o sin conexión: queda aquí y se intenta después */ });
  }
  const miId = () => { let id = Almacen.leer("obs.id", ""); if (!/^[0-9a-f]{24}$/.test(id)) { id = [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, "0")).join(""); Almacen.escribir("obs.id", id); } return id; };
  /* los de los demás: los de tu servidor y los que te mandaron. Cada uno con su número: si llega dos veces, cuenta una */
  const otros = () => Almacen.leer("obs.otros", {});
  async function traerTodos() {
    const l = new Map(Object.entries(otros())); if (Matrix.sesion()) try { const r = await Matrix.alo("GET", "/_alo/observatorio"); (r.cuadernos || []).forEach(c => { if (/^[0-9a-f]{24}$/.test(c.id)) l.set(c.id, c.c); }); } catch (e) { if (!l.size) throw e; }
    l.delete(miId()); let x = mio(); l.forEach(c => { x = Observatorio.juntar(x, c); }); deTodos = { x, n: l.size + 1, l };
  }
  /* lo que se le manda a alguien: { alo: "observatorio", cuadernos: [{ id, c }] } */
  const paraMandar = () => ({ alo: "observatorio", cuadernos: [{ id: miId(), c: mio() }].concat(de === "todos" && deTodos ? [...deTodos.l].map(([id, c]) => ({ id, c: Observatorio.limpio(c) })) : []) });
  function sumar(j) {
    const l = j && j.alo === "observatorio" && Array.isArray(j.cuadernos) ? j.cuadernos.slice(0, 60) : [], o = otros(); let n = 0, r = 0;
    l.forEach(q => { if (!q || !/^[0-9a-f]{24}$/.test(q.id) || q.id === miId()) return; const c = Observatorio.limpio(q.c); if (!Object.keys(c.l).length) return; o[q.id] = c; n++; r += c.raras.length; if (Matrix.sesion()) Matrix.alo("PUT", "/_alo/observatorio/" + q.id, c).catch(() => {}); });
    if (!n) return null; const k = Object.keys(o); k.slice(0, Math.max(0, k.length - 25)).forEach(x => delete o[x]); Almacen.escribir("obs.otros", o); return { n, r };
  }

  /* ---------- la ventana ---------- */
  function abrir() { Ventanas.abrir({ id: "observatorio", titulo: "Observatorio de micros", icono: glifo("g-lugar", ""), ancho: 640, alto: 660, contenido: c => { c.innerHTML = '<div class="v-scroll ob"></div>'; const q = $(".ob", c); cargar().then(() => pintar(q), e => { q.innerHTML = `<p class="nota">${esc(e.message)}</p>`; }); } }); }
  const cuando = t => { const d = new Date(t), h = new Date(); return (d.toDateString() === h.toDateString() ? "hoy" : d.toLocaleDateString("es-CL", { day: "numeric", month: "short" })) + ", " + d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); };
  const limpioNom = t => String(t || "").replace(/^P[A-Z]\d+\s*[-–/]\s*/i, "").replace(/\s*\/\s*/g, " con ").replace(/\(M\)\s*/gi, "Metro ").trim();
  const bonita = r => Observatorio.frase(Object.assign({}, r, { en: limpioNom(r.en) }));
  function pintar(c) {
    if (!si()) {
      const hay = Object.keys(mio().l).length; c.innerHTML = `<div class="ob-hola"><svg viewBox="0 0 220 84" aria-hidden="true"><path class="via" d="M6 62H214"/>${[[18, "a"], [96, "b"], [128, "b"], [186, "f"]].map(([x, k]) => `<g class="ob-bus ${k}" transform="translate(${x} 36)"><rect width="26" height="20" rx="4"/><path d="M3 5h20v7H3z"/><circle cx="7" cy="21" r="3"/><circle cx="19" cy="21" r="3"/></g>`).join("")}</svg>
        <h2>¿Qué hacen las micros cuando nadie mira?</h2><p>Mientras usas el mapa, Aló! puede anotar lo raro: las que se quedan paradas, las que vienen pegadas, las que desaparecen y las que se salen de su recorrido. Y a qué velocidad andan de verdad.</p>
        <button type="button" class="btn-aero" data-o="si">Empezar a anotar</button><p class="nota">Se anota la micro, la hora y el paradero. <b>Nunca tu nombre ni dónde estás.</b> Los paraderos que miraste sí pueden dar una idea de tu barrio: por eso es opcional. Se junta en tu servidor de Aló!, y se apaga cuando quieras.</p>${hay ? '<button type="button" class="rt-link" data-o="mirar">Ver lo que ya anotaste</button>' : ""}</div>`;
      c.onclick = e => { const b = e.target.closest("[data-o]"); if (!b) return; if (b.dataset.o === "si") { Almacen.escribir("obs.si", true); cuaderno(); } cuadro(c); }; return;
    }
    cuadro(c);
  }
  const datos = () => (de === "todos" && deTodos ? deTodos.x : mio());
  function cuadro(c) {
    const x = datos(), t = Observatorio.cuadro(x), top = c.scrollTop, micros = t.reduce((a, y) => a + y.micros, 0), porTipo = {}; x.raras.forEach(r => { porTipo[r.q] = (porTipo[r.q] || 0) + 1; }); if (solo && !porTipo[solo]) solo = "";
    const dato = (n, q) => `<div><b>${n}</b><small>${q}</small></div>`, m = t.reduce((a, y) => { Object.values(y.h).forEach(h => { a[0] += h[0]; a[1] += h[1]; }); return a; }, [0, 0]);
    c.innerHTML = `<div class="ob-datos">${dato(micros.toLocaleString("es-CL"), micros === 1 ? "micro vista" : "micros vistas")}${dato(x.raras.length.toLocaleString("es-CL"), x.raras.length === 1 ? "cosa rara" : "cosas raras")}${dato(m[1] > 600 ? Math.round(m[0] / m[1] * 3.6) + " km/h" : "—", "velocidad promedio")}${dato(x.desde ? new Date(x.desde).toLocaleDateString("es-CL", { day: "numeric", month: "short" }) : "—", "desde")}</div>
      <div class="ob-barra"><span role="group" aria-label="Qué ver">${[["raras", "Lo raro"], ["lineas", "Por recorrido"]].map(([k, n]) => `<button type="button" class="btn" data-ver="${k}" aria-pressed="${ver === k}">${n}</button>`).join("")}</span>${Matrix.sesion() || Object.keys(otros()).length ? `<span role="group" aria-label="De quién">${[["mio", "Este equipo"], ["todos", "Todos" + (deTodos ? " (" + deTodos.n + ")" : "")]].map(([k, n]) => `<button type="button" class="btn" data-de="${k}" aria-pressed="${de === k}">${n}</button>`).join("")}</span>` : ""}</div>
      ${ver === "raras" ? raras(x, porTipo) : lineas(t)}
      <h2 class="sec">Tu aporte</h2><div class="ob-acc"><button type="button" class="btn" data-o="csv">Guardar como tabla</button><button type="button" class="btn" data-o="mandar">Mandárselo a alguien</button><label class="btn" role="button" tabindex="0">Sumar uno que te mandaron<input type="file" accept=".json,application/json" hidden></label></div>
      <label class="opcion"><input type="checkbox" data-o="prende"${si() ? " checked" : ""}><span>Anotar mientras miro el mapa<small>Apagado, no se anota nada. Lo de antes se queda hasta que lo borres.</small></span></label><button type="button" class="btn peligro" data-o="borrar">Borrar lo anotado en este equipo</button>
      <p class="nota">Los datos son de red.cl y de los GPS de las micros. Una «fantasma» también puede ser un GPS que se apagó, y una «detenida», una micro en pana. Sirven para preguntar, no para acusar.</p>`;
    c.scrollTop = top; conectar(c, x, t);
  }
  function raras(x, porTipo) {
    const l = x.raras.filter(r => !solo || r.q === solo).slice(-120).reverse(); if (!x.raras.length) return '<div class="vacio-lista">Todavía nada raro. Deja el mapa abierto un rato con las micros en vivo y vuelve a mirar.</div>';
    return `<div class="ob-tipos">${Object.entries(TIPOS).filter(([k]) => porTipo[k]).map(([k, [n, g]]) => `<button type="button" class="btn" data-solo="${k}" aria-pressed="${solo === k}">${glifo(g, "")} ${n} <b>${porTipo[k]}</b></button>`).join("")}</div><ul class="ob-lista">${l.map(r => `<li>${glifo(TIPOS[r.q][1], "")}<span>${esc(bonita(r))}<small>${cuando(r.t)}${r.pat ? " · " + esc(r.pat) : ""}</small></span></li>`).join("")}</ul>`;
  }
  function lineas(t) {
    if (!t.length) return '<div class="vacio-lista">Todavía no hay micros anotadas.</div>';
    return `<table class="ob-tabla"><thead><tr><th>Recorrido</th><th>Micros</th><th>Velocidad</th><th>Pasa cada</th><th>Raras</th></tr></thead><tbody>${t.slice(0, 200).map(y => `<tr data-linea="${esc(y.n)}" tabindex="0" aria-expanded="${abierta === y.n}"><th scope="row">${esc(y.n)}</th><td>${y.micros}</td><td>${y.kmh ? y.kmh + " km/h" : "—"}</td><td>${y.cada ? y.cada + " min" : "—"}</td><td>${y.raras || "—"}</td></tr>${abierta === y.n ? `<tr class="ob-abierta"><td colspan="5">${horas(y)}</td></tr>` : ""}`).join("")}</tbody></table>`;
  }
  /* velocidad por hora: una sola serie, un solo color. Lo que no se midió queda como hueco, no como cero */
  function horas(y) {
    const v = Array.from({ length: 24 }, (_, h) => { const q = y.h[h]; return q && q[1] > 60 ? q[0] / q[1] * 3.6 : null; }), max = Math.max(30, ...v.map(x => x || 0)), W = 480, H = 96, b = W / 24, alto = n => n / max * (H - 8); if (!v.some(x => x)) return `<p class="nota">Falta mirar la ${esc(y.n)} un rato más para saber a qué velocidad anda.</p>`;
    return `<figure class="ob-graf"><figcaption>A qué velocidad anda la ${esc(y.n)}, por hora (km/h)</figcaption><svg viewBox="-26 -4 ${W + 30} ${H + 24}" role="img" aria-label="${v.map((x, h) => (x ? h + " horas, " + Math.round(x) + " kilómetros por hora" : "")).filter(Boolean).join("; ")}">${[0, 15, 30].filter(n => n <= max).map(n => `<path class="guia" d="M0 ${H - alto(n)}H${W}"/><text x="-6" y="${H - alto(n) + 3.500}" text-anchor="end">${n}</text>`).join("")}${v.map((x, h) => { const a = x ? Math.max(3, alto(x)) : 0, i = h * b + 2, w = b - 4, r = Math.min(4, a); return `<g class="hora" data-h="${h}" data-v="${x ? Math.round(x) : ""}">${x ? `<path class="barra" d="M${i} ${H}V${H - a + r}Q${i} ${H - a} ${i + r} ${H - a}H${i + w - r}Q${i + w} ${H - a} ${i + w} ${H - a + r}V${H}Z"/>` : `<path class="sin" d="M${i + 3} ${H - 1}H${i + w - 3}"/>`}<rect x="${h * b}" y="-4" width="${b}" height="${H + 4}" fill="transparent"/>${h % 4 === 0 ? `<text x="${h * b + b / 2}" y="${H + 14}" text-anchor="middle">${h}:00</text>` : ""}</g>`; }).join("")}</svg><output class="ob-pista" aria-live="polite">&nbsp;</output></figure>`;
  }
  function conectar(c, x, t) {
    const repinta = () => { if (c.isConnected) cuadro(c); };
    c.onclick = async e => {
      const b = e.target.closest("button,[data-linea]"); if (!b) return; const d = b.dataset;
      if (d.ver) { ver = d.ver; return repinta(); } if (d.solo) { solo = solo === d.solo ? "" : d.solo; return repinta(); } if (d.linea) { abierta = abierta === d.linea ? "" : d.linea; return repinta(); }
      if (d.de) { de = d.de; if (de === "todos") { try { await mandar(true); await traerTodos(); } catch (er) { de = "mio"; App.toast({ titulo: "Observatorio", texto: "Tu servidor todavía no junta los cuadernos. Se actualiza solo: prueba más tarde." }); } } return repinta(); }
      if (d.o === "csv") return tabla(x, t);
      if (d.o === "mandar") return window.aloMandarArchivo(new File([JSON.stringify(paraMandar())], "observatorio-micros-" + new Date().toISOString().slice(0, 10) + ".json", { type: "application/json" }));
      if (d.o === "borrar") { if (b.dataset.seguro) { if (C) C.borrar(); else Almacen.escribir("obs", null); const id = Almacen.leer("obs.id", ""); if (id && Matrix.sesion()) Matrix.alo("DELETE", "/_alo/observatorio/" + id).catch(() => {}); deTodos = null; de = "mio"; return repinta(); } b.dataset.seguro = "1"; b.textContent = "¿Seguro? Toca otra vez para borrar"; }
    };
    c.onkeydown = e => { const f = e.target.closest("[data-linea]"); if (f && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); f.click(); const y = $(`[data-linea="${CSS.escape(f.dataset.linea)}"]`, c); if (y) y.focus(); } const l = e.target.closest("label[role=button]"); if (l && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); $("input", l).click(); } };
    const dice = e => { const g = e.target.closest(".hora"), o = $(".ob-pista", c); if (!o) return; $$(".hora.act", c).forEach(z => z.classList.remove("act")); if (!g) { o.innerHTML = "&nbsp;"; return; } g.classList.add("act"); o.textContent = `${g.dataset.h}:00 a ${(+g.dataset.h + 1) % 24}:00 · ` + (g.dataset.v ? g.dataset.v + " km/h" : "sin medir todavía"); }; c.onpointermove = dice; c.onpointerdown = dice;
    c.onchange = async e => {
      if (e.target.dataset.o === "prende") { Almacen.escribir("obs.si", e.target.checked); if (!e.target.checked && C) { C.guardar(); C = null; } else cuaderno(); return; }
      if (e.target.type === "file" && e.target.files[0]) { try { if (e.target.files[0].size > 8 << 20) throw 0; const q = sumar(JSON.parse(await e.target.files[0].text())); if (!q) throw 0; await traerTodos(); de = "todos"; App.toast({ titulo: "Sumado", texto: q.r + (q.r === 1 ? " cosa rara" : " cosas raras") + " de " + (q.n === 1 ? "otro cuaderno" : q.n + " cuadernos") + "." }); } catch (er) { App.toast({ titulo: "Ese archivo no es un cuaderno", texto: "Tiene que ser el que se manda desde el Observatorio." }); } repinta(); }
    };
  }
  /* para Excel en español: punto y coma, coma decimal y las tildes bien */
  function tabla(x, t) {
    const q = s => '"' + String(s == null ? "" : s).replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"', f = [["fecha", "hora", "recorrido", "qué", "número", "cerca de", "patente", "en palabras"], ...x.raras.map(r => { const d = new Date(r.t); return [d.toLocaleDateString("es-CL"), d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), r.n, r.q, r.v, limpioNom(r.en), r.pat || "", bonita(r)]; }), [], ["recorrido", "micros vistas", "km/h", "pasa cada (min)", "cosas raras", ...Array.from({ length: 24 }, (_, h) => "km/h a las " + h)], ...t.map(y => [y.n, y.micros, y.kmh || "", y.cada || "", y.raras, ...Array.from({ length: 24 }, (_, h) => (y.h[h] && y.h[h][1] > 60 ? (y.h[h][0] / y.h[h][1] * 3.6).toFixed(1).replace(".", ",") : ""))])];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + f.map(l => l.map(q).join(";")).join("\r\n")], { type: "text/csv" })); a.download = "observatorio-micros.csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  }
  if (si()) setTimeout(() => cargar().catch(() => {}), 9000);
  return { abrir, si, cuaderno, _mio: mio, _sumar: sumar, _paraMandar: paraMandar };
})();
