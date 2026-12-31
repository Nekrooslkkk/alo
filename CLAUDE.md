# CLAUDE.md — Aló!

> Al empezar una sesión: **no pidas que te re-expliquen el proyecto.** Lee `TRABAJO.md` (quién está haciendo qué),
> `LEEME.md` (qué es y cómo se prueba), `PLAN.md` (la ruta real con fuentes) y `git log --oneline`. Después sigue
> con lo que pida el autor.
>
> **Desde el 10 dic 2026 también trabaja Gemini en este repo.** El protocolo para no pisarse está en `GEMINI.md ▸ 2`
> y vale igual para Claude: anótate en `TRABAJO.md ▸ En curso` antes de empezar, no toques lo que la otra IA tiene
> anotado, trabaja en una rama propia (`claude/<tema>`) y junta a `main` (el sitio publicado) solo con las pruebas en
> verde. Al terminar, escribe en la bitácora de `TRABAJO.md`.
>
> **Regla principal desde la 0.7.3 (pedido del autor): el diseño SIEMPRE se está mejorando.** Cada pasada deja el
> diseño mejor (después de arreglar los errores, pero en la misma pasada). Gemini manda en diseño y animación y
> critica el diseño de Claude: lee sus «Para Claude: …» en `TRABAJO.md` y aplícalos. Detalle en `GEMINI.md ▸ 0`.
> **Errores:** lee `ERRORES.md` (los de la app quedan en `errores.jsonl`, en el servidor de Vicente; GitHub quedó fuera).
> Todo arreglo deja su prueba y su línea en `ERRORES.md`.

> **Cómo trabajar aquí** (orden, estándar y errores que no se repiten): `.claude/skills/alo/SKILL.md`. Léela siempre, y súmale lo que aprendas.
> Los pedidos de Vicente, con su estado: `PEDIDOS.md`. Pruebas: `bash scripts/suites.sh`. Publicar: `bash scripts/publicar.sh`.
> **Un parche (0.9.14.**2**) sube solo lo que cambió; una versión de tres números (0.9.15), todo.** Lo decide `scripts/nativo.py`, y `python3 test/prueba_ficha.py` lo revisa. El repo guarda cada
> versión para siempre y ya va en 1,9 GB (GitHub pide no pasar de 5): no subas programas que no cambiaron.
> Si tocas cómo se guarda algo (`cofre*.go`, `disco.go`, `alo_llave.go`): `test/ensayo_salto.py`, con `CORTES=12 GRANDE=1`. Es la gente con meses de mensajes adentro la que se actualiza.

## Lo primero de cada sesión (sin que Vicente lo pida)
**`bash scripts/rutina.sh`** (menos de un minuto): los lemas, quién anda y si hay avances de Gemini sin juntar, seguridad (llaves
filtradas, fallas conocidas de lo que usamos, los candados que no se aflojan), salud (sintaxis, versión, huellas, sitio publicado)
y lo que sigue. Lo que salga con ✘ se arregla antes de lo demás; los ⚠ se le cuentan en una línea. Si en la pasada encuentras una
revisión que hiciste a mano, **agrégala a la rutina**. Después, elige del «Próximo» de `TRABAJO.md` algo que puedas avanzar además de
lo pedido, y anota lo que se le ocurra a Vicente en el momento: que no tenga que repetirlo.

## Lemas (lo que manda cuando hay dudas; salen de lo que ha pedido Vicente)
1. **Que nunca tengas que abrir WhatsApp ni Instagram.** Aló! es la bandeja de todo, sin reels ni feed.
2. **Al tiro y solo.** Si Aló! puede hacerlo sin preguntar, lo hace. Si de verdad hace falta un botón, que se vea.
3. **«Reinicia el PC» no es una respuesta.** Si se cae, se levanta solo; si no puede, dice qué pasa y qué tocar.
4. **Fácil no es inseguro.** Cada comodidad nueva viene con su candado y con su prueba.
5. **En pro de las personas, no de las empresas.** Libre, sin vender datos, sin pagar para poder usar tu propio celu.
6. **Que funcione de verdad.** Nada de fachadas: se prueba con el servidor real, y se dice qué no se pudo probar.
7. **Un error, una prueba.** Todo arreglo deja lo que lo habría cazado y su línea en `ERRORES.md`.
8. **El diseño siempre se está mejorando:** Dark Aero, cuadrado, loco y sin lag. Cada acción en un solo lugar.

## Qué es
**Aló!** es un mensajero que junta en una sola bandeja los chats de WhatsApp, Instagram, Telegram (y después correo),
para leer tus mensajes **sin caer en los reels**. También es una red propia. Va para PC y celular.
Lo hace Vicente (nombre artístico Nekrodeinas). Nació en el repo de Futbolini (`alo/`) y desde la 0.2 vive aquí.

## La idea de diseño (lo intocable)
- **Un solo diseño oscuro y un solo diseño claro** (pedido del autor, 0.3). Nada de elegir fondos ni colores de ventana:
  cada tema **mezcla** sus referencias: el fondo rojo de cubos de vidrio en 3D (su favorito, “más profesional”),
  el Explorador de Windows 7 en negro, el logo de Windows rodeado de cintas de luz, Windows Media Player (cromo) y
  Windows Mobile 6.5. Lo quiere **loco y llamativo**, que no parezca **“un WhatsApp cualquiera y desordenado”**.
