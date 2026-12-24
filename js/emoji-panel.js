/* ALÓ! · emoji-panel.js — el selector de emojis (0.9.12): TODOS los que existen (js/emojis-todos.js), con buscador en español y tonos de piel. Se usa al escribir, para
   reaccionar y en el taller de stickers. La lista se carga recién al abrirlo. Los que tu equipo no conoce (banderas en Windows, los nuevos en un celu viejo) se piden a
   la letra de emojis de Aló!, por pedazos (js/emoji.js ▸ EmojiFuente); y el que ni así se puede dibujar, no se ofrece. */
"use strict";
let selectorEmo = () => null;
const EmojiPanel = (() => {
  const sin = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  let lista = null, cargando = null;
  /* la lista ya lista: grupos con {e, n, b, v, k} */
  function cargar() {
    if (lista) return Promise.resolve(lista); if (cargando) return cargando;
    return (cargando = new Promise((ok, mal) => {
      const s = document.createElement("script"); s.src = "js/emojis-todos.js?v=" + VERSION; s.onerror = () => { cargando = null; s.remove(); mal(new Error("no cargó")); };
      s.onload = () => { lista = EMOJIS_TODOS.map(([d, n, t]) => ({ d, n, l: t.split("\n").map(x => { const [e, nom, p, v, k] = x.split("\t"); return { e, n: nom, b: sin(nom + " " + (p || "")), v: v ? v.split(" ") : [], k: +k || 0 }; }) })); ok(lista); };
      document.head.appendChild(s);
    }));
  }
  const usados = () => Object.entries(Almacen.leer("emoUsados", {})).sort((a, b) => b[1] - a[1]).slice(0, 32).map(x => x[0]);
  const gastar = e => { const u = Almacen.leer("emoUsados", {}); u[e] = (u[e] || 0) + 1; const k = Object.keys(u); if (k.length > 90) delete u[k.sort((a, b) => u[a] - u[b])[0]]; Almacen.escribir("emoUsados", u); };
  /* tu tono: el que elegiste para ese; si no, el último que usaste en cualquiera */
  function conTono(x) { if (!x.v.length) return x.e; const m = Almacen.leer("emoTonos", {}); if (m[x.e]) return m[x.e]; return m.todos && x.v.length === 5 ? x.v[m.todos - 1] : x.e; }
  /* busca por palabras: todas tienen que estar. Primero los que se llaman así */
  function hallar(q) {
    const w = sin(q).split(/\s+/).filter(Boolean), raiz = p => (p.length > 4 ? p.replace(/(es|s)$/, "") : p), r = [];
    lista.forEach(g => g.l.forEach(x => {
      if (x.e === q.trim()) { r.push([99, x]); return; }
      let n = 0; for (const p of w) { const i = x.b.indexOf(raiz(p)); if (i < 0) return; n += i === 0 ? 3 : x.b[i - 1] === " " ? 2 : 0; }
      if (n) r.push([n - x.b.length / 400, x]);
    }));
    return r.sort((a, b) => b[0] - a[0]).slice(0, 120).map(x => x[1]);
  }
  selectorEmo = (codigos = new Map()) => {
    const p = nodo(`<div class="emo-panel" role="dialog" aria-label="Emojis"><input type="search" class="emo-buscar" placeholder="Buscar: corazón, perro, chile…" aria-label="Buscar un emoji" autocomplete="off" enterkeyhint="search"><div class="emo-tabs" role="tablist"></div><div class="emo-hoja"></div></div>`), hoja = $(".emo-hoja", p), tabs = $(".emo-tabs", p), inp = $(".emo-buscar", p);
    let vuelta = 0, items = new Map();
    const boton = x => {
      const suelto = typeof x === "string", e = suelto ? x : conTono(x), n = suelto ? "" : x.n; if (!suelto) items.set(e, x);
      return `<button type="button" data-e="${esc(e)}"${!suelto && x.v.length ? " data-tonos" : ""} title="${esc(n || (codigos.get(e) ? "Atajo: " + codigos.get(e) : e))}"${n ? ` aria-label="${esc(n)}"` : ""}>${emoHtml(e)}</button>`;
    };
    /* de a poco: son cientos por pestaña, y el teclado no puede quedarse pegado */
    function pintar(titulo, l, nada) {
      const n = ++vuelta; items = new Map(); hoja.scrollTop = 0; hoja.innerHTML = `<h4>${esc(titulo)}</h4><div class="emo-grid"></div>${!l.length && nada ? `<p class="nota">${esc(nada)}</p>` : ""}`;
      const g = $(".emo-grid", hoja); let i = 0;
      const mas = () => {
        if (n !== vuelta || (i && !g.isConnected)) return; const t = performance.now(); let h = "";
        do { for (const x of l.slice(i, i + 24)) if (typeof x === "string" || x.k < 14 || EmojiFuente.ve(x.e) !== false) h += boton(x); i += 24; } while (i < l.length && performance.now() - t < 9);
        g.insertAdjacentHTML("beforeend", h); if (i < l.length) requestAnimationFrame(mas);
      };
      mas();
    }
    const grupos = () => [["🕒", "Los que más usas"], ["🙂", "Los del Messenger"]].concat(lista ? lista.map(g => [g.d, g.n]) : PANEL_EMO.slice(1));
    const pintarTabs = cual => { tabs.innerHTML = grupos().map(([d, n], i) => `<button type="button" role="tab" data-et="${i}" title="${esc(n)}" aria-label="${esc(n)}" aria-selected="${i === cual}">${emoHtml(d)}</button>`).join(""); };
    const ver = i => {
      $$("[data-et]", p).forEach(b => b.setAttribute("aria-selected", +b.dataset.et === i)); p.dataset.va = i;
      if (i === 0) return pintar("Los que más usas", usados(), "Aquí van a quedar los que más uses."); if (i === 1) return pintar("Los del Messenger", PANEL_EMO[0][2].split(" "));
      const g = lista ? lista[i - 2] : null; pintar(g ? g.n : PANEL_EMO[i - 1][1], g ? g.l : PANEL_EMO[i - 1][2].split(" "));
    };
    let t = 0;
    inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { const q = inp.value.trim(); if (!q) return ver(+p.dataset.va || 0); cargar().then(() => { if (inp.value.trim() !== q) return; $$("[data-et]", p).forEach(b => b.setAttribute("aria-selected", "false")); pintar("«" + q + "»", hallar(q), "No hay un emoji para eso. Prueba con otra palabra."); }).catch(() => {}); }, 80); });
    inp.addEventListener("keydown", e => { if (e.key === "Escape") return; e.stopPropagation(); if (e.key === "Enter") { e.preventDefault(); const b = $(".emo-grid [data-e]", hoja); if (b && inp.value.trim()) b.click(); } });
    /* apretado (o clic derecho): los tonos de piel */
    function tonos(b) {
      const x = items.get(b.dataset.e); if (!x || !x.v.length) return; $$(".emo-tonos", p).forEach(z => z.remove());
      const pocos = x.v.length === 5, l = [x.e].concat(x.v), c = nodo(`<div class="emo-tonos${pocos ? "" : " hartos"}" role="group" aria-label="Tonos de piel">${l.map(e => `<button type="button" data-tono="${esc(e)}">${emoHtml(e)}</button>`).join("")}</div>`);
      p.appendChild(c); const r = b.getBoundingClientRect(), k = p.getBoundingClientRect();
      c.style.top = Math.max(4, Math.min(r.top - k.top - c.offsetHeight - 2, k.height - c.offsetHeight - 4)) + "px"; c.style.left = Math.max(4, Math.min(r.left - k.left - 20, k.width - c.offsetWidth - 4)) + "px";
      c.addEventListener("click", e => {
        const y = e.target.closest("[data-tono]"); if (!y) return; e.stopPropagation(); const m = Almacen.leer("emoTonos", {}), e1 = y.dataset.tono; m[x.e] = e1; if (pocos) m.todos = l.indexOf(e1); Almacen.escribir("emoTonos", m);
        c.remove(); largo = false; b.dataset.e = e1; items.set(e1, x); b.innerHTML = emoHtml(e1); b.click();
      });
    }
    let dedo = 0, largo = false;
    p.addEventListener("pointerdown", e => { const b = e.target.closest("[data-tonos]"); if (!e.target.closest(".emo-tonos")) $$(".emo-tonos", p).forEach(z => z.remove()); largo = false; clearTimeout(dedo); if (b) dedo = setTimeout(() => { largo = true; tonos(b); }, 420); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(q => p.addEventListener(q, () => clearTimeout(dedo))); hoja.addEventListener("scroll", () => clearTimeout(dedo), { passive: true });
    p.addEventListener("contextmenu", e => { const b = e.target.closest("[data-tonos]"); if (b) { e.preventDefault(); e.stopPropagation(); clearTimeout(dedo); if (!$(".emo-tonos", p)) tonos(b); } });
    p.addEventListener("click", e => {
      const b = e.target.closest("[data-et]"); if (b) { e.stopPropagation(); inp.value = ""; return ver(+b.dataset.et); }
      if (e.target === inp) return e.stopPropagation();
      const x = e.target.closest("[data-e]"); if (!x) return; if (largo) { largo = false; e.stopPropagation(); return e.preventDefault(); } gastar(x.dataset.e);
    }, true);
    const primera = usados().length >= 8 ? 0 : 1; pintarTabs(primera); ver(primera);
    if (!lista) cargar().then(() => { const va = +p.dataset.va; pintarTabs(va); if (va > 1 && !inp.value) ver(va); }).catch(() => {});
    return p;
  };
  return { cargar, hallar: q => cargar().then(() => hallar(q)), get lista() { return lista; } };
})();
