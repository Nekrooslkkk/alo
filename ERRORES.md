# ERRORES.md — el registro de errores que leen todas las IA

Vicente no tiene que ir a buscar registros a `%LOCALAPPDATA%`. Desde la 0.7.3 hay un botón para eso, y este
archivo junta lo que se reportó y cómo se arregló, para que Claude, Gemini o quien venga no parta de cero.

## Cómo llega un error (desde 0.7.4: solo, sin apretar nada, y sin salir a internet)
- **Solo:** cada error de la app (la de Vicente y la de sus amigos), del servidor, del correo, de las llamadas y de cada
  puente queda en **`errores.jsonl`**, en la carpeta del servidor (en Windows: `%APPDATA%\Alo\servidor\errores.jsonl`).
  Nadie aprieta nada. Lo mismo repetido no se anota de nuevo antes de 10 minutos.
- **Para leerlo:** orbe ▸ **Errores y problemas** (el dueño) ▸ «Copiar todo (para Claude o Gemini)», o compartir esa
  carpeta con la IA (Remote Control) para que lo lea directo.
- **Contar un problema:** los amigos de Vicente cuentan lo que notan; le llega a él adentro de Aló! (`reportes.jsonl`)
  y le sale un aviso. **GitHub quedó fuera** (pedido de Vicente: en stand-by por seguridad).

### Cómo era en la 0.7.3 (ya no)
1. **En la app:** orbe de Aló! ▸ **Reportar un error**. Vicente escribe qué pasó. La app adjunta sola:
   - versión de la app, del servidor y de cada app conectada (WhatsApp, Instagram…), con su estado;
   - los últimos errores que la app anotó sola (`App.anotarError`: errores de JavaScript, promesas que fallaron,
     acciones de chat que no se pudieron hacer, pasos del asistente de conexión que fallaron);
   - si es el dueño del servidor: lo último de `servidor.log` y de cada puente (`puente.log`, en una línea por evento
     y **sin tokens**: `servidor/extras.go ▸ taparSecretos`);
   - en Aló! para Windows: lo último de `ventana.log` y `servidor.log` (binding `aloRegistros`).
2. **«Mandar a GitHub»** abre un *issue* en https://github.com/Nekrooslkkk/alo/issues con todo eso (etiqueta
   `error`). «Copiar» lo deja en el portapapeles para pegárselo a una IA en el chat.
3. Además queda una copia en el servidor de Vicente: `reportes.jsonl` en la carpeta de datos del servidor.

## Qué hace la IA que lo toma
- Lee los *issues* abiertos con etiqueta `error` (`gh api repos/Nekrooslkkk/alo/issues?labels=error`) y este archivo.
- Lo reproduce, lo arregla **y deja la prueba que lo habría cazado** (`test/…`), como pide `CLAUDE.md`.
- Anota abajo: fecha, versión, qué reportó Vicente, la causa de verdad y el arreglo. Lo nuevo va **arriba**.
- Cierra el *issue* con el commit.

## Registro

### 0.9.14.3 · 31 dic 2026 · Claude
- **El doctor decía «el servidor va atrasado» cuando no había nada que cambiarle.** Comparaba el número del servidor con el de la pantalla, y en un parche de pantalla el servidor no cambia. Ya pasaba
  antes, y con los parches livianos iba a pasar siempre. → Mira la ficha publicada (`servidor.nativo`). **El número de la app y el del servidor no tienen por qué ser iguales.**

### 0.9.14.2 · 31 dic 2026 · Claude (encontrado la víspera de un feriado)
- **El mapa solo sabía de lunes a jueves.** Domingos y feriados daba micros que no pasan y un Metro cerrado. → Horario por tipo de día, y los feriados calculados.
- **El archivo oficial deja a San Pablo y Neptuno (Línea 1) sin trenes los domingos** desde la versión V158 (28 feb 2026). El planificador del Metro dice lo contrario. → Corregido en `red.py`, con la
  fuente, y una revisión: ninguna estación se puede quedar muda un día. Un dato oficial también se revisa.
- **«Tu año en Aló!» iba a amanecer vacío el 1 de enero:** contaba el año en curso. → En enero cuenta el que terminó. Lo encontró `test/reloj.js`.
- **Los pasajes vencían el 31 de diciembre y la app los iba a seguir dando por buenos.** → «≈» y por qué, desde el día siguiente a `vale_hasta`.

### 0.9.14.1 · 31 dic 2026 · Claude (encontrado al revisar qué pasa cuando el PC de Vicente duerme)
- **Publicar un estado con una foto de verdad fallaba.** mautrix corta en 64 KB todo lo que llega a su puerta, y las pruebas usaban una foto que pesaba menos, o un puente simulado. Lo mismo con la foto de
  perfil de WhatsApp, que además se cortaba en nuestro servidor. → Las fotos pasan con su propio límite (`alo.go`), y las pruebas mandan una de 1,4 MB por todo el camino.
- **Después de dormir, WhatsApp demoraba en volver.** Su conexión estaba muerta y no lo sabía (hasta 3 minutos), y tras horas sin red espaciaba los intentos (más de 5 minutos). → `vigia.go ▸ oirRed`.
- **Un puente que demoraba más de 2 minutos en partir quedaba «encendiendo» para siempre:** el servidor dejaba de preguntarle. → Le pregunta hasta que conteste.
- **La copia para el celu copiaba la base entera y después borraba lo que no iba.** → Escribe una vez, solo lo que va.
- **Con llave, un error de SQLite mostraba la dirección completa, con la llave.** → Se tapa, y hay una prueba que lo vigila.
- **«Ana Rojas, WhatsApp bridge bot (Aló!)».** Cuando el puente crea dos chats con la misma persona a la vez, a uno le puede faltar el nombre, y la app lo armaba con todos los de la sala, robot
  incluido. En los grupos sin nombre (Instagram) también. Salía una de cada tantas veces, con la máquina cargada. → El robot no cuenta (`matrix.js ▸ gentes`).