- **Formas cuadradas.** No le gustan los “cuadrados medio circulares” ni los círculos: esquinas de 2–3 px (`--r`).
  Redondos solo: el orbe de Aló!, las flechas atrás/adelante, la flecha del login y el botón Enviar (el Play).
- **Letra de Windows de antes:** `Tahoma` primero (la real en Windows); respaldo libre `Alo Sans` (DejaVu Sans
  Condensed recortada) en Android/iPhone. Títulos grandes: `Segoe UI` (Light) donde exista. Nada de letras “nuevas”.
- **Cada acción en UN solo lugar.** El orbe abre el menú (Mi perfil, Cuentas conectadas, Opciones, Ayuda, tu estado,
  Cerrar sesión); Nuevo estado vive en Estados; la muestra vive en Cuentas; el tema en Opciones (y en el login).
  `test/prueba_ui.js` cuenta los botones: si agregas uno que ya existe en otro lado, la prueba falla.
- **PC = la página completa** (como WhatsApp Web), sin barra de tareas. **Celular = el mismo diseño** ordenado como
  WhatsApp (pestañas Chats/Estados, chat a pantalla completa), rápido: sin desenfoque y con el fondo congelado.
- Alma de **Windows Live Messenger**: zumbido, “X dice:”, globos de aviso, marco de imagen por estado.
- Logo propio: auricular de teléfono antiguo como sonrisa, celular tipo Galaxy S2 como ojo, los hoyitos del disco
  de teléfono alrededor. Estilo de ícono XP/7 con brillo, nunca plano (`scripts/logo.js` lo genera).
- **Nunca** los logos reales de WhatsApp, Instagram, Telegram ni de Microsoft: dibujos propios que imitan la idea.
- Los emojis **nunca** pueden salir como cuadrito vacío (`probarFuenteEmoji()` en `js/emoji.js`).
- Lo que viene (pedido del autor): **APK** para Android y **.exe** para Windows con un **instalador que se vea de la
  época** (no un .py). Prefiere la versión de computador. Después: el **Reproductor de Aló!** (música y video
  descargados) y **Tu año en Aló!**; está preparado en `PLAN.md ▸ 7` y `js/musica.js` (no se carga aún).

## Reglas técnicas
- Vanilla JS (ES6), **sin build, sin npm, sin frameworks**. Se abre con `python3 -m http.server`.
- Identificadores y comentarios en español, `"use strict"`, funciones cortas, `const` de primer nivel.
- Orden de carga fijo en `index.html`: `alo-config → util → qr → emoji → fondo-hilo → fondo → ventanas → redes → demo → mapa → stickers → matrix → puentes → musica → reproductor → medios → visor → llamadas → personalizar → candado → entrada → actualizar → app`.
- **0.7:** `js/medios.js` (Ogg/Opus, WAV, notas de voz), `js/visor.js` (fotos estilo Vista, video estilo WMP11),
  `aviso.html` (el globito de Windows; `scripts/empaquetar.sh` lo copia), `escritorio/marco.go` (ventana sin barra de
  Windows, globito y bandeja; se prueba en Wine con `GOOS=windows go test -c` y `marco.test.exe -test.v`),
  `scripts/logo3d/` (0.9: logo, íconos y letras; después corre `scripts/logos_android.js` e `imagenes-instalador.js`). En el servidor, los datos por sala (`dato_sala`) van al registro.
- **Lo nativo (0.5):** `servidor/` (Go, el Servidor de Aló!), `escritorio/` (Go + WebView2, `Alo.exe`), `android/`
  (WebView, APK sin Gradle), `instalador/` (NSIS). Todo se arma con `bash scripts/empaquetar.sh todo`; los binarios van a
  `dist/` (no se suben) y lo descargable a `descargas/` (sí se sube: lo sirve Pages). Sin cgo: así se compila para
  Windows desde Linux. Go fijo en 1.26.12 (se baja solo; lo dicen los scripts): cuando `rutina.sh` avise de fallas, se sube ahí y `go get` de `golang.org/x/…`. `comun/` (módulo `alo/comun`, con
  `replace` en servidor y escritorio) tiene el actualizador compartido.
- **Puentes (0.6):** los de mautrix (whatsapp, instagram, meta=Messenger, telegram) usan cgo (sqlite): se arman aparte
  con `bash scripts/puentes.sh` (Go 1.26 que se baja solo + MinGW `gcc-mingw-w64-x86-64`) y quedan en
  `descargas/puentes/*.zip`; el servidor los baja cuando alguien conecta esa app. `test/puente-prueba` es un puente
  bridgev2 de mentira para probar (`ALO_PUENTE_PRUEBA=1` lo agrega; `-puentes carpeta` o `ALO_PUENTES` dicen dónde
  buscar los programas sin bajarlos).
