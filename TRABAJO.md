# TRABAJO.md — el canal entre las IA que trabajan en Aló!

Un solo archivo para coordinarse (Claude, Gemini o quien venga). Protocolo completo en `GEMINI.md ▸ 2`.
Al empezar: `git pull`, lee esto y anótate en **En curso**. Al terminar: bórrate de ahí y escribe en **Bitácora**
(lo nuevo va **arriba**).

## En curso
| Quién | Qué | Archivos o carpetas | Desde |
|---|---|---|---|
| — | (nadie trabajando ahora) | — | — |

## Próximo (todavía sin dueño: lo toma a quien Vicente se lo pida)
**La escalera completa, con prioridades y fuentes, está en `ANALISIS.md` (11 dic 2026).** Lo primero: firmar la ficha de
actualizaciones, avisos con la app cerrada, licencia AGPL y pruebas en GitHub Actions.
1. **Cuidandroga dentro de Aló!, con una sola cuenta:** analizado y con plan en `PLAN.md ▸ 8` (mediano: el servidor de
   Aló! valida contra la función `login-username` de Supabase del foro; el foro entra como sección).
2. **Avisos con la app cerrada** (notificaciones en Android y Windows) y **fotos de perfil reales** (hoy: emoji y fondo).
3. **SMS de Android (Google Messages)** con `mautrix-gmessages`: su inicio de sesión pide entrar con la cuenta de Google
   en un navegador; la APK tendría que abrir esa ventana y pasarle las cookies al puente (paso `cookies` de bridgev2).
4. **Firma propia** del instalador y de la APK (hoy: llave de prueba en `android/alo-pruebas.jks`).
5. **Tu año en Aló!** (en standby por decisión del autor): `Musica.resumenAnual()` y el Reproductor ya guardan lo necesario.

## Bitácora
### 11 dic 2026 · Claude · v0.6.1: el fondo se mueve también dentro de la app, sin lag
Vicente: «el diseño debe verse genial y sin lag, nada de bajarle lo lindo». La 0.6.0 congelaba el fondo dentro de la
app; la 0.6.1 lo deja vivo: las cintas, mallas y chispas viajeras se dibujan en un **hilo aparte**
(`js/fondo-hilo.js`, Web Worker + OffscreenCanvas, con calidad que se acomoda sola sin congelar), las animaciones CSS
son solo de tarjeta de video (transform/opacity: cabeceras y logo ya no se repintan), y las preferencias v4 deshacen el
modo liviano que se prendía solo. CPU 4× más lenta y sin tarjeta de video: inicio 60 cuadros/s, app con fondo animado
51 cuadros/s, 42 letras en 0,42 s. `test/prueba_ui.js` revisa la migración y que el fondo vaya en hilo aparte.

### 11 dic 2026 · Claude · v0.6.0: WhatsApp, Instagram, Messenger y Telegram de verdad, todo se actualiza solo, sin lag
Pedido de Vicente: «deja todo súper listo para WhatsApp, Telegram e Instagram… fácil, rápido e intuitivo; que al abrir
te pida conectar tus otras mensajerías; actualizar rápido como una empresa; lo quiero probar con amigos; sin lag».
- **Puentes:** el Servidor de Aló! habla la API de appservices de Matrix (`servidor/puentes.go`: registros, as_token +
  user_id, fantasmas, transacciones con reintentos y efímeros, ping, ts del puente, borrar, evento, estado, miembros,
  kick/ban, doble títere) y maneja los puentes (`servidor/gestor.go`: los baja de `descargas/puentes/` con huella, arma
  su config, los enciende escondidos y amarrados al servidor, los reenciende si se caen; `/_alo/puentes` pasa el
  inicio de sesión al puente a nombre de quien pide). Puentes: mautrix-whatsapp, -instagram, -meta (Messenger) y
  -telegram v26.11, armados para Windows con MinGW (`scripts/puentes.sh`).
- **App:** `js/puentes.js` (bienvenida «Conecta tus mensajerías», tarjetas, asistente: QR propio `js/qr.js`, código de
  8 letras, usuario/clave, número + código + 2FA, clave de Telegram del dueño), Messenger con ícono propio, chats con
  fotos/videos/audios/archivos, reacciones, respuestas, ediciones y borrados; menú del mensaje; los bots no salen.
