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

> **¿Qué falta para que Aló! sea seguro, se instale sin miedo y la gente lo use?** Está en [`ANALISIS.md`](ANALISIS.md).

## Abrirla

**En internet:** https://nekrooslkkk.github.io/alo/ (GitHub Pages, sale de la rama `main` tal cual).

**En tu compu:**

```bash
python3 -m http.server 8731
# abre http://localhost:8731
```

Sin servidor, pon cualquier nombre y una contraseña: la cuenta es **local** (vive en este navegador). Entras con
**chats de muestra** inventados para probar todo. Los apagas en *Cuentas* ▸ *Muestra*.

## Descargas (0.7)

| | Qué es | Dónde |
|---|---|---|
| **Windows** | Instalador de la época: **Aló!** (ventana propia con WebView2) y, si lo eliges, el **Servidor de Aló!** | https://nekrooslkkk.github.io/alo/descargas/Alo-Instalador.exe |
| **Android** | **Aló!** para el celu (APK; Android 7 o más nuevo) | https://nekrooslkkk.github.io/alo/descargas/Alo.apk |

La versión y la huella (sha256) de cada archivo están en `descargas/version.json` (la «ficha»).
**Desde la 0.6 todo se actualiza solo** (ver abajo): esta es la última vez que hay que instalar a mano.
Windows puede avisar «Windows protegió su PC» (el instalador no está firmado con un certificado pagado): *Más
información ▸ Ejecutar de todas formas*. Android pide permitir «instalar apps de origen desconocido».

## Lo nuevo de la 0.7.4
- **Llamadas de WhatsApp DENTRO de Aló!** (voz, entrantes y salientes), sin instalar WhatsApp en el PC: se activan una
  vez escaneando un QR (Aló! queda como otro dispositivo vinculado). Ver «Llamadas» abajo.
- **Tu correo de verdad**: Gmail, el de la U, Outlook, Yahoo, iCloud… varias cuentas, ordenadas, en la bandeja clásica.
  Leer, responder, mandar con adjuntos, destacar, Spam y Papelera. Ver «Correo» abajo.
- **Entrar en el celu con un código** del PC (6 números, 5 minutos, una vez): misma cuenta, mismos WhatsApp e Instagram.
- **Errores anotados solos** (`errores.jsonl` en la carpeta del servidor) y «Contar un problema» para tus amigos: nada
  sale a internet. **Una sola app**: el servidor ya no abre ventana propia.
- **Bandeja de Windows** con atajos (nuevo chat, mi estado, no molestar 1 hora, errores, reiniciar el servidor…).
- **Carga de mensajes con progreso** («87 de 142 chats»), stickers de Instagram, enlaces en la info del chat.

## Llamadas (0.7.4)
Las hace **alo-llamadas** (`llamadas/`), que el servidor enciende cuando el dueño las activa. Usa
[meowcaller](https://github.com/purpshell/meowcaller) (MIT), la pila de llamadas de WhatsApp Web hecha en Go puro (códec
MLow). Se vincula a tu WhatsApp como otro dispositivo (QR una vez). Por ahora: **voz 1 a 1**; el video que llega todavía
no está validado en meowcaller. Funcionan en Aló! para Windows (el PC del servidor): en otros equipos el navegador no
deja usar el micrófono por http, y queda el plan B (abrirla en WhatsApp). Es tecnología no oficial, como los puentes.