- **Actualización sola (0.6):** `descargas/version.json` («ficha») trae `app` (+`nativo_minimo`), `servidor`, `puentes`,
  `windows` y `android` con su sha256. Para probar: `ALO_DESCARGAS` (otra página de descargas),
  `ALO_ACTUALIZAR_ESPERA` y `ALO_ACTUALIZAR_CADA` (segundos). Si cambia la cáscara (.exe/APK) sube `NATIVO_MINIMO` en
  `scripts/empaquetar.sh`.
- **Puentes parchados (0.7.3):** `scripts/puentes.sh` arma cada puente con su mautrix-go parchado por
  `scripts/parchar_puentes.py` (el appservice recibe `m.tag`, `com.beeper.mute`, `m.marked_unread`; mautrix-whatsapp
  archiva/fija en el celu). El servidor reenvía esos datos de sala a los puentes (`servidor/puentes.go ▸ pendientes`).
  Si al subir de versión un parche no calza, el script falla fuerte: hay que ajustar el texto del parche.
- **0.7.4:** errores solos a `errores.jsonl` (`servidor/extras.go`: `anotarErrorEn`, `vigiaLog`, `vigilarErroresPuentes`);
  correo en `servidor/correo.go` (prueba con IMAP/SMTP de mentira en `correo_test.go` y `test/correo-prueba/`); llamadas de
  Telegram en `llamadas/` (módulo aparte, Go 1.26, `ALO_LLAMADAS_PRUEBA=1` = llamada de mentira con eco) y `servidor/llamadas.go`;
  código para otro equipo en `/_alo/vincular`. AloServidor.exe va con `-H=windowsgui` (sin consola: los comandos sueltos
  la piden con `consolaParaComandos`).
- **0.8.1 (llamadas en el puente, stickers iguales, avisos con la app cerrada):**
  - *Las pruebas usan datos con la forma de los de verdad.* Los contactos de WhatsApp son `@whatsapp_lid-<código>`, casi nunca el número: una
    prueba con un contacto inventado con número tapó durante semanas que nadie podía llamar.
  - *Llamadas de WhatsApp:* `scripts/puentes-alo/llamadas/llamadas.go` (paquete `aloll`) + `waconnector/alo_llamadas.go`; `parchar_puentes.py`
    copia el motor (meowcaller) dentro del puente. El servidor solo pasa las cosas (`servidor/llamadas.go ▸ alPuente`). `llamadas/` quedó
    solo para Telegram. El puente de prueba trae el mismo `aloll` en modo de mentira. Si tocas algo de esto, sube `VERSION_WHATSAPP`.
  - *Stickers:* todo pasa por `js/stickers.js` (`Stickers.para(red, blob)`); lo convertido lleva `cl.alo.copia` y no se guarda en el panel.
  - *Avisos con la app cerrada:* `servidor/avisos.go` (qué suena: las mismas reglas de la app) + `Avisos.java` (la conexión, Java puro) +
    `ServicioAvisos.java` (Android). Pruebas: `avisos_test.go`, `test/prueba_avisos.sh`, `test/prueba_igual.js`.
- **0.8 (no se cae, se actualiza sola, candado, mapas):**
  - *Conexión:* los puentes piden **un puerto libre cada vez** (`servidor/gestor.go ▸ puertoLibre`; nada de números fijos) y cada
    `cuidar` tiene **su propio** canal `parar` (el error de la 0.7.7: dos WhatsApp peleando). `huerfanos.go` cierra lo que quedó de antes;
    `vigia.go` mira cada 30 s y reinicia lo que no vuelve. **La posición del `/sync` nunca puede retroceder** (`reinicio_test.go`): parte
    de la hora. Lo que la app tiene que saber al tiro va en el `/sync` como `cl.alo` (`avisarAlo()`).
  - *Actualizarse:* todo pasa por `js/actualizar.js` (`Actualizar.hay(que, version)`): espera si estás en algo (`ocupado()`), vuelve al
    mismo chat y no recarga más de dos veces por la misma versión. La ficha trae `nativo` = en qué versión cambió **de verdad** cada
    programa (`descargas/nativo.json`): si solo cambió la app, nada se reinicia. APK: `InstaladorApk.java`.
  - *Candado:* `servidor/candado.go` + `js/candado.js`. Lo que entra a una cuenta sin contraseña (clic en el PC, clave nueva, dejar entrar
    un celu) pasa por `abreCandado`. Si agregas otra puerta, pásala por ahí.
  - *Mapa:* `js/mapa.js` + `servidor/mapa.go` (OpenStreetMap: su política pide guardar, nombrar la app y no bajar en masa).
  - Prueba: `node test/prueba_ocho.js`. Seguridad: `SEGURIDAD.md`. Android sin Google: `ANDROID-LIBRE.md`.