- **El puente de prueba repetía los números de mensaje al reiniciarse,** y los mensajes «chocaban». Una red de verdad nunca repite. → Ahora llevan la hora en que partió.

### 0.9.14 · 31 dic 2026 · Claude (encontrado al cifrar el disco)
- **Las contraseñas de los correos estaban en `correo.json` sin cifrar.** Solo las cuidaban los permisos del archivo. → Al cofre, con lo que ya estaba guardado.
- **Una prueba que pasaba o fallaba según la hora.** La red.cl de mentira de `vivo` movía las micros según cuántas veces se le preguntaba. → Se mueven con el reloj, y la prueba espera lo que
  corresponde al límite de una pregunta por segundo.
- **Pasar las fotos en desorden habría llenado el disco** (por un rato, casi todo dos veces). Se vio pensando en un PC con 10 GB libres, antes de publicar. → Se pasan juntos todos los nombres de un
  mismo archivo y se suelta altiro el de antes.

### 0.9.13 · 31 dic 2026 · Claude (reportado por Vicente: «¿le pusiste la voz, cierto? No la escuché, lo usé en PC»)
- **En el PC la voz decía una sola frase.** Hablaba al avanzar con el GPS, y un PC no tiene. La prueba movía un GPS de mentira, así que nunca lo notó. → «Ver y escuchar el viaje» (`rutas.js ▸ ensayar`), con prueba sin GPS.
- **La primera búsqueda de «Metro Vicente Valdés» caía en otro punto con ese nombre.** `hilo.js ▸ buscar` contestaba antes de que cargara la red del Metro. → Si nombras el Metro, una estación o una línea, la espera.
- **«1 estaciones»** → «1 estación».

### 0.9.12.4 · 31 dic 2026 · Claude (reportado por Vicente: «se quedó pegado en la ventana Conecta tus apps, cierro la app y vuelve a aparecer»)
**Crítico: lo dejó sin poder usar Aló! en el celu.** Con el registro de su PC a la vista, eran varias cosas juntas:
- **La ventana quedaba vacía y con la ✕ muerta.** `motor.js` usaba `red(…)`, que solo existe adentro de `app.js`. El error cortaba `Ventanas.abrir` justo antes de conectar sus botones. Y se
  abría sola a los 5 segundos de cada inicio. → Los botones se conectan antes; lo de adentro va con red (`ventanas.js ▸ llenar`); nada se abre solo. `scripts/nombres.sh` (ESLint) revisa en cada
  publicación que ningún archivo use un nombre que no existe: `node --check` no lo ve, y mi prueba no tenía ninguna app por conectar.
- **La copia de WhatsApp falló y nadie lo dijo.** El PC estaba ahogado y el tope eran 3 minutos. Al conectarla en el celu, sus chats habrían salido repetidos. → 30 minutos, con avance; lo que falte se
  trae solo después (`enlace.go ▸ reparar`). Lo copiado **nunca** se le entrega a un puente: lo mandaría otra vez a la gente (`reparar_test.go`).
- **Bajaba las 51.830 fotos y videos al celu** (46 GB contando repetidos), de fondo. → Las nuevas y livianas; el resto, al mirarlas.
- **8 minutos y 16 segundos para tener WhatsApp e Instagram en el PC.** A los 6 segundos de abrir se ponía a bajar versiones nuevas y a reiniciarse, con el PC recién prendido. → Espera 10 minutos y a
  que todo esté conectado (`actualizar.go ▸ puedeCambiarse`). Las apps parten de a una; Messenger, que no tenía cuenta, ya no parte.
- **La ventana de carga volvía a cada rato.** Bastaban 80 mensajes seguidos. → Se muestra una sola vez por app (`app.js ▸ llegando`).
- **Aparecía un chat y desaparecía.** Era la sala de un puente, que se esconde. → La escena de entrada se queda hasta que haya con qué llenar la pantalla, y no vuelve.

### 0.9.12.3 · 29 dic 2026 · Claude (reportado por Vicente: «pasó una micro adelante mío y no se vio»)
Reproducido con lo que red.cl contestó de verdad una noche (`test/fijas/micros`). Eran cinco cosas a la vez:
- **Se preguntaba en los paraderos equivocados.** red.cl dice las dos micros que VIENEN a cada paradero; la que pasa frente a ti ya no viene al tuyo. Parado en La Moneda se veía 1 de cada 7
  de las que andaban a menos de 200 m. → `hilo.js ▸ vigilar`: de cada línea, un paradero más adelante (y otro de repuesto).
- **Se dibujaban 200 m atrás.** El GPS sale cada 30 s y llega unos 15 después, y en cada consulta la micro volvía a donde estaba. → `vivo.js ▸ Rastro`: anda a su velocidad de verdad.
- **Tocar la ficha «● 10 micros en vivo» las apagaba para siempre,** y con una ruta puesta ni lo decía. → Muestra la lista. El apagado viejo se olvida (`rutas.sinVivo` ya no se lee).
- **Con una ruta puesta solo existían las de tu ruta.** → Un solo lugar decide qué se mira, en cualquier pantalla (`rutas.js ▸ mirarMicros`).
- **El mapa abría en el último lugar que miraste.** Adentro de la app de Android el navegador no sabe decir si diste permiso de ubicación. → Se pide, y Android contesta.
- **Dos paraderos la ponían en dos partes, y saltaba 1.600 metros** (la 404; también la 110 en Maipú y la 230). red.cl mide en línea recta algunas vueltas que la micro sí da, o al revés.
  → `vivo.js ▸ Regla`: manda el paradero más cercano, y con dos micros vistas desde dos paraderos se aprende cuánto mide red.cl ese pedazo. Salió al revisar un número raro en una prueba.
