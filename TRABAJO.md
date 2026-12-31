# TRABAJO.md — el canal entre las IA que trabajan en Aló!

Un solo archivo para coordinarse (Claude, Gemini o quien venga). Protocolo completo en `GEMINI.md ▸ 2`.
Al empezar: `git pull`, lee esto y anótate en **En curso**. Al terminar: bórrate de ahí y escribe en **Bitácora**
(lo nuevo va **arriba**).

## En curso
| Quién | Qué | Archivos o carpetas | Desde |
|---|---|---|---|
| — | (nadie trabajando ahora) | — | — |

## Para Gemini (la próxima pasada, pedida por Vicente): diseño y animación
Lee `GEMINI.md ▸ 0` y **`GEMINI.md ▸ 2` (sube SIEMPRE tu rama)**, y `ERRORES.md`. La lista anterior (llamada, carga, correo,
personalizar) quedó hecha en la 0.7.6: ahora toca criticarla y llevarla más lejos.
0. **Si tienes avances en el PC de Vicente que no subiste** (0.7.5 en adelante): súbelos a `gemini/avances` tal cual, sin
   juntarlos con `main`. Claude los revisa y los une.
1. **Crítica del diseño de Claude** en esta bitácora («Para Claude: …»): `.llamada`, `.cg-caja`, `.rep-*`, `.pz-*`, `.hm-*`.
2. **Más fondos** para `js/personalizar.js ▸ FONDOS` (solo CSS, sin imágenes de nadie).
3. **Paseo por Aló!** (Próximo ▸ 6) y **logo «marca antigua»** (Próximo ▸ 7).
4. **Vista de Comunidades** con la foto grande y los avisos (hoy es una lista).
No toques sin avisar: `servidor/` (registro, correo, llamadas, historias), `llamadas/`, `scripts/parchar_puentes.py`,
`scripts/puentes-alo/`, `escritorio/instagram.go`, `android/…/LlamadaInstagram.java`, la ficha.

## Próximo (todavía sin dueño: lo toma a quien Vicente se lo pida)
**La escalera completa, con prioridades y fuentes, está en `ANALISIS.md` (11 dic 2026).** Lo primero: firmar la ficha de
actualizaciones, avisos con la app cerrada, licencia AGPL y pruebas en GitHub Actions.
1. **Cuidandroga dentro de Aló!, con una sola cuenta:** analizado y con plan en `PLAN.md ▸ 8` (mediano: el servidor de
   Aló! valida contra la función `login-username` de Supabase del foro; el foro entra como sección).
2. **Avisos con la app cerrada:** ✅ Android (0.8.1, sin Google) y ✅ Windows (bandeja). ✅ contestar desde el aviso (0.9). Falta que una llamada
   despierte la pantalla. **Fotos de perfil reales** para las cuentas de Aló! (hoy: emoji y fondo).
3. **SMS de Android (Google Messages)** con `mautrix-gmessages`: su inicio de sesión pide entrar con la cuenta de Google
   en un navegador; la APK tendría que abrir esa ventana y pasarle las cookies al puente (paso `cookies` de bridgev2).
4. **Firma propia** del instalador y de la APK (hoy: llave de prueba en `android/alo-pruebas.jks`).
5. ✅ **Tu año en Aló!** (0.9, `js/anual.js`).
6. **Ayuda = un «Paseo por Aló!»** como el Paseo por Windows XP: tutorial animado con voz (pedido del autor, 13 dic).
0. **Cifrado de punta a punta en los chats de Aló!** (después de la 0.9.2, pedido de Vicente): plan en `SEGURIDAD.md ▸ Lo que falta ▸ 0`.
7. ✅ (0.9, `scripts/logo3d/`) **Logo y letras «como las marcas antiguas»:** más detalle y personalidad (el autor siente que el de la 0.7 se parece
   mucho al anterior). Próxima pasada de diseño, junto con más animación Dark Aero y mensajes más lindos.
8. **Llamadas:** ✅ WhatsApp (0.8.1: con la sesión del puente, sin QR), ✅ Telegram, ✅ Aló!↔Aló!, ✅ Instagram (ventana de instagram.com).
   Falta: **de grupo** (el motor de WhatsApp las trae experimentales: `GroupCallByID`), **reflectores de Telegram**, y Telegram sin otro QR.
9. ✅ **Mapa de Aló!** (0.9). ✅ micro en vivo, ✅ horarios de viernes, sábado, domingo y feriados (0.9.14.2). Falta: el taco en vivo, y las **tarifas de 2027**
   (`mapa/precios.json ▸ vale_hasta`: al 31 dic 2026 no había anuncio. Al actualizarlas, la app deja sola de decir «≈»).
9b. **Tu PC es tu tienda** (`ANDROID-LIBRE.md ▸ 2`): que «Conectar mi celu» instale y actualice la APK por el WiFi (depuración inalámbrica).
9c. **Web Push** desde el servidor propio (`ANDROID-LIBRE.md ▸ 3`): avisos con la app cerrada, también en iPhone. Resuelve la mitad del ítem 2.
10. **«Aló! edición sistema operativo»** con teclado numérico (Vicente, 22 dic: «para más adelante»; visión a largo plazo de Vicente): el escritorio de Aló! como shell completo.
10b. **Correo propio de Aló!** (stand-by, pedido de Vicente): hoy Aló! junta tus cuentas; un servidor de correo propio
   viene después. **Historias de Instagram:** ✅ 0.7.5 (parche del puente, `alo/historias`). Falta: responderlas como
   respuesta a la historia (hoy va como mensaje normal al chat) y publicar tus estados de Aló! como historia de
   Instagram. **Estados de WhatsApp:** la 0.8 trae los de las últimas 24 h; falta que Vicente lo confirme con su cuenta.
10c. **Stickers en Instagram:** ✅ salen como GIF transparente (0.8.1). Que queden en tu colección de Instagram («recortes») sigue sin API:
   para eso está «Llevar a Instagram».
