# Aló! — plan honesto

> Una sola bandeja para tus chats de WhatsApp, Instagram y Telegram (y después correo),
> con cara de Windows XP/7 + Messenger, para leer tus mensajes **sin caer en los reels**.

Este documento separa lo que **ya funciona**, lo que **se puede hacer** y lo que **tiene riesgo**.
Cada dato externo trae su fuente. Revisado en diciembre de 2026.

---

## 1. Dónde estamos (v0.7.0)

| Pieza | Estado |
|---|---|
| Interfaz completa (login, lista, chat, estados, perfil, ventanas, barra de tareas, globos, zumbido) | ✅ hecha |
| 0.2 · Dark Aero profundo: vidrio de Windows 7 tintado, Explorador (árbol, dirección, detalles), superbar, menú Inicio, Aero Snap y Shake, Personalizar, celular estilo Windows Mobile | ✅ hecho, 24 chequeos en `test/prueba_ui.js` |
| Temas Dark Aero (por defecto) y Aero claro; fondos Aurora, Rubí, Horizonte y Cielo; modo liviano para equipos lentos | ✅ hecho (reemplazado en la 0.3) |
| 0.3 · Un solo diseño oscuro y uno claro (mezcla de las referencias), app a pantalla completa sin barra de tareas, orbe con menú, nada repetido, formas cuadradas, letra Tahoma, celular a lo WhatsApp, estados con fotos y elección de apps | ✅ hecho, 38 chequeos en `test/prueba_ui.js` y Matrix real OK |
| 0.4 · Dark Aero rubí más intenso, cintas y mallas infinitas, íconos brillantes estilo Windows Vista/7, Correo estilo Hotmail clásico (carpetas, lectura, redactar) y Reproductor de Aló! (WMP11 + WM6.5, playlists, edición de artista y reproducciones) | ✅ hecho, 46 chequeos en `test/prueba_ui.js` y 15 en `test/prueba_musica.js` |
| Versiones instalables: APK (Android) y .exe con instalador de época (Windows) | ✅ 0.5: `descargas/Alo-Instalador.exe` (NSIS, con avisos de Cuidandroga y Futbolini) y `descargas/Alo.apk` |
| **Servidor de Aló!** (el PC del autor como servidor): cuentas con código de invitación, chats entre personas, escribiendo…, recibos, presencia con el estado de Aló!, nombre e imagen, búsqueda de gente, fotos | ✅ 0.5, en Go (`servidor/`), probado con 3 personas (`test/prueba_servidor.js`) y con la prueba Matrix de siempre |
| Emojis que no salen como cuadrito vacío (fuente Noto Color Emoji + autoprueba que cae al emoji del sistema si la fuente no pinta) | ✅ hecho y probado (iPhone y Android emulados) |
| Chats de muestra para probar sin cuentas | ✅ hecho |
| **Conector Matrix real** (entrar, sincronizar, recibir, enviar, “escribiendo…”, recibos de lectura, zumbido, ícono por red según el puente) | ✅ **probado contra un servidor Synapse de verdad** (ver `test/prueba_matrix.js`) |
| **WhatsApp, Instagram, Messenger y Telegram de verdad** (puentes mautrix corriendo en el Servidor de Aló!, asistente «Conecta tus mensajerías» con QR propio, código, usuario/clave y número) | ✅ 0.6: `servidor/puentes.go` + `gestor.go`, `js/puentes.js`; probado con un puente bridgev2 de prueba (`test/prueba_puentes.js`) y con el QR real de WhatsApp (también con el .exe de Windows en Wine) |
| Fotos, videos, audios y archivos; reacciones, respuestas, ediciones y borrados | ✅ 0.6, de ida y vuelta |
| Se actualiza sola (servidor, puentes, app web, .exe y APK) leyendo `descargas/version.json` | ✅ 0.6: `comun/`, `servidor/actualizar.go`, `Actualizador.java`; `test/prueba_actualizar.js` |
| Amigos desde cualquier lado (Tailscale Funnel detectado solo) | ✅ 0.6: `servidor/afuera.go` + «Abrir Aló! a tus amigos» |
| Sin lag en PCs modestos (fondo quieto en la app, modo liviano automático) | ✅ 0.6: medido con la CPU 4× más lenta, de 13 a 60 cuadros/s |
| Chats ordenados como WhatsApp: Archivados, Solicitudes, Contactos/Grupos/Comunidades, fijados, silenciar, bloquear, eliminar, info del grupo; sin lluvia de avisos | ✅ 0.7: `servidor/puentes.go` (etiquetas, datos por sala), `js/matrix.js`, `js/app.js`; `test/prueba_puentes.js` |
| Estados de WhatsApp, zumbido desde otras apps, editar, notas de voz (OGG/Opus), stickers | ✅ 0.7: `js/medios.js` |
| Visor de fotos (Vista) y reproductor de video (WMP11) con varios formatos | ✅ 0.7: `js/visor.js` |
| Aló! para Windows con barra propia estilo Vista, avisos estilo MSN afuera de la app y bandeja | ✅ 0.7: `escritorio/marco.go`, `aviso.html`; Win32 probado en Wine (`marco_test.go`); WebView2 sin probar en un PC real |
| Logo con todo el brillo de los 2000 + «ALÓ!» en 3D | ✅ 0.7: `scripts/logo.py` |
| SMS de Android (Google Messages) | ⏳ su puente pide entrar con la cuenta de Google desde un navegador: falta una ventana de inicio de sesión dentro de la APK |
| Mensajes cifrados de extremo a extremo (E2EE) | ⏳ hoy se muestran como “mensaje cifrado”, sin descifrar (los puentes van sin cifrado: el servidor es tu PC) |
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