- Además: red.cl a veces contesta «no viene ninguna» por error (8 de 117). → La micro que ya se vio sigue por su camino hasta casi un minuto.

### 0.9.12.2 · 25 dic 2026 · Claude (reportado por Vicente)
- **No era una voz inventada lo que pedía, era la suya convertida.** Lo dijo desde el principio («usar mi voz») y lo cambié por otra cosa. → Conversión de voz (Seed-VC): su grabación, su ritmo, otro timbre.
- **Arriba de la micro, de noche, decía «quedan 47» en vez de cuántos faltan para bajarte.** Un mismo número tiene variantes (nocturna, expresa) y elegía la más larga, aunque no pasara por tu paradero. → Vale la que pasa por donde te bajas. Se prueba a siete horas distintas.
- **Al agregar canciones y cerrar a la mitad, se perdían las que ya habían entrado** (se guardaba cada 20). → Se guarda con cada una.

### 0.9.12.1 · 25 dic 2026 · Claude (reportado por Vicente)
- **La voz sonaba ridícula.** Era una voz de hombre con el tono subido. Medí si se entendía y di por hecho que sonaba bien. → Voz de mujer de verdad (Qwen3-TTS), elegida midiendo naturalidad y tono.
- **En la calle no salían micros en vivo.** Pasaban por el PC, y el PC estaba apagado o lejos. → En Android el celu le pregunta directo a red.cl (`MicrosRed.java`).
- **Las rutas daban casi puro Metro.** El motor guardaba solo la más rápida por cantidad de transbordos. → `Motor.formas`: repite la búsqueda sin Metro, sin micro, caminando menos y sin la primera línea.
- **Un viaje corto no mostraba micros.** Caminar ganaba y borraba todo lo demás. → Se muestran igual, con el aviso.
- **Sin el PC, el celu abría vacío.** → `js/memoria.js`.
- **La 0.9.12 no nota que hay una 0.9.12.1:** la app comparaba solo tres números. → Compara todos. Quien tenga la 0.9.12 la recibe al abrir Aló! por segunda vez.

### 0.9.12 · 24 dic 2026 · Claude (tercera vuelta, reportado por Vicente)
- **«No vi las micros» en el mapa.** Los datos andaban (el servidor encontró 16 a la primera), pero solo se dibujaban al abrir un paradero, y nada lo decía. Ahora salen solas, y si no se puede la
  ficha dice por qué. Además, con el servidor desactualizado no volvía a intentar nunca (`js/mapa/vivo.js ▸ dormida`).
- **El mapa solo avisaba con Aló! abierta.** En Android, al salir de la app se pausaba la página y su GPS. Ahora hay un servicio mientras dura el viaje (`ServicioViaje.java`). Y nunca habló en el
  celu: la página de una app de Android no tiene voz propia (`speechSynthesis` no existe ahí). Ahora son audios.
- **Al partir, la micro que te toca quedaba sin preguntar:** la vista de la ruta ya estaba haciendo la misma pregunta, y se perdía la orden de seguir con la pantalla apagada.
- **Parado en el paradero dejaba de decir cuánto falta:** creía que ya te habías subido.
- **El menú del celu repetía** lo que ya está en la barra de abajo.
- **Las banderas en Windows se veían como letras («CL»)** la primera vez: el dibujo se hacía antes de que llegara la letra de emojis, y quedaba así. Ahora se dibuja de nuevo al llegar.

### 0.9.11 · 23 dic 2026 · Claude
- **Mapa: los resultados se borraban solos.** La primera vez que abres el mapa, se guarda entero para usarlo sin internet; al terminar repintaba el inicio encima de lo que estuvieras
  buscando. Lo pilló una prueba que fallaba a veces (`prueba_ventanas.js`), mirando su captura. Ahora se repinta solo si el inicio es lo que se ve (`js/rutas.js ▸ refrescar`).

### 0.9.10 · 23 dic 2026 · Claude (segunda vuelta, reportado por Vicente)
- **El Estudio chirriaba al bajar semitonos y mataba el sonido.** Mover la perilla armaba varios circuitos de audio a la vez y se desconectaban entre ellos. Ahora se arma uno solo, una vez,
  y las perillas solo le cambian números (`js/estudio.js ▸ armar`, `js/tono.js`). `test/prueba_estudio.js` mueve la perilla rápido y mide que siga sonando.
- **Los videos demoraban o no partían, y uno decía «no tenía archivo».** Casi todo PeerTube viene en pedacitos (HLS); se le daba al navegador el archivo entero (de 100 a 500 MB) y para
  entenderlo lo recorría completo: medido, más de 22 segundos sin partir. `js/flujo.js` lee la lista y pide solo lo que viene: 1,7 a 2 segundos, con los mismos videos. Además, Internet
  Archive tiene fichas sin video: se le pide solo lo que trae uno que se ve. **La prueba decía «todo bien»** porque su video de mentira era un archivo entero: ahora hay uno en pedacitos.
- **«No hay internet o GitHub no contesta»** al activar la música: se rendía al primer corte y botaba lo bajado. Ahora sigue donde iba, hasta cinco veces, y el motivo queda anotado.
- **Un sticker no se mandó.** No tengo la causa exacta (su registro no llegó). Tres intentos, se mira el formato de verdad y no el que dice el nombre, y si falla queda el botón y la anotación.
- **«Ordenar contactos» mostraba a los de muestra:** no se separaban de los de verdad (`js/unir.js ▸ personas`).
- **El zumbido no vibraba** con Aló! cerrada: el canal de avisos de Android se creó sin vibración, y Android no deja cambiarlo después. Hay canales nuevos.
- **iPhone: cerrar sesión a veces se quedaba pegado 20 segundos** (lo pilló una prueba que fallaba 1 de cada 3 veces, también en la 0.9.9). El PC cortaba la conexión antes de contestar.
  Además, un equipo que se estaba conectando justo cuando le cerraban la sesión podía quedar conectado (sin poder leer nada, porque su sesión ya no servía). `servidor/tunel.go ▸ entro, salio, olvidar`.
