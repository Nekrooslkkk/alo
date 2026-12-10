# Aló! 📞

Un mensajero con el **vidrio negro de Windows 7 (Dark Aero)** y el alma de **Windows Live Messenger**: ventanas de
vidrio tintado, superbar con orbe, menú Inicio, cintas de luz de fondo, zumbidos y el clásico “Juanito dice:”.
Sirve como **app propia** y como **bandeja única** para WhatsApp, Instagram y Telegram. Lees tus mensajes sin caer
en el feed.

- **Vanilla JS, sin build, sin npm.** Se abre y funciona. Se mantiene solo por años.
- **Dark Aero (por defecto)** y **Aero claro**, con **color de ventana**, **intensidad** y **fondo** a elección,
  como en *Personalizar* de Windows 7.
- **PC:** la ventana principal es un **Explorador** con flechas atrás/adelante, barra de dirección, panel de navegación
  con tus redes, lista agrupada y panel de detalles. Las ventanas traen **Aero Snap** y **Aero Shake**.
- **Celular:** estilo **Windows Mobile**, con barra de título, softkeys abajo y orbe al centro.
- **Liviana.** El *modo liviano* apaga las animaciones del fondo y el vidrio esmerilado (para equipos papa).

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
  tres redes abajo. Al entrar: *¡Aló, Vicente!* con la rueda girando.
- **Explorador:**
  - *Panel de navegación:* Todos los chats, cada red con sus no leídos, y Estados.
  - *Dirección:* `Aló! ▸ Chats ▸ WhatsApp`, con atrás y adelante (también con `Alt+←/→`).
  - *Comandos:* Organizar, Nuevo estado, Cuentas y Ver (paneles, transcripción o globos, tema, modo liviano), más tu estado.
  - *Lista agrupada:* Sin leer, Hoy, Ayer, Esta semana, Antes.
  - *Panel de detalles:* la red, el usuario, los mensajes y los estados del chat elegido.
- **Chat:** cabecera con brillo del color de la red y orbes de cromo, **transcripción ordenada** (nombre, línea de
  color, hora a la derecha) o **globos** si prefieres, y un **orbe Enviar** como el botón Play.
- **Zumbido 📳:** sacude la ventana (y hace vibrar el celular). Hay un límite de uno cada 8 segundos, como el original.
- **Ventanas de Windows 7:** botones de título reales y animación al abrir. Al minimizar, la ventana vuela a su botón
  de la barra. Arrástrala arriba para maximizar o a un lado para media pantalla (**Snap**). Sacúdela y las demás se
  minimizan (**Shake**). Con **doble clic** en un chat se abre en ventana aparte.
- **Superbar:** botones de ícono grande con un brillo del color de cada red que sigue al mouse, la imagen del contacto en
  sus ventanas de chat, contador de no leídos, reloj y *Mostrar escritorio*.
- **Menú Inicio:** programas a la izquierda, tu imagen y accesos a la derecha, buscador y *Cerrar sesión*.
- **Fondos animados:** *Aurora* (el logo brillando con cintas de luz de colores y chispas), *Rubí* (cubos rojos en 3D
  y mallas de alambre), *Horizonte* (el Dark Aero verde de la 0.1) y *Cielo* (Frutiger).
- **Globos de aviso:** mini ventanas de vidrio que asoman abajo a la derecha (arriba en el celular).
- **Estados / historias** de todas las redes juntos, con barra de progreso. Mantén apretado para pausar y toca los
  costados para avanzar o retroceder. Puedes responder y subir tu propio estado.
- **Perfil** con marco Messenger por estado (verde disponible, rojo ocupado, ámbar ausente, gris desconectado).
  Si una persona está en varias redes, aparece unida en un solo perfil.
- **Emojis bien traducidos:** se pintan con *Noto Color Emoji*. Si el navegador no puede, una autoprueba cambia sola al
  emoji del sistema, así que nunca sale el cuadrito vacío. Los atajos MSN `(y)` `:)` `(l)` se convierten **antes de
  enviar**, así el otro lado ve 👍 aunque esté en WhatsApp.
- **Conexión real por Matrix** (*Cuentas*): servidor, usuario y contraseña. La contraseña no se guarda; queda solo el
  token. Ver `PLAN.md`.

### Atajos de teclado
| Tecla | Hace |
|---|---|
| `Enter` / `Shift+Enter` | enviar / salto de línea (en el celular, `Enter` es salto de línea y se envía con el orbe) |
| `Ctrl+K` | buscar |
| `Alt+←` `Alt+→` | atrás / adelante en el Explorador |
| `Esc` | cierra el menú, el visor, el panel de emojis o la ventana de arriba |
| `←` `→` | historia anterior / siguiente (en el visor) |

## Archivos

```
index.html            sprite SVG con todos los íconos propios + contenedores
css/alo.css           vidrio de Windows 7 (tintes, intensidad), Explorador, superbar, fondos, celular
js/
├── util.js           $, esc, Almacen (localStorage seguro), horas, Sonido (WebAudio)
├── emoji.js          envolver emojis, atajos MSN, enlaces, autoprueba de fuente
├── fondo.js          fondos Aurora, Rubí, Horizonte y Cielo (canvas + capas)
├── ventanas.js       ventanas: arrastrar, Snap, Shake, minimizar a la barra, maximizar, temblar
├── redes.js          redes (con su color de brillo), estados de presencia, avatares con marco
├── demo.js           contactos y chats de muestra (todo inventado)
├── matrix.js         conector Matrix real (login, sync, enviar, leer, zumbido, puentes)
└── app.js            la app: login, Explorador, chat, estados, perfiles, Personalizar, superbar, menú Inicio
img/logo.svg          logo generado por scripts/logo.js
fonts/                Selawik (OFL)
manifest.webmanifest  instalable como app (PWA)
sw.js                 caché para abrir sin internet
test/                 pruebas con Playwright + servidor Matrix local
```

Orden de carga: `util → emoji → fondo → ventanas → redes → demo → matrix → app` (todo con `defer`).
Estilo: identificadores en español, `"use strict"`, funciones cortas.

## Probar

```bash
node --check js/*.js sw.js                       # sintaxis
python3 -m http.server 8731 &                    # la app
node test/prueba_ui.js                           # 24 chequeos en iPhone, Android y PC; sale con error si algo falla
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
- **Fuente Selawik** © Microsoft, licencia SIL OFL 1.1 (`fonts/SELAWIK-OFL.txt`).
- **Noto Color Emoji** © Google, licencia SIL OFL 1.1, cargada desde Google Fonts.
- **Íconos de redes y logo:** dibujos propios en SVG que **imitan la idea** (cámara, globo, avión de papel)
  sin usar los logos oficiales de ninguna marca.
- Los contactos de muestra son **inventados**.