## Correo (0.7.4)
Aló! ▸ Correo ▸ **Cuentas**. El servidor lee y manda por IMAP/SMTP ([emersion/go-imap](https://github.com/emersion/go-imap), MIT).
- **Gmail, Yahoo, iCloud:** tu correo + una **contraseña de aplicación** (la normal ya no sirve por IMAP). Gmail:
  activa la verificación en 2 pasos y créala en https://myaccount.google.com/apppasswords.
- **Correo de la U u otro:** Aló! mira si el dominio es de Google o de Microsoft y se configura solo; si no, «Ajustes
  avanzados» (servidor IMAP y SMTP).
- **Outlook, Hotmail y Microsoft 365 (el institucional):** Microsoft ya no deja entrar con contraseña: se entra con un
  código en microsoft.com/devicelogin. Para eso hace falta el **ID de una app de Microsoft** (gratis, una sola vez):
  1. Entra a https://portal.azure.com con tu cuenta Microsoft ▸ **Microsoft Entra ID** ▸ **Registros de aplicaciones** ▸ **Nuevo registro**.
  2. Nombre «Aló!»; tipos de cuenta: **cualquier directorio organizativo y cuentas personales de Microsoft**; sin URI. Registrar.
  3. **Autenticación** ▸ «Permitir flujos de clientes públicos»: **Sí**. Guardar.
  4. **Permisos de API** ▸ Agregar ▸ «API que usa mi organización» ▸ *Office 365 Exchange Online* ▸ Delegados:
     `IMAP.AccessAsUser.All` y `SMTP.Send`. (Si tu U no deja dar el consentimiento, se lo pide a su administrador.)
  5. Copia el **Id. de aplicación (cliente)** y pégalo en Aló! al agregar la cuenta (o ponlo en la variable `ALO_MICROSOFT_APP` del servidor).

## Lo nuevo de la 0.7
- **Tus chats ordenados como en WhatsApp:** Archivados y Solicitudes arriba, filtros Contactos · Grupos · Comunidades,
  fijados, y clic derecho (o mantener apretado en el celu) para fijar, archivar, silenciar, bloquear o eliminar.
  Lo que tienes archivado, fijado o silenciado en el celu llega igual a Aló!.
- **Sin lluvia de avisos** al conectar WhatsApp: solo avisa lo nuevo de verdad, y si llegan muchos juntos, un solo globito.
- **Estados de WhatsApp** en Estados, **notas de voz** (llegan como nota de voz de verdad), **stickers**, **editar**,
  **zumbido** aunque te lo manden por WhatsApp, **info del grupo**.
- **Visor de fotos** con zoom sin límite y **reproductor de video** estilo Windows Media Player que guarda en varios formatos.
- **Aló! para Windows** con la barra de botones de Aló! (estilo Vista, no la de Windows 11), **globitos de aviso afuera
  de la app** (como MSN) y el ícono en la **bandeja** para que siga avisando aunque cierres la ventana.
- **Logo nuevo** y «Buscar actualizaciones ahora» en Opciones.

## Cuentas de verdad: el Servidor de Aló! (tu PC)

Con el servidor, **la misma cuenta sirve en el PC, el celu y la web**, y la gente chatea entre sí.
1. Instala con *Completa* (o abre `AloServidor.exe`). La ventana del servidor muestra la **dirección para el celu**
   (`http://192.168.x.x:8008`) y el **código para crear cuentas** (`ALO-XXXX-XXXX`).
2. En Aló! (PC, APK o web): *Conectar a un servidor* ▸ la dirección ▸ *¿No tienes cuenta? Crea una* ▸ usuario,
   contraseña y el código. Luego **Nuevo chat** (arriba de la lista) busca a la gente de tu servidor.
3. El celu tiene que estar en el **mismo WiFi** y el WiFi marcado como **red privada** en Windows. Desde afuera de la
   casa: Tailscale. Todo paso a paso en *Inicio ▸ Aló! ▸ Cómo conectar el celu* (`instalador/recursos/conectar-celu.html`).
4. Sin instalar nada: abrir `http://IP-DEL-PC:8008` en cualquier navegador de la casa trae Aló! ya conectado al servidor.

> La página de GitHub Pages es **https** y el navegador no la deja hablar con un servidor **http** de la casa: para tu
> servidor usa el .exe, la APK o la dirección del servidor. El servidor de Aló! habla lo básico de **Matrix** (protocolo
> abierto), así que la app también entra a cualquier servidor Matrix (Synapse, etc.).

> Si cambias un `.js` y el navegador muestra lo viejo, usa otro puerto: el navegador y el service worker cachean por origen.

## WhatsApp, Instagram, Messenger y Telegram (0.6)

El Servidor de Aló! corre los **puentes de mautrix** (los mismos que usó Beeper): `mautrix-whatsapp`,
`mautrix-instagram`, `mautrix-meta` (Messenger) y `mautrix-telegram`. Cada persona conecta sus apps desde
*Cuentas conectadas* (o la bienvenida «Conecta tus mensajerías»): la primera vez el servidor baja el puente
(12 a 18 MB, desde `descargas/puentes/`), lo configura y lo enciende solo; si se cae, lo vuelve a encender.
- **WhatsApp:** QR dibujado por Aló! (`js/qr.js`, sin librerías) o código de 8 letras para el mismo celular.
- **Instagram / Messenger:** usuario y contraseña (+ código si lo piden). **Telegram:** número y código; el dueño del
  servidor pega una vez su `api_id`/`api_hash` de my.telegram.org (Aló! lo guía).
- En el chat: fotos, videos, audios y archivos; reacciones, respuestas, ediciones y borrados, de ida y vuelta.
  Lo que escribes desde el celular aparece como tuyo (doble títere). Los bots de los puentes no salen como chats.
- Cómo funciona por dentro: `servidor/puentes.go` (API de appservices de Matrix) y `servidor/gestor.go` (baja,
  configura y cuida los puentes; `/_alo/puentes` le pasa el inicio de sesión al puente a nombre de quien pide).
- Ojo: WhatsApp, Instagram y Messenger no tienen una puerta oficial para esto (es como WhatsApp Web no oficial).
  Funciona bien, pero esas empresas podrían pedir verificar la cuenta. Los mensajes pasan por tu PC.

## Tus amigos desde cualquier lado (0.6)

*Inicio ▸ Aló! ▸ Abrir Aló! a tus amigos* activa **Tailscale Funnel** (gratis): tu PC queda con una dirección
fija https (`https://tu-pc.tailXXXX.ts.net`) sin tocar el router, y los amigos solo necesitan Aló!. El servidor la
detecta solo (`servidor/afuera.go`) y la muestra con el código en *Cuentas conectadas ▸ Invita a tus amigos*
(botón «Copiar invitación»). También funciona desde la página de GitHub Pages porque es https.

## Se actualiza sola, como una empresa (0.6)

Se publica una versión (`bash scripts/empaquetar.sh todo` + push) y en menos de una hora todos se ponen al día:
- **El servidor** lee la ficha cada hora: baja la app web nueva y la sirve al tiro, actualiza los puentes y se baja
  a sí mismo a `%APPDATA%\Alo\servidor\bin` y se reinicia con esa versión. Si una huella no calza, se bota.
- **Aló! para Windows** y **la APK** bajan la app web nueva (con su huella) y avisan «toca para recargar». Si cambia
  la cáscara misma (la ventana o la APK), avisan que hay un instalador nuevo.
- La web (GitHub Pages o la que sirve el servidor) avisa sola cuando hay versión nueva.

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
├── matrix.js         conector Matrix real: entrar, crear cuenta (con invitación), sync, invitaciones, escribiendo…, presencia, buscar gente, puentes
├── musica.js         cerebro del reproductor: lectura de nombres, ID3v2/ID3v1, correcciones y resumen anual
├── reproductor.js    interfaz del Reproductor de Aló! (WMP11 + WM6.5, IndexedDB, playlists y editor)
├── medios.js         notas de voz en OGG/Opus (como las pide WhatsApp), WAV y Opus hechos a mano
├── visor.js          Visualizador de fotos (estilo Vista) y Reproductor de video (estilo WMP11)
└── app.js            la app: login, barra con orbe y menú, chat, correo Hotmail, estados con fotos, perfiles, cuentas, opciones
alo-config.js         configuración de esta copia (vacía en Pages; el servidor, el .exe y la APK entregan la suya)
img/logo.svg          logo (0.7) generado por scripts/logo.py, con logo-chico.svg y alo-letras.svg; img/iconos/ en PNG
aviso.html            el globito de avisos de Aló! para Windows (abajo a la derecha, como el de MSN)
servidor/             Servidor de Aló! en Go: cuentas, chats y sync (lo básico de Matrix), sirve la app; un solo .exe
escritorio/           Aló! para Windows en Go + WebView2 (ventana propia, ícono, una sola instancia)
android/              Aló! para Android (WebView con la app adentro), sin Gradle: scripts/apk.sh
instalador/           el instalador NSIS de la época (avisos de Cuidandroga y Futbolini) y sus imágenes
scripts/empaquetar.sh arma todo: servidor, escritorio, instalador, apk (bash scripts/empaquetar.sh todo)
descargas/            lo que se baja desde la web (instalador, APK y version.json)
fonts/                Alo Sans = DejaVu Sans Condensed recortada (licencia libre Bitstream Vera)
manifest.webmanifest  instalable como app (PWA)
sw.js                 caché para abrir sin internet
test/                 pruebas con Playwright + servidor Matrix local
```

Orden de carga: `alo-config → util → qr → emoji → fondo-hilo → fondo → ventanas → redes → demo → matrix → puentes → musica → reproductor → medios → visor → app` (todo con `defer`).
Estilo: identificadores en español, `"use strict"`, funciones cortas.

## Probar

```bash
node --check js/*.js sw.js                       # sintaxis
python3 -m http.server 8731 &                    # la app
node test/prueba_ui.js                           # la interfaz en iPhone, Android y PC (modo local); sale con error si algo falla
node test/prueba_musica.js                       # el cerebro del Reproductor (sin navegador)
bash scripts/empaquetar.sh servidor              # compila el servidor (Linux y Windows)
node test/prueba_servidor.js                     # 3 personas (PC, celu y APK simulada) chateando por el servidor de Aló!
bash scripts/puente-prueba.sh                    # arma el puente de PRUEBA (bridgev2 de verdad, red de mentira)
node test/prueba_puentes.js                      # «Conecta tus mensajerías» de punta a punta (+ el QR real de WhatsApp si está el puente)
node test/prueba_actualizar.js                   # el servidor se actualiza solo: app, puentes y él mismo (y bota huellas falsas)
bash test/prueba_actualizador_apk.sh             # el actualizador de la APK, en el PC (Java + org.json)
(cd test/correo-prueba && go build -o bin/correo-prueba .)   # correo de mentira (IMAP+SMTP) para prueba_servidor.js
(cd llamadas && go build -o bin/alo-llamadas .)              # las llamadas (Go 1.26), con modo prueba para prueba_puentes.js
(cd comun && go test ./...) ; (cd servidor && go test ./...)
```
Los puentes de verdad para Windows se arman con `bash scripts/puentes.sh` (Go 1.26 y MinGW: `apt install gcc-mingw-w64-x86-64`).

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
- **Programas:** Go (BSD), `golang.org/x/crypto` y `x/sys` (BSD), `github.com/jchv/go-webview2` (MIT) para la ventana de
  Windows, `go-winres` (0BSD) para el ícono; instalador hecho con **NSIS** (licencia zlib). El instalador trae el
  *Evergreen Bootstrapper* de **Microsoft Edge WebView2** (de Microsoft, redistribuible) por si a un PC le falta.
- La APK se arma con las build-tools oficiales de Android (aapt2, d8, apksigner). La llave de firma de **prueba**
  (`android/alo-pruebas.jks`) está en el repo a propósito: antes de repartir la app a mucha gente, llave privada nueva.