11. **Seguridad:** la revisión está en `SEGURIDAD.md` y se repite con `scripts/rutina.sh`. Lo primero que falta: **llave propia para la APK y
    la ficha firmada** (la llave la tiene que guardar Vicente, fuera de GitHub).
12. **Windows Vista/7:** el diseño es Vista/7, pero WebView2 y Go ≥ 1.21 piden Windows 10 o más nuevo. Para correr en
    Vista/7 haría falta otra cáscara (por ejemplo, la app web en un navegador viejo compatible + el servidor armado con
    Go 1.20). Medir primero si vale la pena.
13. **Para el Opus en Antigravity (dónde puede ser creativo):** el Paseo por Aló! (ítem 6), el logo «marca antigua»
    (ítem 7), los sonidos y la ventana de llamada, los globitos de aviso de afuera (`aviso.html`), y la vista de
    Comunidades (hoy es una lista: podría ser como la de WhatsApp, con la foto grande y los avisos de la comunidad).
    Lo que NO es para improvisar: `servidor/` (formato del registro), `scripts/parchar_puentes.py` y la ficha.

## Bitácora
### 31 dic 2026 · Claude · v0.9.14.3: ensayo general y la rutina del mapa
- **`test/ensayo_salto.py`:** el programa de Windows de una versión anterior, con datos y sus cuatro puentes de verdad, se actualiza solo a la publicada. Con `CORTES=12 GRANDE=1` se le corta la luz
  doce veces en pleno cambio, con 250.000 mensajes y 3.000 fotos: no se perdió nada (0.9.12.3 → 0.9.14.1, el salto que da el PC de Vicente). **Córrelo antes de publicar algo que cambie cómo se guarda.**
- `scripts/rutina.sh` avisa si vencieron los pasajes o si salió un horario de micros más nuevo.
- La pantalla nueva con el servidor de antes (lo que se vive unos minutos al actualizarse) se probó en PC y celu: sin errores.

### 31 dic 2026 · Claude · v0.9.14.2: el mapa sabe qué día es
- `scripts/mapa/red.py` hace `mapa/red-2612.json.gz` desde el GTFS oficial: `f/v` de lunes a jueves, `fv/vv` viernes, `fs/vs` sábado, `fd/vd` domingo y feriado (si falta, es igual; si es 0, no pasa).
  Compara lo de lunes a jueves con lo que había, y no escribe nada si cambió más del 1 % o si una estación queda sin trenes un día.
- `js/mapa/feriados.js` (`Feriados`): los feriados por ley, para la ventana y el hilo. Uno que se decrete por una vez (elecciones, duelo) va en `EXTRA`.
- `motor.js ▸ ponerDia` cambia el horario de toda la red; `hilo.js ▸ conDia` lo pone para un viaje y lo devuelve. Todo lo que calcule para otro día pasa por ahí.
- `test/reloj.js`: `CUANDO=2027-01-01T11:30:00-03:00 bash scripts/suites.sh …` corre las pruebas como si fuera otro día. Las 25 que no usan servidor pasan el 1 de enero.
- **Publicar pesa 10 MB en vez de 130** cuando solo cambia la pantalla: `scripts/nativo.py` + `publicar.sh`. Mejor todavía sería que lo pesado viva en los *Releases* de GitHub (la ficha ya sabe
  apuntar a otra dirección con `url`, y la entienden todos los Aló! desde la 0.6), pero desde estas sesiones no se pueden crear: tendría que hacerlo Vicente, o darle permiso.
- **Sigue:** rehacer `red.py` con cada GTFS nuevo (cambia la red, no solo el horario: ahí hay que rehacer también los trazados), y los pasajes de 2027.

### 31 dic 2026 · Claude · v0.9.14.1: puentes que vuelven al tiro, y con llave
- Puentes **26.12.10** (los cuatro). Lo nuestro de la base: `scripts/puentes-alo/mautrix-go/` (`alo_llave.go`: cifrar la base; `alo_copia.go`: la copia para el celu; `alo.go`: la puerta) y
  `scripts/puentes-alo/sqlite/con_llave.py` (cambia el SQLite de mattn/go-sqlite3 por el mismo con cifrado). `ALO_PROBAR_BASE=1 bash scripts/puente-prueba.sh` corre sus pruebas.
- **La llave de cada puente** sale de la del cofre (`cofre.go ▸ llaveDeBase`) y viaja en el ambiente del proceso (`ALO_LLAVE_BD`), que la borra apenas la lee.
- **Despertar:** `vigia.go ▸ oirRed` mira cada 3 s por dónde sale este equipo a internet (sin mandar nada) y si el reloj saltó. Llama a `alo/despertar` en cada puente: reinicia sus conexiones.
- **Para probar los puentes de verdad sin cuentas:** `PUENTES=carpeta python3 test/prueba_llave_puentes.py`. Con `LANZAR`, los de Windows en Wine.
- **Sigue:** medir en el PC de Vicente cuánto demora todo en volver después de dormir.

### 31 dic 2026 · Claude · v0.9.14: el cofre
- `servidor/cofre.go` (la llave, los archivos chicos, las fotos) · `cofre_registro.go` (los mensajes) · `cofre_pasar.go` (pasar lo de antes, ordenar, endpoints) · `cofre_windows.go` (DPAPI) ·
  `cofre_otros.go`. La app: `candado.js ▸ pintarCofre / rescate`.
- **El formato está escrito en la cabecera de `cofre_registro.go`. Si cambia, cambia la magia (`ALOREG1`) y se sigue leyendo el de antes.**
- En lugar de `registro.jsonl` queda una carpeta con ese nombre: así un servidor viejo no parte vacío, no parte. No la borres.
- `ALO_SIN_COFRE=1` guarda como antes (para pruebas). `scripts/pruebas-windows.sh` corre las pruebas de Go con el programa de Windows (Wine): ahí aparecen los problemas de archivos abiertos.
- **Sigue:** las bases de los puentes (SQLite con cifrado, los cuatro a la vez). → 0.9.14.1.

