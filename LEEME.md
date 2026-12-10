# Aló! 📞

Un mensajero con el **vidrio negro de Windows 7 (Dark Aero)** y el alma de **Windows Live Messenger**: a pantalla
completa, con una barra de vidrio, el **orbe de Aló!** que abre su menú, cubos rojos de vidrio flotando en 3D detrás,
cintas de luz, zumbidos y el clásico “Juanito dice:”. Sirve como **app propia** y como **bandeja única** para
WhatsApp, Instagram y Telegram. Lees tus mensajes sin caer en el feed.

- **Vanilla JS, sin build, sin npm.** Se abre y funciona. Se mantiene solo por años.
- **Un solo diseño oscuro y un solo diseño claro** (0.3): cada uno mezcla todas las referencias del autor (cubos de
  vidrio en 3D, el Explorador negro de Windows 7, las cintas de luz del logo de Windows, el cromo de Windows Media
  Player y Windows Mobile 6.5). No hay fondos ni colores para elegir: es **un** diseño, bien hecho.
- **Formas cuadradas** (esquinas de 2–3 px, como Windows 7) y **letra de Windows de antes**: Tahoma (en Windows es la
  real) y, donde no existe, *Alo Sans* (DejaVu Sans Condensed, libre y parecida).
- **Cada acción vive en un solo lugar.** Nada de botones repetidos (hay una prueba automática que lo revisa).
- **PC:** la app ocupa toda la página, como WhatsApp Web pero con alma de Windows 7: flechas atrás/adelante, barra de
  dirección, panel de navegación de vidrio, lista agrupada y chat. Las ventanas aparte traen **Aero Snap**.
- **Celular:** el mismo diseño, ordenado como WhatsApp: pestañas **Chats** y **Estados** abajo y el chat a pantalla completa.
  Sin desenfoque y con el fondo congelado para que ande rápido y no gaste batería.

El plan completo, con fuentes y riesgos de cada red, está en [`PLAN.md`](PLAN.md).

## Abrirla

**En internet:** https://nekrooslkkk.github.io/alo/ (GitHub Pages, sale de la rama `main` tal cual).

**En tu compu:**

```bash
python3 -m http.server 8731
# abre http://localhost:8731
```

Pon cualquier nombre y una contraseña: la cuenta es **local** (vive en este navegador). Entras con
**chats de muestra** inventados para probar todo. Los apagas en *Cuentas* ▸ *Muestra*.

> Si cambias un `.js` y el navegador muestra lo viejo, usa otro puerto: el navegador y el service worker cachean por origen.

## Qué trae

- **Inicio de sesión de Windows 7:** tarjeta de vidrio con el logo, flecha azul, “¿Olvidaste tu contraseña?” y las
  tres redes abajo, sobre los cubos rojos y las cintas de luz. Al entrar: *¡Aló, Vicente!* con la rueda girando.
- **El orbe de Aló!** (arriba a la izquierda, sobresale de la barra como el de Office 2007) abre **el menú**: Mi perfil,
  Cuentas conectadas, Opciones y Ayuda en baldosas de vidrio de color; a la derecha tu imagen, **tu estado**
  (Disponible, Ocupado, Ausente, Aparecer sin conexión) y *Cerrar sesión*. Se abre con un destello de luz.
- **Navegación de Explorador:** dirección `Aló! ▸ Chats ▸ WhatsApp`, atrás y adelante (también `Alt+←/→`),
  panel de vidrio con *Todos los chats*, cada red con sus no leídos y *Estados de hoy*. Lista agrupada: Sin leer, Hoy,
  Ayer, Esta semana, Antes.
- **Chat:** cabecera con brillo del color de la red, **transcripción ordenada** (nombre, línea de color, hora a la
  derecha) o **globos** (en Opciones), botones de cromo cuadrados y el **botón Enviar redondo**, como el Play.
  Sin chat abierto, el logo brilla y se ven los cubos y las cintas de luz detrás.
- **Zumbido 📳:** sacude el chat (y hace vibrar el celular). Uno cada 8 segundos, como el original.
- **Ventanas aparte** (perfil, cuentas, opciones, ayuda, nuevo estado y chats con **doble clic**): vidrio de Windows 7,
  botones de título reales, Aero Snap (arriba maximiza, a un lado media pantalla). Sin minimizar: no hay barra de tareas.
- **Estados:** una galería ordenada de **cuadros** (Mi estado, Recientes, Vistos), con fichas para filtrar por app.
  - *Nuevo estado:* **texto** (con dibujo y fondo) o **foto** (de la galería o la cámara; se achica sola para que quepa),
    y eliges **en qué apps** se publica: Aló!, WhatsApp, Instagram, Telegram o *Todas*.
  - *Visor:* barras de progreso, mantén apretado para pausar, toca los costados para avanzar.
  - *Responder:* abajo dice por qué app se va (“Se responde por WhatsApp”) y el mensaje llega a ese chat con la cita.
  - Honesto: hoy se publica de verdad en Aló!. En las otras apps se publicará cuando esas cuentas estén conectadas y
    su puente permita estados.
