/* ALÓ! · ventanas.js — ventanas de vidrio de Windows 7 que flotan sobre la app (perfil, cuentas, opciones, ayuda,
   nuevo estado y chats aparte). Se arrastran por el título, se maximizan con animación, tiemblan (zumbido) y traen
   Aero Snap (arrástrala al borde de arriba o de los lados). Desde la 0.3 no hay barra de tareas: por eso no se
   minimizan (no tendrían adónde volver) y no hay Aero Shake. En el celular cada ventana ocupa la pantalla. */
"use strict";
const Ventanas = (() => {
  const abiertas = new Map();
  let z = 10, cascada = 0, alCambiar = () => {};
  const SNAP = ["max", "snap-izq", "snap-der"];
  const G_MIN = '<svg viewBox="0 0 14 12" aria-hidden="true"><path d="M3.5 7.4h7v2.6h-7z"/></svg>';
  const G_MAX = '<svg class="g-max" viewBox="0 0 14 12" aria-hidden="true"><path fill-rule="evenodd" d="M2.6 1.6h8.8v8.8H2.6zM4.3 4.4v4.3h5.4V4.4z"/></svg>' +
    '<svg class="g-rest" viewBox="0 0 14 12" aria-hidden="true"><path fill-rule="evenodd" d="M4.6.8h7.2v6.6H10V2.8H4.6zM2.2 3.6h7.2v7.4H2.2zm1.5 2.4v3.6h4.2V6z"/></svg>';
  const G_X = '<svg viewBox="0 0 15 13" aria-hidden="true"><path d="M3.3 1.6 7.5 5l4.2-3.4 1.6 1.6L9.4 6.5l3.9 3.3-1.6 1.6-4.2-3.4-4.2 3.4-1.6-1.6 3.9-3.3L1.7 3.2Z"/></svg>';

  const area = () => $("#escritorio").getBoundingClientRect();

  function abrir(o) {
    if (abiertas.has(o.id)) { const v = abiertas.get(o.id); if (v.min) restaurar(o.id); enfocar(o.id); return v.el; }
    const el = nodo(`<section class="ventana ${o.clase || ""}" data-id="${esc(o.id)}" aria-label="${esc(o.titulo)}">
      <div class="cap"><span class="cap-ico">${o.icono || ""}</span><span class="cap-titulo">${esc(o.titulo)}</span><span class="cap-extra"></span>
        <span class="cap-btns">${o.conMin ? `<button class="cb min" data-acc="min" aria-label="Minimizar" title="Minimizar">${G_MIN}</button>` : ""}${o.sinMax ? "" : `<button class="cb max" data-acc="max" aria-label="Maximizar" title="Maximizar">${G_MAX}</button>`}<button class="cb cerrar" data-acc="cerrar" aria-label="Cerrar" title="Cerrar">${G_X}</button></span></div>
      ${o.vidrio ? '<div class="v-vidrio"></div>' : ""}<div class="v-cuerpo"></div></section>`);
    const v = { id: o.id, el, o, min: false }, af = Afuera.abrir(v, o);
    if (af) return abrirAfuera(v, af);
    const zona = area();
    const ancho = Math.min(o.ancho || 560, zona.width - 16), alto = Math.min(o.alto || 460, zona.height - 16);
    /* en cascada, pero sin salirse de la pantalla (antes los botones de abajo podían quedar cortados) */
    const x = o.x != null ? o.x : Math.max(8, Math.min(zona.width - ancho - 8, (zona.width - ancho) / 2 + cascada * 26));
    const y = o.y != null ? o.y : Math.max(8, Math.min(zona.height - alto - 8, (zona.height - alto) / 2 + cascada * 22));
    cascada = (cascada + 1) % 6;
    Object.assign(el.style, { left: x + "px", top: y + "px", width: ancho + "px", height: alto + "px" });
    if (o.redimensionable !== false) el.classList.add("redim");
    if (esMovil()) el.classList.add("pantalla");
    abiertas.set(o.id, v);
    $("#escritorio").appendChild(el);
    $(".cap-btns", el).addEventListener("click", e => {
      const b = e.target.closest("[data-acc]");
      if (!b) return;
      if (b.dataset.acc === "min") minimizar(o.id);
      else if (b.dataset.acc === "max") maximizar(o.id);
      else cerrar(o.id);
    });
    llenar(v);
    arrastrable(v, $(".cap", el));
    el.addEventListener("pointerdown", () => enfocar(o.id), true);
    enfocar(o.id);
    alCambiar();
    return el;
  }

  /* 0.9.12.4 · lo de adentro de una ventana puede fallar; la ventana, no: SIEMPRE se puede cerrar. A Vicente se le abrió una que falló al dibujarse: quedó vacía, con la ✕ muerta y tapando
     toda la app en su celu. Por eso los botones se conectan antes, y una falla se dice aquí mismo en vez de cortar todo */
  function llenar(v) {
    const { el, o } = v, c = $(".v-cuerpo", el);
    const mal = e => {
      if (typeof App !== "undefined" && App.anotarError) App.anotarError("ventana " + o.id + ": " + ((e && e.message) || e));
      if (el.isConnected || v.afuera) { c.innerHTML = '<div class="v-falla"><b>Esta ventana tuvo un problema</b><p>Tus chats están bien. Ciérrala y sigue; quedó anotado para arreglarlo.</p><button type="button" class="btn-aero">Cerrar</button></div>'; $("button", c).onclick = () => { v.o.alCerrar = null; cerrar(o.id); }; }
      setTimeout(() => { throw e; }); /* que las pruebas y el registro de errores se enteren igual */
    };
    try {
      if (o.vidrio) { const vv = $(".v-vidrio", el); if (typeof o.vidrio === "function") o.vidrio(vv, el); else vv.innerHTML = o.vidrio; }
      const r = typeof o.contenido === "function" ? o.contenido(c, el) : o.contenido ? void (c.innerHTML = o.contenido) : null;
      if (r && typeof r.catch === "function") r.catch(mal);
    } catch (e) { mal(e); }
  }

  /* 0.9.2 · en Windows la ventana vive afuera de la app: Windows la mueve, la achica y le pone su botón en la barra de tareas */
  function abrirAfuera(v, af) {
    const { el, o } = v; v.afuera = true;
    el.classList.add("afuera"); abiertas.set(o.id, v);
    $("#afueraZona", af.doc).appendChild(el);
    if (!$(".cb.min", el)) $(".cap-btns", el).insertAdjacentHTML("afterbegin", `<button class="cb min" data-acc="min" aria-label="Minimizar" title="Minimizar">${G_MIN}</button>`);
    $(".cap-btns", el).addEventListener("click", e => { const b = e.target.closest("[data-acc]"); if (b) (b.dataset.acc === "cerrar" || !["min", "max"].includes(b.dataset.acc) ? cerrar(o.id) : Afuera.pedir(b.dataset.acc, o.id)); });
    llenar(v);
    Afuera.barra(v, $(".cap", el));
    Afuera.lista(o.id); enfocar(o.id, true);
    return el;
  }

  /* ---------- arrastrar, Aero Snap y Aero Shake ---------- */
  function arrastrable(v, cap) {
    const el = v.el;
    let ini = null, vista = null, destino = null;
    cap.addEventListener("dblclick", e => { if (!e.target.closest("button") && !esMovil()) maximizar(v.id); });
    cap.addEventListener("pointerdown", e => {
      if (e.button !== 0 || e.target.closest("button,select,input") || esMovil()) return;
      ini = { x: e.clientX, y: e.clientY, l: el.offsetLeft, t: el.offsetTop, suelta: SNAP.some(c => el.classList.contains(c)), movio: false };
      cap.setPointerCapture(e.pointerId);
    });
    cap.addEventListener("pointermove", e => {
      if (!ini) return;
      const dx = e.clientX - ini.x, dy = e.clientY - ini.y;
      if (!ini.movio && Math.hypot(dx, dy) < 5) return;
      const zona = area();
      if (!ini.movio) {
        ini.movio = true;
        /* arrastrar una ventana maximizada o pegada la devuelve a su tamaño, bajo el mouse (como en Windows 7) */
        if (ini.suelta) {
          const prop = (e.clientX - zona.left - el.offsetLeft) / el.offsetWidth;
          SNAP.forEach(c => el.classList.remove(c));
          const w = el.offsetWidth;
          ini.l = Math.round(e.clientX - zona.left - w * Math.min(Math.max(prop, .1), .9));
          ini.t = 0; ini.x = e.clientX; ini.y = e.clientY;
          el.style.left = ini.l + "px"; el.style.top = "0px";
        }
      }
      const l = Math.min(Math.max(ini.l + e.clientX - ini.x, 60 - el.offsetWidth), zona.width - 60);
      const t = Math.min(Math.max(ini.t + e.clientY - ini.y, 0), zona.height - 32);
      el.style.left = l + "px"; el.style.top = t + "px";
      /* ¿se acerca a un borde? se muestra la vista previa de dónde va a quedar */
      const px = e.clientX - zona.left, py = e.clientY - zona.top;
      destino = py <= 2 ? "max" : px <= 3 ? "snap-izq" : px >= zona.width - 4 ? "snap-der" : null;
      vistaSnap(destino, zona);
    });
    const soltar = () => {
      if (!ini) return;
      if (destino) { el.classList.add("geo"); el.classList.add(destino); setTimeout(() => el.classList.remove("geo"), 260); }
      ini = null; destino = null; vistaSnap(null);
    };
    cap.addEventListener("pointerup", soltar);
    cap.addEventListener("pointercancel", soltar);
    function vistaSnap(d, zona) {
      if (!d) { if (vista) { vista.remove(); vista = null; } return; }
      if (!vista) { vista = nodo('<div class="snap-vista"></div>'); document.body.appendChild(vista); }
      const w = d === "max" ? zona.width : zona.width / 2;
      Object.assign(vista.style, { left: (zona.left + (d === "snap-der" ? zona.width / 2 : 0) + 6) + "px", top: (zona.top + 6) + "px", width: (w - 12) + "px", height: (zona.height - 12) + "px" });
    }
  }
  function enfocar(id, yaEsta) {
    const v = abiertas.get(id);
    if (!v) return;
    if (v.afuera && !yaEsta) Afuera.pedir("frente", id);
    abiertas.forEach(w => w.el.classList.toggle("foco", w.id === id && !w.min));
    v.el.style.zIndex = ++z;
    alCambiar();
  }
  /* hacia dónde vuela la ventana al minimizarse: el centro de su botón en la barra */
  function rumbo(v) {
    const b = document.querySelector(`.t-btn[data-v="${CSS.escape(v.id)}"]`), r = v.el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (b) { const q = b.getBoundingClientRect(); v.el.style.setProperty("--mx", (q.left + q.width / 2 - cx) + "px"); v.el.style.setProperty("--my", (q.top + q.height / 2 - cy) + "px"); }
    else { v.el.style.setProperty("--mx", "0px"); v.el.style.setProperty("--my", (window.innerHeight - cy) + "px"); }
  }
  function minimizar(id) {
    const v = abiertas.get(id);
    if (!v || v.min) return;
    if (v.afuera) return Afuera.pedir("min", id);
    v.min = true;
    rumbo(v);
    v.el.classList.remove("foco", "restaurando");
    v.el.classList.add("minimizando");
    setTimeout(() => { if (v.min) v.el.hidden = true; v.el.classList.remove("minimizando"); }, 300);
    const otra = Array.from(abiertas.values()).filter(w => !w.min).sort((a, b) => (+b.el.style.zIndex) - (+a.el.style.zIndex))[0];
    if (otra) enfocar(otra.id); else alCambiar();
  }
  function restaurar(id) {
    const v = abiertas.get(id);
    if (!v) return;
    const estaba = v.min;
    v.min = false; v.el.hidden = false;
    if (estaba) {
      rumbo(v);
      v.el.classList.remove("restaurando"); void v.el.offsetWidth; v.el.classList.add("restaurando");
      setTimeout(() => v.el.classList.remove("restaurando"), 320);
    }
    enfocar(id);
  }
  function maximizar(id) {
    const v = abiertas.get(id);
    if (!v || esMovil()) return;
    if (v.afuera) return Afuera.pedir("max", id);
    const el = v.el, pegada = SNAP.some(c => el.classList.contains(c));
    el.classList.add("geo");
    SNAP.forEach(c => el.classList.remove(c));
    if (!pegada) el.classList.add("max");
    setTimeout(() => el.classList.remove("geo"), 260);
  }
  function cerrar(id) {
    const v = abiertas.get(id);
    if (!v) return;
    let no = false; try { no = !!v.o.alCerrar && v.o.alCerrar() === false; } catch (e) { setTimeout(() => { throw e; }); } if (no) return; /* que falle algo al cerrar tampoco la deja pegada */
    abiertas.delete(id);
    if (v.afuera) Afuera.cerrar(id);
    else { v.el.classList.add("cerrando"); setTimeout(() => v.el.remove(), 200); }
    alCambiar();
  }
  function cerrarTodas() { abiertas.forEach(v => (v.afuera ? Afuera.cerrar(v.id) : v.el.remove())); abiertas.clear(); alCambiar(); }
  /* "Mostrar escritorio": minimiza todo; si ya estaba todo minimizado, lo devuelve */
  function escritorio() {
    const todas = Array.from(abiertas.values());
    if (todas.every(v => v.min)) todas.forEach(v => restaurar(v.id));
    else todas.forEach(v => minimizar(v.id));
  }
  function temblar(id) {
    const v = abiertas.get(id);
    if (!v) return;
    if (v.afuera) return Afuera.pedir("temblar", id);
    if (v.min) restaurar(id);
    v.el.classList.remove("temblor"); void v.el.offsetWidth; v.el.classList.add("temblor");
    setTimeout(() => v.el.classList.remove("temblor"), 900);
    if (navigator.vibrate) try { navigator.vibrate([60, 40, 60, 40, 90]); } catch (e) { /* sin vibrar */ }
  }
  function titulo(id, t) {
    const v = abiertas.get(id);
    if (v) { v.o.titulo = t; $(".cap-titulo", v.el).textContent = t; if (v.afuera) { docDe(v.el).title = t; Afuera.pedir("titulo", id, t); } alCambiar(); }
  }
  /* al pasar de PC a celular (o al girar), las ventanas se acomodan */
  window.addEventListener("resize", () => {
    abiertas.forEach(v => { if (!v.afuera) v.el.classList.toggle("pantalla", esMovil()); });
  }, { passive: true });

  return {
    abrir, cerrar, cerrarTodas, enfocar, minimizar, restaurar, maximizar, temblar, titulo, escritorio,
    existe: id => abiertas.has(id),
    lista: () => Array.from(abiertas.values()),
    enFoco: id => { const v = abiertas.get(id); return !!v && !v.min && v.el.classList.contains("foco"); },
    alCambiar: fn => { alCambiar = fn; }
  };
})();
