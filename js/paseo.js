/* ALÓ! · paseo.js — el Paseo por Aló! (0.9.4, pedido de Vicente): como el «Paseo por Windows XP». Escenas animadas con voz, y partes «de la mano» donde
   el foco se pone sobre el botón de verdad y tú lo aprietas. Se practica en una conversación de mentira que vive solo mientras dura: nada le llega a nadie.
   La voz está grabada en voz/*.mp3 (igual en el PC, Android y iPhone). Para cambiarla, se graba el mismo texto con el mismo nombre: scripts/voz/LEEME.md */
"use strict";
const Paseo = (() => {
  const G = {
    voz: '<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3zM16 8a5.500 5.500 0 0 1 0 8M18.500 5a9.500 9.500 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M3 9h4l6-5v16l-6-5H3z"/></svg>',
    muda: '<svg viewBox="0 0 24 24"><path d="M3 9h4l6-5v16l-6-5H3z"/><path d="m16.500 9 5 6m0-6-5 6" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>',
    pausa: '<svg viewBox="0 0 24 24"><path d="M6 4h4.500v16H6zM13.500 4H18v16h-4.500z"/></svg>', sigue: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',
    ant: '<svg viewBox="0 0 24 24"><path d="M18 4v16L7 12zM4 4h3v16H4z"/></svg>', prox: '<svg viewBox="0 0 24 24"><path d="M6 4v16l11-8zM17 4h3v16h-3z"/></svg>',
    mano: '<svg viewBox="0 0 48 56"><path d="M17 30V8a4.500 4.500 0 0 1 9 0v16l12.500 3.200c3 .8 4.500 3 4 6L40 48c-.6 3-3 5-6 5H22c-2.500 0-4.500-1-6-3L5.500 35.500c-3-4.500 2.500-8.500 6-5z" fill="#fff" stroke="#23303c" stroke-width="2.600" stroke-linejoin="round"/><path d="M26 25v7M31 26v6.500M36 27.500V33" stroke="#23303c" stroke-width="2" stroke-linecap="round"/></svg>',
  };
  const ico = r => `<svg viewBox="0 0 32 32" aria-hidden="true"><use href="#r-${r}"/></svg>`;
  const S = () => App._S, chat = () => S().chats.paseo, mios = () => (chat() ? chat().mensajes.filter(m => m.de === "yo") : []);

  /* ---------- las escenas animadas ---------- */
  const ESCENAS = {
    hola: () => `<div class="e-hola"><i class="onda"></i><i class="onda"></i><i class="onda"></i><img class="fono" src="img/logo.webp" alt=""><span class="letras"><img src="img/alo-letras.webp" alt="Aló!"><i></i></span></div>`,
    todo: () => `<div class="e-todo"><div class="giro">${["wa", "ig", "tg", "fb", "mail"].map((r, i) => `<span style="--k:${i}"><i>${ico(r)}</i></span>`).join("")}<img src="img/logo.webp" alt=""></div>
      <div class="lista vidrio">${[["wa", "Mamá", "¿Llegaste bien?", "🌷"], ["ig", "Cami", "Respondió tu historia: 😂😂", "🌻"], ["tg", "Feña", "Ahora sí compila 🐧", "🐧"], ["mail", "La U", "Se suspende la prueba del lunes", "📚"]].map(([r, n, t, e], i) => `<div style="--k:${i}"><b class="cara">${e}<i>${ico(r)}</i></b><span><b>${n}</b><small>${t}</small></span></div>`).join("")}</div></div>`,
    estados: () => `<div class="e-estados"><div class="cel vidrio"><div class="foto"><i class="sol"></i><i class="cerro"></i><i class="cerro b"></i><b>Atardecer en Valpo</b></div><span class="sube">Subiendo a tus redes…</span></div><div class="van">${[["ig", "Instagram"], ["wa", "WhatsApp"], ["tg", "Telegram"], ["alo", "Aló!"]].map(([r, n], i) => `<div class="vidrio" style="--k:${i}">${r === "alo" ? '<img src="img/logo-chico.webp" alt="">' : ico(r)}<b>${n}</b><em>✓</em></div>`).join("")}</div></div>`,
    salir: () => `<div class="e-salir"><div class="plano vidrio"><svg viewBox="0 0 320 210"><g class="calles"><path d="M0 40h320M0 95h320M0 150h320M50 0v210M115 0v210M180 0v210M250 0v210M0 200 200 0"/></g><path class="ruta" pathLength="100" d="M28 184 50 160V95h130V40h88"/><g class="micro"><rect x="-13" y="-8" width="26" height="16" rx="3"/><path d="M-9-5h18v6H-9z"/><circle cx="-7" cy="8" r="2.800"/><circle cx="7" cy="8" r="2.800"/></g><circle class="parto" cx="28" cy="184" r="6"/><path class="pin" d="M268 40c-9-12-13-17-13-23a13 13 0 0 1 26 0c0 6-4 11-13 23z"/><circle class="pin" cx="268" cy="17" r="4.500"/></svg><b>24 min · $795</b></div>
      <div class="radio vidrio"><i class="disco"></i><span><b>Tu música</b><small>Sonando ahora</small></span><div class="barras">${Array.from({ length: 14 }, (_, k) => `<i style="--k:${k}"></i>`).join("")}</div></div></div>`,
    tuyo: () => `<div class="e-tuyo"><div class="pc"><div class="tele vidrio"><img src="img/logo-chico.webp" alt=""><i class="cerrojo"><svg viewBox="0 0 40 48"><path class="arco" d="M10 22v-8a10 10 0 0 1 20 0v8" fill="none" stroke="#e8edf2" stroke-width="5" stroke-linecap="round"/><rect x="4" y="21" width="32" height="24" rx="4"/><circle cx="20" cy="31" r="3.500"/><path d="M18.500 32h3l1 7h-5z"/></svg></i></div><i class="pata"></i></div>${Array.from({ length: 5 }, (_, k) => `<i class="carta" style="--k:${k}">✉</i>`).join("")}<div class="fuera">${["Publicidad", "Algoritmo", "Pagar"].map((t, k) => `<span class="vidrio" style="--k:${k}">${t}</span>`).join("")}</div></div>`,
    unir: () => `<div class="e-unir"><div class="caras">${["wa", "ig", "tg"].map((r, k) => `<span style="--k:${k}"><i class="cara"><b>🌻</b></i><i class="de">${ico(r)}</i></span>`).join("")}</div><div class="junta vidrio"><b>Cata</b>${[["wa", "¿Llegaste?"], ["ig", "mira esta foto jaja"], ["wa", "te espero en el Metro"]].map(([r, x], k) => `<p style="--k:${k}">${ico(r)}<span>${x}</span></p>`).join("")}</div></div>`,
    llamada: () => `<div class="e-llamada"><i class="onda"></i><i class="onda"></i><div class="vid vidrio"><i class="cielo2"></i><i class="cabeza"></i><i class="hombros"></i><span class="yo2"><i class="cabeza"></i><i class="hombros"></i></span><b>02:47</b></div><div class="bts2"><i class="mic"></i><i class="cam"></i><i class="fin2"></i></div></div>`,
    musica: () => `<div class="e-musica"><div class="caja vidrio"><div class="cd"><i></i></div></div><div class="eq vidrio">${Array.from({ length: 12 }, (_, k) => `<i style="--k:${k};--v:${[.5, .8, .6, .95, .7, .4, .75, 1, .55, .85, .45, .65][k]}"></i>`).join("")}</div>${["♪", "♫", "♪", "♬"].map((n, k) => `<em style="--k:${k}">${n}</em>`).join("")}</div>`,
    videos: () => `<div class="e-videos"><div class="cinta">${["🏛️", "🎸", "🍳", "🔭", "⚽"].map((n, k) => `<span class="vidrio" style="--k:${k}"><i>${n}</i><b>${["52:10", "1:14:02", "18:33", "44:51", "27:05"][k]}</b></span>`).join("")}</div><div class="basta"><b>5</b><span>y se acaba</span></div></div>`,
    fin: () => `<div class="e-fin">${Array.from({ length: 26 }, (_, k) => `<i class="papel" style="--x:${(k * 37) % 100};--k:${k % 9};--c:${["#ea142c", "#68baff", "#5fc245", "#ffd24a", "#fff"][k % 5]}"></i>`).join("")}<img class="fono" src="img/logo.webp" alt=""><h2>¡Que suene el teléfono!</h2><div class="ps-fin-bts"><button type="button" class="btn-aero" data-p="conectar">Conectar mi primera app</button><button type="button" class="btn" data-p="otra">Ver de nuevo</button><button type="button" class="btn" data-p="salir">Listo</button></div></div>`,
  };

  /* ---------- el recorrido ---------- */
  const aloFuera = () => typeof Afuera !== "undefined" && Afuera.puede();
  const fila = () => $('#app .fila[data-chat="paseo"]');
  function guion() {
    const pc = !esMovil();
    return [
      { id: "hola", cap: "Hola", cine: "hola", t: "¡Aló! Qué bueno que contestaste", s: "Este es tu teléfono de siempre, pero con todos tus mensajes adentro." },
      { id: "todo", cap: "Hola", cine: "todo", t: "Todos suenan aquí", s: "WhatsApp, Instagram, Telegram, Messenger y tus correos. Cuando respondes, sale por la misma app por la que te escribieron." },

      { id: "orbe", cap: "Moverse", mira: () => ($("#orbe") && $("#orbe").offsetWidth ? $("#orbe") : null), t: "Este es el orbe", s: "Aquí vive todo: tus cuentas, el reproductor, el mapa y las opciones.", haz: "Tócalo", ya: () => !!$(".inicio"), espera: 900 },
      { id: "menu-cuentas", cap: "Moverse", antes: menu, ver: 1, mira: () => $(".inicio [data-m=cuentas]"), t: "Cuentas conectadas", s: "Desde aquí conectas WhatsApp, Instagram, Telegram, Messenger y tus correos. Una vez cada una." },
      { id: "menu-opciones", cap: "Moverse", antes: menu, ver: 1, mira: () => $(".inicio [data-m=opciones]"), t: "Opciones", s: "El tema claro u oscuro, los sonidos, el candado con PIN o patrón, y qué se muestra en los avisos." },
      { id: "menu-graficos", cap: "Moverse", antes: menu, ver: 1, mira: () => $(".inicio [data-m=graficos]"), t: "¿Se pone lento?", s: "Este botón baja los gráficos al tiro. Se vuelve a subir aquí mismo.", luego: cerrarTodo },
    ].concat(pc ? [{ id: "arbol", cap: "Moverse", antes: alChat, ver: 1, mira: () => $("#arbol") || $(".arbol"), t: "Tus apps, por separado", s: "«Todos los chats» las junta. O elige una sola, y ves nada más que esa." }] : []).concat([
      { id: "filtros", cap: "Moverse", antes: alChat, ver: 1, mira: () => $("#tipos") || $(".tipos"), t: "Filtros", s: "No leídos, contactos, grupos. Los archivados quedan arriba de la lista, y no suenan." },
      { id: "busca", cap: "Moverse", antes: alChat, mira: () => { const b = $("#buscar"); return b && (b.closest("label") || b); }, t: "Busca lo que sea", s: "Un nombre o una palabra de cualquier conversación, en todas tus apps a la vez.", haz: "Escribe «práctica»", ya: () => /pr[aá]c/i.test(S().busqueda || ""), espera: 1600, luego: sinBuscar },

      { id: "lista", cap: "Conversar", antes: alChat, mira: fila, t: "Tus conversaciones", s: "Te dejé una de práctica: nadie más la ve.", haz: "Ábrela", ya: () => S().actual === "paseo" },
      { id: "escribe", cap: "Conversar", antes: abrirlo, mira: () => $("#pChat .c-entrada"), t: "Contesta", s: "Escribe lo que quieras y mándalo.", haz: pc ? "Escribe y aprieta Enter" : "Escribe y mándalo", ya: () => mios().some(m => m.tipo !== "zumbido"), espera: 2600 },
      { id: "emo", cap: "Conversar", antes: abrirlo, mira: () => $("#pChat .c-barra [data-a=emo]"), t: "Emoticonos", s: "Los de ahora y los de MSN. También salen solos: :) (L) (Y)", haz: "Ábrelos", ya: () => !!$(".emo-panel"), espera: 2200, luego: () => { const p = $(".emo-panel"); if (p) p.remove(); } },
      { id: "adjuntar", cap: "Conversar", antes: abrirlo, ver: 1, mira: () => $("#pChat .c-barra [data-a=adjuntar]"), t: "Fotos, videos y archivos", s: "Hasta 100 MB. También puedes pegarlos o arrastrarlos al chat." },
      { id: "voz", cap: "Conversar", antes: abrirlo, ver: 1, mira: () => $("#pChat .c-barra [data-a=voz]"), t: "Notas de voz", s: "Grabas, te escuchas y la mandas. Las que te llegan se pueden poner a 1,5 o 2 veces." },
      { id: "lugar", cap: "Conversar", antes: abrirlo, ver: 1, mira: () => $("#pChat .c-barra [data-a=lugar]"), t: "Dónde estás", s: "Manda un lugar con su mapa, y llega bien en la app que sea." },
      { id: "stickers", cap: "Conversar", antes: abrirlo, ver: 1, mira: () => $("#pChat .c-barra [data-a=stickers]"), t: "Stickers", s: "Los de todas tus apps, juntos. Uno de WhatsApp sale igual por Instagram." },
      { id: "zumbido", cap: "Conversar", antes: abrirlo, mira: () => $("#pChat .c-barra [data-a=zumbido]"), t: "Lo mejor de los 2000", s: "El zumbido: le hace temblar la ventana al otro. Úsalo con cariño.", haz: "Apriétalo", ya: () => mios().some(m => m.tipo === "zumbido"), espera: 2600 },
      { id: "por", cap: "Conversar", antes: abrirlo, ver: 1, mira: () => $("#pChat [data-a=por]"), t: "¿Por cuál app?", s: "Si alguien te habla por WhatsApp y por Instagram, aquí los unes, y eliges por dónde le contestas." },
      { id: "unir", cap: "Conversar", cine: "unir", t: "Una persona, una conversación", s: "Los mensajes de todas sus apps quedan en orden. Y si no tiene Aló!, la invitas con un enlace." },
      { id: "trespuntos", cap: "Conversar", antes: alChat, mira: () => $('.fila[data-chat="paseo"] .f-menu'), t: "Lo que se puede con un chat", s: "Fijar, archivar, silenciar, ponerle su propio fondo, unirlo o bloquear. También con clic derecho, o dejándolo apretado.", haz: "Toca los tres puntos", ya: () => !!$(".menu-chat"), espera: 3400, luego: () => $$(".menu").forEach(m => m.remove()) },
    ]).concat(aloFuera() ? [{ id: "afuera", cap: "Conversar", antes: alChat, mira: fila, t: "Sácala de la app", s: "Cada conversación puede ser una ventana de verdad: la mueves por todo el PC.", haz: "Hazle doble clic", ya: () => Ventanas.existe("chat:paseo"), espera: 4200, luego: () => Ventanas.cerrar("chat:paseo") }] : []).concat([
      { id: "llamada", cap: "Conversar", cine: "llamada", t: "Llamadas y videollamadas", s: "De WhatsApp, Telegram y Aló!, sin salir de aquí. El teléfono y la cámara están arriba, en cada chat." },

      { id: "estados", cap: "Estados", cine: "estados", t: "Un estado, todas tus redes", s: "Lo subes una vez y se publica en todas. Cada una te muestra su ✓ cuando de verdad salió." },
      { id: "ver-estados", cap: "Estados", antes: alChat, mira: () => $$("[data-ir=estados]").find(b => b.offsetWidth), t: "Míralos aquí", s: "Los de WhatsApp, Instagram y Telegram, en un solo lugar.", haz: "Entra a Estados", ya: () => S().pestana === "estados", espera: 1000 },
      { id: "nuevo-estado", cap: "Estados", antes: aEstados, ver: 1, mira: () => $("[data-nuevo]"), t: "Sube el tuyo", s: "Una foto, un video o un texto con fondo. Eliges en qué apps sale.", luego: () => App.irAChats() },

      { id: "salir", cap: "Lo demás", cine: "salir", t: "El mapa", s: "Compara caminar, micro, auto y bici. Sabe de micros, Metro y tacos, y no le cuenta a nadie para dónde vas." },
      { id: "ver-mapa", cap: "Lo demás", antes: alChat, ver: 1, mira: () => abre("mapa"), t: "Está aquí", s: "Guarda tu casa y tu trabajo, y con un toque sale cómo llegar." },
      { id: "musica", cap: "Lo demás", cine: "musica", t: "Tu música", s: "Tus archivos, playlists, letras y un estudio con ecualizador. Y la Disquera: busca cualquier canción y déjala en tu biblioteca." },
      { id: "ver-musica", cap: "Lo demás", antes: alChat, ver: 1, mira: () => abre("musica"), t: "Está aquí", s: "Puedes cerrar el Reproductor: la música sigue. En diciembre te arma «Tu año en Aló!»." },
      { id: "videos", cap: "Lo demás", cine: "videos", t: "Videos, sin tragarte la tarde", s: "Cinco al día, de tus temas y de más de 10 minutos. Te dice por qué sale cada uno, y se acaba." },
      { id: "ver-videos", cap: "Lo demás", antes: alChat, ver: 1, mira: () => abre("videos"), t: "Está aquí", s: "Los reels y videos que te mandan también se ven adentro, sin saltar a otra app." },

      { id: "tuyo", cap: "Es tuyo", cine: "tuyo", t: "Y lo más importante: es tuyo", s: "Tus mensajes viven en tu computador, no en el nuestro. Sin publicidad, sin algoritmo y gratis." },
      { id: "fin", cap: "Es tuyo", cine: "fin", t: "", s: "Ahora conecta tu primera app, y que suene el teléfono." },
    ]);
  }
  /* lo que cada parada necesita a la vista antes de partir */
  const abre = k => $$(`[data-abre=${k}]`).find(b => b.offsetWidth);
  async function menu() { await new Promise(ok => setTimeout(ok, 140)); /* «Siguiente» cuenta como un clic afuera y cierra el menú: se espera y se abre de nuevo */ if (!$(".inicio")) { const o = $("#orbe"); if (o) o.click(); } }
  async function aEstados() { cerrarTodo(); if (S().pestana !== "estados") App.irA("estados"); }
  function sinBuscar() { const b = $("#buscar"); if (b && b.value) { b.value = ""; b.dispatchEvent(new Event("input", { bubbles: true })); } S().busqueda = ""; }
  async function alChat() { cerrarTodo();  if (S().pestana !== "chats") App.irAChats(); if (esMovil() && $(".app.en-chat")) { const b = $("#pChat [data-a=atras]"); if (b) b.click(); } S().busqueda = ""; }
  async function abrirlo() { if (S().actual !== "paseo") window.aloAbrirChat("paseo"); }

  /* ---------- la conversación de práctica ---------- */
  const responde = t => (/\?/.test(t) ? "Buena pregunta 😎 Eso te lo contesta la gente de verdad." : /^(hola|alo|al[oó]|wena|buena)/i.test(t.trim()) ? "¡Aló! ¿Con quién hablo? 📞" : "¡Te leo fuerte y claro! 📞✨");
  const CON = {
    enviar: async (ch, m) => { setTimeout(() => chat() && App.escribiendo("paseo", true, ""), 350); setTimeout(() => { if (!chat()) return; App.escribiendo("paseo", false, ""); App.recibir("paseo", { id: uid(), de: "el", t: Date.now(), texto: responde(m.texto || "") }, { sinAviso: true }); Sonido.tocar("mensaje"); }, 1300); return {}; },
    zumbido: async () => { setTimeout(() => { if (chat()) { S().zumbidoDe.paseo = 0; App.zumbidoRecibido("paseo"); } }, 1300); },
    teclear: () => {}, leer: () => {}, leido: () => {}, reaccionar: async () => ({}), borrar: async () => ({}), editar: async () => ({}),
  };
  function ponerPractica() {
    App.practica({ id: "paseo", persona: "paseo", con: "paseo", red: "alo", nombre: "Práctica de Aló!", estado: "en_linea", mensaje: "Aquí no te ve nadie 🙈", emoji: "📞", fondo: "f2", historias: [] },
      { id: "paseo", contacto: "paseo", red: "alo", con: "paseo", fijado: true, noLeidos: 1, mensajes: [{ id: "paseo1", de: "el", t: Date.now(), texto: "¡Hola! Yo soy de práctica 👋 Escríbeme lo que quieras." }] }, CON);
  }
  function sacarPractica() { if (Ventanas.existe("chat:paseo")) Ventanas.cerrar("chat:paseo"); if (chat()) { App.quitarChat("paseo"); delete S().contactos.paseo; } }

  /* ---------- el motor ---------- */
  let el = null, paradas = [], i = 0, audio = null, reloj = 0, vuelta = 0, turno = 0, pausado = false, conVoz = true, viva = null, alSalir = [];
  const q = s => $(s, el);
  function tapa() { /* antes de partir: la portada (el navegador pide un toque para dejar sonar la voz). El destello de las letras parte aquí a propósito: la tarjeta de video
       prepara ese efecto la primera vez que se usa (1 a 2 s en el PC de Vicente) y así no traba la primera escena */
    el.className = "ps portada";
    q(".ps-escena").innerHTML = `<div class="e-portada"><img class="fono" src="img/logo.webp" alt=""><h1><small>Paseo por</small><span class="letras"><img src="img/alo-letras.webp" alt="Aló!"><i></i></span></h1><p>Cada parte y cada botón, de la mano. Unos cinco minutos, y te sales cuando quieras.</p><div class="ps-fin-bts"><button type="button" class="btn-aero grande" data-p="partir">${G.sigue} Empezar</button><button type="button" class="btn" data-p="salir">Ahora no</button></div></div>`;
    q("[data-p=partir]").focus();
  }
  function abrir() {
    if (el || Candado.puesto()) return;
    cerrarTodo(); conVoz = Almacen.leer("paseoVoz", true) !== false; paradas = guion(); i = 0; pausado = false;
    const caps = [...new Set(paradas.map(p => p.cap))];
    el = nodo(`<div class="ps" id="paseo" role="dialog" aria-modal="true" aria-label="Paseo por Aló!"><div class="ps-cielo" aria-hidden="true"><i></i><i></i><i></i></div><div class="ps-escena"></div>
      <i class="ps-tope"></i><i class="ps-tope"></i><i class="ps-tope"></i><i class="ps-tope"></i><i class="ps-aro" aria-hidden="true"></i><span class="ps-mano" aria-hidden="true">${G.mano}</span>
      <div class="ps-globo"><b class="ps-t"></b><p class="ps-s" aria-live="polite"></p><div class="ps-haz"></div></div>
      <div class="ps-barra"><button type="button" class="orbe-nav" data-p="ant" aria-label="Atrás" title="Atrás">${G.ant}</button><button type="button" class="orbe-nav" data-p="pausa" aria-label="Pausa" title="Pausa">${G.pausa}</button><button type="button" class="orbe-nav" data-p="prox" aria-label="Siguiente" title="Siguiente">${G.prox}</button>
        <ol class="ps-caps">${caps.map(c => `<li data-cap="${c}"><b>${c}</b>${paradas.filter(p => p.cap === c).map(p => `<i data-k="${paradas.indexOf(p)}"><u></u></i>`).join("")}</li>`).join("")}</ol>
        ${VOZ ? `<button type="button" class="orbe-nav" data-p="voz" aria-label="Voz" title="Voz">${conVoz ? G.voz : G.muda}</button>` : ""}<button type="button" class="btn" data-p="salir">Salir</button></div></div>`);
    document.body.appendChild(el); Fondo.ceder("paseo", true); if (typeof Reproductor !== "undefined" && Reproductor.callar) Reproductor.callar(true);
    el.addEventListener("click", e => {
      const b = e.target.closest("[data-p],[data-k]"); if (!b) return; const p = b.dataset.p;
      if (b.dataset.k) return ir(+b.dataset.k);
      if (p === "partir") { try { Sonido.despertar(); } catch (er) { /* sin sonido */ } ponerPractica(); ir(0); } else if (p === "salir") salir(); else if (p === "ant") ir(Math.max(0, i - 1)); else if (p === "prox" || p === "saltar") ir(i + 1);
      else if (p === "pausa") pausa(!pausado); else if (p === "otra") { sacarPractica(); ponerPractica(); ir(0); } else if (p === "conectar") { salir(); setTimeout(() => (Matrix.sesion() ? Puentes.abrir({}) : App.abrirCuentas()), 450); /* cuando el Paseo ya se fue: si no, la ventana quedaba atrás */ }
      else if (p === "voz") { conVoz = !conVoz; Almacen.escribir("paseoVoz", conVoz); b.innerHTML = conVoz ? G.voz : G.muda; if (audio) audio.muted = !conVoz; }
    });
    document.addEventListener("keydown", teclas, true); tapa();
  }
  const teclas = e => {
    if (!el) return; const enChat = /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); salir(); }
    else if (!enChat && !el.classList.contains("portada")) { if (e.key === "ArrowRight") ir(i + 1); else if (e.key === "ArrowLeft") ir(Math.max(0, i - 1)); else if (e.key === " " && e.target.tagName !== "BUTTON") { e.preventDefault(); pausa(!pausado); } }
  };
  function cerrarTodo() { const m = $(".inicio"); if (m) m.remove(); }
  function callar() { clearTimeout(reloj); cancelAnimationFrame(vuelta); if (audio) { audio.onended = null; audio.pause(); audio = null; } }
  /* la voz de Aló!, ella o él: se elige en Opciones (scripts/voz/LEEME.md) */
  const VOZ = true;
  function decir(id, alFin) {
    const mio = turno; audio = VOZ ? new Audio((Almacen.leer("voz", "ella") === "el" ? "voz/el/" : "voz/") + id + ".mp3") : null; if (audio) audio.muted = !conVoz; let listo = false;
    const fin = () => { if (!listo && mio === turno && el) { listo = true; alFin(); } };
    if (audio) audio.onended = fin; if (audio) audio.ontimeupdate = () => avance(audio && audio.duration ? audio.currentTime / audio.duration : 0);
    /* sin voz (no cargó, o el equipo no la deja sonar): el texto queda el tiempo de leerlo */
    const leer = () => { const p = paradas[i], ms = 2200 + (p.t + p.s).length * 52, z = performance.now(); const sigue = () => { if (mio !== turno || !el) return; if (!pausado) sigue.hecho = (sigue.hecho || 0) + 100; avance((sigue.hecho || 0) / ms); if (sigue.hecho >= ms) fin(); else reloj = setTimeout(sigue, 100); }; void z; sigue(); };
    if (!audio) return leer();
    audio.onerror = () => { audio = null; leer(); }; audio.play().catch(() => { if (mio === turno) { audio = null; leer(); } });
  }
  const avance = f => { const u = el && q(`.ps-caps [data-k="${i}"] u`); if (u) u.style.transform = `scaleX(${Math.min(1, f)})`; };
  function pausa(si) { pausado = si; el.classList.toggle("pausa", si); const b = q("[data-p=pausa]"); b.innerHTML = si ? G.sigue : G.pausa; b.title = si ? "Seguir" : "Pausa"; if (audio) { if (si) audio.pause(); else audio.play().catch(() => {}); } }

  async function ir(k) {
    const antes = paradas[i]; if (antes && antes.luego && el && !el.classList.contains("portada")) antes.luego();
    callar(); if (k >= paradas.length) return salir();
    const mio = ++turno, p = paradas[i = k]; if (pausado) pausa(false); viva = null;
    $$(".ps-caps li", el).forEach(l => l.classList.toggle("va", l.dataset.cap === p.cap)); $$(".ps-caps [data-k]", el).forEach(x => { x.classList.toggle("vio", +x.dataset.k < k); $("u", x).style.transform = +x.dataset.k < k ? "none" : "scaleX(0)"; });
    if (p.antes) { await p.antes(); await new Promise(o => setTimeout(o, 60)); if (mio !== turno || !el) return; }
    if (p.id === "fin") { sacarPractica(); Almacen.escribir("paseoVisto", Date.now()); }
    el.className = "ps " + (p.cine ? "cine c-" + p.cine : "mano" + (p.ver ? " solo-ver" : "")); q(".ps-t").textContent = p.t; q(".ps-s").textContent = p.s; q(".ps-haz").innerHTML = p.haz ? `<span>${esc(p.haz)}</span><button type="button" class="ps-saltar" data-p="saltar">Saltar</button>` : p.ver ? '<button type="button" class="btn-aero" data-p="prox">Siguiente ›</button>' : "";
    q(".ps-aro").style.opacity = 0; q(".ps-mano").style.opacity = 0; /* que no quede marcado lo de la parada anterior */
    const g = q(".ps-globo"); g.style.animation = "none"; void g.offsetWidth; g.style.animation = "";
    if (p.cine) { const a = document.activeElement; if (a && a.blur && !el.contains(a)) a.blur(); q(".ps-escena").innerHTML = ESCENAS[p.cine](); g.style.cssText = ""; decir(p.id, () => { if (p.id !== "fin") reloj = setTimeout(() => (function sigue() { if (mio !== turno || !el) return; if (pausado) { reloj = setTimeout(sigue, 200); return; } ir(i + 1); })(), 1000); }); return; }
    q(".ps-escena").innerHTML = ""; decir(p.id, () => {}); seguir(p, mio);
  }
  /* el foco se queda pegado al botón de verdad, aunque la app se mueva */
  function seguir(p, mio) {
    const t0 = performance.now(), aro = q(".ps-aro"), g = q(".ps-globo"), mano = q(".ps-mano"), topes = $$(".ps-tope", el); let previo = "", hecho = 0;
    const paso = () => {
      if (mio !== turno || !el) return; vuelta = requestAnimationFrame(paso);
      const o = p.mira(), W = innerWidth, H = innerHeight;
      if (!hecho && p.ya && p.ya()) { hecho = performance.now(); el.classList.add("hecho"); q(".ps-haz").innerHTML = '<span class="bien">✓ ¡Eso!</span>'; try { [784, 988, 1318].forEach((f, k) => Sonido.nota(f, k * .08, .3, "triangle", .1)); } catch (e) { /* sin sonido */ } }
      if (hecho && performance.now() - hecho > (p.espera || 1300) && (!audio || audio.ended || performance.now() - hecho > 9000)) return void ir(i + 1);
      if (!o || !o.offsetWidth) { if (!hecho && performance.now() - t0 > 6000) return void ir(i + 1); if (hecho) { aro.style.opacity = 0; mano.style.opacity = 0; } return; }
      const r = o.getBoundingClientRect(), m = 7, x = Math.max(2, r.left - m), y = Math.max(2, r.top - m), w = Math.min(W - x - 2, r.width + 2 * m), h = Math.min(H - y - 2, r.height + 2 * m), firma = [x, y, w, h, W, H, !!hecho].map(Math.round).join();
      if (firma === previo) return; previo = firma;
      aro.style.cssText = `opacity:1;transform:translate(${x}px,${y}px);width:${w}px;height:${h}px;border-radius:${Math.min(w, h) > 90 ? 8 : Math.abs(w - h) < 12 ? 50 : 8}px`;
      [[0, 0, W, y], [0, y + h, W, H - y - h], [0, y, x, h], [x + w, y, W - x - w, h]].forEach(([a, b, c, d], k) => { topes[k].style.cssText = hecho ? "display:none" : `left:${a}px;top:${b}px;width:${Math.max(0, c)}px;height:${Math.max(0, d)}px`; });
      mano.style.cssText = hecho ? "opacity:0" : `opacity:1;transform:translate(${Math.min(W - 60, x + w * (w > 260 ? .3 : .55))}px,${Math.min(H - 70, y + h * .55)}px)`;
      /* si lo que hay que tocar está abajo, los controles se van arriba */
      const ba = q(".ps-barra").offsetHeight + 18, sube = y + h > H - ba - 6; el.classList.toggle("sube", sube);
      const gw = g.offsetWidth, gh = g.offsetHeight, pie = sube ? 10 : ba; let gx = x + w / 2 - gw / 2, gy;
      if (y + h + gh + 40 < H - pie) gy = y + h + 26; else if (y - gh - 26 > (sube ? ba : 8)) gy = y - gh - 26; else { gy = Math.max(10, Math.min(H - pie - gh, y)); gx = x + w + gw + 34 < W ? x + w + 26 : x - gw - 26; }
      g.style.left = Math.max(10, Math.min(W - gw - 10, gx)) + "px"; g.style.top = gy + "px";
    };
    vuelta = requestAnimationFrame(paso);
  }
  function salir() {
    if (!el) return; const p = paradas[i]; if (p && p.luego && !el.classList.contains("portada")) p.luego();
    turno++; callar(); document.removeEventListener("keydown", teclas, true); Almacen.escribir("paseoVisto", Date.now()); sacarPractica(); Fondo.ceder("paseo", false); if (typeof Reproductor !== "undefined" && Reproductor.callar) Reproductor.callar(false);
    const v = el; el = null; v.classList.add("chao"); setTimeout(() => v.remove(), 320); alSalir.splice(0).forEach(f => setTimeout(f, 380));
  }

  /* a quien recién llega se le ofrece solo; a quien ya usaba Aló!, un aviso y nada más */
  function ofrecer(nuevo) {
    if (Almacen.leer("paseoVisto", 0) || el || (navigator.webdriver && !window.ALO_PASEO)) return; /* a los robots de prueba no: test/prueba_paseo.js lo pide */
    if (nuevo) return abrir();
    if (Almacen.leer("paseoAvisado", 0)) return;
    Almacen.escribir("paseoAvisado", Date.now()); App.toast({ titulo: "Nuevo: el Paseo por Aló!", texto: "Cada parte y cada botón, de la mano. Toca aquí para verlo, o búscalo en el orbe.", dura: 12000, alClick: abrir });
  }
  return { abrir, salir, ofrecer, despues: f => (el ? alSalir.push(f) : f()), abierto: () => !!el, andando: () => !!el && !el.classList.contains("portada"), _: { ir, paradas: () => paradas, donde: () => (el ? paradas[i].id : "") } };
})();