- **YouTube sin yt-dlp: probado, y no.** Hice un motor propio en Go. Alcanzó a buscar, pero al pedir un video YouTube contestó «confirma que no eres un bot». No se insiste contra ese
  bloqueo: el motor no quedó en el repo. Los videos de YouTube siguen en su reproductor oficial.

### 0.9.9 · 23 dic 2026 · Claude (el mapa, reportado por Vicente)
- **Salía un Ekono donde hay un Líder Express.** El mapa solo leía OpenStreetMap, donde nadie lo había cambiado (hay miles de datos de 2016). La base de Meta (Overture) también trae los
  Ekono, y con 98 % de «seguridad»: ninguna fuente sola sirve. `scripts/mapa/lugares.py` cruza tres y manda la lista de la misma cadena.
- **«Me devolvía todo para atrás».** «Volver» borraba el viaje entero, y en el celu el botón atrás cerraba el mapa. Ahora hay una pila de pantallas (`js/rutas.js ▸ entrar / atras`).
- **No se podía mover la cámara:** el giro estaba apagado a propósito, y cada señal del GPS la traía de vuelta. Apenas la tocas, deja de seguirte.
- **El GPS «por la izquierda»:** se mostraba el punto crudo. Ahora se pega a tu camino si estás cerca, y una señal mala no te mueve.
- **Lo pilló la prueba:** las micros se dibujaban corridas porque el CSS les ponía `position: relative` (MapLibre necesita `absolute`).

### 0.9.8 · 23 dic 2026 · Claude
- **La búsqueda de YouTube a veces decía «no encontré nada» y era mentira** (lo encontré al repetir la prueba con internet, ya publicada la 0.9.7). Cuando YouTube rechaza un
  pedido, yt-dlp devuelve una lista con un hueco (`[null]`): se leía como cero resultados, y se recordaba tres horas. Ahora se insiste hasta tres veces, si no se puede se
  dice, y «nada» no se recuerda. **YouTube frena a quien le pide muy seguido** (medido: después de unas decenas de búsquedas, rechazó 9 de 10): no se le insiste más, y la
  Disquera busca en SoundCloud y lo dice. SoundCloud también terminó frenando a la máquina de pruebas (contesta 202 vacío): es la dirección de un centro de datos.
  **Falta confirmar desde la casa de Vicente** cuánto aguantan los dos con uso normal. `ALO_REAL=1` se corre a lo más una vez por sesión. `servidor/bajador_test.go` lo imita.

### 0.9.7 · 23 dic 2026 · Claude
- **El panel de emojis a veces no se cerraba con un clic afuera** (también los menús): si en ese instante llegaba un mensaje, lo de abajo se redibujaba y el navegador no
  avisaba del clic. Con el mouse ahora se cierra al apretar. `prueba_ventanas.js` lo provoca a propósito.
- **«Revisar Aló!»** (`js/doctor.js`): si algo vuelve a fallar en silencio, se le agrega su revisión ahí.

### 0.9.6 · 23 dic 2026 · Claude
- **El Paseo mostraba botones que no estaban.** La prueba solo miraba el marco, y quedaba pintado el de la parada anterior. Ahora el marco se borra al cambiar, y la
  prueba exige que la cosa exista de verdad: así salieron dos paradas malas (el menú del orbe se cerraba solo con «Siguiente») y cuatro botones que faltaban.
- **Elegir otro chat rehacía su fila** (un clic justo ahí se podía perder): ahora solo cambia la marca.
- **YouTube a veces niega el primer pedido** (403) y acepta el siguiente: `servidor/bajador.go` reintenta hasta tres veces, y si no, lo dice en castellano.
- **Una prueba fallaba a veces** («el primer mensaje no llegó»). No era Aló!: «Nuevo chat» parte mostrando a todos, y la prueba tocaba al primero antes de que llegara lo
  buscado, así que le escribía a otra persona. Ahora toca a la que buscó, y `test/prueba_primero.js` comprueba que los primeros mensajes llegan con el equipo 6 veces más lento.
- **Falta confirmar en el PC de Vicente:** activar yt-dlp en Windows. Aquí se probó en Linux con internet de verdad (buscó en YouTube y bajó una canción).

### 0.9.5 · 23 dic 2026 · Claude (lo que reportó Vicente)
- **Archivaba en WhatsApp y en Aló! no.** WhatsApp manda dos órdenes al archivar («archivado» y «sin pin»); el puente leía la segunda como «sin etiqueta» y lo
  desarchivaba. `scripts/puentes-alo/waconnector/alo_etiqueta.go`, con prueba. Opciones ▸ WhatsApp ▸ «Ordenar como en el celu» repara lo de antes.
- **Instagram no mandaba stickers** («failed to fetch IGIDs»): el puente preguntaba el número del chat cada vez, aunque ya lo tenía. Ahora usa el guardado.
- **Los estados de Instagram no salían:** con la sesión web, la dirección que usábamos ya no existe (da 404 hasta sin cuenta). Con la sesión de la app sí; por eso
  se ofrece renovar. **Falta confirmarlo con la cuenta de Vicente:** aquí no hay cuenta de Instagram para probar la publicación de punta a punta.
- **No se podía apretar nada mientras cargaba:** la lista entera se dibujaba de nuevo con CADA mensaje, y el clic se perdía. Ahora es fila por fila
  (`js/app.js ▸ ponerFilas`) y el /sync se lee de a pedazos (`js/matrix.js ▸ procesar`). Medido en `test/prueba_carga.js`: 300 chats con el equipo 4 veces más
  lento parten en 2,6 s; la 0.9.4 no partía en 2 minutos.
