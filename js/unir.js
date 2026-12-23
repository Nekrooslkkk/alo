/* ALÓ! · unir.js — la misma persona en varias apps es UNA conversación (0.9.6, pedido de Vicente).
   Tú decides quién es quién: Aló! solo sugiere (mismo nombre en otra app) y nunca une nada solo. Unidos: una fila en la lista, los mensajes de todas sus
   apps en orden (cada uno con el dibujo de la suya), y «Se envía por» cambia por cuál sale. Los chats de verdad no se tocan: separar es un clic.
   Se guarda en tu cuenta (dato cl.alo.uniones), así que vale en el PC y en el celu; sin servidor, en este equipo. */
"use strict";
const Unir = (() => {
  let l = (Almacen.leer("uniones", []) || []).filter(Array.isArray);
  const S = () => App._S, ch = id => S().chats[id], nom = id => (S().contactos[(ch(id) || {}).contacto] || {}).nombre || "Chat", redDe = id => (REDES[(ch(id) || {}).red] || REDES.otro).nombre;
  const de = id => l.find(u => u.includes(id)) || null;
  /* los que existen ahora (puede que una app no esté conectada en este momento) */
  const vivos = id => { const u = de(id); return u ? u.filter(x => ch(x)) : [id]; };
  const misma = (a, b) => a === b || !!(a && b && de(a) && de(a).includes(b));
  /* la fila que se queda en la lista, representando a todos */
  const cabeza = id => vivos(id)[0] || id;
  const escondido = id => vivos(id).length > 1 && cabeza(id) !== id;
  const ultimoDe = id => vivos(id).map(x => { const m = ch(x).mensajes; return [x, m[m.length - 1]]; }).filter(x => x[1]).sort((a, b) => b[1].t - a[1].t)[0] || null;
  const sinLeer = id => vivos(id).reduce((n, x) => n + (ch(x).noLeidos || 0), 0);
  /* por dónde seguir la conversación: por donde te habló (o le hablaste) recién */
  const cual = id => { const u = ultimoDe(id); return u ? u[0] : id; };
  /* los mensajes de todos, en orden: [mensaje, chat] */
  function mensajes(id) { const v = vivos(id); return v.length < 2 ? null : v.flatMap(x => ch(x).mensajes.map(m => [m, ch(x)])).sort((a, b) => a[0].t - b[0].t); }

  function guardar() {
    Almacen.escribir("uniones", l); const s = Matrix.sesion();
    if (s) Matrix.alo("PUT", "/_matrix/client/v3/user/" + encodeURIComponent(s.usuario) + "/account_data/cl.alo.uniones", { l: l.map(u => u.filter(x => /^mx:!/.test(x))).filter(u => u.length > 1) }).catch(e => App.anotarError("guardar contactos unidos: " + e.message));
  }
  /* llegó de tu cuenta (lo cambiaste en otro equipo) */
  function deCuenta(c) { const n = Array.isArray(c && c.l) ? c.l.filter(u => Array.isArray(u) && u.length > 1 && u.every(x => typeof x === "string")).slice(0, 500) : null; const mias = l.map(u => u.filter(x => /^mx:!/.test(x))).filter(u => u.length > 1); if (!n || JSON.stringify(n) === JSON.stringify(mias)) return; l = n.concat(l.filter(u => u.filter(x => /^mx:!/.test(x)).length < 2)); Almacen.escribir("uniones", l); App.tanda([]); App.pintarLista(); }
  function unir(a, b, callado) {
    if (!ch(a) || !ch(b) || misma(a, b)) return; const u = [...new Set((de(a) || [a]).concat(de(b) || [b]))];
    l = l.filter(x => !x.includes(a) && !x.includes(b)); l.push(u); guardar(); if (callado) return App.pintarLista();
    App.toast({ titulo: "Unidos", texto: nom(a) + ": " + [...new Set(u.filter(ch).map(redDe))].join(" y ") + " en una sola conversación.", dura: 5000 }); App.abrirChat(cual(a)); App.pintarLista();
  }
  function separar(id) { const u = de(id); if (!u) return; l = l.filter(x => x !== u); const q = u.filter(x => x !== id); if (q.length > 1) l.push(q); guardar(); App.abrirChat(id); App.pintarLista(); App.toast({ mini: true, titulo: "Separado", texto: nom(id) + " de " + redDe(id) + " volvió a ser un chat aparte.", dura: 3500 }); }

  /* ---------- ¿quién se parece a quién? el mismo nombre en otra app, o casi ---------- */
  const llano = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zñ0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  function parecido(a, b) {
    const x = llano(a), y = llano(b); if (!x || !y) return 0; if (x === y) return 3; const p = x.split(" "), q = y.split(" "), n = p.filter(w => w.length > 2 && q.includes(w)).length;
    if (n >= 2) return 2; const j = x.replace(/ /g, ""), k = y.replace(/ /g, ""); if (Math.min(j.length, k.length) >= 6 && (j.includes(k) || k.includes(j))) return 1.5; return n && (p.length === 1 || q.length === 1) ? 1 : 0;
  }
  /* con tu cuenta puesta, solo gente de verdad: los de la muestra no se mezclan */
  const personas = () => Object.values(S().chats).filter(c => (!Matrix.sesion() || c.con !== "demo") && !c.oculto && !c.solicitud && !c.bloqueado && (S().contactos[c.contacto] || {}).grupo !== true && !(c.red === "mail" && c.carpeta && c.carpeta !== "entrada"));
  const candidatos = id => personas().filter(c => !misma(c.id, id)).map(c => [c, parecido(nom(c.id), nom(id)) - (c.red === ch(id).red ? 1.2 : 0)]).sort((a, b) => b[1] - a[1]);
  function sugerencias() {
    const no = new Set(Almacen.leer("unirNo", [])), p = personas(), r = [], ya = new Set();
    for (let i = 0; i < p.length && r.length < 60; i++) for (let j = i + 1; j < p.length; j++) { const a = p[i], b = p[j]; if (a.red === b.red || misma(a.id, b.id) || ya.has(a.id + b.id) || no.has(a.id + b.id)) continue; const s = parecido(nom(a.id), nom(b.id)); if (s >= 2) { r.push([a, b, s]); ya.add(a.id + b.id); } }
    return r.sort((x, y) => y[2] - x[2]);
  }

  /* ---------- las ventanas ---------- */
  const cara = id => avatarHtml(S().contactos[ch(id).contacto] || {}, 38, { punto: false, titulo: false }), fila = (id, extra = "", at = "data-c") => `<button type="button" class="rt-fila el-fila un-fila" ${at}="${esc(id)}">${cara(id)}<span><b>${esc(nom(id))}</b><small>${icoRed(ch(id).red, false)} ${esc(redDe(id))}</small></span>${extra}</button>`;
  function elegir(id) {
    Ventanas.cerrar("unir"); if (!ch(id)) return;
    Ventanas.abrir({ id: "unir", titulo: "Unir a " + nom(id), icono: glifo("g-cuentas", ""), ancho: 440, alto: 540, clase: "v-elegir", contenido: c => {
      const t = candidatos(id); c.innerHTML = `<p class="nota un-nota">¿Cuál otro chat es <b>${esc(nom(id))}</b>? Quedan como una sola conversación. A la otra persona no le cambia nada.</p><input type="search" class="el-buscar" placeholder="Buscar por nombre" aria-label="Buscar" autocomplete="off"><div class="el-lista"></div>`;
      const inp = $("input", c), caja = $(".el-lista", c), pintar = () => { const q = llano(inp.value), v = t.filter(([x]) => !q || llano(nom(x.id)).includes(q)).slice(0, 60); caja.innerHTML = v.map(([x, s]) => fila(x.id, s >= 1.5 ? '<em class="un-si">se parece</em>' : "")).join("") || '<p class="nota un-nota">No hay ningún chat así.</p>'; };
      inp.oninput = pintar; pintar(); if (!esMovil()) inp.focus(); caja.onclick = e => { const b = e.target.closest("[data-c]"); if (!b) return; Ventanas.cerrar("unir"); unir(id, b.dataset.c); };
    } });
  }
  function ordenar() {
    Ventanas.abrir({ id: "ordenar-contactos", titulo: "Ordenar tus contactos", icono: glifo("g-cuentas", ""), ancho: 520, alto: 600, clase: "v-elegir", contenido: c => {
      const pintar = () => {
        const s = sugerencias(), u = l.filter(x => x.filter(ch).length > 1);
        c.innerHTML = `<div class="v-scroll un-orden"><h2 class="sec">¿Son la misma persona?</h2>${s.length ? s.slice(0, 30).map(([a, b]) => `<div class="un-par"><div>${fila(a.id)}${fila(b.id)}</div><div class="un-bts"><button type="button" class="btn-aero" data-si="${esc(a.id)}|${esc(b.id)}">Unir</button><button type="button" class="btn" data-no="${esc(a.id + b.id)}">No</button></div></div>`).join("") : '<p class="nota">No encontré nombres iguales en dos apps. Para unir a alguien a mano: abre su chat y toca «Se envía por».</p>'}
          ${u.length ? `<h2 class="sec">Ya unidos</h2>${u.map(x => `<div class="un-par"><div>${x.filter(ch).map(y => fila(y, "", "data-abre-c")).join("")}</div><div class="un-bts"><button type="button" class="btn" data-sep="${esc(x.filter(ch).pop())}">Separar</button></div></div>`).join("")}` : ""}</div>`;
      };
      pintar(); c.onclick = e => { const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
        if (d.si) { const [x, y] = d.si.split("|"); unir(x, y); Ventanas.enfocar("ordenar-contactos"); pintar(); } else if (d.no) { Almacen.escribir("unirNo", [...Almacen.leer("unirNo", []), d.no].slice(-500)); pintar(); } else if (d.sep) { separar(d.sep); Ventanas.enfocar("ordenar-contactos"); pintar(); } else if (d.abreC || d.c) App.abrirChat(cual(d.abreC || d.c)); };
    } });
  }
  /* tocaste «Se envía por WhatsApp ▾» */
  /* mandar lo mismo por todas sus apps a la vez (se elige por persona, y se ve en «Se envía por») */
  const aTodas = id => vivos(id).length > 1 && !!Almacen.leer("unidosAtodas", {})[cabeza(id)];
  function menu(id, b, alCambiar, alMarcar) {
    const v = vivos(id), doc = docDe(b), m = nodo(`<div class="menu un-menu" role="menu">${v.map(x => `<button type="button" role="menuitemradio" aria-checked="${x === id}" data-ir="${esc(x)}">${icoRed(ch(x).red, false)} ${esc(redDe(x))}${v.filter(y => ch(y).red === ch(x).red).length > 1 ? " · " + esc(nom(x)) : ""}${x === id ? " ✓" : ""}</button>`).join("")}${v.length > 1 ? `<button type="button" role="menuitemcheckbox" aria-checked="${aTodas(id)}" data-u="todas">📣 Mandar por todas a la vez${aTodas(id) ? " ✓" : ""}</button>` : ""}<hr><button type="button" role="menuitem" data-u="unir">🔗 ${v.length > 1 ? "Unir con otro más…" : "También está en otra app…"}</button>${v.length > 1 ? `<button type="button" role="menuitem" data-u="separar">✂️ Separar el de ${esc(redDe(id))}</button>` : ""}</div>`);
    $$(".menu", doc.body).forEach(x => x.remove()); doc.body.appendChild(m); const r = b.getBoundingClientRect(), w = vistaDe(b); m.style.left = Math.max(6, Math.min(r.left, w.innerWidth - m.offsetWidth - 6)) + "px"; m.style.top = Math.max(6, r.top - m.offsetHeight - 5) + "px";
    const quitar = () => { m.remove(); doc.removeEventListener("pointerdown", fuera, true); }, fuera = e => { if (!m.contains(e.target) && !b.contains(e.target)) quitar(); }; setTimeout(() => doc.addEventListener("pointerdown", fuera, true), 0);
    m.onclick = e => { const x = e.target.closest("button"); if (!x) return; quitar(); if (x.dataset.ir) { if (x.dataset.ir !== id) alCambiar(x.dataset.ir); } else if (x.dataset.u === "unir") elegir(id); else if (x.dataset.u === "todas") { const g = Almacen.leer("unidosAtodas", {}), k = cabeza(id); if (g[k]) delete g[k]; else g[k] = 1; Almacen.escribir("unidosAtodas", g); if (alMarcar) alMarcar(); App.toast({ mini: true, titulo: g[k] ? "Por todas a la vez" : "Por una sola", texto: g[k] ? "Lo que escribas le llega por " + [...new Set(v.map(redDe))].join(" y ") + "." : "Vuelve a salir solo por " + redDe(id) + ".", dura: 4000 }); } else separar(id); };
  }
  return { aTodas, de, vivos, misma, cabeza, escondido, ultimoDe, sinLeer, cual, mensajes, unir, separar, elegir, ordenar, menu, deCuenta, parecido, sugerencias };
})();