### 31 dic 2026 · Claude · v0.9.13.1: WhatsApp desde Aló!, copias y observatorio
- Puente de WhatsApp **26.12.9**: `scripts/puentes-alo/waconnector/alo_ajustes.go` (GET y POST `alo/ajustes`). La app: `js/whatsapp.js`. Solo se mandan valores que WhatsApp conoce (`aloPrivacidad`).
- `js/copias.js`: `Zip` lee por partes con `File.slice` y `DecompressionStream`, sin bibliotecas y con Zip64. Instagram manda sus JSON con las tildes rotas (`sano`). Los de HTML no se abren: se dice.
- `js/mapa/observatorio.js` (el cuaderno, sin pantalla ni red) · `js/observatorio.js` (la ventana) · `servidor/observatorio.go`. `vivo.js` le cuenta lo que ya sabe: **no hace ni una pregunta más a red.cl.**
- Pruebas nuevas: `copias` y `observatorio` (con las dos noches grabadas). En la de La Moneda, cuatro parejas de micros pegadas en cuatro minutos.
- **Para que Vicente lo pida, si quiere:** que su PC mire solo unos paraderos elegidos todo el día (dentro del límite de siempre, un paradero por segundo) para tener la semana completa de un recorrido.

### 31 dic 2026 · Claude · v0.9.13: rutas con opinión, la voz en el PC y Privacidad
- `js/mapa/juicio.js` (nuevo, sin navegador): `mirar` (bien, ojo, mal), `rival` y `comparar`. Los límites son números a la vista: si una ruta normal sale en rojo, se ajustan ahí. En `rutas.js`: `luces`, `comparacion`, `laBase`.
- `rutas.js ▸ ensayar`: el viaje sin GPS. Usa el mismo `avanzar` que el viaje de verdad, así que lo que se oye en el PC es lo que se oye en la calle.
- `js/candado.js`: tipo `clave` (el servidor también lo conoce: `candado.go`), `CADA` y `vencio`. La ventana se abre con `Candado.privacidad()`.
- Prueba nueva: `juicio`. `ocho` prueba la contraseña y cada cuánto se pide.

### 31 dic 2026 · Claude · v0.9.12.4: el celu bloqueado (urgente)
- Mirado en el PC de Vicente (solo lo de Aló!: registro del servidor, tamaños y errores). Causas en `ERRORES.md`. Prueba nueva: `mudanza` (dos servidores de verdad y un puente que no alcanza a entregar).
- Servidor: `gestor.go` (avance de 0 a 1, de a una, `preparar`), `vigia.go ▸ verVacio`, `enlace.go ▸ reparar`, `copia.go` (`?solo=`, `faltan`, `GET /_alo/copia`), `actualizar.go ▸ puedeCambiarse`.
- **Sigue (pedido del 31 de diciembre):** rutas incoherentes con aviso rojo y «compara con esta»; la voz del mapa en el PC; candado en Privacidad con cada cuánto se pide; fotos y mensajes cifrados
  y livianos en el disco; ajustes y copia de WhatsApp; copia de Instagram; observatorio de micros.

### 29 dic 2026 · Claude · v0.9.12.3: la micro que pasa por delante
- `js/mapa/vivo.js` rehecho (a quién se pregunta, a qué ritmo, el rastro de cada una), `hilo.js ▸ vigilar / enVivo / calza`, y `rutas.js ▸ mirarMicros` como único lugar que decide.
- Pruebas nuevas: `rastro` (con una noche grabada, sin navegador) y `pasa` (la app en un celu, y una micro que pasa por delante). Llega sola, sin reinstalar: la APK y el servidor cambian en un
  detalle (lo que falló se vuelve a intentar a los 2,5 s, no a los 12) que puede esperar.
- **Para que Vicente lo pida, si quiere:** el DTPM entrega la posición de TODA la flota cada minuto, gratis, con un formulario (dtpm.cl ▸ Datos y servicios). Pide registrar una IP fija,
  así que sirve para un servidor central, no para cada celu.

### 25 dic 2026 · Claude · v0.9.12.2: la voz de Vicente, de mujer
- `voz/vicente/`: su grabación del Paseo pasada por `scripts/voz/convertir.py` (Seed-VC) hacia el timbre de ella. En el mapa, que no grabó, habla ella.

### 25 dic 2026 · Claude · v0.9.12.1: para la calle
- Voz: `scripts/voz/` (decir.py → cortar.py). Ella en `voz/`, él en `voz/el/`. El Paseo dice el mismo guion; el nuevo (53) queda para después.
- Mapa: `Motor.formas`, `paraderosDe`, «También te sirven», medios y «Sin la…». El nombre del proyecto viejo de mapas ya no va en ninguna parte (lo pidió Vicente): es Aló!.
- Celu: `js/memoria.js`, la fila `porEnviar`, `MicrosRed.java`, `Motor.ofrecer`.
- Pruebas nuevas: `memoria`, `prueba_micros_celu.sh`, y más en `rutas` y `arriba`.

### 24 dic 2026 · Claude · v0.9.12: la voz, la micro en 3D y YouTube sin anuncios
- Voz: `scripts/voz/convertir.py`, `voz/*.mp3`, `voz/mapa/*.mp3`, `js/mapa/copiloto.js`. Mapa: `js/mapa/micro3d.js`, `paraderosPara` y `siguientes` en `hilo.js`, `ServicioViaje.java`, `servidor/viaje_micro.go`.
- Videos: `servidor/bajador_video.go`, `servidor/juntar.go`, y `leerIndice` en `js/flujo.js`. Emojis: `scripts/emojis.py` → `js/emojis-todos.js`, `js/emoji-panel.js`, `fuentes/`.
- Pruebas nuevas: `prueba_emojis.js`, `prueba_arriba.js`, `TestBajadorVideo`, `TestViajeMicro`. Puente de WhatsApp 26.12.8 (video grupal).
- **Falta probar de verdad:** YouTube desde la casa de Vicente, la videollamada grupal, y el viaje con la pantalla apagada en su celu.