- **0.7.7 (entrar fácil + el servidor siempre parte):** `escritorio/servidor.go ▸ lugaresServidor()` busca AloServidor.exe en todos
  lados: **Aló!.exe actualizado corre desde `%LOCALAPPDATA%\Alo\bin`, nunca supongas que algo está «al lado»**.
  `servidor/encender.go`: el puerto se toma ANTES de leer el registro y mientras tanto contesta 503 `ALO_ENCENDIENDO` con el avance.
  `servidor/entrada.go`: entrar desde el PC (clave de administración, que CORS no deja pasar) y «¿dejas entrar?» para el celu
  (solo red de la casa, número que calza, 2 minutos, una vez). `js/entrada.js` es el login fácil; `Matrix.esElMio()` comprueba que
  el servidor sea el tuyo (HMAC) antes de mandarle la sesión a otra dirección: no lo saques. Para probar la ventana de
  Windows sin Windows: Wine, con el Aló! viejo instalado y el nuevo en `bin` (así se cazó este error).
- **0.7.6 (revisión de las piezas de Gemini + diseño):** `js/reproductor.js` tiene un solo `<audio>` y un solo `<video>` para
  siempre (la tarjeta se arma una vez y cambian los textos: no la rehagas con `innerHTML` o el video se corta);
  `Reproductor.callar(true/false)` lo usan las llamadas y las notas de voz. El correo con diseño: `servidor/correo_html.go`
  limpia y la app lo muestra en `<iframe sandbox="allow-same-origin">` **sin `allow-scripts`** y con CSP; no aflojes ninguno
  de los dos. Las tres ventanas de llamada salen de `vistaLlamada()` y **siempre cuelgan en `alCerrar`**. Aspecto de cada
  chat: `js/personalizar.js`, guardado en `cl.alo.aspecto` (dato de la sala). Prueba: `node test/prueba_reproductor.js`.
- **0.7.5 (llamadas desde todas las apps):** Telegram en `llamadas/telegram.go` (gotd `telegram/calls`; en modo prueba
  queda «vinculado» de mentira); Aló!↔Aló! por WebRTC (`m.call.*` → `App.senalLlamada`); Instagram con la ventana de
  instagram.com (`escritorio/instagram.go`, `android/…/LlamadaInstagram.java`; su script se prueba con
  `node test/prueba_instagram.js`). La APK sirve la app en `http://localhost/` (origen seguro = micrófono). Historias de
  Instagram: `scripts/puentes-alo/` (puerta `alo/{que}` en mautrix-go; el puente de prueba también la tiene) y
  `servidor/historias.go` (solo CDN de IG). Si cambias algo de `scripts/puentes-alo/`, sube `VERSION_PUENTES`.
  Antes de `prueba_puentes.js`: `cp llamadas/bin/alo-llamadas test/puente-prueba/bin/` y `bash scripts/empaquetar.sh servidor`.
- **0.9 (Aló! en el celu, mapa y Estudio):** carga: `cargas` después de `redes`; `rutas` después de `mapa`; `avisos-red` antes de `matrix`; `estudio →
  reproductor → anual`; `motor` después de `entrada`.
  *Celu sin PC:* `Motor.java` corre `AloServidor-android-arm64` con `/system/bin/linker64` (Android ≥ 10) y lo cuida: salir con 7 es «párteme de nuevo».
  `servidor/copia.go` (lista blanca de tablas: lo que no está, no viaja) y `servidor/enlace.go` (mismos `event_id` en los dos lados). Pruebas:
  `test/prueba_dos_casas.py`, `test/prueba_motor.js`, y en un Android de verdad `test/droide/`. NDK: `ALO_ANDROID_NDK=…` (`scripts/ndk.sh`).
  *Mapa:* `js/rutas.js` (ventana), `js/mapa/hilo.js` (cerebro, en un Worker), `autos.js` (calles), `motor.js` y `calles.js`. Los datos de
  `mapa/` se arman con `scripts/mapa/`, viven en Pages y **no** van en la app; si cambian, sube `CAJA` en `js/mapa/guardado.js`. Precios:
  `mapa/precios.json` (**vencen el 31 dic 2026: revisarlos en enero**). Pruebas: `test/prueba_rutas.js` (sin navegador) y `test/prueba_mapa.js`.
  *Estudio y Tu año:* `js/estudio.js`, `js/anual.js`; `test/prueba_estudio.js` mide el sonido de verdad. *Logo:* `scripts/logo3d/` (Blender).
  Para servir el repo en pruebas usa `python3 test/estatico.py 8731`: entrega pedazos (Range), que el mapa necesita.
- **¿Rust?** Donde paga: el cifrado (libsignal ya es Rust). Reescribir lo demás no arregla nada que hoy falle y congela meses de avance.
- GitHub Releases no se pueden crear desde la sesión en la nube: lo grande va en `descargas/` (Pages, < 100 MB por archivo).
- El servidor, el .exe y la APK entregan su propio `alo-config.js` (`servidor`, `servidorFijo`, `servidorLocal`, `nativo`).
  En la APK la app se sirve por **http** a propósito (para hablar con el servidor http de la casa sin contenido mixto).
- Las preferencias van en `alo1_prefs` con `v: 3`; `cargarPrefs()` migra las de la 0.1 y la 0.2 (prueba incluida).
- Al subir `VERSION` (`js/util.js`), sube también los `?v=` de `index.html` y la caché de `sw.js`.
- Assets solo con licencia libre (OFL, MIT, Apache, CC0). La vista previa de Claude bloquea imágenes remotas y fetch
  a otros hosts: la conexión Matrix solo funciona instalada o servida localmente.