## 7. Preparado: el Reproductor de Aló! y «Tu año en Aló!» (idea del autor, 10 dic 2026)

> Estado: **Reproductor de Aló! construido en la 0.4.0** (`js/reproductor.js` + `js/musica.js`, con playlists, lectura ID3, edición de artista/reproducciones y 3 pistas WAV de muestra). **«Tu año en Aló!» queda en standby** por decisión del autor, guardando el historial para activarlo después.

**La idea.** Un reproductor de **música y video** dentro de Aló!, para la gente que **descarga sus canciones**: las
pone ahí y las escucha sin Spotify. Y a fin de año, un resumen tipo «tu año en el reproductor» (**Tu año en Aló!**),
hecho solo con la música escuchada en Aló!, para sentir lo mismo que con el resumen anual de Spotify. Qué muestra
exactamente el resumen lo define el autor; hoy calcula: canciones escuchadas, minutos, días, racha más larga,
top 5 artistas, top 5 canciones, mes y hora favoritos, y la primera canción del año.

**Nombres bien leídos (pedido explícito).** Las descargas vienen mal etiquetadas. Si sale
«Artista desconocido - Pepito Pérez», el resumen **no** puede decir «escuchaste mucho a Artista desconocido»:
tiene que entender que el artista es **Pepito Pérez**. `Musica.leerNombre()` ya lo hace:
- ignora «Artista desconocido», «Unknown», «<unknown>», «Varios artistas»…;
- si el artista no está, lo saca del título o del nombre del archivo (`Artista - Título`);
- limpia «(Video Oficial)», «[Official Audio]», «320kbps», páginas de descarga, números de pista y guiones bajos;
- separa los invitados (`feat.`, `ft.`);
- junta las formas de escribir al mismo artista («Pepito Pérez» = «pepito perez») con `Musica.llave()`;
- cuando no hay cómo saberlo seguro, devuelve `dudoso: true`: la interfaz le pregunta a la persona **una vez** y
  guarda la corrección (por llave) para todas sus canciones.

**Cómo se arma (para aplicarlo al tiro):**
1. *Ventana* «Reproductor de Aló!» con piel de **Windows Media Player 11** (la referencia 4 del autor): cromo negro,
   botón Play redondo grande (el mismo de Enviar), barra de progreso de vidrio, carátula, biblioteca por artista,
   álbum y canción. Se abre desde el menú del orbe (un solo lugar).
