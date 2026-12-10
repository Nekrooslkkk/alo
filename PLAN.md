# Aló! — plan honesto

> Una sola bandeja para tus chats de WhatsApp, Instagram y Telegram (y después correo),
> con cara de Windows XP/7 + Messenger, para leer tus mensajes **sin caer en los reels**.

Este documento separa lo que **ya funciona**, lo que **se puede hacer** y lo que **tiene riesgo**.
Cada dato externo trae su fuente. Revisado en diciembre de 2026.

---

## 1. Dónde estamos (v0.3.0)

| Pieza | Estado |
|---|---|
| Interfaz completa (login, lista, chat, estados, perfil, ventanas, barra de tareas, globos, zumbido) | ✅ hecha |
| 0.2 · Dark Aero profundo: vidrio de Windows 7 tintado, Explorador (árbol, dirección, detalles), superbar, menú Inicio, Aero Snap y Shake, Personalizar, celular estilo Windows Mobile | ✅ hecho, 24 chequeos en `test/prueba_ui.js` |
| Temas Dark Aero (por defecto) y Aero claro; fondos Aurora, Rubí, Horizonte y Cielo; modo liviano para equipos lentos | ✅ hecho (reemplazado en la 0.3) |
| 0.3 · Un solo diseño oscuro y uno claro (mezcla de las referencias), app a pantalla completa sin barra de tareas, orbe con menú, nada repetido, formas cuadradas, letra Tahoma, celular a lo WhatsApp, estados con fotos y elección de apps | ✅ hecho, 38 chequeos en `test/prueba_ui.js` y Matrix real OK |
| Versiones instalables: APK (Android) y .exe con instalador de época (Windows) | ⏳ siguiente pasada |
| Emojis que no salen como cuadrito vacío (fuente Noto Color Emoji + autoprueba que cae al emoji del sistema si la fuente no pinta) | ✅ hecho y probado (iPhone y Android emulados) |
| Chats de muestra para probar sin cuentas | ✅ hecho |
| **Conector Matrix real** (entrar, sincronizar, recibir, enviar, “escribiendo…”, recibos de lectura, zumbido, ícono por red según el puente) | ✅ **probado contra un servidor Synapse de verdad** (ver `test/prueba_matrix.js`) |
| Mensajes cifrados de extremo a extremo (E2EE) | ⏳ hoy se muestran como “mensaje cifrado”, sin descifrar |
| Fotos, audios y archivos dentro del chat | ⏳ hoy llegan como aviso (“📷 Foto”), sin mostrar el archivo |
| Estados reales de WhatsApp / historias de Instagram | ⏳ solo en los chats de muestra |
| Correo | ⏳ pendiente |

---

## 2. La arquitectura (la misma idea que usa Beeper)

```
 Aló! (tu navegador / PWA)
        │  protocolo abierto Matrix (HTTPS)
        ▼
 Tu servidor Matrix (Synapse)  ──►  puente mautrix-whatsapp  ──►  WhatsApp
                               ──►  puente mautrix-meta      ──►  Instagram
                               ──►  puente mautrix-telegram  ──►  Telegram
                               ──►  (puente de correo)        ──►  IMAP
```

- Aló! **no habla directo** con WhatsApp ni con Instagram: habla Matrix, y los **puentes** traducen.
  Cada sala que crea un puente trae un evento de estado `m.bridge` que dice de qué red viene;
  Aló! lo lee y le pone el ícono correcto (WhatsApp, Insta, Telegram, correo). Una sala Matrix sin puente
  es un chat de la **red Aló! propia**.