- **El fin del Paseo caía en un panel vacío** en el celu: al irse el chat de práctica, la pantalla quedaba «adentro» de él.
- **«Pasar todo del PC al celu» se quedaba cargando** con el PC apagado: esperaba más de dos minutos. Ahora avisa en 7 segundos y prueba todas las direcciones.
- **Videollamada chica dentro de lo negro:** se giraba el cuadro entero en vez de la imagen. Además se recorta el marco negro que traen algunas cámaras.

### 0.9.4 · 23 dic 2026 · Claude
Lo encontré haciendo el vidrio: en el celu con tema claro, el filtro **«Todo»** elegido salía con letras blancas sobre blanco (venía de antes). Arreglado en
`css/alo.css ▸ el vidrio del logo`.

### 0.9.3 · 23 dic 2026 · Claude
| Reporte de Vicente | Causa | Arreglo |
|---|---|---|
| **«Las notificaciones no llegan minimizado: parpadea y suena nomás»** | Tres cosas: el aviso de adentro salía igual; la foto de Instagram (otra dirección) hacía esperar al aviso para siempre; y la ventanita salía **negra** (nació escondida y el motor la creía tapada) | `repartir()` en `js/app.js` (adentro o afuera, nunca los dos), tope de 0,7 s para la foto, y `Show()/Hide()` del motor en `escritorio/marco.go`. Prueba: `ALO_PRUEBA_DE=avisos` |
| «Que el mapa no sea tan lagueado» | Medido en su PC: con el fondo animado detrás había pausas de hasta 487 ms. Y mientras el mapa no estaba guardado, cada pedazo se pedía por internet | `Fondo.ceder("mapa")`, se guarda altiro, y los mapas de los chats ya no esperan cada cuadrito (`js/mapa.js`) |
| «Que escriba una dirección y salga correcto» | Conocía 257 mil números y buscaba letra por letra. Además confundía el 0728 con el 728 | Registro del INE + `js/mapa/direcciones.js`. Primer resultado a menos de 100 m: de 35,5 % a 99,5 % en direcciones que no conocía, y de 61,3 % a 96,9 % en las que sí (1.500 de cada una, `test/prueba_rutas.js` cuida los casos) |

**Lo encontré midiendo:** en la 0.9.2 el **mapa salía vacío en Windows** (`document.contains()` da falso si la ventana vive afuera) y no se podía arrastrar
(MapLibre oye el mouse en `document`). Ahora `test/prueba_ventanas.js` lo abre, lo arrastra y busca ahí. Escribir en una ventana de afuera tampoco contaba como
estar usando Aló! para el candado y las actualizaciones. Y minimizada, la app se creía un celular (`esMovil()`).

### 0.9.2 · 22 dic 2026 · Claude
| Reporte de Vicente | Causa | Arreglo |
|---|---|---|
| **«Las ventanas no son externas… debería moverse por todo el PC»** | Eran dibujos dentro de la app | `escritorio/ventanas.go` y `js/afuera.js`: cada una es una ventana de Windows |
| «Que esté súper optimizada» | Medido en su PC (Ryzen 5 3500U): el fondo animado gastaba dos tercios de un núcleo aunque estuviera en otro programa | Descansa cuando no tiene el teclado (`Fondo.mirar`), y «Bajar los gráficos» está a un clic |

**Los encontró la prueba en su Windows** (`escritorio/prueba.go`): la primera ventana quedaba en blanco hasta cambiarle el tamaño (nacía escondida y el motor la
creía tapada), y con vidrio Windows 11 dibujaba sus propios botones detrás de los nuestros.

### 0.9.1 · 22 dic 2026 · Claude
| Reporte de Vicente | Causa | Arreglo |
|---|---|---|
| **«No se subía en Instagram lo que subí desde Aló!»** | Solo WhatsApp se publicaba. En las demás quedaba guardado en Aló! y decía «publicado» igual | Cada puente aprendió a publicar (`alo/publicar`), y `js/publicar.js` solo dice ✓ con el número que devuelve la app. **Falta confirmarlo con su cuenta** |
| «Mi amigo tiene iPhone» | No había nada para iPhone | App de la pantalla de inicio + conexión directa (`servidor/tunel.go`, `js/tunel.js`) + avisos (`servidor/push.go`) |
| **«Me respondió unas historias y no me marcó la historia»** | El puente manda la foto como «vista previa de enlace» y Aló! no la leía | `js/compartido.js` la muestra; el puente dice qué es cada cosa y va a buscar la foto si no viene |
| «Cuando te etiquetan sale todo un link extenso» | El puente escribe el enlace dos veces, con sus parámetros | Se saca: queda la foto y «Te mencionó en su historia» |
| «El instalador, más profesional. Cuidandroga sale al final, nada que ver» | Los dos avisos iban juntos y se repetían al final | Futbolini es un botón, Cuidandroga una ventana en el camino, y al final solo «Abrir Aló!» |

| **(Encontrado en su PC, con su permiso)** El disco casi en 0 | Las fotos y videos de los chats pesaban **26 GB, y 24 eran el mismo archivo repetido**: en los grupos se manda el mismo video cientos de veces y cada mensaje guardaba su copia | `servidor/disco.go`: cada contenido se guarda una vez. Lo de antes se junta solo, sin borrar nada |
| (Igual) Con el disco lleno, el servidor botaba mensajes sin decir nada | Nadie miraba si se pudo escribir | Lo pendiente espera en memoria, se escribe apenas hay espacio, y Aló! te avisa |

**Los encontró la revisión:** tus estados de Aló! **nunca les llegaban a tus amigos** (se quedaban en tu equipo); un iPhone anterior a iOS 16.4 no podía ni
abrir la app; el instalador dejaba a Aló! corriendo como administrador; cerrar la sesión de un equipo no borraba su llave de conexión.