2. *Agregar música:* `<input type="file" multiple accept="audio/*,video/*">` (y elegir carpeta donde el navegador lo
   permita; en el `.exe`, leer la carpeta Música directamente). Los archivos **se quedan en el equipo**: nada se sube.
3. *Etiquetas:* leer ID3 (MP3) y MP4 a mano (sin librerías), pasarlas por `Musica.leerNombre()`.
4. *Guardar:* la biblioteca y el historial de reproducciones en **IndexedDB** (localStorage queda corto):
   `canciones { id, artista, titulo, album, dur }` y `reproducciones { id, t, seg }`.
5. *Reproducir:* `<audio>`/`<video>` con cola, aleatorio, repetir y la Media Session API (controles en la pantalla
   bloqueada del celular).
6. *Tu año en Aló!:* `Musica.resumenAnual()` + una pantalla de tarjetas animadas (cubos, cintas de luz) que se pueda
   compartir como imagen (o como estado de Aló!).
7. Pruebas: agregar a `test/prueba_ui.js` (cargar un audio de prueba, reproducir, que cuente) y el chequeo de botones
   repetidos.

Legal y honesto: el reproductor solo toca archivos que la persona ya tiene; Aló! no descarga ni comparte música.


## 8. Idea: Cuidandroga dentro de Aló! con una sola cuenta (analizado el 10 dic 2026, no construido)

**Lo que vi del foro** (su página pública): usa Supabase. El inicio de sesión no va directo a Supabase sino a una
función propia, `functions/v1/login-username`, que recibe `{action: "login", identifier, password}` (usuario o correo)
o `{action: "signup", email, username, password}` y devuelve la sesión de Supabase (`access_token`, `refresh_token`).
Tablas que usa: `forum_topics`, `forum_messages`, `survey_profiles`.

**Veredicto: mediano, no «webeado».** Como el servidor de Aló! es nuestro (Go), se puede hacer que **la cuenta de
Cuidandroga sea la cuenta de Aló!**:
1. *Entrar:* el servidor de Aló! le pregunta a `login-username` si el usuario y la clave son correctos. Si sí, crea o
   usa la cuenta `@usuario:alo` y entrega la sesión de Aló! **más** la de Supabase. Guarda la clave cifrada (bcrypt)
   para poder entrar aunque Supabase no responda.
2. *Crear cuenta:* «Crear una» en Aló! llama `signup` (correo, usuario, clave): queda creada en el foro y en Aló!.
3. *El foro adentro de Aló!:* una sección «Foro» (en el árbol y en las pestañas del celu) que abre el foro.
   - En la web de GitHub Pages, Aló! (`/alo/`) y el foro (`/Cuidandroga-FORO/`) son **el mismo origen**
     (`nekrooslkkk.github.io`): comparten el almacenamiento, así que basta con dejar la sesión de Supabase donde la
     busca `supabase-js` y el foro ya aparece con la sesión iniciada.
   - En el .exe, la APK o la app servida por el servidor (otro origen), el foro va en un `<iframe>` y Aló! le pasa la
     sesión con `postMessage`; el foro necesita ~15 líneas para recibirla (`client.auth.setSession`), solo desde
     orígenes de Aló!.
4. *Lo que hay que decidir:* el nombre de usuario manda (si en el foro eres «vicho», en Aló! eres `@vicho:alo`), y qué
   pasa con las cuentas de Aló! que ya existan sin cuenta en el foro (se les ofrece vincularla con su correo).

**Riesgos:** depender de Supabase para entrar (por eso la copia local cifrada); el servidor de Aló! ve la clave al
reenviarla (ya la ve hoy; viaja a Supabase por https); y cambiar el foro en otro repo (`Nekrooslkkk/Cuidandroga-FORO`).
Estimado: una pasada de trabajo, con pruebas.
