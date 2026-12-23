/* ALÓ! · afuera.js — las ventanas de Aló! salen de la app y son ventanas de verdad de Windows (0.9.2): se mueven por todo el PC, se achican y se
   minimizan. Contraparte de escritorio/ventanas.go. Cómo funciona: window.open() da una página en blanco del MISMO proceso; se le pone el diseño y se
   muda ahí la ventana que antes flotaba adentro. El código sigue siendo uno solo (el de la principal), así que casi no pesa.
   Lo que hay que saber al programar: un elemento puede vivir en otro documento. Para eso están docDe(), docActivo() y DOCS (js/util.js):
   nada de document.body.appendChild() para un menú, y nada de innerWidth a secas. */
"use strict";
const Afuera = (() => {
  const CFG = window.ALO_CONFIG || {}, HT = { o: 10, e: 11, n: 12, no: 13, ne: 14, s: 15, so: 16, se: 17 };
  const vivas = new Map(), alNacer = []; /* id → { w, doc, v } */
  let css = "";
  const pedir = (accion, id, dato = "") => { try { return Promise.resolve(window.aloAfuera(accion, id, String(dato))).catch(() => "no"); } catch (e) { return Promise.resolve("no"); } };
  const quiere = () => { try { return JSON.parse(localStorage.getItem("alo1_prefs") || "{}").ventanasAdentro !== true; } catch (e) { return true; } };
  const puede = () => !!CFG.afuera && typeof window.aloAfuera === "function" && !!css && quiere() && !document.documentElement.classList.contains("en-login");

  /* el diseño se copia una vez. Una ventana angosta no es un celular: las reglas de celular no corren aquí */
  async function preparar() {
    if (!CFG.afuera) return;
    const hojas = $$('link[rel="stylesheet"]').filter(l => l.href.startsWith(location.origin));
    const l = await Promise.all(hojas.map(h => fetch(h.href).then(r => r.text()).then(t => t.replace(/url\((["']?)(?!data:|https?:|#)([^)"']+)\1\)/g, (x, q, u) => `url("${new URL(u, h.href).href}")`)).catch(() => "")));
    setTimeout(() => { if (!document.documentElement.classList.contains("liviano") && quiere()) { pedir("calentar", ""); setTimeout(calentar, 2500); } }, 5000);
    css = l.join("\n").replace(/@media \(max-width: ?760px\)/g, "@media (max-width:1px)").replace(/@media \(min-width: ?(761|981)px\)/g, "@media (min-width:1px)");
  }

  /* un diseño que se carga después (el del mapa): se le pone a ese documento, con las mismas reglas de arriba */
  const vestidos = new Map();
  const reglas = (t, u) => t.replace(/url\((["']?)(?!data:|https?:|#)([^)"']+)\1\)/g, (x, q, r) => `url("${new URL(r, u).href}")`).replace(/@media \(max-width: ?760px\)/g, "@media (max-width:1px)");
  async function vestir(doc, href) {
    if (doc === document || doc.querySelector(`style[data-de="${href}"]`)) return;
    const u = new URL(href, location.href).href;
    if (!vestidos.has(href)) vestidos.set(href, fetch(u).then(r => r.text()).then(t => reglas(t, u)));
    const st = doc.createElement("style"); st.dataset.de = href; st.textContent = await vestidos.get(href).catch(() => ""); doc.head.appendChild(st);
  }
  /* lo que hay que escuchar en la principal y en todas las de afuera: fn(documento, ventana) */
  const enTodos = fn => { fn(document, window); alNacer.push(fn); };
  /* una librería que oye el mouse en «document» (MapLibre, para arrastrar): se le cuenta lo que pasa en la ventana de afuera */
  function prestarRaton(doc) { if (doc !== document && !doc._raton) { doc._raton = true; ["mousemove", "mouseup"].forEach(t => doc.addEventListener(t, e => document.dispatchEvent(new MouseEvent(t, e)), true)); } }

  const lugares = () => Almacen.leer("lugaresVentanas", {}) || {};
  const familia = id => String(id).split(":")[0]; /* todos los chats aparte comparten tamaño */

  /* una ventana nueva, escondida y ya vestida: diseño, íconos y bordes. Lo caro se hace aquí */
  function armar(id, medidas, titulo) {
    let w = null;
    try { w = window.open(`about:blank#alo:${encodeURIComponent(id)}:${medidas}:${encodeURIComponent(titulo)}`, "alo-" + id, "popup=1,width=574,height=498"); if (!w || w.closed || !w.document) return null; } catch (e) { return null; }
    const doc = w.document, raiz = document.documentElement, f = { id, w, doc, v: null };
    doc.open(); doc.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><title></title></head><body></body></html>'); doc.close(); doc.title = titulo;
    const st = doc.createElement("style"); st.textContent = css; doc.head.appendChild(st);
    $$("body > svg[aria-hidden]", document).slice(0, 3).forEach(s => doc.body.appendChild(doc.importNode(s, true))); /* los íconos */
    const zona = doc.createElement("div"); zona.id = "afueraZona"; doc.body.appendChild(zona);
    Object.entries(HT).forEach(([k, n]) => { const b = doc.createElement("i"); b.className = "af-borde af-" + k; b.addEventListener("pointerdown", e => { if (e.button === 0) { e.preventDefault(); pedir("redim", f.id, n); } }); doc.body.appendChild(b); });
    f.copiar = () => { const d = doc.documentElement; [...raiz.attributes].forEach(a => { if (a.name !== "class") d.setAttribute(a.name, a.value); }); d.className = raiz.className.replace(/\b(marco-propio|maximizada|en-login)\b/g, "") + " afuera" + (CFG.afuera.vidrio && !raiz.classList.contains("liviano") ? " vidrio-real" : "") + (f.v && f.v.max ? " af-max" : ""); d.setAttribute("style", raiz.getAttribute("style") || ""); };
    f.copiar(); f.ojo = new MutationObserver(f.copiar); f.ojo.observe(raiz, { attributes: true, attributeFilter: ["class", "style", "data-tema"] });
    ["pointerdown", "focusin", "keydown"].forEach(t => doc.addEventListener(t, () => ponerDocActivo(doc), true));
    alNacer.forEach(fn => fn(doc, w));
    return f;
  }
  /* siempre hay una lista para la próxima: así abre al tiro. En modo liviano no, que ocupa memoria */
  let libre = null, turno = 0;
  function calentar() {
    if (typeof Paseo !== "undefined" && Paseo.andando()) return void setTimeout(calentar, 3000); /* hacer una ventana traba la app un momento: que no sea en medio del Paseo */
    if (libre || !puede() || document.documentElement.classList.contains("liviano")) return; libre = armar("_" + (++turno), "0,0,574,498", "Aló!");
  }

  /* devuelve el documento donde va la ventana, o null (entonces va adentro, como siempre) */
  function abrir(v, o) {
    if (!puede()) return null;
    const g = lugares()[o.id] || Object.assign({}, lugares()[familia(o.id)], { x: null }), an = Math.round(g.w || (o.ancho || 560) + 14), al = Math.round(g.h || (o.alto || 460) + 38);
    const x = Math.round(g.x != null ? g.x : Math.max(24, (innerWidth - an) / 2 + (vivas.size % 6) * 30)), y = Math.round(g.y != null ? g.y : Math.max(24, (innerHeight - al) / 2 + (vivas.size % 6) * 26));
    const medidas = [x, y, an, al].join(","), titulo = o.titulo || "Aló!"; let f = libre; libre = null;
    if (f && !f.w.closed) { pedir("usar", f.id, o.id + "|" + medidas + "|" + titulo); f.id = o.id; f.doc.title = titulo; } else f = armar(o.id, medidas, titulo);
    if (!f) return null;
    f.v = v; f.copiar(); vivas.set(o.id, f); DOCS.add(f.doc); setTimeout(calentar, 1800);
    return f;
  }
  /* ya está todo adentro: se muestra */
  function lista(id) { pedir("lista", id); }
  function barra(v, cap) {
    const id = v.id;
    cap.addEventListener("pointerdown", e => { if (e.button === 0 && e.detail < 2 && !e.target.closest("button,select,input,a")) pedir("arrastrar", id); });
    cap.addEventListener("dblclick", e => { if (!e.target.closest("button")) pedir("max", id); });
    cap.addEventListener("contextmenu", e => { e.preventDefault(); pedir("menu", id); });
  }
  function cerrar(id) {
    const f = vivas.get(id); if (!f) return;
    vivas.delete(id); DOCS.delete(f.doc); f.ojo.disconnect(); ponerDocActivo(document);
    f.v.el.remove(); pedir("cerrar", id).then(r => { if (r !== "si") try { f.w.close(); } catch (e) { /* ya no estaba */ } });
  }
  /* lo que cuenta Windows de cada ventana */
  window.AloAfuera = m => {
    const f = vivas.get(m.id); if (!f) return;
    if (m.que === "cerrar") Ventanas.cerrar(m.id);
    else if (m.que === "foco") { if (m.foco) { ponerDocActivo(f.doc); Ventanas.enfocar(m.id, true); } else f.v.el.classList.remove("foco"); }
    else if (m.que === "max") { f.v.max = m.max; f.v.el.classList.toggle("max", m.max); f.copiar(); }
    else if (m.que === "lugar") { const l = lugares(), k = m.id; l[k] = { x: m.x, y: m.y, w: m.w, h: m.h }; l[familia(k)] = { w: m.w, h: m.h }; const ks = Object.keys(l); if (ks.length > 40) delete l[ks[0]]; Almacen.escribir("lugaresVentanas", l); }
  };
  window.addEventListener("focus", () => ponerDocActivo(document));
  /* lo que se dibuja cuadro a cuadro (el visualizador del reproductor…) corre con el reloj de la principal, que se detiene si está tapada: ahí usa el de una
     ventana que sí se vea */
  if (CFG.afuera) {
    const raf = window.requestAnimationFrame.bind(window), caf = window.cancelAnimationFrame.bind(window), ajenos = new Map(); let n = 0;
    window.requestAnimationFrame = fn => { if (document.hidden) for (const d of DOCS) if (!d.hidden && d.defaultView) { const k = --n, v = d.defaultView; ajenos.set(k, [v, v.requestAnimationFrame(t => { ajenos.delete(k); fn(t); })]); return k; } return raf(fn); };
    window.cancelAnimationFrame = k => { const x = ajenos.get(k); if (x) { ajenos.delete(k); try { x[0].cancelAnimationFrame(x[1]); } catch (e) { /* esa ventana ya no está */ } } else caf(k); };
  }
  window.addEventListener("pagehide", () => { vivas.forEach((f, id) => pedir("cerrar", id)); if (libre) pedir("cerrar", libre.id); }); /* se recargó la app: que no queden huérfanas */

  return { preparar, calentar, puede, abrir, lista, barra, cerrar, pedir, tiene: id => vivas.has(id), alNacer: fn => alNacer.push(fn), enTodos, vestir, prestarRaton, hay: () => !!CFG.afuera };
})();