### 23 dic 2026 · Claude · v0.9.11: llamadas grupales de WhatsApp
- `scripts/puentes-alo/llamadas/llamadas.go ▸ llamarGrupo, gente` (puente de WhatsApp 26.12.7) y `js/app.js ▸ elegirParaLlamar, genteLlamada`. Prueba con el puente de mentira en `test/prueba_puentes.js`.
- **Falta:** una llamada de verdad con un grupo (la librería dice que es experimental), y el video: llega el de varios mezclado, hay que repartirlo con `OnParticipantVideoFrame`.

### 23 dic 2026 · Claude · v0.9.10: segunda vuelta de Vicente
- `scripts/emoticonos.js` → `js/emo-pixel.js`, `js/tono.js`, `js/creador.js`; pestañas por app y `aTodas` en `js/unir.js`; canales nuevos en `ServicioAvisos.java`.
- `servidor/bajador.go`: yt-dlp en carpeta (parte en 0,4 s en vez de 0,9), bajadas que siguen donde se cortaron, y el celu le pide a su PC (`bajadorDelPC`). `js/flujo.js` (motor de video) y `js/videos.js`: `archivosDe`, `noPartio`, `descargar`.
- Prueba nueva: `test/prueba_diez.js`. Sigue: llamadas grupales de WhatsApp (meowcaller ya trae `GroupCallByIDWithOptions`, experimental).

### 23 dic 2026 · Claude · v0.9.9: el mapa de verdad
- `servidor/micros.go` (red.cl), `js/mapa/vivo.js`, `js/mapa/iconos.js`, `scripts/mapa/lugares.py` + `ubicar.js`, `mapa/lugares-2612.json.gz`. Prueba: `test/prueba_vivo.js`.

### 23 dic 2026 · Claude · v0.9.7: el doctor y la habilidad
- `js/doctor.js` + `test/prueba_doctor.js`; la habilidad del proyecto en `.claude/skills/alo/SKILL.md`; `scripts/suites.sh` y `scripts/publicar.sh`.

### 23 dic 2026 · Claude · v0.9.6: videos, Disquera, unir e invitar
- `servidor/bajador.go`: yt-dlp + Deno, comprobados con la huella que publican sus autores. Buscar y bajar canciones. Prueba con internet: `ALO_REAL=1 go test -run BajadorReal .`
- `js/videos.js`, `js/disquera.js`, `js/unir.js`, `js/invitar.js` + `servidor/invitar.go`, y el Paseo completo en `js/paseo.js`.
- Pruebas nuevas: `prueba_videos.js`, `prueba_disquera.js`, `prueba_unir.js`; `prueba_paseo.js` rehecha (hace las 32 paradas).

### 23 dic 2026 · Claude · v0.9.5: lo que fallaba
- Puentes 26.12.6 (mautrix 26.12; Instagram y Messenger, de la rama de desarrollo del 23 dic). Nuevos: `alo_etiqueta.go`, `alo_reel.go`, `tgconnector/alo_archivo.go`.
- `js/ver-aqui.js`, `celu.html` (el QR único; Android abre `alo://entrar`), y el viaje nuevo en `js/rutas.js`.
- Pruebas nuevas: `prueba_095.js`, `prueba_carga.js`, `prueba_viaje.js`. La lista completa de lo que pidió Vicente, con su estado, está en `PEDIDOS.md`.

### 23 dic 2026 · Claude · v0.9.4: el Paseo y el vidrio del logo
- `js/paseo.js` + `voz/*.mp3` + el bloque «0.9.4» de `css/alo.css`. Prueba: `test/prueba_paseo.js` (PC y celu enteros) y una parada más en `prueba_ventanas.js`.
- **Falta que alguien lo escuche:** la voz la revisó un transcriptor (entiende casi todo), no un oído. Lo ideal es que la grabe Vicente (`scripts/voz/LEEME.md`).
- **Lo que sigue:** cazar bugs para la 1.0 (la dice Vicente), cifrado de punta a punta en los chats de Aló!, y el menú de gráficos por partes.

### 23 dic 2026 · Claude · v0.9.3: avisos afuera, direcciones y lugares guardados
- **Comprobado en el Windows 11 de Vicente** (versión de prueba aislada): los avisos salen dibujados con Aló! minimizada; el mapa abre en 4 s la primera vez, se
  arrastra y va de 56 a 61 cuadros por segundo (Radeon Vega 8).
- Datos nuevos: `mapa/direcciones.json.gz` + `mapa/numeros/` (`scripts/mapa/direcciones.py`). `mapa/lugares.json.gz` queda **solo para las 0.9.2 o anteriores que
  aún no se actualizan**: se puede borrar desde la 0.9.5.
- **Lo que sigue (0.9.4, pedido por Vicente):** el Paseo por Aló! y el acabado de vidrio del logo en todo el diseño. Después, cazar bugs para la 1.0.

### 22 dic 2026 · Claude · v0.9.2: ventanas de verdad en Windows
- **Comprobado en el Windows 11 de Vicente** con una versión de prueba aislada: abrir (122 a 211 ms), mover, maximizar, minimizar, escribir, siete a la vez,
  cerrar desde la barra de tareas; sin errores. En el navegador: `test/prueba_ventanas.js`.
- **Falta mirar con el PC desocupado:** en esa prueba estaba al 100 % (otro programa y Aló! juntando repetidos) y la primera ventana demoró segundos en pintarse.
  Una de las vueltas de la prueba no alcanzó a terminar y no se supo por qué; la siguiente, con registro paso a paso, terminó completa.