### 0.9.0 · 22 dic 2026 · Claude
| Reporte de Vicente | Causa | Arreglo |
|---|---|---|
| «El celu depende de que el PC esté prendido» | El servidor vivía solo en el PC | El mismo servidor (y los puentes) corre adentro del celu: `Motor.java`, `servidor/copia.go`, `servidor/enlace.go` |
| «Mi propio estado de Instagram sale como si fuera otra persona» | Instagram manda tus historias mezcladas con las de los demás | El puente las marca (`mia`) y van en «Mi estado», con cuántos la vieron |
| «El botón de llamar por Instagram me manda a iniciar sesión» | La ventana de llamada partía sin sesión | Entra con la que ya tiene el puente. Falta confirmarlo con una llamada de verdad |
| «Este mensaje no se puede ver, abre la app» | El puente avisa en inglés lo que no entiende | `js/avisos-red.js`: lo dice en chileno y rescata el enlace cuando viene |
| «Los videos se veían en negro» | WhatsApp manda la portada adentro del mensaje y el puente la botaba | Se guarda la portada; si no viene, Aló! saca un cuadro del mismo video |
| «En los grupos no se nota quién habla» | Solo un nombre chico y una barra | Tarjeta con el color, la letra y el nombre de cada persona |
| «Los avisos del celu son gigantes» | La misma ventana del PC | Barrita de una línea |

**Los encontró la revisión:** la clave de administración se leía cortada en Android; dos puentes bajándose juntos se pisaban en un celu lento; el mapa
salía vacío aunque la prueba decía «todo bien» (ahora la prueba mira que se dibuje).

### 0.8.1 · 22 dic 2026 · Claude
| Reporte de Vicente | Causa | Arreglo |
|---|---|---|
| **«En WhatsApp no puedo llamar ni hacer videollamadas»** | Desde hace un tiempo WhatsApp identifica a la gente con un código (LID: `@whatsapp_lid-…`) y no con su número. Aló! buscaba el número para mostrar 📞 y 🎥, no lo encontraba, y **con cuentas de verdad los botones no salían nunca**. La prueba no lo cazó porque usaba un contacto inventado con número | Los botones y el marcado usan el código. Y las llamadas pasaron **adentro del puente**: usan tu WhatsApp ya conectado, sin un segundo QR, y sirven para cualquier persona del servidor (`scripts/puentes-alo/llamadas/`). La prueba ahora usa contactos como los de verdad |
| **«Si mandas un GIF no se manda como sticker»** | A WhatsApp: el puente convierte los GIF con un programa (ffmpeg) que en Windows no está, así que fallaban. A Instagram: los stickers iban como foto. Los que se movían llegaban quietos | Aló! convierte solo, en tu equipo: WebP de 512 con movimiento para WhatsApp, GIF transparente para Instagram y Messenger (`js/stickers.js`, `test/prueba_igual.js`) |
| «La ubicación en Instagram se manda el link y eso» | Instagram no recibe mapas desde afuera | Va la foto del mapa, con la aguja y el nombre, y debajo el enlace. En Aló! se ve como un solo mapa |
| «Poder hablarle a las personas de los grupos, cliqueándolo» | No existía | Clic en su nombre, en el mensaje o en los participantes: abre el chat, y si no hay, lo crea |

**Los encontró la revisión:** «Crear sticker» con una foto llamaba a una función que no existía (nunca anduvo); el panel de stickers se redibujaba al
abrirlo y se perdía el primer toque; los GIF que te mandan se veían como un video detenido; la APK dejaba que Google respaldara tu sesión.

### 0.8.0 · 21 dic 2026 · Claude
| Reporte de Vicente | Causa | Arreglo |
|---|---|---|
| **«WhatsApp e Instagram no cargaron»** y **«otro programa está usando el puerto 29318»** | El otro programa era **el mismo Aló!**. Al apagar un puente para actualizarlo, su cuidador miraba un canal que ya se había borrado, no se enteraba, y 5 segundos después lo prendía de nuevo: dos WhatsApp peleando por el puerto y por tu sesión | Cada cuidador tiene su canal; el puerto se pide libre cada vez (nada de números fijos); al partir se cierra lo que quedó de antes (`servidor/huerfanos.go`). Prueba: `TestPuenteApagadoNoRevive` (fallaba con ese mismo mensaje) |
| **«De la nada me llegaron un par de mensajes, 1 hora después»** | Lo de arriba y otro más: al reiniciarse, el servidor **retrocedía** su contador de novedades. El equipo pedía «desde la 1050», el servidor iba en la 1040, y lo que llegaba entremedio no se mostraba hasta recargar | El contador parte desde la hora: nunca retrocede. Prueba: `servidor/reinicio_test.go` |
| «La idea es que se desconecte nunca» | Nadie miraba si una cuenta quedaba a medias, ni cuando el PC se suspendía | `servidor/vigia.go` revisa cada 30 s, reinicia lo que no vuelve y revisa al despertar el PC. El PC no se suspende solo si está enchufado (se apaga en Opciones). Una franja dice qué se está reconectando, y si la app cerró la sesión de verdad, un botón |
| «Se buguea la actualización y el apretarlo» | Había que tocar un aviso que se iba, y el servidor avisaba por un camino que nunca llegaba a los equipos conectados | `js/actualizar.js`: se pone sola en segundos, vuelve al mismo chat con lo que escribías; si estás en algo, botón verde grande. Se revisa cada 5 min (antes: 1 h el servidor y 6 h la ventana) |
| «La ubicación sale como link y coordenadas» | Aló! convertía la ubicación en texto, y la suya se mandaba como un enlace | Mapa de verdad al recibir y al mandar (`js/mapa.js`) |
| «Los estados no funcionan» | Al conectar, el celu manda los estados de las últimas 24 h y **el puente los botaba**. Y la app traía solo los últimos 30 | Parche `scripts/puentes-alo/waconnector/` y `estadosDelDia` en `js/matrix.js`. **Falta verlo con un WhatsApp real** |
| «Quita eso de que lo tiene que hacer el dueño» | Al entrar desde el celu, el servidor no sabía que eras tú | Quien entra desde el PC del servidor queda como dueño también en su celu |

