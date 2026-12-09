# Aló! 📞

Mensajería con alma de **Windows XP/7 + Windows Live Messenger**: ventanas de vidrio, zumbidos, globos que asoman
en la esquina y el clásico “Juanito dice:”. Sirve como **app propia** y como **bandeja única** para WhatsApp,
Instagram y Telegram. Lees tus mensajes sin caer en el feed.

- **Vanilla JS, sin build, sin npm.** Se abre y funciona. Se mantiene solo por años.
- **Dos temas:** *Frutiger Aero* (claro, verde) y *Dark Aero* (oscuro, piso hexagonal y disco de teléfono en neón).
- **PC y celular.** En PC hay ventanas que se arrastran, minimizan y maximizan, más barra de tareas con orbe.
  En celular cada ventana ocupa la pantalla completa.
- **Liviana.** Tiene un *modo liviano* para equipos lentos que apaga las animaciones del fondo.

El plan completo, con fuentes y riesgos de cada red, está en [`PLAN.md`](PLAN.md).

## Abrirla

```bash
cd alo
python3 -m http.server 8731
# abre http://localhost:8731
```

Pon cualquier nombre y una contraseña: la cuenta es **local** (vive en este navegador). Entras con
**chats de muestra** inventados para probar todo. Los apagas en 🔌 *Cuentas* ▸ *Muestra*.

> Si cambias un `.js` y el navegador muestra lo viejo, usa otro puerto: el navegador y el service worker cachean por origen.

## Qué trae

- **Lista unificada:** cada chat muestra el ícono de su red (Aló!, Insta, WhatsApp, Telegram, correo), los no leídos
  y filtros por red. Las pestañas son **Chats** y **Estados**.
- **Chat estilo Messenger:** “X dice:”, burbujas de vidrio, emojis grandes cuando el mensaje es solo emoji,
  “escribiendo…”, separadores por día y modo **clásico** sin burbujas (en Opciones).
- **Zumbido 📳:** sacude la ventana (y hace vibrar el celular). Hay un límite de uno cada 8 segundos, como el original.
- **Doble clic** en un chat (PC) lo abre en una **ventana aparte**.
- **Globos (toasts)** abajo a la derecha en PC y arriba en el celular. Al hacer clic abren el chat.
- **Estados / historias** de todas las redes juntos, con barra de progreso. Mantén apretado para pausar
  y toca los costados para avanzar o retroceder. Puedes responder y subir tu propio estado.
- **Perfil** con marco Messenger por estado (verde disponible, rojo ocupado, ámbar ausente, gris desconectado).
  Si una persona está en varias redes, aparece unida en un solo perfil.
- **Emojis bien traducidos:** cada emoji se pinta con *Noto Color Emoji*. Si el navegador no puede pintarlo, una
  autoprueba cambia sola al emoji del sistema, así que nunca sale el cuadrito vacío. Los atajos MSN `(y)` `:)` `(l)`
  `(so)` se convierten **antes de enviar**, así el otro lado ve 👍 aunque esté en WhatsApp.
- **Conexión real por Matrix** (🔌 *Cuentas*): servidor, usuario y contraseña. La contraseña no se guarda; queda solo
  el token. Ver `PLAN.md`.

### Atajos de teclado
| Tecla | Hace |
|---|---|
| `Enter` / `Shift+Enter` | enviar / salto de línea (en el celular, `Enter` es salto de línea y se envía con el botón) |
| `Ctrl+K` | buscar |
| `Esc` | cerrar visor, panel de emojis, menú o la ventana de arriba |
| `←` `→` | historia anterior / siguiente (en el visor) |

## Archivos

```
alo/
├── index.html            sprite SVG con todos los íconos propios + contenedores
├── css/alo.css           temas Aero claro/oscuro, ventanas, chat, celular
├── js/
│   ├── util.js           $, esc, Almacen (localStorage seguro), horas, Sonido (WebAudio)
│   ├── emoji.js          envolver emojis, atajos MSN, enlaces, autoprueba de fuente
│   ├── fondo.js          cielo con globos / noche con piso hex y cintas animadas
│   ├── ventanas.js       gestor de ventanas (arrastrar, enfocar, minimizar, maximizar, temblar)
│   ├── redes.js          redes, estados de presencia, avatares con marco
│   ├── demo.js           contactos y chats de muestra (todo inventado)
│   ├── matrix.js         conector Matrix real (login, sync, enviar, leer, zumbido, puentes)
│   └── app.js            la app: login, lista, chat, estados, perfil, opciones, barra de tareas
├── img/logo.svg          logo generado por scripts/logo.js
├── fonts/                Selawik (OFL)
├── manifest.webmanifest  instalable como app (PWA)
├── sw.js                 caché para abrir sin internet
└── test/                 pruebas con Playwright + servidor Matrix local
```

Orden de carga: `util → emoji → fondo → ventanas → redes → demo → matrix → app` (todo con `defer`).
Estilo: identificadores en español, `"use strict"`, funciones cortas.

## Probar

```bash
node --check js/*.js sw.js                       # sintaxis
python3 -m http.server 8731 &                    # la app
node test/prueba_ui.js                           # interfaz en iPhone, Android y PC (sin errores de consola)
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
cd ..  # vuelve a alo/
python3 test/sembrar_matrix.py                   # usuarios de prueba + sala "WhatsApp" simulada
node test/prueba_matrix.js                       # entra, recibe, envía, zumbido, recibos, recarga
```
`SALIDA=/carpeta` guarda las capturas ahí.

## Créditos y licencias

- **Diseño:** inspirado en el proyecto *Cuidandroga* (mismo autor) y en la estética Frutiger Aero / Windows 7.
- **Fuente Selawik** © Microsoft, licencia SIL OFL 1.1 (`fonts/SELAWIK-OFL.txt`).
- **Noto Color Emoji** © Google, licencia SIL OFL 1.1, cargada desde Google Fonts.
- **Íconos de redes y logo:** dibujos propios en SVG que **imitan la idea** (cámara, globo, avión de papel)
  sin usar los logos oficiales de ninguna marca.
- Los contactos de muestra son **inventados**.