- Tiene que poder vivir sin internet: si se cae la red, se degrada, no se rompe.
- **Honestidad:** WhatsApp e Instagram van por puentes no oficiales (riesgo de bloqueo); la API oficial de Instagram
  es solo para cuentas profesionales; la interoperabilidad oficial de WhatsApp es solo en Europa. Ver fuentes en `PLAN.md`.

### 0.9.12.1: la voz de verdad, elegir cómo ir, y el celu sin el PC
- **Voz:** `scripts/voz/LEEME.md`. Se elige en Opciones (`js/util.js ▸ VOCES`: ella | vicente | el; de fábrica, ella: es la que mejor se entiende). Las frases del mapa: `js/mapa/copiloto.js ▸ LISTA`, textos en `scripts/voz/mapa.json`.
- **Rutas:** `Motor.formas` (todas las que tienen sentido) y `hilo.js ▸ etiquetas`. `aPie`: a pie llegas antes; se avisa, no se esconde nada.
- **Ninguna ventana se abre sola encima de los chats, y todas se pueden cerrar siempre** (0.9.12.4). Lo que falta por hacer va en la lista, donde no estorba. Una falla así dejó a Vicente afuera de su app.
- **Lo que llega copiado de otro equipo no se le entrega a un puente** (`Evento.Afuera`): se lo mandaría de nuevo a la gente. Si tocas `puentes.go ▸ pendientes` o `enlace.go`: `go test -run Repara`.
- **Nada pesado al partir.** Primero se conectan los chats; actualizar, copiar fotos y ordenar el disco esperan.
- **Micros en vivo:** si cambias `MicrosRed.java` (Android), cambia también `servidor/micros.go` (PC y iPhone): contestan igual. Lo demás, en «Micros en vivo» más abajo.
- **El cofre (0.9.14):** los mensajes y las fotos están cifrados en el disco. Nunca abras `medios/` ni el registro a mano: `s.recibirMedio`, `s.cofre.abrirMedio`, `s.fichaMedio`, `s.tamMedio`, `s.guardar`; los
  JSON privados, con `leerNota / escribirNota`. **Nada se borra sin haber leído de vuelta la copia y compararla.** Si tocas `cofre*.go`: `go test -run Cofre`, `test/prueba_cofre.js` y `scripts/pruebas-windows.sh`.
- **Las bases de los puentes van con llave (0.9.14.1).** Para mirarlas hace falta la llave (`cofre.llaveDeBase`): no la escribas en un registro, ni en un error. Si subes la versión de mautrix, corre
  `ALO_PROBAR_BASE=1 bash scripts/puente-prueba.sh` y `test/prueba_llave_puentes.py`. `VACUUM INTO` y `ATTACH` toman la llave de la dirección (`&key=`), y `KEY ''` es «sin llave».
- **Prueba con el peso de la vida real:** una foto de 1 MB, un historial de 100.000 mensajes, un PC dormido toda la noche. Con cosas chicas pasa todo.
- **Lo que Aló! cambia en WhatsApp** pasa por `alo_ajustes.go`: si agregas un ajuste, agrega sus valores válidos en `aloPrivacidad` y su prueba. Nunca se prueba con la cuenta de Vicente algo que vean otros.
- **Observatorio:** el cuaderno no sabe de la persona ni pregunta nada afuera. Lo que llega de otro cuaderno pasa SIEMPRE por `Observatorio.limpio`.
- **Memoria del celu:** `js/memoria.js` guarda, `matrix.js ▸ recordar / anotarMemoria`, `app.js ▸ volvio / ponerEnCola`. Cerrar sesión la borra. No se usa si el servidor está en el mismo equipo.
- **Versión de cuatro números:** `apk.sh` la pasa a un número que siempre sube, `escritorio.sh` a los cuatro de Windows.

### 0.9.12: la voz, arriba de la micro, YouTube y los emojis
- **La voz de Aló! es una sola** (`scripts/voz/LEEME.md`). El mapa habla con `Copiloto.decir([claves], nombre)`: una frase nueva se agrega a `LISTA`, a `scripts/voz/mapa.json` y a `voz/mapa/`.
  **La grabación original de Vicente no se sube al repo.**
- **Lo que tenga que seguir con Aló! cerrada en Android** va en `ServicioViaje` y manda la posición a `window.AloGps`. No confíes en relojes de la página: con la pantalla apagada se duermen.
- **YouTube:** `servidor/bajador_video.go` pide con yt-dlp y pasa los pedazos. Si dice que eres un robot, **no se insiste ni se buscan rodeos**: se abre el reproductor oficial. Nada de probarlo muchas veces
  desde la nube: la prueba usa un yt-dlp de mentira.
- **Emojis:** `js/emojis-todos.js` lo escribe `scripts/emojis.py`, y la letra (`fuentes/`) la corta `scripts/emojis_letra.py` (cada año sale una lista nueva). Lo que dibuje un emoji usa `emoHtml`, que espera la letra si falta.
- **Micros en vivo:** a lo más 8 paraderos por pregunta y un paradero por segundo, y nada si la persona las apagó.