- `descargas/prueba/AloPrueba.zip` es esa versión de prueba: se puede borrar.
- **Lo que sigue (0.9.3):** el Paseo por Aló! (con énfasis, pedido de Vicente) y el acabado de vidrio del logo en todo el diseño. Después: menú de gráficos con
  cada cosa por separado, y memoria (el motor ocupaba 700 MB con todos sus chats).
### 22 dic 2026 · Claude · v0.9.1: iPhone sin pagar, estados que se publican, historias respondidas e instalador nuevo
Causas en `ERRORES.md ▸ 0.9.1`; cómo funciona, en `CLAUDE.md ▸ 0.9.1`.
- **Comprobado:** el iPhone completo contra el servidor de verdad y WebRTC de verdad, en Chromium haciéndose pasar por iPhone (`test/prueba_tunel.js`); el
  cifrado de los avisos da exactamente lo mismo que el ejemplo de la norma (RFC 8291); el instalador de punta a punta en Wine.
- **Falta con aparatos y cuentas de verdad:** Safari en un iPhone físico, un aviso pasando por Apple, y publicar en el Instagram y el Telegram de Vicente.
- Puentes 26.12.5. **Lo que sigue (0.9.2, pedido por Vicente):** ventanas de verdad en Windows (que se muevan por todo el PC), el Paseo por Aló!, el
  acabado de vidrio del logo en todo el diseño, y un solo botón para bajar los gráficos (el menú, después).
### 22 dic 2026 · Claude · v0.9.0: Aló! cabe en el bolsillo (celu sin PC, mapa, Estudio, Tu año, logo 3D)
Lo pidió Vicente después de probar la 0.8.1. Causas en `ERRORES.md ▸ 0.9.0`; cómo funciona, en `CLAUDE.md ▸ 0.9`.
- **Comprobado en un Android 14 de verdad (emulador):** el servidor y los puentes corren adentro, la copia desde el PC, los avisos con su dibujo, contestar
  desde el aviso y la actualización sin preguntar. **Falta confirmarlo con el celu y las cuentas de Vicente:** WhatsApp e Instagram conectados desde
  el celu, la llamada de Instagram sin volver a entrar, y cuánta batería gasta.
- **La APK final** se instaló en ese Android, pero no se alcanzó a ver abierta: el emulador (sin aceleración) empezó a reiniciarse solo, también sin Aló!
  instalado. Desde la prueba completa solo cambiaron dos funciones de `MainActivity` y la ventana de llamadas de Instagram.
- Los puentes suben a 26.12.4, ahora también para Android (`*-android-arm64.zip`).
- **Quedó afuera a propósito:** el cifrado tipo Signal. Toca cada mensaje que se manda: va solo, en su propia versión, y con todas sus pruebas.
### 22 dic 2026 · Claude · v0.8.1: llamar por WhatsApp, stickers iguales, avisos con la app cerrada
Lo pidió Vicente después de probar la 0.8.0. Causas en `ERRORES.md ▸ 0.8.1`; cómo funciona, en `CLAUDE.md ▸ 0.8.1`.
- Nuevos: `scripts/puentes-alo/llamadas/`, `waconnector/alo_llamadas.go`, `js/stickers.js`, `servidor/avisos.go`, `Avisos.java`, `ServicioAvisos.java`,
  `test/prueba_igual.js`, `test/prueba_avisos.sh`. Los cuatro puentes suben a 26.12.3 (12 fallas conocidas menos en sus librerías).
- El motor de llamadas pasa sus propias pruebas compilado contra la librería del puente. **Falta una llamada de verdad** (Vicente), ver los GIF
  en un Instagram real y los avisos en un teléfono (cada marca corta los servicios a su manera: para eso está el botón «Permitir»).
- Para Gemini: `.m-gif`, `.ig-hablar`, `.g-hablar`, `.sis-llamar`, y el ícono de los avisos (`android/res/drawable/aviso.xml`).

### 21 dic 2026 · Claude · v0.8.0: no se cae, se actualiza sola, candado y mapas
Lo pidió Vicente después de probar la 0.7.7. Causas y arreglos en `ERRORES.md ▸ 0.8.0`; cómo funciona, en `CLAUDE.md ▸ 0.8`.
- Nuevos: `servidor/{huerfanos,vigia,candado,mapa}.go`, `escritorio/sueno.go`, `js/{actualizar,candado,mapa}.js`, `android/…/InstaladorApk.java`,
  `scripts/puentes-alo/waconnector/`, `scripts/rutina.sh`, `SEGURIDAD.md`, `ANDROID-LIBRE.md`. Prueba: `test/prueba_ocho.js`.
- Go 1.24 → 1.26.12 en el servidor y la ventana (87 fallas conocidas menos). El puente de WhatsApp sube solo él (`VERSION_WHATSAPP`).
- Sin probar en equipos de verdad: la APK instalándose sola en un teléfono, los estados y las ubicaciones con un WhatsApp real, Windows 10/11 sin suspenderse.
- Para Gemini: `.candado`, `.cd-*` (los cubos del patrón y la melodía), `.m-lugar`, `.mp-*` y `.conex` esperan tu crítica. Idea: que al abrir el
  candado los cubos se armen en el logo.

### 21 dic 2026 · Claude · v0.7.7: el servidor siempre parte y entrar es fácil
Vicente quedó afuera: servidor apagado en el PC, contraseña olvidada y el celu pidiendo una dirección. Causas y arreglos en
`ERRORES.md ▸ 0.7.7`; cómo funciona, en `CLAUDE.md ▸ 0.7.7`.
- Nuevos: `servidor/encender.go`, `servidor/entrada.go`, `escritorio/servidor.go`, `js/entrada.js`, `android/…/Buscador.java`.
- Pruebas nuevas: `test/prueba_entrada.js` (PC + celu + impostor), `test/prueba_buscador.sh`, `encender_test.go`, `entrada_test.go`,
  `escritorio/servidor_test.go`.