**Los encontró la revisión:** 48 fallas conocidas en el servidor y 39 en Aló!.exe por usar un Go sin parches (ver `SEGURIDAD.md`); cerrar un
equipo a distancia no cortaba su conexión abierta; el aviso «el mapa no cargó» tapaba el mapa y no dejaba arrastrarlo; según el orden en
que llegaban los chats, los estados de una persona salían en dos fichas (la prueba fallaba *a veces*: una falla intermitente es un error que
todavía no entiendes); y en el celu, un aviso podía caer encima del patrón mientras lo dibujabas.

### 0.7.7 · 21 dic 2026 · Claude
| Reporte de Vicente | Causa | Arreglo |
|---|---|---|
| **«En el PC no responde el servidor»** | Desde la 0.7.1 Aló!.exe se actualiza solo y corre desde `%LOCALAPPDATA%\Alo\bin`, pero buscaba `AloServidor.exe` al lado suyo: creía que el PC no tenía servidor. Desde la 0.7.4 nadie más lo prendía, así que al reiniciar el PC quedaba apagado para siempre. Reproducido en Wine con el programa publicado | Lo busca donde lo dejó el instalador (registro de Windows, Archivos de programa, `bin`), y si no está lo baja. Prueba: `escritorio/servidor_test.go` |
| «Se me olvidó la contraseña» | La única salida era un `.cmd` escondido en el menú Inicio | En el PC del servidor se entra con un clic y se puede poner una nueva sin la vieja |
| «En el celu me dice que tengo que poner un servidor» | Había que escribir la IP del PC a mano; y Windows marca casi todos los WiFi como «red pública», que el instalador no abría: aunque la escribieras, no llegaba | La APK busca sola en el WiFi, el PC pregunta si lo dejas entrar, y el permiso del Firewall se da con un clic (cualquier red, solo equipos del mismo WiFi) |
| (encontrado al revisar) El servidor contestaba recién después de leer todos los chats, y Aló! prendía otro encima | El puerto se abría al final | Se abre primero y contesta «encendiendo» con el avance; lee en paralelo |
| (encontrado al revisar) Después de cada actualización quedaban en memoria el servidor viejo y el nuevo, con todos los chats cada uno | El viejo esperaba al nuevo para siempre | Se va apenas el nuevo contesta |
| (encontrado al revisar) Si se cortaba la luz guardando la configuración, se perdía (dueño, puentes encendidos) | Se escribía encima | Se escribe aparte y se cambia de una vez |

### 0.7.6 · 21 dic 2026 · Claude (revisión pedida por Vicente; los encontró la revisión, no un reporte)
| Qué pasaba | Causa | Arreglo |
|---|---|---|
| **Cerrar la ventana de llamada con la X no colgaba: la llamada seguía y el micrófono quedaba abierto** | La ventana no tenía `alCerrar` | Cerrar cuelga y suelta micrófono y cámara, también si cierras mientras se prenden |
| Una llamada de WhatsApp que entraba mientras hablabas por Aló! tapaba la ventana de la que tenías | Hay una sola ventana de llamada | Avisa con un globito y tú eliges; por Aló! sale ocupado |
| Reenviar un correo mostraba el adjunto pero no lo mandaba | Al enviar solo iban los archivos elegidos a mano | Se traen del correo original y van |
| Un correo marcado como no leído en Gmail seguía leído en Aló! | El servidor partía de la marca guardada y solo sabía prenderla | Manda lo que dice la cuenta en cada revisión |
| Spam y Papelera vacías con cuentas de verdad; «Mover a Entrada» no movía nada | Solo se leían Entrada y Enviados | Se leen las cuatro, y mover/borrar pasa en la cuenta |
| «A todos» salía de la primera cuenta, sin cita y sin los demás destinatarios | Faltaban la cuenta y los «Para» | Corregido |
| La estrella de la lista no se guardaba en la cuenta | Solo cambiaba la pantalla | Se guarda |
| Líneas en blanco dobles en los correos | `<br>` + salto con `pre-wrap` | Solo el salto |
| Imprimir un correo imprimía la app entera | `window.print()` de la página | Se imprime solo el correo |
| Reproductor: de una canción a un video quedaba el título de la canción | La tarjeta no se repintaba si ya había `<video>` | La tarjeta se arma una vez y cambian los textos |
| Reproductor: sin espacio en el disco, agregar música se quedaba pegado para siempre | IndexedDB avisa con `abort`, no con `error` | Se escucha `abort` y avisa |
| Reproductor: tocar rápido dos canciones podía dejar sonando la primera | Dos lecturas del disco a la vez | Gana la última |
| Reproductor: borrar la que suena y apretar play tocaba la borrada | Seguía cargada | Se suelta |
| Reproductor: M4A y FLAC sin nombre; MP3 con etiqueta vieja (ID3v1) tampoco | Solo leía los primeros 256 KB de los MP3 | `Musica.leerEtiquetas` (con carátula) |
| «Tu año en Aló!» iba a contar siempre 30 segundos por canción | Se anotaba al llegar al segundo 30 y no se actualizaba | Se anotan los segundos de verdad |
| Las canciones de muestra traían reproducciones inventadas (4, 2, 1) | Venían escritas | Parten en 0 |
| Celu: hoyo negro entre las pestañas y la carátula del reproductor | La grilla repartía el alto entre las dos filas | Corregido |
| La cabecera del chat se estiraba con los botones de llamar | Cuatro botones en columna | En una fila |
| Ventanas nuevas con los botones de abajo fuera de la pantalla | La cascada no miraba el alto | No se salen |