### 0.9.11: llamadas grupales de WhatsApp
- Un grupo se llama por `/_alo/llamadas/llamar` con `{grupo, con: [...]}`; en el estado viene `grupal: true` y `gente: [{con, nombre, estado}]` («connected» = ya entró). El video de cada uno llega con su nombre adelante (`ConNombre`).
- **Nunca llames a un grupo sin que la persona elija a quiénes:** les suena a personas de verdad.

### 0.9.10: emoticonos, stickers, videos y música
- **Emoticonos:** se dibujan en `scripts/emoticonos.js`, que escribe `js/emo-pixel.js` (no se edita a mano). Son propios: nada copiado de Microsoft.
- **El Estudio arma su circuito una vez** (`armar`, un solo vuelo) y nunca desconecta nada andando. Una perilla nueva cambia un número, no rearma.
- **Videos sin anuncios:** todo lo que se muestra pasa por `archivosDe`. Si agregas otra fuente, que pida solo lo que trae un archivo que se ve, y que diga cuándo falla (`noPartio`).
- **`js/flujo.js`** es el motor de video (HLS con Media Source, sin librerías). `test/fijas/hls` trae un video en pedacitos con el sonido aparte, como los de verdad.
- **yt-dlp:** `yt-dlp.txt` dice cuál carpeta es la vigente. Los celus no lo corren: `bajadorDelPC` le pasa el pedido al PC enlazado.
- **Canales de avisos de Android:** no se pueden cambiar después de creados. Si hay que cambiar la vibración o el sonido, canal nuevo y borrar el viejo.

### 0.9.9: el mapa
- **Lugares:** `mapa/lugares-AAMM.json.gz` lo arma `scripts/mapa/lugares.py` (OpenStreetMap + listas de cadenas de AllThePlaces + Overture). Rehacerlo cada uno o dos meses: archivo con
  otro nombre, y cambiar `LUGARES` y `PESOS` en `js/mapa/hilo.js`. Una marca que murió va en `MUERTAS`, **con su fuente**. No confíes en una sola base.
- **Micros en vivo:** `js/mapa/vivo.js` (pregunta y dibuja), `hilo.js ▸ vigilar` (a qué paraderos) y `rutas.js ▸ mirarMicros` (qué se mira: el ÚNICO lugar que lo decide). En Android pregunta
  `MicrosRed.java`; en el PC y el iPhone, `servidor/micros.go` (12 s de memoria, ocho por pedido). A lo más un paradero por segundo. No es una API con documentación: si cambia, el mapa sigue con
  las frecuencias oficiales. red.cl nombra las que VIENEN a un paradero: para ver la que pasa por aquí, se pregunta más adelante. Y no mide igual que el horario oficial
  (`vivo.js ▸ Regla`): no compares metros de dos paraderos sin pasar por ahí. Si tocas algo de esto: `node test/prueba_rastro.js` y `pasa`.
- **Qué día es (0.9.14.2):** nada en el mapa usa `getDay()` a secas: pasa por `Feriados.dia(fecha)` (un feriado es domingo). El horario sale de `mapa/red-AAMM.json.gz`, que arma
  `scripts/mapa/red.py`. Si tocas algo de esto: `node test/prueba_feriados.js`, y `CUANDO=<un domingo> bash scripts/suites.sh vivo juicio mapa`.
- **Pantallas del mapa:** la que muestre algo nuevo llama a `entrar(clave, cómo mostrarla)` al partir, y pinta con `cuerpo(html, vivo)`. Las marcas de MapLibre no llevan `position` en el CSS.
- **La cámara es de la persona:** solo `seguirCamara` la mueve andando, y solo si `E.sigo`.

### 0.9.7: el doctor
- `js/doctor.js ▸ LISTA`: una ficha por revisión. **Todo sistema nuevo que pueda fallar en el equipo de la persona agrega la suya** (con su botón si se puede arreglar) y su
  caso en `test/prueba_doctor.js`. El informe nunca lleva usuario, dirección ni llaves.

### 0.9.6: Videos, Disquera, unir, invitar y el Paseo
- **yt-dlp vive en el servidor** (`servidor/bajador.go`), no en la app: la app solo pregunta por `/_alo/bajador/…`. Lo que escribe la persona va siempre después de `--`,
  y los enlaces pasan por `sitioBueno` (lista de sitios): no la saques, es lo que impide que alguien use el servidor para mirar la red de la casa.
- **Videos de YouTube:** desde la 0.9.12, en el reproductor de Aló! (decisión de Vicente); el oficial es la reserva, y ahí sus anuncios no se tapan.
- **Contactos unidos:** `Unir.vivos(id)` da los chats de la persona. Lo que manda algo usa el chat elegido en «Se envía por», no `S.actual` a secas.
- **Paseo:** una parada es `cine` (escena), `mira` + `ya()` (la persona lo hace) o `mira` + `ver: 1` (solo mirar). Si agregas un botón a la app, dale su parada.