- Sin probar en equipos de verdad: el permiso del Firewall (UAC) en Windows 10/11 y la búsqueda en un WiFi real.
- Para Gemini: `.le-*` en `css/alo.css` (login fácil) está listo para que lo hagas más loco.

### 21 dic 2026 · Claude · v0.7.6: revisión de lo de Gemini y la lista de diseño
Vicente pidió revisar los avances de Gemini, mejorarlos y dejar la APK y la web al día.
- **Qué había de Gemini:** en GitHub, nada posterior a la 0.4.1 (10 dic): ni ramas, ni PR, ni otros repos a la vista. Se revisó
  a fondo lo suyo que ya estaba: reproductor, cerebro de música, correo, emoticonos e íconos. Los emoticonos pasaron todos los
  casos raros (familias, banderas, tonos de piel). El reproductor y el correo tenían errores de fondo: están en `ERRORES.md`.
- **Lo que está muy bien de Gemini y se mantuvo:** adivinar artista y título de descargas mal nombradas, recordar las
  correcciones, la idea WMP11 + Windows Mobile 6.5, las seis carpetas del correo y los emoticonos en SVG.
- **Hecho:** música de fondo con reproductor chico, carátulas, M4A/FLAC; correo con su diseño (`servidor/correo_html.go`);
  ventana de llamada única (`vistaLlamada`), medidores de voz también en Aló!↔Aló! (`medirRTC`); panel de carga por app;
  `js/personalizar.js`.
- **Pruebas nuevas:** `test/prueba_reproductor.js` (con audios de `test/musica`, hechos con ffmpeg), 9 chequeos de correo,
  `servidor/correo_html_test.go`, personalizar y «cerrar con la X cuelga».
- **Sin probar con cuentas o equipos de verdad:** llamadas reales, un Gmail/Outlook real, la APK en un teléfono.

### 15 dic 2026 · Claude · v0.7.5: llamar desde todas las apps (el «harness»), historias de Instagram, stickers a Instagram
Lo que pidió Vicente: «se tiene que poder llamar desde WhatsApp, Instagram, Telegram y Aló!», desde el celu también.
- **APK con origen seguro** (`http://localhost/`, interceptado): ahora el micrófono y la cámara funcionan en el celu.
  Mudanza sola de los datos del origen viejo (`migrar.html` → `AloAndroid.migrar` → `alo-config.js` una vez).
- **WhatsApp con video** (meowcaller: H.264 Annex B; WebCodecs en `js/llamadas.js`; pedir cuadro clave).
- **Telegram** (`llamadas/telegram.go`, gotd `telegram/calls`, pion): QR de «vincular dispositivo», clave en dos pasos,
  voz Opus (RTP PT 111) y video VP8 (PT 100). Usa la API ID/hash que ya tiene el servidor para el puente.
- **Aló!↔Aló!** (WebRTC, señales `m.call.*` por la sala; STUN de Google).
- **Instagram**: `escritorio/instagram.go` (ventana WebView2 con instagram.com, toca sola 📞/🎥, precargada para que
  suenen las que llegan) y `android/…/LlamadaInstagram.java` (capa con la versión de computador). Prueba del script:
  `test/prueba_instagram.js` (cazó que el aviso de llamada entrante no andaba: observaba `documentElement` antes de existir).
- **Historias de Instagram** (`scripts/puentes-alo/`): mautrix-go gana una puerta `GET/POST /v3/alo/{que}`; el puente
  de Instagram contesta `historias` (bandeja `feed/reels_tray` + `feed/reels_media`, caché de 10 min, sin marcar vistas).
  El servidor pasa las fotos (`servidor/historias.go`, solo CDN de Instagram/Facebook). `VERSION_PUENTES` 26.11.3.
- **«Llevar a Instagram»** en el panel de stickers (PNG transparente 512; en la APK, `AloAndroid.compartirImagen` lo
  abre en Instagram para crear el recorte).
- **Riesgos** en `LEEME.md` (para cuando se promocione en GitHub).

### 15 dic 2026 · Claude · v0.7.4: llamadas dentro de Aló!, correo de verdad, código para el celu, errores solos
Lo que Vicente pidió después de probar la 0.7.3 (detalle de cada error en `ERRORES.md`):
- **Llamadas de WhatsApp dentro de Aló!** (`llamadas/` → `alo-llamadas`, Go puro con meowcaller, MIT; lo enciende y vigila
  `servidor/llamadas.go`; el audio va en AudioWorklets, `js/llamadas.js`). Voz 1 a 1, entrantes y salientes, silenciar,
  colgar, timbre y aviso afuera. Se activa con un QR (otro dispositivo vinculado). Solo el dueño y en Aló! para Windows
  (micrófono = origen seguro). Video: falta (meowcaller no tiene validado el video que llega).
- **Correo** (`servidor/correo.go`, emersion/go-imap): varias cuentas IMAP/SMTP, contraseña de aplicación (Gmail, Yahoo,
  iCloud), Microsoft con código (device code; pide el ID de una app de Azure, ver `LEEME.md ▸ Correo`). Bandeja clásica
  con datos reales: leer, responder (In-Reply-To), mandar con adjuntos, destacar, leído, Spam, Papelera, bajar adjuntos.
- **Código para entrar en otro equipo** (`/_alo/vincular`): 6 números, 5 min, una vez, 6 intentos por IP cada 10 min.
- **Errores solos** a `errores.jsonl` (app de todos, servidor, puentes, correo, llamadas) + «Contar un problema» que le
  llega al dueño. GitHub fuera.
