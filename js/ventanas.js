/* ALÓ! · ventanas.js — ventanas de vidrio que se arrastran, minimizan, maximizan y tiemblan (zumbido).
   En el celular cada ventana ocupa la pantalla y se abre deslizando. */
"use strict";
const Ventanas = (() => {
  const abiertas = new Map();
  let z = 10, cascada = 0, alCambiar = () => {};

  function abrir(o) {
    if (abiertas.has(o.id)) { const v = abiertas.get(o.id); if (v.min) restaurar(o.id); enfocar(o.id); return v.el; }
    const el = nodo(`<section class="ventana ${o.clase || ""}" data-id="${esc(o.id)}" aria-label="${esc(o.titulo)}">
      <div class="cap"><span class="cap-ico">${o.icono || ""}</span><span class="cap-titulo">${esc(o.titulo)}</span><span class="cap-extra"></span>
        <span class="cap-btns">${o.sinMin ? "" : '<button class="cb min" data-acc="min" aria-label="Minimizar" title="Minimizar"></button>'}${o.sinMax ? "" : '<button class="cb max" data-acc="max" aria-label="Maximizar" title="Maximizar"></button>'}<button class="cb cerrar" data-acc="cerrar" aria-label="Cerrar" title="Cerrar"></button></span></div>
      <div class="v-cuerpo"></div></section>`);
    const esc_ = $("#escritorio"), area = esc_.getBoundingClientRect();
    const ancho = Math.min(o.ancho || 560, area.width - 16), alto = Math.min(o.alto || 460, area.height - 16);
    const x = o.x != null ? o.x : Math.max(8, (area.width - ancho) / 2 + cascada * 26);
    const y = o.y != null ? o.y : Math.max(8, (area.height - alto) / 2 + cascada * 22);
    cascada = (cascada + 1) % 6;
    Object.assign(el.style, { left: x + "px", top: y + "px", width: ancho + "px", height: alto + "px" });
    if (o.redimensionable !== false) el.classList.add("redim");
    if (esMovil()) el.classList.add("pantalla");
    const v = { id: o.id, el, o, min: false };
    abiertas.set(o.id, v);
    esc_.appendChild(el);
    if (typeof o.contenido === "function") o.contenido($(".v-cuerpo", el), el);
    else if (o.contenido) $(".v-cuerpo", el).innerHTML = o.contenido;
    $(".cap-btns", el).addEventListener("click", e => {
      const b = e.target.closest("[data-acc]");
      if (!b) return;
      if (b.dataset.acc === "min") minimizar(o.id);
      else if (b.dataset.acc === "max") maximizar(o.id);
      else cerrar(o.id);
    });
    arrastrable(el, $(".cap", el), o.id);
    el.addEventListener("pointerdown", () => enfocar(o.id), true);
    enfocar(o.id);
    alCambiar();
    return el;
  }

  function arrastrable(el, cap, id) {
    let ini = null;
    cap.addEventListener("dblclick", e => { if (!e.target.closest("button") && !esMovil()) maximizar(id); });
    cap.addEventListener("pointerdown", e => {
      if (e.button !== 0 || e.target.closest("button,select,input") || esMovil() || el.classList.contains("max")) return;
      ini = { x: e.clientX, y: e.clientY, l: el.offsetLeft, t: el.offsetTop };
      cap.setPointerCapture(e.pointerId);
    });
    cap.addEventListener("pointermove", e => {
      if (!ini) return;
      const area = $("#escritorio").getBoundingClientRect();
      const l = Math.min(Math.max(ini.l + e.clientX - ini.x, 60 - el.offsetWidth), area.width - 60);
      const t = Math.min(Math.max(ini.t + e.clientY - ini.y, 0), area.height - 32);
      el.style.left = l + "px"; el.style.top = t + "px";
    });
    const soltar = () => { ini = null; };
    cap.addEventListener("pointerup", soltar);
    cap.addEventListener("pointercancel", soltar);
  }

  function enfocar(id) {
    const v = abiertas.get(id);
    if (!v) return;
    abiertas.forEach(w => w.el.classList.toggle("foco", w.id === id));
    v.el.style.zIndex = ++z;
    alCambiar();
  }
  function minimizar(id) {
    const v = abiertas.get(id);
    if (!v || v.min) return;
    v.min = true;
    v.el.classList.add("minimizando");
    setTimeout(() => { if (v.min) v.el.hidden = true; v.el.classList.remove("minimizando"); }, 220);
    alCambiar();
  }
  function restaurar(id) {
    const v = abiertas.get(id);
    if (!v) return;
    v.min = false; v.el.hidden = false;
    v.el.style.animation = "none"; void v.el.offsetWidth; v.el.style.animation = "";
    enfocar(id);
  }
  function maximizar(id) {
    const v = abiertas.get(id);
    if (v && !esMovil()) v.el.classList.toggle("max");
  }
  function cerrar(id) {
    const v = abiertas.get(id);
    if (!v) return;
    if (v.o.alCerrar && v.o.alCerrar() === false) return;
    abiertas.delete(id);
    v.el.classList.add("cerrando");
    setTimeout(() => v.el.remove(), 180);
    alCambiar();
  }
  function cerrarTodas() { abiertas.forEach(v => v.el.remove()); abiertas.clear(); alCambiar(); }
  function temblar(id) {
    const v = abiertas.get(id);
    if (!v) return;
    if (v.min) restaurar(id);
    v.el.classList.remove("temblor"); void v.el.offsetWidth; v.el.classList.add("temblor");
    setTimeout(() => v.el.classList.remove("temblor"), 600);
    if (navigator.vibrate) try { navigator.vibrate([60, 40, 60, 40, 90]); } catch (e) { /* sin vibrar */ }
  }
  function titulo(id, t) {
    const v = abiertas.get(id);
    if (v) { v.o.titulo = t; $(".cap-titulo", v.el).textContent = t; alCambiar(); }
  }
  /* al pasar de PC a celular (o al girar), las ventanas se acomodan */
  window.addEventListener("resize", () => {
    abiertas.forEach(v => v.el.classList.toggle("pantalla", esMovil()));
  }, { passive: true });

  return {
    abrir, cerrar, cerrarTodas, enfocar, minimizar, restaurar, maximizar, temblar, titulo,
    existe: id => abiertas.has(id),
    lista: () => Array.from(abiertas.values()),
    enFoco: id => { const v = abiertas.get(id); return !!v && !v.min && v.el.classList.contains("foco"); },
    alCambiar: fn => { alCambiar = fn; }
  };
})();