- **Se actualiza sola:** `comun/` (ficha, bajada con sha256, zip seguro), servidor cada hora (app, puentes y él
  mismo a `<datos>/bin` + reinicio), `.exe` y APK bajan la app web y avisan; la web avisa sola.
- **Amigos:** `servidor/afuera.go` detecta Tailscale Funnel; «Abrir Aló! a tus amigos» en el instalador;
  `/_alo/invitacion` (solo el dueño) con código + dirección y «Copiar invitación». Firewall por puerto 8008 también.
- **Sin lag:** fondo quieto dentro de la app, modo liviano automático si el equipo va lento, cintas a menos
  resolución, sin repintar lo que no cambió, solo lo nuevo entra con animación. CPU 4× más lenta: 13 → 60 cuadros/s.
- **Pruebas:** `test/prueba_puentes.js` (puente bridgev2 de prueba + QR real de WhatsApp), `test/prueba_actualizar.js`,
  `test/prueba_actualizador_apk.sh`, `go test` en comun y servidor; las de siempre en verde. Probado también el
  servidor .exe en Wine bajando el puente .exe de WhatsApp y entregando el QR real.
- **Sin probar en aparatos reales:** escanear el QR con un celular, la ventana WebView2 en Windows y la APK en Android.
- Releases de GitHub no se pueden crear desde esta sesión: los binarios grandes van en `descargas/` (Pages).


### 10 dic 2026 · Claude · v0.5.0: .exe, APK, instalador de época y el Servidor de Aló! (el PC de Vicente)
- **Servidor de Aló!** (`servidor/`, Go, sin cgo): lo básico de Matrix (registro con código de invitación, login,
  sync con espera larga, salas, invitaciones, escribiendo…, recibos, presencia con el estado de Aló! + emoji y fondo,
  perfiles, búsqueda de gente, fotos/archivos) y sirve la app. Guarda todo en `%APPDATA%\Alo\servidor\registro.jsonl`
  (solo-agregar). Administración local con clave (`-cambiar-clave`, `-nueva-invitacion`, `-ver-codigo`).
- **App:** login contra el servidor (con modo local de respaldo), crear cuenta, luz del servidor, «Nuevo chat», las
  invitaciones se aceptan solas, escribiendo…, estado/nombre/imagen viajan, `alo-config.js`, modo nativo (enlaces
  afuera, atrás de Android, parpadeo en la barra de Windows). Arreglo: en el celu el chat abierto ocupaba media pantalla.
- **Windows:** `escritorio/` (Go + WebView2, puerto fijo 47120, datos en `%LOCALAPPDATA%\Alo`) → `dist/Alo.exe`;
  `instalador/alo.nsi` (NSIS) → `descargas/Alo-Instalador.exe` con avisos de Cuidandroga y Futbolini, componentes,
  regla del Firewall (redes privadas), WebView2 si falta y desinstalador. Visto en Wine (las páginas, y que el
  servidor .exe corre); la ventana WebView2 no se puede ver en Wine.
- **Android:** `android/` → `descargas/Alo.apk` (sin Gradle, `scripts/apk.sh`). La app se sirve como
  `http://appassets.androidplatform.net/` (http a propósito: así puede hablarle al servidor http de la casa).
- **Todo se arma con** `bash scripts/empaquetar.sh todo` (ver `LEEME.md`). Pruebas: `prueba_ui.js` 47/47,
  `prueba_servidor.js` (PC + celu + APK simulada), `prueba_matrix.js` contra el servidor de Aló!, `prueba_musica.js`.
- **No probado acá:** la APK en un Android real (no hay emulador en la nube) y el .exe con WebView2 de verdad.