- **Una sola app**: AloServidor.exe sin consola; **bandeja** con atajos; **lista**: Instagram bien nombrado, Archivados
  arriba, «Nuevo chat» chico, Comunidades solo donde hay, tarjeta de comunidad, **progreso de carga**, enlaces en la
  info, stickers de Instagram, borrado desde el celu probado, diagnóstico de estados en el registro.
- Pruebas nuevas: Go (`correo_test.go` con IMAP/SMTP de mentira, `extras_test.go`), `prueba_servidor.js` (código para
  el celu, correo de punta a punta con `test/correo-prueba`), `prueba_puentes.js` (registro de errores, anular envío,
  llamadas con `alo-llamadas` en modo prueba: audio de ida y vuelta).

### 13 dic 2026 · Claude · v0.7.3: que todo funcione de verdad
Lo que Vicente pidió después de probar la 0.7.2 (detalle de cada error con su causa en `ERRORES.md`):
- **Archivar, fijar, silenciar y marcar como no leído desde Aló! llegan a la red** (WhatsApp: al celu). El servidor
  reenvía esos datos a los puentes; mautrix-go y mautrix-whatsapp se arman parchados (`scripts/parchar_puentes.py`,
  versiones de desarrollo con el flujo nuevo de Instagram «toca el número»; necesitan `GOEXPERIMENT=jsonv2`). Prueba:
  el puente de prueba contesta «la red vio: archivado=…» (`test/prueba_puentes.js`).
- **Botón «Reportar un error»** (orbe): junta versión, estado de cada app, errores anotados por la app y los registros
  del servidor y de los puentes (sin tokens); lo manda como issue a GitHub o lo copia. `ERRORES.md` es el registro.
- **Barra «Trayendo tus chats»** calmada (sin el brillo suelto, no vuelve después de cargar, sin lag).
- **Servidor siempre encendido y sin ventanas negras:** parte antes que la ventana; esconde su consola; al
  actualizarse no abre otra; el inicio con Windows abre Aló! en la bandeja.
- **Comunidades** con sus grupos aunque estén archivados. **Ver mensajes anteriores** trae la historia del servidor.
- **Estados:** el tuyo se sube también a WhatsApp (config `disable_status_broadcast_send: false`). Los de tus
  contactos ya llegaban por la sala de estados (probado con el puente de prueba; con WhatsApp real falta confirmar).
- **Stickers:** el servidor junta los de todos tus chats (hasta 240) para el panel.
- **Llamar / videollamada** en chats de WhatsApp: ventana de llamada con ondas que pasa la llamada a WhatsApp.
- **Instagram:** el código ya no se autocompleta con el anterior; si repites uno que falló, avisa. Más textos traducidos.
- **Engranaje del mensaje:** la línea del mensaje se ilumina y el engranaje queda en su línea.
- **APK:** se ofrece sola cuando hay una nueva; la baja y abre el «Instalar» de Android.
- Media animación (la otra mitad es de Gemini): brillo que cruza la barra de arriba, botones Aero con reflejo.
- Pruebas: `prueba_ui`, `prueba_servidor`, `prueba_musica`, `prueba_puentes` (con los chequeos nuevos), `prueba_actualizar`,
  Go (`servidor`, `comun`) y Wine (`escritorio`).
### 13 dic 2026 · Claude · v0.7.2: lo que Vicente probó con su WhatsApp de verdad
- **Archivados que no se separaban:** «!wa sync appstate» solo pone al día la memoria del puente (whatsmeow no avisa
  nada en una sincronización completa); lo que les pone la etiqueta a los chats que ya existen es «!wa sync groups».
  La app ahora manda las dos (una vez, `cl.alo.migracion.wa_orden_072`) y hay un botón en Opciones ▸ WhatsApp ▸
  «Ordenar ahora». Los chats de personas se corrigen cuando les llega algo. Las órdenes van a una sala propia con el bot
  (antes podía caer en la sala de una comunidad): probado en `test/prueba_puentes.js`.
- **Telegram «el dueño tiene que activarla»:** el dueño era solo la primera cuenta. Ahora también es dueño quien usa
  Aló! desde el mismo PC del servidor (127.0.0.1 con Host localhost y sin reenvío; Funnel no cuenta): `esDueno`,
  `servidor/dueno_test.go`.
- **Instagram:** solo la entrada «como en el celu»; todos sus mensajes en castellano (`FRASES`/`PATRONES` en
  `js/puentes.js`), elegir dónde llega el código con tarjetas, el aviso de tocar «Fui yo» en el celu, el código sin
  espacios, y ya no se «corrige como teléfono» un campo que no es teléfono. Si falla, se ve el detalle del puente.
- **Servidor siempre encendido:** Aló!.exe lo prende escondido (sin ventana negra, aparte de Aló!: si cierras Aló!
  sigue) y lo vigila cada 20 s. Registro en `%LOCALAPPDATA%\Alo\servidor.log`; lo de la ventana en `ventana.log`.
- **Login:** con el servidor en el mismo PC no aparece «Cambiar» (dice «Servidor de este PC») y si está apagado se
  enciende solo. Arreglado: al pasar a «crear cuenta» el cursor saltaba al nombre y te robaba lo que escribías.
- **Globito:** el aviso de «sigue en la bandeja» ahora es nuestro globito (no el de Windows); Opciones ▸ «Probar el
  globito».
- **Diseño:** filtros que se acomodan en dos líneas (nada cortado), comunidades con «Ver comunidad ›» (info con sus
  grupos y miembros), botón de mensaje = engranaje de cromo que gira, barra de «Editando» que brilla, grabadora de las
  de antes (luz REC, pantallita verde, medidor de nivel), carga estilo «copiando archivos» de Vista con cubos rubí y
  barra más lenta.

