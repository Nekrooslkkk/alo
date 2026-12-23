/* ALÓ! · candado.js — el candado de Aló! (0.8): patrón, PIN o melodía. Uno solo para tu cuenta: el mismo en el PC y el celu.
   · Se pone solo cuando dejas de usar Aló! un rato, al volver del segundo plano y al reabrirlo.
   · En el PC también lo pide para entrar con un clic, cambiar la contraseña y dejar entrar un celu (lo revisa el servidor).
   · Aquí se guarda solo una huella con sal (PBKDF2, 210.000 vueltas) para poder abrirlo sin internet.
   Lo que protege: que alguien que toma tu celu o se sienta en tu PC lea tus chats. Lo que NO: a quien pueda abrir los archivos
   de tu Windows (para eso es la clave de Windows). */
"use strict";
const Candado = (() => {
  const VUELTAS = 210000, TIPOS = { patron: "Patrón", pin: "PIN", melodia: "Melodía" };
  const TIEMPOS = [[0, "Al salir de Aló!"], [1, "1 minuto"], [5, "5 minutos"], [15, "15 minutos"], [60, "1 hora"], [-1, "Solo al abrir Aló!"]];
  let puesto = false, ultimo = Date.now(), alAbrir = [];
  const local = () => Almacen.leer("candado", null); /* { tipo, sal, huella, puesto, minutos, fallas, hasta } */
  const guardar = x => { const habia = !!local(); Almacen.escribir("candado", x); if (habia !== !!x) App.avisosCelu(); }; /* con candado, los avisos del celu no cuentan quién ni qué */
  const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("");

  async function huellaDe(clave, sal) {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveBits"]);
    return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(sal), iterations: VUELTAS }, k, 256));
  }
  async function recordar(tipo, clave, cuando) {
    if (!tipo || !(window.crypto && crypto.subtle)) return guardar(null);
    const sal = hex(crypto.getRandomValues(new Uint8Array(16))), antes = local() || {};
    guardar({ tipo, sal, huella: await huellaDe(clave, sal), puesto: cuando || 0, minutos: antes.minutos == null ? 5 : antes.minutos, fallas: 0, hasta: 0 });
  }
  /* 5 errores gratis; después 30 s, 1 min, 2 min… (igual que en el servidor) */
  function fallo(x) { x.fallas = (x.fallas || 0) + 1; const n = x.fallas - 5; if (n >= 0) x.hasta = Date.now() + Math.min(30000 * Math.pow(2, Math.min(n, 6)), 1800000); guardar(x); }

  /* ¿es este? null = sí; si no, lo que hay que decir */
  async function probar(clave) {
    const x = local();
    if (!x) return null;
    if (x.hasta > Date.now()) return "Demasiados intentos. Espera " + Math.ceil((x.hasta - Date.now()) / 1000) + " s.";
    if (await huellaDe(clave, x.sal) === x.huella) { x.fallas = 0; x.hasta = 0; guardar(x); return null; }
    /* puede ser la contraseña de la cuenta, o el candado nuevo que pusiste en otro equipo: eso lo sabe el servidor */
    if (Matrix.sesion()) {
      try { await Matrix.alo("POST", "/_alo/candado/probar", { clave }); await alDia(clave); return null; }
      catch (e) { if (e.codigo === "ALO_CANDADO_ESPERA") return "Demasiados intentos. Espera " + ((e.datos || {}).segundos || 30) + " s."; }
    }
    fallo(x);
    return x.hasta > Date.now() ? "Demasiados intentos. Espera " + Math.ceil((x.hasta - Date.now()) / 1000) + " s." : "No es ese.";
  }
  /* si lo cambiaste en otro equipo, este se pone al día (al abrirlo con el nuevo) */
  async function alDia(clave) {
    try {
      const s = await Matrix.alo("GET", "/_alo/candado"), x = local();
      if (!s.tipo) { if (x) guardar(null); return; }
      if (clave && (!x || x.puesto !== s.puesto || x.tipo !== s.tipo) && formas[s.tipo].test(clave)) return recordar(s.tipo, clave, s.puesto);
      if (!clave && (!x || x.puesto !== s.puesto)) guardar(Object.assign({ minutos: 5 }, x || {}, { tipo: s.tipo, sal: "x", huella: "", puesto: s.puesto, fallas: 0, hasta: 0 }));
    } catch (e) { /* servidor viejo o sin conexión: vale el de aquí */ }
  }
  const formas = { patron: /^[1-9]{4,9}$/, pin: /^\d{4,12}$/, melodia: /^[1-8]{5,16}$/ };

  /* ---------- el teclado de cada tipo: llama a listo(clave) ---------- */
  function teclado(caja, tipo, listo) {
    if (tipo === "patron") return patron(caja, listo);
    if (tipo === "melodia") return melodia(caja, listo);
    caja.innerHTML = `<form class="cd-pin"><input type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="12" aria-label="PIN"><div class="cd-teclas">${[1, 2, 3, 4, 5, 6, 7, 8, 9, "⌫", 0, "✓"].map(n => `<button type="${n === "✓" ? "submit" : "button"}" data-n="${n}" aria-label="${n === "⌫" ? "Borrar" : n === "✓" ? "Listo" : n}">${n}</button>`).join("")}</div></form>`;
    const i = $("input", caja), f = $("form", caja);
    f.addEventListener("click", e => { const b = e.target.closest("button[type=button]"); if (!b) return; i.value = b.dataset.n === "⌫" ? i.value.slice(0, -1) : (i.value + b.dataset.n).slice(0, 12); });
    f.addEventListener("submit", e => { e.preventDefault(); const v = i.value; i.value = ""; if (v) listo(v); });
    if (!esMovil()) i.focus();
    return { limpiar: () => { i.value = ""; } };
  }
  /* los nueve cubos rubí de Aló! con una cinta de luz que los une. También con el teclado (números) para quien no usa el mouse */
  function patron(caja, listo) {
    const xy = n => [((n - 1) % 3) * 100 + 50, Math.floor((n - 1) / 3) * 100 + 50];
    caja.innerHTML = `<svg class="cd-patron" viewBox="0 0 300 300" tabindex="0" role="application" aria-label="Dibuja tu patrón uniendo los cubos, o escribe sus números del 1 al 9 y Enter">
      <polyline class="cd-cinta"></polyline>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => { const [x, y] = xy(n); return `<g class="cd-cubo" data-n="${n}" transform="translate(${x} ${y})"><path class="t" d="M0-24 21-12 0 0-21-12Z"/><path class="i" d="M-21-12 0 0V24L-21 12Z"/><path class="d" d="M21-12 0 0V24L21 12Z"/></g>`; }).join("")}</svg>`;
    const svg = $("svg", caja), cinta = $(".cd-cinta", svg);
    let camino = [], dibujando = false;
    const punto = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * 300 / r.width, (e.clientY - r.top) * 300 / r.height]; };
    const pintar = p => { cinta.setAttribute("points", camino.map(n => xy(n).join(",")).concat(p ? [p.join(",")] : []).join(" ")); $$(".cd-cubo", svg).forEach(g => g.classList.toggle("on", camino.includes(+g.dataset.n))); };
    const sumar = n => {
      if (camino.includes(n)) return;
      const u = camino[camino.length - 1];
      if (u) { const [a, b] = [xy(u), xy(n)], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, m = [1, 2, 3, 4, 5, 6, 7, 8, 9].find(k => xy(k)[0] === mx && xy(k)[1] === my); if (m && !camino.includes(m)) camino.push(m); } /* como en Android: no se salta el del medio */
      camino.push(n);
      if (navigator.vibrate) try { navigator.vibrate(12); } catch (e) { /* sin vibrar */ }
    };
    const mirar = p => { for (let n = 1; n <= 9; n++) { const [x, y] = xy(n); if (Math.hypot(p[0] - x, p[1] - y) < 32) sumar(n); } };
    const limpiar = () => { camino = []; svg.classList.remove("mal"); pintar(); };
    const soltar = () => { if (!dibujando) return; dibujando = false; pintar(); const c = camino.join(""); if (c) listo(c); };
    svg.addEventListener("pointerdown", e => { e.preventDefault(); limpiar(); dibujando = true; try { svg.setPointerCapture(e.pointerId); } catch (er) { /* igual sirve */ } const p = punto(e); mirar(p); pintar(p); });
    svg.addEventListener("pointermove", e => { if (!dibujando) return; (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).concat(e).forEach(x => mirar(punto(x))); pintar(punto(e)); });
    ["pointerup", "pointercancel"].forEach(t => svg.addEventListener(t, soltar));
    svg.addEventListener("keydown", e => { if (/^[1-9]$/.test(e.key)) { sumar(+e.key); pintar(); } else if (e.key === "Backspace") limpiar(); else if (e.key === "Enter" && camino.length) listo(camino.join("")); });
    if (!esMovil()) svg.focus();
    return { limpiar, mal: () => { svg.classList.add("mal"); setTimeout(limpiar, 650); } };
  }
  /* ocho notas: tu candado es una melodía que tú inventas */
  const NOTAS = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3], COLOR = ["#e8283c", "#f07a1c", "#f2c21c", "#5cc838", "#1cc0b0", "#2f8cf0", "#7a54e0", "#e04aa8"];
  function melodia(caja, listo) {
    caja.innerHTML = `<div class="cd-notas" role="group" aria-label="Toca tu melodía">${NOTAS.map((f, i) => `<button type="button" data-k="${i + 1}" style="--c:${COLOR[i]}" aria-label="Nota ${i + 1}">${i + 1}</button>`).join("")}</div><div class="cd-luces" aria-hidden="true"></div><div class="cd-fila"><button type="button" class="btn" data-k="borrar">Borrar</button><button type="button" class="btn-aero" data-k="listo">Listo</button></div>`;
    let c = "";
    const luces = $(".cd-luces", caja), pintar = () => { luces.innerHTML = "<i></i>".repeat(c.length); };
    const tocar = k => { if (c.length >= 16) return; c += k; Sonido.despertar(); try { if (Sonido.ctx) Sonido.nota(NOTAS[k - 1], 0, .38, "triangle", .16); } catch (e) { /* sin sonido */ } pintar(); };
    const fin = () => { const v = c; c = ""; pintar(); if (v) listo(v); };
    caja.onclick = e => { const b = e.target.closest("[data-k]"); if (!b) return; if (b.dataset.k === "borrar") { c = ""; pintar(); } else if (b.dataset.k === "listo") fin(); else { tocar(b.dataset.k); b.animate([{ filter: "brightness(1.9)" }, { filter: "none" }], 260); } };
    caja.onkeydown = e => { if (/^[1-8]$/.test(e.key)) tocar(e.key); };
    return { limpiar: () => { c = ""; pintar(); } };
  }

  /* pedirlo en cualquier parte: devuelve una promesa con la clave (para mandársela al servidor) */
  function pedir(cont, tipo, texto) {
    return new Promise(ok => {
      cont.innerHTML = `<div class="cd-pedir"><b class="le-tit">${esc(texto)}</b><div class="cd-teclado"></div><div class="le-error" role="alert"></div></div>`;
      const t = teclado($(".cd-teclado", cont), tipo, clave => ok({ clave, mal: m => { $(".le-error", cont).textContent = m; if (t.mal) t.mal(); else t.limpiar(); } }));
    });
  }

  /* ---------- la pantalla de bloqueo ---------- */
  function poner() {
    const x = local();
    if (puesto || !x || !x.tipo || $("#app").hidden) return;
    puesto = true;
    document.documentElement.classList.add("con-candado");
    const c = S().cuenta || {}, v = nodo(`<div class="candado" id="candado" role="dialog" aria-modal="true" aria-label="Aló! está bloqueado"><div class="cd-caja">
      <img src="img/logo.svg" alt="" class="cd-logo"><b class="cd-quien">${esc(c.nombre || "Aló!")}</b><p class="cd-que">${{ patron: "Dibuja tu patrón", pin: "Escribe tu PIN", melodia: "Toca tu melodía" }[x.tipo]}</p>
      <div class="cd-teclado"></div><div class="le-error" role="alert"></div><button type="button" class="lg-modo" data-olvide>¿Lo olvidaste?</button></div></div>`);
    document.body.appendChild(v);
    const err = $(".le-error", v);
    const intento = async clave => {
      const m = await probar(clave);
      if (m) { err.textContent = m; if (t.mal) t.mal(); else t.limpiar(); return; }
      sacar();
    };
    let t = teclado($(".cd-teclado", v), x.tipo, intento);
    $("[data-olvide]", v).onclick = () => {
      $(".cd-que", v).textContent = "Escribe la contraseña de tu cuenta"; $("[data-olvide]", v).hidden = true;
      $(".cd-teclado", v).innerHTML = '<form class="cd-pin"><input type="password" autocomplete="current-password" aria-label="Contraseña de tu cuenta"><div class="cd-fila"><button class="btn-aero" type="submit">Entrar</button></div></form><p class="nota">¿Tampoco te acuerdas? En el PC del servidor: Inicio ▸ Aló! ▸ «Cambiar una contraseña». Te pone una nueva y saca el candado.</p>';
      $("form", v).onsubmit = e => { e.preventDefault(); intento($("input", v).value); };
      t = { limpiar: () => { $("input", v).value = ""; } };
      $("input", v).focus();
    };
  }
  function sacar() {
    puesto = false; ultimo = Date.now();
    document.documentElement.classList.remove("con-candado");
    const v = $("#candado"); if (v) { v.classList.add("abriendo"); setTimeout(() => v.remove(), 320); }
    alAbrir.splice(0).forEach(f => f());
  }
  const S = () => App._S;
  const minutos = () => { const x = local(); return x && x.minutos != null ? x.minutos : 5; };
  function iniciar() {
    ["pointerdown", "keydown", "wheel", "touchstart"].forEach(t => Afuera.enTodos(d => d.addEventListener(t, () => { if (!puesto) ultimo = Date.now(); }, { passive: true, capture: true })));
    /* en una llamada no se bloquea (la cortaría a la vista) */
    const toca = () => { const m = minutos(); return m >= 0 && Date.now() - ultimo > m * 60000 && !$('.ventana[data-id="llamada"]'); };
    setInterval(() => { if (!puesto && local() && minutos() > 0 && toca()) poner(); }, 5000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") { if (local() && minutos() === 0 && !$('.ventana[data-id="llamada"]')) poner(); else ultimo = Math.min(ultimo, Date.now()); }
      else if (local() && toca()) poner();
    });
  }
  /* al abrir la app con la sesión guardada */
  function alPartir() { const x = local(); if (x && x.tipo) poner(); if (Matrix.sesion()) setTimeout(() => alDia(), 4000); }

  /* ---------- Opciones ▸ Seguridad ---------- */
  async function pintarOpciones(cont) {
    let tipo = (local() || {}).tipo || "", equipos = null;
    try { tipo = (await Matrix.alo("GET", "/_alo/candado")).tipo; equipos = (await Matrix.alo("GET", "/_alo/equipos")).equipos; } catch (e) { cont.innerHTML = `<p class="nota">El candado necesita que entres a tu servidor (0.8 o más nuevo).</p>`; return; }
    if (!cont.isConnected) return;
    const hace = t => (t ? haceCuanto(t) : "—");
    cont.innerHTML = `<p class="nota">${tipo ? "Tu candado es un <b>" + TIPOS[tipo].toLowerCase() + "</b>. Es el mismo en el PC y en el celu." : "Con un candado, nadie que tome tu celu o se siente en tu PC puede leer tus chats ni meter su celu en tu cuenta."}</p>
      <div class="cd-tipos">${Object.entries(TIPOS).map(([k, n]) => `<button type="button" class="btn" data-poner="${k}">${tipo === k ? "Cambiar " + n.toLowerCase() : tipo ? "Usar " + n.toLowerCase() : "Poner " + n.toLowerCase()}</button>`).join("")}${tipo ? '<button type="button" class="btn peligro" data-poner="">Sacar</button><button type="button" class="btn" data-ahora>Bloquear ahora</button>' : ""}</div>
      ${tipo ? `<label class="campo">Bloquear Aló! después de<select data-min>${TIEMPOS.map(([m, t]) => `<option value="${m}"${m === minutos() ? " selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}
      <h2 class="sec">Tu contraseña</h2><p class="nota">Aló! no la puede mostrar: guarda solo una huella, ni nosotros la vemos. Pero puedes poner una nueva.</p><button type="button" class="btn" data-clave>Cambiar mi contraseña</button>
      <h2 class="sec">Equipos con tu cuenta <small>(${equipos.length})</small></h2><div class="cd-equipos">${equipos.map(q => `<div class="cc-fila"><div class="cc-txt"><b>${esc(q.nombre || "Un equipo")}${q.este ? " · este" : ""}</b><small>Entró ${esc(hace(q.creado))}${q.visto ? " · usado " + esc(hace(q.visto)) : ""}</small></div>${q.este ? "" : `<button type="button" class="btn" data-cerrar="${esc(q.id)}">Cerrar</button>`}</div>`).join("")}</div>
      ${equipos.length > 1 ? '<button type="button" class="btn" data-cerrar-todos>Cerrar todos los demás</button>' : ""}`;
    cont.onclick = async e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.poner != null) return ventanaPoner(b.dataset.poner, tipo, () => pintarOpciones(cont));
      if (b.hasAttribute("data-ahora")) { Ventanas.cerrarTodas(); return poner(); }
      if (b.hasAttribute("data-clave")) return ventanaClave(tipo);
      if (b.dataset.cerrar || b.hasAttribute("data-cerrar-todos")) {
        if (!confirm(b.dataset.cerrar ? "¿Cerrar tu cuenta en ese equipo?" : "¿Cerrar tu cuenta en todos los demás equipos?")) return;
        try { await Matrix.alo("POST", "/_alo/equipos/cerrar", b.dataset.cerrar ? { id: b.dataset.cerrar } : { todos: true }); } catch (er) { App.toast({ titulo: "No se pudo", texto: er.message }); }
        pintarOpciones(cont);
      }
    };
    const m = $("[data-min]", cont); if (m) m.onchange = () => { const x = local(); if (x) { x.minutos = +m.value; guardar(x); } };
  }
  /* poner o cambiar: primero el de ahora, después el nuevo dos veces */
  function ventanaPoner(nuevo, actual, despues) {
    Ventanas.abrir({ id: "candado-poner", titulo: nuevo ? "Tu candado: " + TIPOS[nuevo].toLowerCase() : "Sacar el candado", icono: glifo("g-cuentas", ""), ancho: 400, alto: 520, sinMax: true, contenido: async cuerpo => {
      cuerpo.innerHTML = '<div class="v-scroll cd-ventana"></div>';
      const c = $(".cd-ventana", cuerpo);
      let vieja = "";
      const mandar = async clave => { const r = await Matrix.alo("POST", "/_alo/candado", { tipo: nuevo, clave, actual: vieja }); await recordar(nuevo, clave, r.puesto); Ventanas.cerrar("candado-poner"); App.toast({ titulo: "Candado", texto: nuevo ? "Listo: Aló! queda con llave." : "Aló! quedó sin candado." }); despues(); };
      while (actual && !vieja) {
        const r = await pedir(c, actual, "Primero, tu " + TIPOS[actual].toLowerCase() + " de ahora");
        try { await Matrix.alo("POST", "/_alo/candado/probar", { clave: r.clave }); vieja = r.clave; } catch (e) { r.mal(e.codigo === "ALO_CANDADO_ESPERA" ? "Demasiados intentos. Espera " + e.datos.segundos + " s." : "No es ese."); await new Promise(z => setTimeout(z, 900)); }
        if (!cuerpo.isConnected) return;
      }
      try {
        if (!nuevo) return await mandar("");
        for (;;) {
          const a = await pedir(c, nuevo, { patron: "Dibuja uno nuevo (4 cubos o más)", pin: "Escribe uno nuevo (4 números o más)", melodia: "Inventa una melodía (5 notas o más)" }[nuevo]);
          if (!formas[nuevo].test(a.clave)) { a.mal("Muy corto: hazlo más largo."); await new Promise(z => setTimeout(z, 1100)); continue; }
          if (/^(\d)\1+$/.test(a.clave) || "0123456789".includes(a.clave) || "9876543210".includes(a.clave)) { a.mal("Ese es de los primeros que prueban. Elige otro."); await new Promise(z => setTimeout(z, 1500)); continue; }
          const b = await pedir(c, nuevo, "Otra vez, para estar seguros");
          if (a.clave !== b.clave) { b.mal("No salió igual. Partamos de nuevo."); await new Promise(z => setTimeout(z, 1300)); continue; }
          return await mandar(a.clave);
        }
      } catch (e) { c.innerHTML = `<p class="nota">No se pudo: ${esc(e.message)}</p>`; }
    } });
  }
  function ventanaClave(tipo) {
    const pc = Entrada.enPC();
    Ventanas.abrir({ id: "clave-nueva", titulo: "Cambiar mi contraseña", icono: glifo("g-cuentas", ""), ancho: 400, alto: 430, sinMax: true, contenido: cuerpo => {
      cuerpo.innerHTML = `<form class="v-scroll cd-ventana">${pc ? '<p class="nota">Estás en tu PC: no necesitas la de antes.</p>' : '<label class="campo">La de ahora<input type="password" name="vieja" autocomplete="current-password" required></label>'}
        <label class="campo">La nueva (6 caracteres o más)<input type="password" name="nueva" autocomplete="new-password" minlength="6" required></label><label class="campo">Otra vez<input type="password" name="otra" autocomplete="new-password" required></label>
        <div class="cd-abrir"></div><div class="le-error" role="alert"></div><div class="le-botones"><button class="btn-aero" type="submit">Guardar</button></div></form>`;
      const f = $("form", cuerpo), mal = t => { $(".le-error", f).textContent = t; };
      f.onsubmit = async e => {
        e.preventDefault();
        if (f.nueva.value.length < 6) return mal("Tiene que tener 6 caracteres o más.");
        if (f.nueva.value !== f.otra.value) return mal("Las dos nuevas no son iguales.");
        const u = Matrix.sesion().usuario, listo = () => { Ventanas.cerrar("clave-nueva"); App.toast({ titulo: "Contraseña", texto: "Lista tu contraseña nueva. Tu usuario es " + u.slice(1).split(":")[0] + "." }); };
        try {
          if (!pc) { await Matrix.alo("POST", "/_matrix/client/v3/account/password", { new_password: f.nueva.value, auth: { type: "m.login.password", password: f.vieja.value } }); return listo(); }
          let r = await window.aloClaveNueva(u, f.nueva.value);
          while (r.errcode && /^ALO_CANDADO/.test(r.errcode)) {
            if (r.errcode !== "ALO_CANDADO") mal(r.errcode === "ALO_CANDADO_ESPERA" ? "Demasiados intentos. Espera " + r.segundos + " s." : "No es ese.");
            const k = await pedir($(".cd-abrir", f), r.tipo || tipo, "Abre tu candado para cambiarla");
            r = await window.aloClaveNuevaCon(u, f.nueva.value, k.clave);
          }
          r.error ? mal(r.error) : listo();
        } catch (er) { mal(er.status === 401 ? "La contraseña de ahora no es esa." : er.message); }
      };
    } });
  }
  return { iniciar, alPartir, poner, sacar, puesto: () => puesto, pedir, pintarOpciones, probar, recordar, local, TIPOS, teclado };
})();