### 10 dic 2026 · Gemini · v0.4.1 publicada en `main` (lista para que Claude haga el `.exe` y el `.apk`)
- **Versión:** `0.4.1` (`VERSION` en `js/util.js`, `?v=0.4.1` en `index.html`, `CACHE = "alo-0.4.1"` en `sw.js`).
- **Ajustes pedidos por Vicente tras probar la 0.4.0:**
  - **Reproductor de Aló! (`js/reproductor.js`):** se quitó la edición manual de reproducciones (ahora son solo lectura y se cuentan automáticamente al escuchar). Se mantiene la edición de título, artista (para corregir `Artista desconocido`) y álbum, más playlists propias y audio/video local offline.
  - **Logo de Aló! (`scripts/logo.js` → `img/logo.svg` y `#r-alo`):** rediseñado con ruleta giratoria numerada (1–9, 0) y tope metálico curvo, celular touch en vertical con botón físico abajo y ojo luminoso, y sonrisa de auricular clásico con forma de plátano.
  - **Íconos 3D estilo Windows Vista / 7 (`index.html`):** WhatsApp, Instagram, Telegram y Correo ahora son objetos 3D libres de vidrio y cromo (cámara retro con lente de cristal, globo verde con auricular, orbe zafiro con avión de papel, sobre inclinado Windows Live Mail), sin cajas planas de celular ni logos oficiales de terceros.
  - **Correo nostálgico estilo Hotmail / Windows Live Mail (`js/app.js`, `js/demo.js`, `css/alo.css`):** 6 carpetas reales (*Entrada*, *Destacados*, *Enviados*, *Borradores*, *Spam*, *Papelera*), filtros (*Todos*, *No leídos*, *Con adjuntos*), barra completa (*Responder*, *A todos*, *Reenviar*, *Destacar*, *No leído*, *Spam/Restaurar*, *Eliminar*, *Imprimir*, *Seguir escribiendo* en borradores), prioridad alta, CC, adjuntos locales y barra de formato (`N`, `K`, `Cita`).
  - **Emoticonos retro brillantes estilo MSN / Windows antiguos (`js/emoji.js`, `js/redes.js`, `js/app.js`):** más de 50 emoticonos y dibujos clásicos en SVG 3D brillante para chat, panel de emoticonos, avatares y Estados (manteniendo el carácter Unicode accesible y el respaldo `Noto Color Emoji` / sistema para el resto).
- **Diseño Dark Aero + Frutiger Aero (`js/fondo.js`, `css/alo.css`):** rubí más intenso, cintas y mallas 100% infinitas fuera de pantalla, estrellas de 4 puntas, cuadrícula técnica sutil Y2K, y acceso a Estados en pantallas medianas (`761–980px`).
- **Pruebas en verde:** `node --check js/*.js sw.js` OK, `test/prueba_musica.js` 15/15 OK, `test/prueba_ui.js` 47/47 OK (0 errores de consola y capturas revisadas).
- **Notas para Claude (.exe y APK):** todo en `main`, 100% vanilla JS sin build, rutas relativas y `sw.js` cacheando todos los archivos `0.4.1` (incluyendo `js/musica.js` y `js/reproductor.js`). En Android WebView habilitar IndexedDB/DOM Storage y `onShowFileChooser`.

### 10 dic 2026 · Claude · estado al pasarle el proyecto a Gemini
- **Versión publicada:** 0.3.0 (`main` = https://nekrooslkkk.github.io/alo/).
  Pruebas: `test/prueba_ui.js` 38/38 en verde (también contra el sitio en vivo), `test/prueba_musica.js` 13/13, y
  `test/prueba_matrix.js` OK contra un Synapse local.
- **Lo que trae la 0.3:**
  - un solo diseño oscuro y uno claro, la app a pantalla completa, el orbe con su menú y nada repetido;
  - formas cuadradas y letra Tahoma;
  - celular a lo WhatsApp;
  - estados con fotos y elección de apps (por ahora se publica de verdad solo en Aló!).
- **Preparado sin interfaz:** `js/musica.js` (nombres de canciones bien leídos y el resumen anual).
- **Vicente está probando la 0.3.** Lo que diga sobre ella manda por sobre este plan.
- **Ojo:** si vas a cambiar algo de la interfaz, corre `test/prueba_ui.js`. La prueba de botones repetidos es la que
  más cuida la decisión del autor de que cada cosa esté en un solo lugar.