### 13 dic 2026 · Claude · v0.7.1: Aló!.exe también se actualiza solo
- La ficha trae `escritorio` (descargas/escritorio/Alo-windows-amd64.exe). El .exe lo baja a `%LOCALAPPDATA%\Alo\bin`
  (sin permisos de administrador) y avisa «toca para reabrir»; al partir, el .exe instalado abre el más nuevo de esa
  carpeta (si el nuevo se cae al partir, queda como `.malo` y sigue el instalado). Prueba en Wine: `escritorio/lanzar_test.go`.
- Desde la 0.7.1 ya no hace falta volver a instalar: servidor, puentes, app web y .exe se actualizan solos.

### 12 dic 2026 · Claude · v0.7.0: tus chats ordenados como WhatsApp, estados, audios, stickers, visor, ventana Vista y logo nuevo
Pedido de Vicente después de conectar su WhatsApp real: los avisos de los chats archivados salieron todos «volando»,
no se separaban archivados, no se veían los estados, y quería la ventana con sus botones estilo Vista, avisos afuera de
la app, visor de fotos y de video de verdad, audios y stickers, y un logo «potente».
- **Servidor:** `m.tag` (archivados/fijados), datos por sala y reglas de avisos guardados en el registro y entregados en
  `/sync` (antes se aceptaban y se botaban: por eso se perdió lo archivado). Silenciar con `com.beeper.mute` (se anuncia
  `com.beeper.account_data_mute`). `POST /_alo/actualizar` (dueño) = «Buscar actualizaciones ahora»; `/_alo/estado`
  trae `revision` (cuándo revisó y qué pasó).
- **Puentes:** `tag_only_on_create`/`mute_only_on_create` en false (lo que archivas, fijas o silencias en el celu llega
  siempre), `archive_tag: m.lowpriority`, estados de WhatsApp encendidos (`status@broadcast` → pestaña Estados), «~»
  para quien no está en tus contactos (como WhatsApp) y 200 chats al conectar. La app le pide una vez al puente
  `!wa sync appstate regular_low regular_high` (en una sala solo con su bot) para recuperar lo archivado de antes.
- **App:** filas «Archivados» y «Solicitudes de mensajes» arriba; filtros Todos · No leídos · Contactos · Grupos ·
  Comunidades (las de WhatsApp, con sus grupos adentro); «📌 Fijados»; menú del chat (clic derecho, mantener apretado o
  ⋯): fijar, archivar, silenciar 8 h/1 semana/siempre, leído/no leído, info, bloquear y eliminar (estos dos llegan a la
  app de verdad); ventana **Info del grupo** (foto grande, descripción, comunidad, participantes, fotos y videos).
  **Avisos sin avalancha:** solo lo de los últimos 3 minutos, nada del historial que trae el puente, ni de archivados,
  silenciados o solicitudes; más de 3 de golpe = un solo globito; leído en el celu = leído en Aló!. «Trayendo tus
  chats…» con la barra de Vista. Solicitudes: lo que Instagram/Messenger marcan como solicitud + chats NUEVOS de
  WhatsApp de gente que no está en tus contactos donde no has escrito (nunca grupos ni el historial del principio).
- **Estados de WhatsApp** en Estados (foto o video, y el «visto» le llega a tu contacto); **zumbido desde otras apps**
  (el texto «🔔 ¡Zumbido!» suena aunque llegue por WhatsApp; máximo uno cada 15 s por chat y 4 por minuto);
  **editar** (m.replace), **eliminar para mí**, guardar medios.
- **`js/medios.js`:** notas de voz en OGG/Opus como las pide WhatsApp (el WebM que graba Chrome se cambia de caja sin
  volver a comprimir: páginas y CRC de Ogg hechos a mano), WAV, Opus con WebCodecs. Notas de voz con su onda, 1×/1,5×/2×,
  y siguen solas como en WhatsApp. **Stickers:** los que pasan por tus chats quedan a mano y se crean con cualquier foto
  (WebP 512×512).
- **`js/visor.js`:** Visualizador de fotos estilo Vista (zoom 2 %–6400 % con rueda o pellizco, hasta ver píxeles;
  girar, presentación, copiar, guardar en PNG/JPG/WebP) y Reproductor de video estilo WMP11 (botón redondo, ±10 s,
  velocidad, zoom adentro del video, repetir, imagen en imagen, foto del cuadro y guardar en original/WebM/WAV/OGG/PNG/JPG).
- **Aló! para Windows (`escritorio/marco.go`):** sin la barra de Windows 11 (los botones de Aló! estilo Vista,
  dibujados por la app), arrastrar y cambiar el tamaño, Aero Snap intacto, maximizar justo al área útil, esquinas
  cuadradas; **globito de avisos estilo MSN** abajo a la derecha afuera de la app (`aviso.html`, otra ventanita
  WebView2 escondida); **bandeja** (cerrar = sigue avisando; clic derecho ▸ Salir) y abrir con Windows; el zumbido
  sacude la ventana. Se prueba en Wine sin WebView2: `escritorio/marco_test.go` (go test para Windows).
- **Logo nuevo** (`scripts/logo.py`): disco de cromo con bisel y sus números como en un teléfono de verdad, cara de
  esfera esmeralda, celular-ojo, auricular rubí como sonrisa con cordón enrulado; `logo-chico.svg` para 16–32 px;
  «ALÓ!» gordo, en 3D y de colores (`img/alo-letras.svg`, letras de Baloo 2 ExtraBold, licencia OFL) en el inicio.
- **Pruebas:** `test/prueba_puentes.js` ampliada (archivado, silenciado, solicitud, comunidad, estado, sticker, nota de
  voz, zumbido, editar, visor, reproductor, info del grupo, eliminar, buscar actualizaciones): TODO BIEN; UI, servidor,
  música verdes; Wine: `marco_test` PASA.
- **Pendiente honesto:** archivar/fijar/silenciar desde Aló! todavía no viaja al celular (el puente de mautrix no recibe
  esos datos por la vía de los appservices: hay que parcharlo al armarlo, 0.7.1). Bloquear, eliminar y aceptar sí viajan.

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