### 0.7.5 · 15 dic 2026 · Claude
| Reporte de Vicente | Causa | Arreglo |
|---|---|---|
| No se puede llamar desde el celu | El WebView servía la app en `http://appassets.androidplatform.net`, que Android no considera seguro: sin micrófono | La app vive en `http://localhost/` (seguro para Chrome); la APK pide micrófono y cámara; los datos se mudan solos |
| Las llamadas tienen que salir de WhatsApp, Instagram, Telegram y Aló! | Solo había voz de WhatsApp | Video de WhatsApp, Telegram (voz y video), Aló!↔Aló! e Instagram (ventana de instagram.com dentro de Aló!) |
| Las historias de Instagram no aparecen en Estados | El puente no las pide (Instagram no las manda por los mensajes directos) | Parche del puente (`alo/historias`) + Estados las muestra |
| El sticker de WhatsApp llega a Instagram como GIF | Instagram no deja subir stickers propios desde afuera (los «recortes» se crean en la app) | «Llevar a Instagram»: PNG transparente y, en el celu, se abre directo en Instagram para crear el recorte |
| (encontrado por la prueba) La ventana de Instagram no avisaba cuando te llaman | El script observaba `document.documentElement` antes de que existiera | Observa `document` |
| (encontrado por la prueba) El 2.º `AloServidor.exe` (el del instalador de Aló!) seguía siendo de consola | `scripts/escritorio.sh` lo armaba sin `-H=windowsgui` | Arreglado en 0.7.4; revisado de nuevo en esta versión |

### 0.7.4 · 15 dic 2026 · Claude
| Reporte de Vicente | Causa | Arreglo |
|---|---|---|
| El servidor «abre otra aplicación» aparte | En Windows 11 la consola del servidor se abre en Windows Terminal, que no se deja esconder | El servidor es una app **sin consola** (`-H=windowsgui`); los comandos sueltos se pegan a la consola desde donde se corren. Sin acceso «Servidor de Aló!» en el menú Inicio |
| Instagram sale como «Otra app» y con «Comunidades» | La red se sacaba solo del nombre del protocolo del puente; el filtro de Comunidades miraba todas las redes | La red sale también del bot del puente (`@instagrambot`…); Comunidades solo donde hay comunidades |
| Algunos chats sin mensajes / no se sabe cuánto falta | Los puentes mandan el historial de a poco | Progreso real («8 de 30 chats»), panel con «Ver mis chats mientras tanto», chats que dicen «Cargando mensajes…»; WhatsApp trae 100 mensajes por chat |
| Borrar en Instagram un mensaje mandado desde Aló! no lo borra en Aló! | No se pudo reproducir: el camino (anular envío en el celu → borrado en Aló!) funciona con el puente de prueba | Prueba nueva en `prueba_puentes.js`; si vuelve a pasar, `errores.jsonl` trae lo que dijo el puente |
| El sticker de WhatsApp llega a Instagram como GIF | Instagram no tiene stickers propios de cada persona: su equivalente es el GIF | Pestaña **Instagram** en el panel de stickers: tus paquetes de Instagram salen como sticker de Instagram de verdad |
| «Ver comunidad» apretado | Todo en una línea | Tarjeta de dos líneas con flecha |
| Las llamadas tenían que ser dentro de Aló! | — | `alo-llamadas` (meowcaller): voz 1 a 1, entrantes y salientes, con la ventana de Aló! |

### 0.7.3 · 13 dic 2026 · Claude
| Reporte de Vicente | Causa | Arreglo |
|---|---|---|
| La barra verde «Cargando tus chats»: el brillo blanco aparece de la nada y la barra vuelve después de cargar | El brillo era un segundo bloque blanco que corría por su cuenta; la barra miraba 20 s hacia atrás y se volvía a prender con cualquier tandita suelta; y el temporizador que la escondía se cancelaba solo (quedaba invisible pero ocupando espacio) | Un solo bloque verde con su brillo pegado, corre con `transform` (no recalcula la página); aparece solo con 4 s seguidos de carga, se va 4 s después de la última tanda con fundido. Revisado con capturas |
| «Failed to fetch / sin conexión con el servidor» al abrir Aló! | Aló!.exe abría la ventana antes de encender el servidor | El servidor parte primero; la app dice «Encendiendo el servidor de este PC…» y reintenta rápido en vez de mostrar el error |
| Volvieron a salir ventanas CMD del servidor | 1) el acceso de «Inicio de Windows» abría `AloServidor.exe` con consola; 2) cuando el servidor se actualizaba solo, el nuevo se abría con consola propia | El servidor esconde su consola si es solo suya; el nuevo hereda «sin ventana»; el inicio con Windows ahora abre Aló! en la bandeja (que enciende el servidor escondido) y Aló! cambia solo el acceso viejo |
| Comunidades no aparecen (están archivadas) y «Archivados» dice que no hay chats | La vista Comunidades usaba el mismo filtro que la lista (lo archivado no pasaba) | Comunidades es su propia vista: muestra todas las comunidades y sus grupos aunque estén archivados |
| Instagram: «mandó el mismo código de antes» | El campo del código se autocompletaba con el anterior | Sin autocompletar; si mandas un código que ya falló, Aló! avisa en vez de mandarlo |
| Archivar desde Aló! no llega al celu | El puente (bridgev2) no recibe los datos de sala del usuario por el appservice | Servidor reenvía `m.tag`, `com.beeper.mute` y `m.marked_unread` a los puentes; mautrix-go y mautrix-whatsapp parchados al armarlos (`scripts/parchar_puentes.py`). Probado con el puente de prueba (`test/prueba_puentes.js`); con WhatsApp real falta que Vicente lo confirme |
| Al reabrir, los chats solo tienen lo último | La app no pedía historia vieja al servidor | «Ver mensajes anteriores» la trae del servidor (`Matrix.anteriores`) |
