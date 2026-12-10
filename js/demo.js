/* ALÓ! · demo.js — chats de MUESTRA para probar la app sin conectar nada.
   Todo esto es inventado y la app lo avisa en pantalla. Las respuestas son automáticas. */
"use strict";
const Demo = (() => {
  const id = "demo";
  const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA;
  let timers = [], vivo = null;

  const CONTACTOS = [
    { id: "d-juanito-wa", persona: "p-juanito", red: "wa", nombre: "Juanito", estado: "en_linea", mensaje: "Entrenando pa' la pichanga del sábado ⚽", emoji: "⚽", fondo: "f2",
      historias: [{ hace: 3 * HORA, fondo: "f3", emoji: "🌅", texto: "Atardecer en Valpo" }, { hace: 50 * MIN, fondo: "f2", emoji: "⚽", texto: "Sábado se juega. ¿Quién se suma?" }],
      resp: ["Jajaja de una", "Dale, nos vemos allá ⚽", "Te llamo al rato (t)", "Bacán 🔥", "Ya po, avísame"] },
    { id: "d-juanito-ig", persona: "p-juanito", red: "ig", nombre: "Juanito", usuario: "juanito.pz", estado: "en_linea", mensaje: "📸 juanito.pz", emoji: "📸", fondo: "f4",
      historias: [{ hace: 5 * HORA, fondo: "f5", emoji: "🎧", texto: "Este tema no me lo saco de la cabeza" }],
      resp: ["JAJAJA", "Mira mi historia 👀", "Te sigo de vuelta"] },
    { id: "d-cami", persona: "p-cami", red: "ig", nombre: "Cami Rojas", usuario: "cami.rojas", estado: "ausente", mensaje: "Semana de pruebas, no me hablen 📚", emoji: "🌻", fondo: "f7",
      historias: [{ hace: 7 * HORA, fondo: "f7", emoji: "☕", texto: "Tercer café del día" }, { hace: 2 * HORA, fondo: "f1", emoji: "📚", texto: "Biblioteca hasta que cierren" }],
      resp: ["Ahí te respondo, estoy estudiando 📚", "Jajaja sí", "Mándame audio mejor", "(y)"] },
    { id: "d-fena", persona: "p-fena", red: "tg", nombre: "Feña", estado: "ocupado", mensaje: "Compilando… vuelvo al tiro 💻", emoji: "🐧", fondo: "f1",
      historias: [{ hace: 9 * HORA, fondo: "f8", emoji: "🐧", texto: "Instalé Linux en el compu viejo y anda volando" }],
      resp: ["Lo reviso y te digo", "Dame un minuto, estoy compilando", "🫡", "En mi máquina funciona 🤷"] },
    { id: "d-mama", persona: "p-mama", red: "wa", nombre: "Mamá", estado: "en_linea", mensaje: "Bendiciones para todos 🙏", emoji: "🌷", fondo: "f4",
      historias: [{ hace: 4 * HORA, fondo: "f3", emoji: "🍲", texto: "Hoy porotos con riendas" }],
      resp: ["Cuídate mucho (l)", "Ya, avisa cuando llegues", "Te quiero 🥰", "¿Y comiste?"] },
    { id: "d-benja", persona: "p-benja", red: "alo", nombre: "Benja", estado: "en_linea", mensaje: "Probando Aló! (t)", emoji: "🦆", fondo: "f6",
      historias: [], resp: ["JAJAJA", "Esta app está la raja", "Mándame un zumbido", "Me tinca 👌"] },
    { id: "d-curso", persona: "p-curso", red: "wa", nombre: "Los del curso", estado: "en_linea", mensaje: "Javi, Tomás, Isi y tú", emoji: "👥", fondo: "f5", grupo: true,
      miembros: { javi: "Javi", tomas: "Tomás", isi: "Isi" }, historias: [], resp: ["Yo me encargo", "¿A qué hora nos juntamos?", "Ya, subo el documento", "(y)"] },
    { id: "d-vale", persona: "p-vale", red: "tg", nombre: "Vale", estado: "desconectado", mensaje: "🎧 en loop", emoji: "🎸", fondo: "f3",
      historias: [], resp: ["🎧🎧", "¿Te gustó la canción?", "Jaja ya", "Después hablamos"] },
    { id: "d-biblio", persona: "p-biblio", red: "mail", nombre: "Biblioteca", usuario: "biblioteca@ejemplo.cl", estado: "desconectado", mensaje: "biblioteca@ejemplo.cl", emoji: "📚", fondo: "f8",
      historias: [], resp: ["Este es un correo automático. No respondas a este mensaje."] },
    { id: "d-taller-mail", persona: "p-taller-mail", red: "mail", nombre: "Taller de Prensa", usuario: "prensa@facultad.ejemplo.cl", estado: "desconectado", mensaje: "prensa@facultad.ejemplo.cl", emoji: "📰", fondo: "f1",
      historias: [], resp: ["Recibido, gracias por avisar. Nos vemos en la próxima clase."] },
    { id: "d-sello-mail", persona: "p-sello-mail", red: "mail", nombre: "Sello Sur", usuario: "contacto@sellosur.ejemplo.cl", estado: "desconectado", mensaje: "contacto@sellosur.ejemplo.cl", emoji: "🎛️", fondo: "f9",
      historias: [], resp: ["¡Genial! Apenas lo escuches nos mandas tus notas del master."] },
    { id: "d-alo-mail", persona: "p-alo-mail", red: "mail", nombre: "Equipo Aló!", usuario: "hola@alo.local", estado: "en_linea", mensaje: "hola@alo.local", emoji: "📞", fondo: "f2",
      historias: [], resp: ["¡Gracias por escribir! Cuando conectes tu cuenta IMAP real, tus correos llegarán aquí mismo."] },
    { id: "d-spam-mail", persona: "p-spam-mail", red: "mail", nombre: "Premio Millonario", usuario: "ganador@oferta-falsa.ejemplo", estado: "desconectado", mensaje: "oferta-falsa.ejemplo", emoji: "🎁", fondo: "f3",
      historias: [], resp: ["(Correo filtrado en Correo no deseado)"] },
    { id: "d-tio", persona: "p-tio", red: "wa", nombre: "Tío Pato", estado: "desconectado", mensaje: "Disponible", emoji: "🎣", fondo: "f1",
      historias: [], resp: ["¡Saludos!", "Aquí pescando 🎣", "Jajaja"] }
  ];

  const HISTORIAL = {
    "d-juanito-wa": [[50, "el", "Wena! ¿Vai a ir el sábado? (so)"], [48, "yo", "Obvio, ¿a qué hora?"], [46, "el", "A las 11 en la cancha de siempre"],
      [45, "el", "Lleva agua que la otra vez casi nos morimos 🥵"], [2, "el", "Oye y trae la pelota nueva 🙏"]],
    "d-juanito-ig": [[26 * 60, "el", "jajaja mira este meme"], [26 * 60 - 1, "el", "😂😂😂"]],
    "d-cami": [[180, "yo", "Cami ¿me pasai los apuntes de ayer?"], [130, "el", "Sii, te los mando en la noche (y)"], [129, "el", "Ojo que la prueba es el jueves 😬"]],
    "d-fena": [[25 * 60, "el", "Te dejé el link del repo: https://ejemplo.cl/repo"], [24 * 60, "yo", "Grande! lo reviso"], [20 * 60, "el", "🫡"]],
    "d-mama": [[31, "el", "¿Almorzaste, mi amor? (l)"], [30, "el", "Te guardé porotos 🍲"]],
    "d-benja": [[12, "el", "Probando esta cuestión nueva jaja ¿me llega?"], [11, "yo", "Llega al tiro 😎"], [10, "zumbido", ""]],
    "d-curso": [[250, "javi", "¿Alguien cachó qué hay que entregar el viernes?"], [244, "tomas", "El informe grupal, mínimo 5 páginas"], [200, "isi", "Yo hago la intro 🙋‍♀️"]],
    "d-vale": [[2 * 24 * 60, "el", "Te mandé la canción que te dije 🎧"]],
    "d-biblio": [[6 * 60, "el", "Asunto: Tu préstamo vence mañana\n\nHola,\n\nRecuerda devolver «Cien años de soledad» antes de las 18:00. Si necesitas más días, puedes renovarlo en el mesón de préstamos.\n\nSaludos,\nBiblioteca Central", { asunto: "Tu préstamo vence mañana", carpeta: "entrada", adjuntos: [{ nombre: "comprobante_prestamo.pdf", peso: "142 KB" }] }]],
    "d-taller-mail": [[14 * 60, "el", "Asunto: Pauta entrega final · Crónica urbana\n\nEstimados y estimadas,\n\nLes dejo adjunta la pauta para la **crónica final** (extensión sugerida: 4 a 6 páginas, entrega el próximo viernes hasta las 23:59).\n\n> Tip: recuerden citar bien las fuentes y revisar el titular antes de subir.\n\nUn abrazo,\nProfe de Taller", { asunto: "Pauta entrega final · Crónica urbana", cc: "curso.periodismo@facultad.ejemplo.cl", carpeta: "entrada", adjuntos: [{ nombre: "Pauta_Cronica_2026.docx", peso: "68 KB" }] }]],
    "d-sello-mail": [[28 * 60, "el", "Asunto: Master listo para revisión — pista 03\n\nWena!\n\nYa quedó exportado el **master de prueba** con un poco más de pegada en el bombo y menos compresión en las voces. Escúchalo en el _Reproductor de Aló!_ y nos cuentas qué te parece.\n\nSaludos,\nSello Sur", { asunto: "Master listo para revisión — pista 03", prioridad: "alta", carpeta: "entrada", adjuntos: [{ nombre: "Pista03_Master_v2.wav", peso: "18.4 MB" }] }]],
    "d-alo-mail": [[3 * 24 * 60, "el", "Asunto: Bienvenido a tu bandeja de Correo en Aló!\n\nHola!\n\nEsta es la vista clásica de correo estilo **Windows Live Mail / Hotmail** dentro de Aló!: limpia, ordenada por carpetas y sin publicidad ni distracciones.\n\nPor ahora estás viendo correos de muestra guardados en tu equipo. Cuando se conecte el puente IMAP en tu servidor, tus correos reales llegarán aquí mismo.", { asunto: "Bienvenido a tu bandeja de Correo en Aló!", carpeta: "entrada", adjuntos: [] }]],
    "d-spam-mail": [[2 * 24 * 60, "el", "Asunto: ¡Felicidades! Ganaste 999.999 monedas mágicas\n\n(Correo de muestra en la carpeta de Correo no deseado para probar las carpetas clásicas de Aló! Mail.)", { asunto: "¡Felicidades! Ganaste 999.999 monedas mágicas", carpeta: "spam", adjuntos: [] }]],
    "d-tio": [[3 * 24 * 60, "el", "¿Cuándo viní pa'l sur? 🎣"]]
  };
  const NO_LEIDOS = { "d-juanito-wa": 1, "d-mama": 2, "d-curso": 3, "d-biblio": 1, "d-sello-mail": 1 };

  function sembrar() {
    const ahora = Date.now(), contactos = {}, chats = {};
    CONTACTOS.forEach(c => {
      const { resp, ...limpio } = c;
      contactos[c.id] = Object.assign({}, limpio, { con: id, historias: c.historias.map((h, i) => Object.assign({ id: c.id + "-h" + i, t: ahora - h.hace }, h)) });
      const mensajes = (HISTORIAL[c.id] || []).map(([min, de, texto, meta], i) => {
        const m = Object.assign({ id: c.id + "-m" + i, t: ahora - min * MIN, de: de === "el" ? c.id : de, texto }, meta || {});
        if (de === "zumbido") { m.de = c.id; m.tipo = "zumbido"; }
        return m;
      });
      const meta0 = (HISTORIAL[c.id] && HISTORIAL[c.id][0] && HISTORIAL[c.id][0][3]) || {};
      chats[c.id] = {
        id: c.id, contacto: c.id, red: c.red, con: id, mensajes, noLeidos: NO_LEIDOS[c.id] || 0,
        carpeta: c.red === "mail" ? (meta0.carpeta || "entrada") : undefined,
        destacado: c.id === "d-sello-mail" ? true : undefined,
        prioridad: meta0.prioridad || undefined,
        cc: meta0.cc || undefined
      };
    });
    return { contactos, chats };
  }

  /* las historias de muestra siempre se ven "de hoy" */
  function refrescar(contactos) {
    const ahora = Date.now();
    CONTACTOS.forEach(c => {
      const k = contactos[c.id];
      if (k && k.con === id) k.historias = c.historias.map((h, i) => Object.assign({ id: c.id + "-h" + i, t: ahora - h.hace }, h));
    });
  }

  const azar = a => a[Math.floor(Math.random() * a.length)];
  const despues = (ms, fn) => { const t = setTimeout(fn, ms); timers.push(t); };
  const base = cid => CONTACTOS.find(c => c.id === cid);

  function enviar(chat) {
    const c = base(chat.contacto);
    if (!c) return Promise.resolve();
    const quien = c.grupo ? azar(Object.keys(c.miembros)) : c.id;
    const nombre = c.grupo ? c.miembros[quien] : c.nombre;
    if (c.red !== "mail") despues(700 + Math.random() * 700, () => App.escribiendo(chat.id, true, nombre));
    despues(2200 + Math.random() * 2200, () => {
      App.escribiendo(chat.id, false);
      App.recibir(chat.id, { id: uid(), t: Date.now(), de: quien, texto: azar(c.resp) });
    });
    return Promise.resolve();
  }

  function zumbido(chat) {
    if (["d-benja", "d-juanito-wa"].includes(chat.contacto) && Math.random() < .6) despues(2500, () => App.zumbidoRecibido(chat.id, chat.contacto));
    return Promise.resolve();
  }

  /* mensajes de muestra que llegan solos, para ver los avisos de Messenger */
  function arrancar(prefs) {
    detener();
    despues(6500, () => App.recibir("d-cami", { id: uid(), t: Date.now(), de: "d-cami", texto: "Oye ¿viste mi historia? 👀" }));
    if (!prefs.demoVivo) return;
    const otra = () => {
      vivo = setTimeout(() => {
        const c = azar(CONTACTOS.filter(x => x.red !== "mail" && !x.grupo));
        App.recibir(c.id, { id: uid(), t: Date.now(), de: c.id, texto: azar(["¿Estai?", "Jajaja mira esto 😂", "Te mandé algo", "🫶", "¿Cómo va todo?", "Avísame cuando puedas (t)"]) });
        otra();
      }, 90000 + Math.random() * 90000);
    };
    otra();
  }
  function detener() { timers.forEach(clearTimeout); timers = []; clearTimeout(vivo); vivo = null; }

  return { id, sembrar, refrescar, enviar, zumbido, arrancar, detener, leer: () => true };
})();