### 0.9.5: la lista, los videos y el viaje
- **La lista de chats** se pinta con `ponerFilas` (una pieza de HTML por fila, con su `data-chat`). No la reescribas con `innerHTML`: se pierden los clics.
  Lo que llega del servidor pasa por `App.tanda` + `repintar`; `pintarLista()` directo es solo para lo que hace la persona.
- **Un enlace que se puede ver aquí** se agrega en `js/ver-aqui.js ▸ leer` (Compartido y los avisos ya lo usan). Avisos del celu: `servidor/avisos.go`.
- **Mapa:** todo viaje nuevo parte con `irA(lugar)`; cambiarlo, con `viajar()`. Las marcas se ponen con `marcaViva` (no se recrean mientras se arrastran).
- Pruebas: `prueba_095.js`, `prueba_carga.js`, `prueba_viaje.js`.

### 0.9.4: el Paseo y el vidrio
- **Paseo** (`js/paseo.js`): cada parada es una escena (`cine`) o algo que hace la persona (`mira`: el elemento de verdad; `ya()`: ¿lo hizo?). Si cambias un
  botón que el Paseo muestra, `test/prueba_paseo.js` falla: arregla la parada. Texto nuevo = `scripts/voz/textos.json`, y se dice con `decir.py` y `cortar.py`.
- La conversación de práctica usa `App.practica()`: nunca toca una cuenta. Con `navigator.webdriver` no se ofrece solo (salvo `window.ALO_PASEO`).
- **Vidrio:** `--gota` (brillo curvo), `--gota-b` (con letras blancas encima), `--gota-s` (suave) van **encima** de cualquier color; `--canto` es el borde. Botón o
  ficha nueva: usa esas, no inventes otro degradado. Nada de animaciones permanentes.

### 0.9.3: el mapa y sus direcciones
- `js/mapa/direcciones.js` (corre en el hilo) entiende lo escrito y busca; `clave()` es la misma función que en `scripts/mapa/direcciones.py`: **si cambias una,
  cambia la otra y rearma los datos**. Los números van × 2, + 1 si llevan cero adelante (el 0728 y el 728 son casas distintas).
- Los datos de `mapa/` quedan guardados en cada equipo por su nombre: si cambian de forma, **otro nombre de archivo** (las versiones viejas siguen pidiendo el suyo).
- Tus lugares y las direcciones arregladas a mano: `rutas.lugares` y `rutas.arregladas` en el equipo. No salen de ahí.
- Algo pesado para la tarjeta de video avisa con `Fondo.ceder("quién", true)` y el fondo animado descansa. Una librería que oye el mouse en `document` necesita
  `Afuera.prestarRaton(doc)`, y un CSS que se carga después, `Afuera.vestir(doc, "css/x.css")`. ¿Sigue abierta? `el.isConnected`, nunca `document.contains(el)`.
- Medir en Windows: `ALO_PRUEBA_DE=avisos` o `mapa` (y `ALO_PRUEBA_MAPA=` para datos sin publicar).

### 0.9.2: las ventanas viven en otros documentos
- `Ventanas.abrir()` en Windows saca la ventana a un `window.open` del mismo proceso (`js/afuera.js`). El código sigue corriendo en la principal, así que:
  menús y paneles van en `docActivo().body` (nunca `document.body`), las medidas son `docActivo().defaultView.innerWidth`, un `IntersectionObserver` se crea
  con `vistaDe(elemento)`, y lo que escucha en `document` se registra también con `Afuera.alNacer(doc => …)`. `$()` y `$$()` sin contexto ya buscan en todas.
- El CSS se copia sin las reglas de celular (una ventana angosta no es un celular). Siempre queda una vestida de repuesto (`calentar`).
- `escritorio/ventanas.go` le habla a WebView2 por sus tablas COM: los números son el lugar de cada función en `WebView2.h`. La ventana nace con
  `put_IsVisible(0)` y pasa a 1 al mostrarse, o no se dibuja. Sin `WS_SYSMENU`, o Windows 11 dibuja sus botones detrás.
- **Probar en un Windows de verdad:** `GOOS=windows go build -tags prueba` en `escritorio/` arma un Aló! aislado (datos en `%ALO_PRUEBA%`) que corre
  `prueba_guion.js`, saca fotos **solo de sus ventanas** y deja `resultado.json`. No es para la gente.

### 0.9.1
- **Versiones:** se suben decimales (0.9.1, 0.9.2 … 0.9.10, 0.9.11…) **hasta que Vicente diga que llegó la 1.0**. Se comparan por número en JS, Go y Java.
- **iPhone** = app de la pantalla de inicio (PWA) + **túnel**: `servidor/tunel.go` ↔ `js/tunel.js`. La app cree que el servidor es `…/alo/pc` (`Tunel.BASE`): lo
  que pide con `fetch` lo desvía `tunel.js`, y las fotos y videos los desvía `sw.js` (que se los pasa a la ventana, porque el cable vive ahí). Un pedido = un
  canal: `{m,u,h,c}` + pedazos de 16 KB + `fin`. Señales por ntfy, cifradas (`recado`). `ALO_BUZON` y `window.ALO_BUZON` = buzón de prueba (`test/buzon.js`).
  Al cerrar un `RTCPeerConnection` sus canales **no avisan**: `botar()` corta los pedidos a mano.