- **Correo clásico estilo Hotmail / Windows Live Mail (0.4):** al entrar en *Correo*, bandeja con 6 carpetas (*Entrada*, *Destacados*, *Enviados*, *Borradores*, *Spam*, *Papelera*), filtros (*Todos*, *No leídos*, *Con adjuntos*), barra de comandos clásica (*Responder*, *A todos*, *Reenviar*, *Destacar*, *No leído*, *Spam*, *Eliminar*, *Imprimir*) y redactor con CC, prioridad, adjuntos y formato (`N`, `K`, `Cita`).
- **Reproductor de Aló! (0.4):** desde el menú del orbe, con estética de **Windows Media Player 11 + tarjeta de Windows Mobile 6.5**. Reproduce tus archivos locales de audio y video (sin subir nada), permite armar **playlists propias** y corregir artistas desconocidos o títulos/álbumes (las reproducciones se cuentan solas al escuchar; «Tu año en Aló!» queda en pausa por ahora).
- **Íconos 3D estilo Windows Vista / 7 y emoticonos retro MSN (0.4):** íconos libres con biseles, cromo y vidrio (sin logos oficiales de terceros) más emoticonos brillantes estilo Messenger/Windows en chats, avatares y Estados.
- **Globos de aviso:** mini ventanas de vidrio que asoman abajo a la derecha (arriba en el celular).
- **Perfil** con marco Messenger cuadrado por estado (verde disponible, rojo ocupado, ámbar ausente, gris
  desconectado). Si una persona está en varias redes, aparece unida en un solo perfil.
- **Emojis bien traducidos:** se pintan con *Noto Color Emoji*. Si el navegador no puede, una autoprueba cambia sola al
  emoji del sistema, así que nunca sale el cuadrito vacío. Los atajos MSN `(y)` `:)` `(l)` se convierten **antes de
  enviar**, así el otro lado ve 👍 aunque esté en WhatsApp.
- **Conexión real por Matrix** (*Cuentas conectadas*): servidor, usuario y contraseña. La contraseña no se guarda;
  queda solo el token. Ver `PLAN.md`.

### Atajos de teclado
| Tecla | Hace |
|---|---|
| `Enter` / `Shift+Enter` | enviar / salto de línea (en el celular, `Enter` es salto de línea y se envía con el orbe) |
| `Ctrl+K` | buscar |
| `Alt+←` `Alt+→` | atrás / adelante |
| `Esc` | cierra el menú, el visor, el panel de emojis o la ventana de arriba |
| `←` `→` | historia anterior / siguiente (en el visor) |

## Archivos

```
index.html            sprite SVG con todos los íconos propios + contenedores
css/alo.css           los dos diseños (oscuro y claro), la app a pantalla completa, el menú del orbe, celular
js/
├── util.js           $, esc, Almacen (localStorage seguro), horas, Sonido (WebAudio)
├── emoji.js          envolver emojis, atajos MSN, enlaces, autoprueba de fuente
├── fondo.js          el fondo: cubos 3D rubí (CSS), mallas y cintas de luz infinitas (canvas), y su versión Frutiger clara
├── ventanas.js       ventanas aparte: arrastrar, Aero Snap, maximizar, temblar
├── redes.js          redes (con su color de brillo), estados de presencia, avatares con marco
├── demo.js           contactos, chats y correos de muestra (todo inventado)
├── matrix.js         conector Matrix real (login, sync, enviar, leer, zumbido, puentes)
├── musica.js         cerebro del reproductor: lectura de nombres, ID3v2/ID3v1, correcciones y resumen anual
├── reproductor.js    interfaz del Reproductor de Aló! (WMP11 + WM6.5, IndexedDB, playlists y editor)
└── app.js            la app: login, barra con orbe y menú, chat, correo Hotmail, estados con fotos, perfiles, cuentas, opciones
img/logo.svg          logo generado por scripts/logo.js
fonts/                Alo Sans = DejaVu Sans Condensed recortada (licencia libre Bitstream Vera)
manifest.webmanifest  instalable como app (PWA)
sw.js                 caché para abrir sin internet
test/                 pruebas con Playwright + servidor Matrix local
```

Orden de carga: `util → emoji → fondo → ventanas → redes → demo → matrix → musica → reproductor → app` (todo con `defer`).
Estilo: identificadores en español, `"use strict"`, funciones cortas.

## Probar

```bash
node --check js/*.js sw.js                       # sintaxis
python3 -m http.server 8731 &                    # la app
node test/prueba_ui.js                           # 38 chequeos en iPhone, Android y PC; sale con error si algo falla
```

### Probar con un servidor Matrix de verdad
```bash
python3 -m venv syn && ./syn/bin/pip install matrix-synapse
mkdir synd && cd synd
../syn/bin/python -m synapse.app.homeserver --server-name localhost --config-path homeserver.yaml --generate-config --report-stats=no
#   en homeserver.yaml: deja bind_addresses solo en 127.0.0.1 y agrega
#   enable_registration: true
#   enable_registration_without_verification: true
#   (y sube los rc_* para que no frene las pruebas)
../syn/bin/python -m synapse.app.homeserver --config-path homeserver.yaml &
cd ..                                            # vuelve al repo
python3 test/sembrar_matrix.py                   # usuarios de prueba + sala "WhatsApp" simulada
node test/prueba_matrix.js                       # entra, recibe, envía, zumbido, recibos, recarga
```
`SALIDA=/carpeta` guarda las capturas ahí. `ALO=http://localhost:PUERTO/` apunta a otro servidor.

## Créditos y licencias

- **Diseño:** inspirado en Windows 7 (Aero y su tema negro), el Explorador, Windows Media Player, Windows Mobile y
  Windows Live Messenger, y en el proyecto *Cuidandroga* (mismo autor). Todo dibujado de nuevo: **no** usa logos,
  íconos ni fondos de Microsoft.
- **Fuente Alo Sans:** DejaVu Sans Condensed (Bitstream Vera / DejaVu, licencia libre; `fonts/DEJAVU-LICENCIA.txt`),
  recortada a los caracteres del español. En Windows se usa la Tahoma del sistema (no se distribuye).
- **Noto Color Emoji** © Google, licencia SIL OFL 1.1, cargada desde Google Fonts.
- **Íconos de redes y logo:** dibujos propios en SVG que **imitan la idea** (cámara, globo, avión de papel)
  sin usar los logos oficiales de ninguna marca.
- Los contactos de muestra son **inventados**.