- **El precedente existe y funciona:** Beeper hace exactamente esto. Volvió a lanzarse en julio de 2025 con
  conexiones que corren en el propio dispositivo y opciones pagadas
  ([TechCrunch, 16 jul 2025](https://techcrunch.com/2025/07/16/beepers-all-in-one-messaging-app-relaunches-with-an-on-device-model-and-premium-upgrades/)).
  O sea: la idea no es ciencia ficción, es ingeniería conocida. Lo nuestro es hacerlo **propio, liviano y con alma Messenger**.

---

## 3. Red por red (la verdad, sin humo)

### Telegram — la vía más limpia ✅
- Telegram **permite clientes propios**: pides tu `api_id` en my.telegram.org
  ([core.telegram.org/api/obtaining_api_id](https://core.telegram.org/api/obtaining_api_id)) y puedes usar su librería
  oficial TDLib ([core.telegram.org/tdlib/getting-started](https://core.telegram.org/tdlib/getting-started)).
- Ojo: según esa misma página, las cuentas que entran con clientes no oficiales quedan **bajo observación** para evitar
  abusos, y hay que respetar los términos de la API ([core.telegram.org/api/terms](https://core.telegram.org/api/terms)).
- Plan: primero por el puente `mautrix-telegram` y, más adelante, si conviene, un conector directo con TDLib.

### WhatsApp — se puede, con riesgo ⚠️
- `mautrix-whatsapp` se vincula como un **dispositivo más**, igual que WhatsApp Web. **No es oficial**: WhatsApp podría
  bloquear la cuenta.
- La vía oficial existe, pero **solo en Europa**. Por la Ley de Mercados Digitales (DMA), WhatsApp habilitó en noviembre
  de 2025 los chats con apps de terceros aprobadas (las primeras fueron BirdyChat y Haiket), y por ahora solo en celular
  ([Meta, nov 2025](https://about.fb.com/news/2025/11/messaging-interoperability-whatsapp-enables-third-party-chats-for-users-in-europe/);
  [Engadget](https://www.engadget.com/apps/whatsapp-enables-interoperability-with-two-other-messengers-in-the-eu-140000835.html);
  [MacRumors](https://www.macrumors.com/2025/11/14/whatsapp-third-party-chat-support-eu/)).
  En diciembre de 2026 Meta anunció también los chats grupales con terceros en Europa
  ([Meta, dic 2026](https://about.fb.com/news/2026/12/messaging-interoperability-whatsapp-brings-group-messaging-to-third-party-chats-in-europe/)).
  Ese anuncio lo vi en resultados de búsqueda y no lo leí completo. Para Chile hoy no aplica.

### Instagram — se puede, con más riesgo ⚠️
- El puente recomendado hoy es **`mautrix-meta`**, que reemplazó al viejo `mautrix-instagram`
  ([matrix.org ▸ puentes ▸ Instagram](https://matrix.org/ecosystem/bridges/instagram/); [github.com/mautrix/meta](https://github.com/mautrix/meta)).
  Guía de instalación con Docker: [matrix-docker-ansible-deploy ▸ mautrix-meta-instagram](https://github.com/spantaleev/matrix-docker-ansible-deploy/blob/master/docs/configuring-playbook-bridge-mautrix-meta-instagram.md).
- La **API oficial** de mensajería de Instagram es solo para **cuentas profesionales** (empresa o creador), no para una
  cuenta personal ([Meta for Developers ▸ Messaging API](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/messaging-api)).
  Por eso, para una cuenta personal, el puente es la única ruta. Al no ser oficial, Instagram puede pedir verificaciones
  o bloquear la cuenta.

### Correo 📨
- Va por un puente de correo (IMAP) en el mismo servidor. Pendiente de elegir e investigar cuál.

---

## 4. La escalera (qué viene, en orden)

1. **Servidor propio** (Synapse, el mismo con que se probó Aló!). Puede vivir en un PC de la casa o en un VPS barato.
   La forma más simple es el playbook de Docker citado arriba.
2. **Puente de Telegram** primero (es el más seguro), después **WhatsApp** y al final **Instagram**.
   Usar una **cuenta secundaria** para las primeras pruebas.
3. **Fotos, audios y stickers dentro del chat**: el conector ya baja los avatares con autenticación (`bajarFoto`),
   y lo mismo sirve para los archivos.
4. **Cifrado E2EE**: requiere sumar la librería criptográfica de Matrix (vodozemac/olm) compilada a WebAssembly.
   Es el paso técnico más pesado. Mientras tanto, los puentes pueden dejar las salas sin cifrar, porque viven en **tu** servidor.
5. **Estados e historias reales**: falta verificar qué expone cada puente. Hasta ahora solo funcionan en la muestra.
6. **Notificaciones push** con la app cerrada (Matrix tiene “push gateways”).
7. **Mapas y ubicaciones** (Matrix ya tiene mensajes de ubicación) y la idea grande: **“un sistema operativo solo para
   ordenar”**, donde Aló! sea el escritorio de tus cosas sin el feed infinito.

---

## 5. Riesgos que hay que tener claros

- **Bloqueo de cuenta** en WhatsApp e Instagram por usar puentes no oficiales: se dice una vez y la decisión es tuya.
  Con Telegram el riesgo es mucho menor.
- **Privacidad:** los puentes ven los mensajes en tu servidor. Por eso el servidor tiene que ser **tuyo** o de alguien
  en quien confíes.
- **Mantenimiento:** los puentes se actualizan cuando las apps cambian. Aló! (vanilla, sin build) no depende de eso: solo
  lee Matrix, que es un estándar abierto.

---

## 6. Cómo se probó el conector

En este mismo repo, `test/sembrar_matrix.py` crea en un Synapse local una sala que **imita** un puente de WhatsApp
(con `m.bridge`) y una sala Matrix pura, y `test/prueba_matrix.js` usa Aló! en un navegador real (Playwright).
Resultado el 9 dic 2026, repetido el 10 dic con la 0.2:

- la sala “WhatsApp” sale con ícono de WhatsApp y la otra como red Aló!;
- se vio “escribiendo…” en vivo;
- el mensaje llegó al otro lado una sola vez, sin duplicado por eco, y el atajo `(y)` llegó como 👍;
- el zumbido hizo temblar la ventana;
- apareció el globo con el emoji bien puesto;
- se envió el recibo de lectura;
- al recargar, la sesión se retomó sola.

Pasos para repetirlo en `LEEME.md`.