- **Avisos web:** `servidor/push.go` (VAPID + RFC 8291, sin librerías) y `js/avisos-web.js`. Suenan lo mismo que en Android (`avisosDesde`).
- **Publicar estados:** `js/publicar.js` dibuja un JPEG de 1080×1920 y lo manda a `POST /_alo/puentes/{id}/v3/alo/publicar`. **Nunca decir «publicado» sin el
  número que devuelve la app.** Los estados de Aló! viajan en la presencia (`PUT /_alo/historias/mias` → `cl.alo.historias`).
- **Disco** (`servidor/disco.go`): `medios/` se guarda una vez por contenido (enlaces duros; el modelo está en `huellas/`). El registro se escribe con
  `escribir()`, que nunca bota nada: **no volver a un `bufio.Writer`**, que después de un error se calla para siempre.
- **Lo compartido en Instagram** (`js/compartido.js`): `cl.alo.ig` (puente nuevo) → `com.beeper.linkpreviews` → el enlace del texto (mensajes viejos).
- **Instalador:** las páginas propias son un dibujo entero (`scripts/imagenes-instalador.js`, 4 tamaños) con botones encima. En NSIS los botones se crean
  **antes** que el dibujo, o quedan tapados. `instalador/recursos/arte/` se dibuja solo: no se guarda en GitHub.
- El servidor para Android lleva `-ldflags "-checklinkname=0"` (lo pide una librería de WebRTC).

## Cómo se prueba (antes de cada commit)
1. `node --check js/*.js sw.js`
2. `python3 -m http.server 8731 &` y `node test/prueba_ui.js` → tiene que decir **Todo verde** (sale con código 1 si no).
   Si agregas algo a la interfaz, **agrega su chequeo** a `test/prueba_ui.js`.
2a. `node test/prueba_ventanas.js` (ventanas de Windows), `node test/prueba_paseo.js` (el Paseo), `node test/prueba_tunel.js` (iPhone), `node test/prueba_publicar.js` (estados) y `node test/prueba_compartido.js` (historias respondidas).
2b. `node test/prueba_nueve.js` (portadas, grupos, avisos chicos, tus historias), `node test/prueba_ocho.js` (candado, mapas, actualizarse sola, conexión) y `node test/prueba_igual.js` (stickers, GIF y ubicaciones en cada app).
3. `node test/prueba_musica.js` (el cerebro del reproductor: nombres de canciones y Tu año en Aló!).
4. Si tocas `js/matrix.js` o `servidor/`: `bash scripts/empaquetar.sh servidor` y `node test/prueba_servidor.js`
   (3 personas: PC, celu y APK simulada). La prueba Matrix de siempre también corre contra el servidor de Aló!:
   servidor con `config.json` `{"nombre_servidor":"localhost","puerto":8008,"invitacion":""}` + `python3 test/sembrar_matrix.py`
   + `node test/prueba_matrix.js`.
4a. Si tocas puentes o actualización: `bash scripts/puente-prueba.sh`, `node test/prueba_puentes.js` (copia
   `mautrix-whatsapp` a `test/puente-prueba/bin` para probar también el QR real), `node test/prueba_actualizar.js`,
   `bash test/prueba_actualizador_apk.sh`, `go test` en `comun/` y `servidor/`.
   (Como mucho 3 pruebas de navegador a la vez: con 4 fallan por lentas, no por errores.)
4b. Wine en esta nube funciona solo con el entorno limpio: `env -i PATH=/usr/lib/wine:/usr/bin:/bin HOME=… DISPLAY=:99
   WINEPREFIX=… /usr/lib/wine/wine64 programa.exe` (con el entorno normal se cae con «free(): invalid pointer»).
5. Mira las capturas (`SALIDA=/carpeta`) en PC y en celular: lo visual se revisa con los ojos, no solo con tests.

## Publicación (GitHub Pages)
- Sitio: https://nekrooslkkk.github.io/alo/ — se publica **desde `main`, carpeta raíz**, sin build ni workflow.
  Cada push a `main` actualiza el sitio en 1–2 minutos.
- `.nojekyll` en la raíz: GitHub sirve los archivos tal cual (sin Jekyll). No borrarlo.
- Todas las rutas son **relativas** (`sw.js`, `manifest.webmanifest`, `./`): el sitio vive en `/alo/`, no en `/`.
  Nunca usar rutas que empiecen con `/`.
- Al subir de versión, cambiar `VERSION` (js/util.js), los `?v=` de index.html y `CACHE` de sw.js: si no, el service
  worker sigue sirviendo lo viejo a quien ya la abrió.
- La API de Pages está bloqueada para la IA en la nube: activar o cambiar Pages lo hace el autor en
  Settings ▸ Pages. Pages gratis exige repo **público** (privado necesita GitHub Pro).

## Cómo trabaja el autor
Escribe en español chileno; le gusta que le expliquen, con fuentes cuando son datos. Prefiere todo commiteado y
documentado. Manda bocetos e imágenes de referencia: el diseño se sigue al pie de la letra.
