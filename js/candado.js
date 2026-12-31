/* ALÓ! · candado.js — la ventana Privacidad y el candado de Aló! (0.8; 0.9.13): patrón, contraseña, PIN o melodía. Uno solo para tu cuenta: el mismo en el PC y el celu.
   · Es opcional, y tú eliges cada cuánto lo pide: cada vez que abres Aló!, cuando dejas de usarlo, cada tantos días (hasta 30) o cada tantas horas de uso juntas.
   · En el PC también lo pide para entrar con un clic, cambiar la contraseña y dejar entrar un celu (lo revisa el servidor).
   · Aquí se guarda solo una huella con sal (PBKDF2, 210.000 vueltas) para poder abrirlo sin internet.
   Lo que protege: que alguien que toma tu celu o se sienta en tu PC lea tus chats. Lo que NO: a quien pueda abrir los archivos
   de tu Windows (para eso es la clave de Windows). */
"use strict";
const Candado = (() => {
  const VUELTAS = 210000, TIPOS = { patron: "Patrón", clave: "Contraseña", pin: "PIN", melodia: "Melodía" };
  /* cada cuánto lo pide. m = minutos sin usarlo (0: apenas sales; -1: solo al abrir) · d = días · h = horas de uso juntas */
  const CADA = [["Siempre", [["m0", "Cada vez que lo abro o vuelvo"], ["m-1", "Cada vez que parte Aló!"]]], ["Cuando dejo de usarlo", [["m1", "Después de 1 minuto"], ["m5", "Después de 5 minutos"], ["m15", "Después de 15 minutos"], ["m60", "Después de 1 hora"]]],
    ["Cada tantos días", [["d1", "Una vez al día"], ["d3", "Cada 3 días"], ["d7", "Una vez a la semana"], ["d14", "Cada 14 días"], ["d30", "Cada 30 días"]]], ["Por horas de uso juntas", [["h2", "Cada 2 horas de uso"], ["h5", "Cada 5 horas de uso"], ["h10", "Cada 10 horas de uso"], ["h24", "Cada 24 horas de uso"], ["h72", "Cada 72 horas de uso"]]]];
  let puesto = false, ultimo = Date.now(), alAbrir = [];
  const local = () => Almacen.leer("candado", null); /* { tipo, sal, huella, puesto, minutos, cada, abierto, usado, fallas, hasta } */
  const guardar = x => { const habia = !!local(); Almacen.escribir("candado", x); if (habia !== !!x) App.avisosCelu(); }; /* con candado, los avisos del celu no cuentan quién ni qué */
  const hex = b => Array.from(new Uint8Array(b)).map(x => x.toString(16).padStart(2, "0")).join("");

  async function huellaDe(clave, sal) {
    const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave), "PBKDF2", false, ["deriveBits"]);
    return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(sal), iterations: VUELTAS }, k, 256));
  }
  async function recordar(tipo, clave, cuando) {
    if (!tipo || !(window.crypto && crypto.subtle)) return guardar(null);
    const sal = hex(crypto.getRandomValues(new Uint8Array(16))), antes = local() || {};
    guardar({ tipo, sal, huella: await huellaDe(clave, sal), puesto: cuando || 0, minutos: antes.minutos == null ? 5 : antes.minutos, cada: antes.cada || "", abierto: Date.now(), usado: 0, fallas: 0, hasta: 0 });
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
  const formas = { patron: /^[1-9]{4,9}$/, clave: /^.{4,40}$/, pin: /^\d{4,12}$/, melodia: /^[1-8]{5,16}$/ };

  /* ---------- el teclado de cada tipo: llama a listo(clave) ---------- */
  function teclado(caja, tipo, listo) {
    if (tipo === "patron") return patron(caja, listo);
    if (tipo === "melodia") return melodia(caja, listo);
    if (tipo === "clave") {
      caja.innerHTML = '<form class="cd-pin cd-clave"><input type="password" autocomplete="off" maxlength="40" aria-label="Contraseña"><div class="cd-fila"><button type="submit" class="btn-aero">Listo</button></div></form>';
      const i = $("input", caja); $("form", caja).addEventListener("submit", e => { e.preventDefault(); const v = i.value; i.value = ""; if (v) listo(v); }); setTimeout(() => i.focus(), 60);
      return { limpiar: () => { i.value = ""; i.focus(); } };
    }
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
    let camino = [], dibujando = false, ultimo = null;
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
    /* 0.9.14.2 · entre un movimiento y otro se mira todo el pedazo: en un equipo lento llegan salteados, y un cubo por el que pasaste no contaba */
    const hasta = p => { const a = ultimo || p, n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / 10)); for (let k = 1; k <= n; k++) mirar([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]); ultimo = p; };
    const limpiar = () => { camino = []; ultimo = null; svg.classList.remove("mal"); pintar(); };
    const soltar = () => { if (!dibujando) return; dibujando = false; pintar(); const c = camino.join(""); if (c) listo(c); };
    svg.addEventListener("pointerdown", e => { e.preventDefault(); limpiar(); dibujando = true; try { svg.setPointerCapture(e.pointerId); } catch (er) { /* igual sirve */ } const p = punto(e); hasta(p); pintar(p); });
    svg.addEventListener("pointermove", e => { if (!dibujando) return; (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).concat(e).forEach(x => hasta(punto(x))); pintar(punto(e)); });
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
      <img src="img/logo.svg" alt="" class="cd-logo"><b class="cd-quien">${esc(c.nombre || "Aló!")}</b><p class="cd-que">${{ patron: "Dibuja tu patrón", clave: "Escribe tu contraseña", pin: "Escribe tu PIN", melodia: "Toca tu melodía" }[x.tipo]}</p>
      <div class="cd-teclado"></div><div class="le-error" role="alert"></div><button type="button" class="lg-modo" data-olvide>¿Lo olvidaste?</button></div></div>`);
    document.body.appendChild(v);
    const err = $(".le-error", v);
    const intento = async clave => {
      const m = await probar(clave);
      if (m) { err.textContent = m; if (t.mal) t.mal(); else t.limpiar(); return; }
      const y = local(); if (y) { y.abierto = Date.now(); y.usado = 0; guardar(y); } usando = 0;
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
  /* 0.9.13 · «desde cada vez que se abre hasta cada 30 días, o tantas horas acumuladas» (Vicente). Las horas son las que de verdad usas Aló!: con la app a la vista y moviéndote */
  let usando = 0; const cadaCuanto = () => (local() || {}).cada || "m" + minutos();
  function vencio(x) { const n = parseInt(x.cada.slice(1), 10); return x.cada[0] === "d" ? Date.now() - (x.abierto || 0) >= n * 864e5 || Date.now() < (x.abierto || 0) - 6e5 /* le atrasaron el reloj */ : (x.usado || 0) + usando >= n * 36e5; }
  const sumarUso = () => { if (usando < 1000) return; const x = local(); if (x) { x.usado = (x.usado || 0) + usando; guardar(x); } usando = 0; };
  function iniciar() {
    ["pointerdown", "keydown", "wheel", "touchstart"].forEach(t => Afuera.enTodos(d => d.addEventListener(t, () => { if (!puesto) ultimo = Date.now(); }, { passive: true, capture: true })));
    /* en una llamada no se bloquea (la cortaría a la vista) */
    const enLlamada = () => !!$('.ventana[data-id="llamada"]'), porTiempo = () => /^[dh]/.test((local() || {}).cada || "");
    /* por días u horas no te corta a medio escribir: espera a que pares un minuto, o a que vuelvas */
    const toca = () => { if (enLlamada()) return false; if (porTiempo()) return vencio(local()) && Date.now() - ultimo > 60000; const m = minutos(); return m >= 0 && Date.now() - ultimo > m * 60000; };
    setInterval(() => {
      if (puesto || !local()) return; if (document.visibilityState === "visible" && Date.now() - ultimo < 60000) { usando += 5000; if (usando >= 60000) sumarUso(); }
      if ((porTiempo() || minutos() > 0) && toca()) poner();
    }, 5000);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") { sumarUso(); if (local() && !porTiempo() && minutos() === 0 && !enLlamada()) poner(); else ultimo = Math.min(ultimo, Date.now()); }
      else if (porTiempo() && !enLlamada() && vencio(local())) poner();
      else if (local() && toca()) poner();
    });
  }
  /* al abrir la app con la sesión guardada */
  function alPartir() { const x = local(); if (x && x.tipo && !(/^[dh]/.test(x.cada || "") && !vencio(x))) poner(); if (Matrix.sesion()) setTimeout(() => alDia(), 4000); }

  /* ---------- lo que queda guardado en el disco (servidor/cofre.go, 0.9.14) ---------- */
  const QUIEN = { windows: "La llave la cuida tu cuenta de Windows: si alguien copia la carpeta de Aló!, o saca el disco, no puede leer nada. No protege de un virus que corra con tu usuario.", equipo: "La llave queda en la carpeta privada de Aló!, a la que las demás apps no pueden entrar." };
  async function pintarCofre(c) {
    let r; try { r = await Matrix.alo("GET", "/_alo/cofre"); } catch (e) { return; /* servidor de antes */ } if (!c.isConnected || !r.cifrado) return;
    const listo = r.mensajes && r.medios >= 1, apps = r.apps && r.apps.con && !r.apps.sin /* las sesiones de WhatsApp, Instagram… (0.9.14.1) */, av = r.mensajes ? Math.max(.03, r.medios) : .01;
    c.innerHTML = `<h2 class="sec">Lo que queda guardado</h2><div class="cf"><i class="cf-luz ${listo ? "si" : "va"}"></i><div><b>${listo ? (apps ? "Tus mensajes, tus fotos y las sesiones de tus apps están cifrados" : "Tus mensajes y tus fotos están cifrados") : r.mensajes ? "Mensajes, listos. Cifrando tus fotos: " + Math.floor(av * 100) + " %" : "Cifrando tus mensajes…"}</b>
      ${listo ? "" : `<span class="cf-barra"><i style="transform:scaleX(${av.toFixed(3)})"></i></span><small>Va de a poco, para no molestarte. Puedes seguir usando Aló! y apagar el PC: sigue donde quedó.</small>`}</div></div><p class="nota">${QUIEN[r.como] || ""}</p>${r.dueno ? '<button type="button" class="btn" data-rescate>Ver mi código de rescate</button><div class="cf-cod" aria-live="polite"></div>' : ""}`;
    const b = $("[data-rescate]", c), q = $(".cf-cod", c);
    if (b) b.onclick = async () => {
      b.disabled = true; let clave = "", tipo = "";
      for (;;) {
        try {
          const x = await Matrix.alo("POST", "/_alo/cofre/rescate", { clave }); q.innerHTML = `<code>${esc(x.codigo)}</code><p class="nota">Anótalo fuera de este equipo. Sirve si reinstalas Windows o se rompe tu cuenta: sin esta cuenta y sin este código, nadie puede abrir lo guardado. Ni tú, ni nosotros.</p><button type="button" class="btn" data-copia>Copiar</button>`;
          $("[data-copia]", q).onclick = e => { try { navigator.clipboard.writeText(x.codigo); e.target.textContent = "¡Copiado!"; } catch (er) { prompt("Tu código de rescate:", x.codigo); } }; b.hidden = true; return;
        } catch (e) {
          if (!/^ALO_CANDADO/.test(e.codigo || "")) { q.innerHTML = `<p class="nota">${esc(e.message)}</p>`; b.disabled = false; return; }
          tipo = (e.datos || {}).tipo || tipo || "pin"; const mal = e.codigo === "ALO_CANDADO_ESPERA" ? "Demasiados intentos. Espera " + e.datos.segundos + " s." : e.codigo === "ALO_CANDADO_MAL" ? "No es ese." : "";
          const k = pedir(q, tipo, "Abre tu candado para verlo"); $(".le-error", q).textContent = mal; clave = (await k).clave; if (!c.isConnected) return;
        }
      }
    };
    if (!listo) setTimeout(() => { if (c.isConnected && !$(".cd-pedir, code", c)) pintarCofre(c); }, 5000);
  }
  /* este equipo perdió la llave (Windows reinstalado, o la carpeta vino de otro PC): se abre con el código. hs: el servidor de este mismo equipo */
  function rescate(hs) {
    Ventanas.abrir({ id: "rescate", titulo: "Tus chats están con llave", icono: glifo("g-candado", ""), ancho: 440, alto: 360, sinMax: true, contenido: c => {
      c.innerHTML = `<form class="v-scroll cd-ventana"><p>Tus chats guardados están cifrados, y este equipo perdió la llave. Pasa si se reinstaló Windows o si copiaste la carpeta desde otro PC.</p><label class="campo">Tu código de rescate<input type="text" name="cod" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"></label><p class="nota">Está en el otro equipo, o donde lo anotaste: Privacidad ▸ Ver mi código de rescate.</p><div class="le-error" role="alert"></div><div class="le-botones"><button type="submit" class="btn-aero">Abrir mis chats</button></div></form>`;
      const f = $("form", c), mal = $(".le-error", c);
      f.onsubmit = async e => {
        e.preventDefault(); const b = $("[type=submit]", f); b.disabled = true; mal.textContent = "";
        try { const r = await fetch(hs.replace(/\/$/, "") + "/_alo/cofre/abrir", { method: "POST", body: JSON.stringify({ codigo: f.cod.value }) }), j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "No se pudo abrir."); Ventanas.cerrar("rescate"); App.toast({ titulo: "Abiertos 🔓", texto: "Ese era. Tus chats ya vienen." }); }
        catch (er) { mal.textContent = er instanceof TypeError ? "Tu servidor no contesta. Prueba en un momento." : er.message; b.disabled = false; }
      }; setTimeout(() => f.cod.focus(), 80);
    } });
  }
  /* se avisa sin tapar nada: un globito que se puede tocar */
  let avisado = 0; function cerradoConLlave(hs) { if (Date.now() - avisado < 60000 || $('.ventana[data-id="rescate"]')) return; avisado = Date.now(); App.toast({ titulo: "Tus chats están con llave 🔒", texto: "Este equipo perdió la llave. Toca aquí para abrirlos con tu código de rescate.", dura: 55000, alClick: () => rescate(hs) }); }

  /* ---------- la ventana Privacidad (menú de Aló! ▸ Privacidad) ---------- */
  function privacidad() {
    Ventanas.abrir({ id: "privacidad", titulo: "Privacidad", icono: glifo("g-candado", ""), ancho: 480, alto: 640, contenido: cuerpo => {
      cuerpo.innerHTML = `<div class="v-scroll"><h2 class="sec">Tu candado <small>(opcional)</small></h2><div id="opCandado"><p class="nota">${Matrix.sesion() ? "Un segundo…" : "El candado es de tu cuenta de Aló!: entra primero a ella."}</p></div><div id="opCofre"></div></div>`; if (Matrix.sesion()) { pintarOpciones($("#opCandado", cuerpo)); pintarCofre($("#opCofre", cuerpo)); }
    } });
  }
  async function pintarOpciones(cont) {
    let tipo = (local() || {}).tipo || "", equipos = null;
    try { tipo = (await Matrix.alo("GET", "/_alo/candado")).tipo; equipos = (await Matrix.alo("GET", "/_alo/equipos")).equipos; } catch (e) { cont.innerHTML = `<p class="nota">Tu servidor de Aló! no contesta ahora. ${tipo ? "Tu candado sigue puesto en este equipo." : "Prueba de nuevo en un momento."}</p>`; return; }
    if (!cont.isConnected) return;
    const hace = t => (t ? haceCuanto(t) : "—");
    cont.innerHTML = `<p class="nota">${tipo ? "Tu candado es un <b>" + TIPOS[tipo].toLowerCase() + "</b>. Es el mismo en el PC y en el celu." : "Con un candado, nadie que tome tu celu o se siente en tu PC puede leer tus chats ni meter su celu en tu cuenta. Además, los avisos del celu dejan de contar quién te escribió y qué."}</p>
      <div class="cd-tipos">${Object.entries(TIPOS).map(([k, n]) => `<button type="button" class="btn" data-poner="${k}">${tipo === k ? "Cambiar" : tipo ? "Usar" : "Poner"} ${n === "PIN" ? n : n.toLowerCase()}</button>`).join("")}${tipo ? '<button type="button" class="btn peligro" data-poner="">Sacar</button><button type="button" class="btn" data-ahora>Bloquear ahora</button>' : ""}</div>
      ${tipo ? `<label class="campo">¿Cada cuánto te lo pide? <small>(en este equipo)</small><select data-cada>${CADA.map(([g, l]) => `<optgroup label="${g}">${l.map(([k, t]) => `<option value="${k}"${k === cadaCuanto() ? " selected" : ""}>${t}</option>`).join("")}</optgroup>`).join("")}</select></label><p class="nota" data-falta>${cuandoToca()}</p>` : ""}
      <h2 class="sec">La contraseña de tu cuenta</h2><p class="nota">Aló! no la puede mostrar: guarda solo una huella, ni nosotros la vemos. Pero puedes poner una nueva.</p><button type="button" class="btn" data-clave>Cambiar mi contraseña</button>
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
    const m = $("[data-cada]", cont); if (m) m.onchange = () => { const x = local(); if (!x) return; const v = m.value; if (v[0] === "m") { x.minutos = +v.slice(1); x.cada = ""; } else { x.cada = v; x.abierto = Date.now(); x.usado = 0; usando = 0; } guardar(x); const f = $("[data-falta]", cont); if (f) f.textContent = cuandoToca(); };
  }
  function cuandoToca() {
    const x = local(); if (!x || !/^[dh]/.test(x.cada || "")) return ""; const n = parseInt(x.cada.slice(1), 10);
    if (x.cada[0] === "h") { const q = Math.max(0, n * 36e5 - (x.usado || 0) - usando); return "Te lo pide en " + (q >= 36e5 ? Math.round(q / 36e5) + (Math.round(q / 36e5) === 1 ? " hora" : " horas") : Math.max(1, Math.round(q / 6e4)) + " minutos") + " más de uso."; }
    return "Te lo pide de nuevo el " + new Date((x.abierto || 0) + n * 864e5).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" }) + ".";
  }
  /* poner o cambiar: primero el de ahora, después el nuevo dos veces */
  function ventanaPoner(nuevo, actual, despues) {
    Ventanas.abrir({ id: "candado-poner", titulo: nuevo ? "Tu candado: " + TIPOS[nuevo].toLowerCase() : "Sacar el candado", icono: glifo("g-candado", ""), ancho: 400, alto: 520, sinMax: true, contenido: async cuerpo => {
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
          const a = await pedir(c, nuevo, { patron: "Dibuja uno nuevo (4 cubos o más)", clave: "Escribe una nueva (4 letras o más)", pin: "Escribe uno nuevo (4 números o más)", melodia: "Inventa una melodía (5 notas o más)" }[nuevo]);
          if (!formas[nuevo].test(a.clave)) { a.mal("Muy corto: hazlo más largo."); await new Promise(z => setTimeout(z, 1100)); continue; }
          if (/^(.)\1+$/.test(a.clave) || "0123456789".includes(a.clave) || "9876543210".includes(a.clave) || /^(password|contrase[nñ]a|qwerty|abcd\w*|hola\d*)$/i.test(a.clave)) { a.mal("Ese es de los primeros que prueban. Elige otro."); await new Promise(z => setTimeout(z, 1500)); continue; }
          const b = await pedir(c, nuevo, "Otra vez, para estar seguros");
          if (a.clave !== b.clave) { b.mal("No salió igual. Partamos de nuevo."); await new Promise(z => setTimeout(z, 1300)); continue; }
          return await mandar(a.clave);
        }
      } catch (e) { c.innerHTML = `<p class="nota">No se pudo: ${esc(e.message)}</p>`; }
    } });
  }
  function ventanaClave(tipo) {
    const pc = Entrada.enPC();
    Ventanas.abrir({ id: "clave-nueva", titulo: "Cambiar mi contraseña", icono: glifo("g-candado", ""), ancho: 400, alto: 430, sinMax: true, contenido: cuerpo => {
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
  return { iniciar, privacidad, rescate, cerradoConLlave, alPartir, poner, sacar, puesto: () => puesto, pedir, pintarOpciones, probar, recordar, local, TIPOS, teclado };
})();
