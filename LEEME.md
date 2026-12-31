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

## Descargas (0.9)

| | Qué es | Dónde |
|---|---|---|
| **Windows** | Instalador de la época: **Aló!** (ventana propia con WebView2) y, si lo eliges, el **Servidor de Aló!** | https://nekrooslkkk.github.io/alo/descargas/Alo-Instalador.exe |
| **Android** | **Aló!** para el celu (APK; Android 7 o más nuevo) | https://nekrooslkkk.github.io/alo/descargas/Alo.apk |
| **iPhone** | **Aló!** como app en la pantalla de inicio (iOS 16.4 o más nuevo), conectada directo a tu PC | En el PC: orbe ▸ *Conectar mi celu* ▸ *iPhone* |

La versión y la huella (sha256) de cada archivo están en `descargas/version.json` (la «ficha»).
**Desde la 0.6 todo se actualiza solo** (ver abajo): esta es la última vez que hay que instalar a mano.
Windows puede avisar «Windows protegió su PC» (el instalador no está firmado con un certificado pagado): *Más
información ▸ Ejecutar de todas formas*. Android pide permitir «instalar apps de origen desconocido».

## Lo nuevo de la 0.9.14.2: el mapa sabe qué día es

- **Viernes, sábado, domingo y feriados, cada uno con su horario oficial.** Hasta ahora el mapa creía que todos los días eran de lunes a jueves: un domingo a las 6:15 te mandaba a un Metro
  cerrado. De lunes a jueves salen unas 62 mil micros al día; el domingo, 37 mil.
- **Los feriados de Chile, calculados con sus leyes** (también los que se corren al lunes), para cualquier año. El mapa te avisa «Hoy es feriado: Año Nuevo», y en los irrenunciables te dice que
  casi todo el comercio cierra.
- **El Metro abre a su hora:** 6:00 en la semana, 6:30 el sábado, 7:30 domingos y feriados. Si llegas antes, la ruta cuenta la espera, o te manda en micro si conviene.
- **Los pasajes estaban congelados hasta el 31 de diciembre de 2026.** Pasada esa fecha salen con «≈» y el enlace a red.cl, hasta que haya un precio oficial nuevo.
- **«Tu año en Aló!» en enero cuenta el año que terminó.** El 1 de enero iba a amanecer vacío. Si hay música o chats en los dos años, eliges cuál ver.

## Lo nuevo de la 0.9.14.1: tus apps vuelven al tiro, y sus sesiones con llave

- **El PC despierta, o cambias de WiFi, y tus apps se reconectan al tiro.** Antes, WhatsApp demoraba hasta 3 minutos en darse cuenta de que su conexión estaba muerta, y
  después de horas sin internet podía pasar más de 5 minutos sin probar. Ahora Aló! les avisa apenas vuelve la señal. En el celu también: del WiFi a los datos, sin esperar.
- **Las sesiones de tus apps también quedan cifradas.** Quien copiara esa carpeta podía entrar a tu WhatsApp o a tu Instagram: ya no. Lo que tenías conectado sigue conectado.
- **Publicar «Mi estado» con una foto de verdad.** Los puentes cortaban en 64 KB lo que les llegaba, y casi cualquier foto pesa más. Lo mismo con tu foto de perfil de WhatsApp.
- **«Traer todo a este celu» le pide 4 veces menos al disco del PC,** y lo de otras personas nunca llega a tocar la copia.
- **Un puente que demora más de 2 minutos en partir ya no queda «encendiendo» para siempre.** Pasaba en un PC muy ocupado.
- **Los chats sin nombre llevan el de su gente,** no «Ana, WhatsApp bridge bot».

## Lo nuevo de la 0.9.14: lo que guarda Aló!, con llave

- **Tus mensajes, fotos, videos y archivos quedan cifrados en el disco,** y también tus cuentas de correo con sus contraseñas. Si alguien copia la carpeta de Aló!
  o saca el disco, no puede leer nada. La llave la cuida tu cuenta de Windows.
- **Y comprimidos:** el registro de mensajes pesa mucho menos. Abrir demora lo mismo que antes, y en un disco lento, menos.
- **Lo que ya tenías se cifra solo,** de a poco, cuando tus chats ya están conectados. Puedes seguir usando Aló! y apagar el PC: sigue donde quedó.
  Nada se borra hasta comprobar que la copia cifrada es igual.
- **Tu código de rescate,** en Privacidad: anótalo fuera del PC. Sirve si reinstalas Windows. Sin tu cuenta de Windows y sin ese código, nadie puede abrir lo guardado.
- **Lo que no protege:** un programa malo que corra con tu usuario. Todo, con detalle, en [SEGURIDAD.md](SEGURIDAD.md).

## Lo nuevo de la 0.9.13.1: tu WhatsApp desde Aló!, tus copias y el observatorio de micros

- **WhatsApp, en Opciones** (y en Cuentas conectadas ▸ Ajustes): quién ve tu última vez, si estás en línea, tu foto y tu info; los checks azules; quién te mete a grupos; silenciar a desconocidos;
  mensajes temporales; bloqueados; tu nombre, tu info y tu foto. **Cambia en tu WhatsApp de verdad:** se lo pide a WhatsApp, como hace WhatsApp Web. Una luz verde dice que quedó.
  Lo que WhatsApp solo deja tocar en el teléfono (la copia de seguridad, el número, los dos pasos) está explicado ahí mismo, con lo que hay que hacer antes de desinstalarlo.
- **Tu copia de Instagram, en tres pasos:** la pides en la página oficial, Aló! está atento a tu correo, y abres aquí el archivo que te mandan: todos tus mensajes, fotos y audios, con buscador.
  Se lee en tu equipo, sin subirlo a ninguna parte, y abre igual aunque pese varios GB. También abre los chats exportados de WhatsApp.
- **Observatorio de micros,** voluntario: mientras miras el mapa, anota lo raro. Las que se quedan paradas, las que vienen pegadas, las que desaparecen, las que corren y las que se salen de su
  recorrido; y a qué velocidad anda cada recorrido, hora por hora. Se guarda como tabla para Excel, se junta en tu servidor sin decir de quién es, y se puede mandar por cualquier chat.

## Lo nuevo de la 0.9.13: rutas con opinión, la voz en el PC y Privacidad

- **Aló! te dice lo que piensa de cada ruta, y tú eliges.** Nada se esconde: si no tiene sentido, va en **rojo** («Ruta incoherente, pero tú eliges…»); si da para pensarlo, en naranjo.
- **«¿Por qué?»** lo explica con cuadras, metros y minutos: por qué conviene, o por qué no.
- **«Compara con la 225»:** una tabla corta de las dos (demora, cuánto caminas, esperas, transbordos, plata) y una frase que lo resume. Si sacaste micros, compara con la mejor que había.
- **La voz del mapa en el PC.** Un PC no tiene GPS: la voz decía una frase y se quedaba callada. Ahora el botón grande es **«Ver y escuchar el viaje»**: el mapa anda solo y la voz dice todo el camino.
  En el celu está como «Ensayar».
- **Privacidad,** en el menú de Aló!: el candado (patrón, **contraseña,** PIN o melodía), la contraseña de tu cuenta y tus equipos. Es opcional.
- **Cada cuánto te lo pide:** desde cada vez que abres Aló! hasta cada 30 días, o por horas de uso juntas.
- **«Metro Vicente Valdés» se encuentra bien desde la primera búsqueda,** aunque el mapa recién esté abriendo.

## Lo nuevo de la 0.9.12.4: que nada te deje afuera de tu propia app

- **Al llevar todo del PC al celu, tus chats siempre se ven.** Lo que falta por conectar es una fila arriba de la lista, no una ventana que tapa todo cada vez que abres.
- **Ninguna ventana se puede quedar pegada.** Aunque falle por dentro, la ✕ funciona, y te dice que tuvo un problema.
- **Cómo va cada app, sin palabras:** su ícono parte apagado y se llena de su color con lo que lleva de verdad. Lleno, conectó. Rojo, falló (tócalo y te dice). El numerito son los mensajes que van llegando.
- **Los chats se ven al tiro,** aunque Aló! recién esté partiendo en ese equipo. Quedan guardados cifrados.
- **Primero se conectan tus chats:** Aló! ya no se pone a actualizar cuando recién abres el PC, y enciende las apps de a una, partiendo por WhatsApp. Las que no usas no se encienden.
- **El celu ya no se llena:** al copiar todo, trae las fotos nuevas y livianas; las demás llegan cuando las miras.
- **Si una app no alcanzó a copiarse, se trae sola** apenas el PC conteste, con lo que haya llegado entremedio y sin repetir chats.
- **«Volver a usar mi PC»,** en Opciones ▸ Aló! sin el PC, por si te arrepientes.

## Lo nuevo de la 0.9.12.3: la micro que pasa por delante, se ve

- **Se ven todas las que pasan cerca.** Antes se le preguntaba a ocho paraderos por las que *vienen*, y la que iba pasando frente a ti no salía. Ahora cada línea que pasa por tu
  calle queda vigilada desde un poco más adelante y desde un poco antes. Medido con 12 micros que pasaron de verdad: antes 4 se vieron pasar en su lugar; ahora, las 12.
  Son grabaciones de noche: de día, con taco, puede errar más.
- **Se dibujan donde van ahora.** El GPS de las micros sale cada 30 segundos y llega atrasado: salían unos 200 metros atrás. Ahora Aló! calcula por dónde van.
- **En cualquier pantalla:** también con una ruta puesta o en camino. Las de tu viaje se ven más grandes.
- **El mapa abre donde estás tú,** no donde lo dejaste la última vez.
- **Toca «● 8 micros en vivo»** y sale la lista de las que tienes cerca: cuál es, para dónde va, a cuánto está, y si viene o se aleja. (Antes, tocar esa ficha las apagaba para siempre.)
- **Aprende contigo:** cuando vas arriba de una, el GPS de tu celu le enseña cuánto se atrasa el de las micros. Queda en tu equipo.
- **Si se corta la señal,** insiste de a poco, y apenas vuelve pregunta de nuevo por todas.
- **¿Pasó una y no salió?** En la misma lista hay un botón que copia lo que hace falta para saber por qué.

## Lo nuevo de la 0.9.12.2: la voz de Vicente, de mujer

- **Opciones ▸ La voz de Aló! ▸ Vicente:** el Paseo contado por su grabación, convertida en voz de mujer con IA. Es su manera de hablar y sus pausas, con otro timbre. De fábrica habla Ella, que es la que mejor se entiende.
- Al agregar varias canciones, la lista se guarda con cada una (antes, cada 20).
- Arriba de la micro, de noche también dice bien cuántos paraderos faltan para bajarte.

## Lo nuevo de la 0.9.12.1: para usarla en serio en la calle

- **Una voz de verdad.** Mujer, amable, de app de mapas. Y también está él: **Opciones ▸ La voz de Aló!** (tocas y la escuchas). Son voces inventadas, no son de nadie.
- **Tú eliges cómo ir.** Antes salía casi puro Metro. Ahora salen varias formas (solo micro, solo Metro, caminas menos, la más barata), prendes o apagas Micro, Metro y Tren, sacas una
  micro que no te gusta («Sin la 412») y pides **Más formas de ir**. También dice qué otras micros te sirven en el mismo paradero.
- **¿Dos cuadras en micro? Dale.** Los viajes cortos también muestran micros. Si a pie llegas antes, hay un aviso amarillo, piola. Tú mandas.
- **Las micros de tu viaje, a lo largo de todo el mapa,** apenas pides la ruta, sin acercarte. Y en el mapa de siempre se ven desde lejos.
- **En Android, las micros en vivo ya no necesitan tu PC:** el celu le pregunta directo a red.cl. Antes, en la calle y con el PC apagado, no salía ninguna.
- **Tus chats abren sin el PC.** Quedan guardados en el celu (cifrados): los 160 más nuevos con sus últimos 25 mensajes. Lo que escribas queda esperando y sale solo cuando vuelva.
- **Un aviso para no acordarse tarde:** con el PC a la mano, el celu ofrece traer Aló! completo, para no depender de él.

## Lo nuevo de la 0.9.12: la voz de Aló!, y arriba de la micro
- **Aló! tiene voz:** nació de una grabación de Vicente. Cuenta el Paseo entero y te guía en el mapa («en doscientos metros, dobla a la derecha»).
- **El mapa sigue aunque salgas de Aló!** (Android): queda un aviso con la próxima indicación, y te habla con otra app abierta o la pantalla apagada. El iPhone no deja que una app web
  siga usando el GPS: ahí tu PC mira tu micro y te avisa cuando viene y cuando te tienes que bajar.
- **Micros en vivo a la vista:** salen solas al mirar el mapa, sin abrir un paradero. Una ficha arriba dice cuántas hay, o por qué no se ven.
- **Arriba de la micro:** Aló! se da cuenta (o tócala y di «Voy en esta»), y sale en 3D, roja y blanca, con su velocidad, patente, recorrido y cuántos paraderos te faltan.
- **YouTube sin anuncios,** en el reproductor de Aló!, y se descarga. Lo busca tu PC con yt-dlp. Si YouTube no deja, se abre el suyo, y ahí sí puede haber anuncios. Ver o bajar videos fuera
  de su reproductor va contra las [reglas de YouTube](https://www.youtube.com/t/terms): es decisión de quien lo usa.
- **Todos los emojis que existen** (3.963, con tonos de piel), con buscador en español. Las banderas ahora se ven también en Windows.
- **Videollamada grupal de WhatsApp,** un cuadro por persona (en prueba, igual que la de voz).
- En el celu, el menú ya no repite Mapa, Música y Videos, que están abajo.

## Lo nuevo de la 0.9.11: llamadas grupales de WhatsApp (en prueba)
- **📞 en los grupos de WhatsApp:** eliges a quiénes les suena (hasta 31), y ves quién ya entró y a quién todavía le suena. También se contestan las que te hacen a ti.
- **Por ahora, solo con voz,** y está en prueba: nunca se ha usado con un grupo de verdad. Pruébala primero con dos o tres amigos.
- **Mapa:** la primera vez que lo abrías, lo que estabas buscando se podía borrar solo. Ya no.

## Lo nuevo de la 0.9.10: lo que reportó Vicente, segunda vuelta
- **Emoticonos en píxeles**, dibujados aquí, y animados como los de antes. El panel ahora trae cientos de emojis en pestañas, y **puedes reaccionar con cualquiera** (el «＋»).
- **Taller de stickers:** «✂️ Hacer un sticker» en el menú de una foto o en el panel. Recortas con el dedo, le sacas el fondo, le pones borde y texto, y se manda.
- **Mandar por varias apps:** en el chat de alguien que uniste hay una pestaña por app con sus mensajes, y «📣 Mandar por todas a la vez».
- **Si un mensaje no sale**, dice «No salió. Mándalo de nuevo», y es un botón. Los stickers se intentan hasta tres veces solos.
- **El zumbido hace vibrar el celu** aunque Aló! esté cerrada (necesita la app de Android nueva: se actualiza sola).
- **El Estudio cambia el tono en vivo,** sin chirridos y sin dejarte sin sonido.
- **Videos «Sin anuncios», con motor propio** (`js/flujo.js`): antes demoraban 20 segundos o no partían; ahora, 2. Saltan sin esperar, la calidad se acomoda a tu conexión, el que no se
  puede ver desaparece solo de la lista, y **se descargan** (en el PC, directo al disco).
- **Música:** el buscador se instala por la mitad y parte más rápido, si se corta la conexión sigue donde iba, y **desde el celu** se lo pide solo a tu PC.
- **Ordenar mis contactos** ya no muestra a la gente de muestra.

## Lo nuevo de la 0.9.9: el mapa, después de usarlo en la calle
- **Micros en vivo:** en cada paradero sale qué viene, en cuántos minutos, a cuántos metros y su patente, y **se ven moverse en el mapa**. También en el recorrido completo, en la
  ruta que elegiste («la 507 llega en 3 min; la de antes no la alcanzas») y mientras vas en camino. Son los datos de «¿Cuándo llega?» de red.cl, y avisa si un paradero está inhabilitado.
- **Lugares al día:** ya no salen Ekono, OK Market ni otras marcas que cerraron. Los Líder, Unimarc, Santa Isabel, Copec, BCI, Starbucks y más salen de la lista de cada cadena. Cada
  lugar dice **si está abierto ahora**, de dónde sale el dato y de qué año es. ¿Cambió? Lo corriges ahí mismo.
- **La cámara es tuya:** se gira y se inclina con dos dedos (o con el botón derecho), también andando. «Volver a mi camino» te sigue de nuevo, y la brújula deja el norte arriba.
- **Volver va de a un paso.** Mirar un paradero o una micro no borra tu viaje, y el botón atrás del celu tampoco cierra el mapa. Con la ✕, tu viaje queda a un toque.
- **El GPS no te cruza a la calle del lado:** si vas en tu camino, se te muestra en tu camino, mirando hacia donde sigues.

## Lo nuevo de la 0.9.8 y la 0.9.7: el doctor
- **Buscar en YouTube** ya no dice «no encontré nada» cuando en verdad YouTube rechazó el pedido (0.9.8). Si te frena por pedir
  muy seguido, la Disquera busca en SoundCloud y te avisa.
- **Revisar Aló!** (en el orbe): mira tu servidor, tus apps, los avisos, el micrófono, el disco, la fluidez y los errores anotados. Dice en castellano qué encontró, y al lado
  pone el botón que lo arregla. No manda nada a ninguna parte.
- Los menús y los emojis se cierran al tiro, aunque justo llegue un mensaje.

## Lo nuevo de la 0.9.6: videos, cualquier canción, y una persona = un chat
- **Videos** (en el panel y en el orbe): cinco al día según tus temas, de más de 10 minutos, y se acaba. Busca en YouTube **sin cuenta y sin clave**, o en
  «Sin anuncios» (PeerTube e Internet Archive). El reproductor retoma donde quedaste, repite un trozo, marca momentos y se achica a una esquina.
- **La Disquera** (en el Reproductor): busca cualquier canción, ponla con ▶ o bájala a tu biblioteca con ⬇. También sirve pegar un enlace de YouTube, SoundCloud o Bandcamp.
  Usa [yt-dlp](https://github.com/yt-dlp/yt-dlp), un programa libre que corre **en tu PC**: se activa una vez con un botón. YouTube no permite bajar en sus reglas, y la
  música tiene dueño: lo que bajes es para ti.
- **«♪ escuchando…»**: como en MSN, tus contactos de Aló! ven la canción que tienes puesta (se apaga en Opciones).
- **La misma persona en varias apps, en un solo chat:** los unes, y con «Se envía por» eliges por dónde le contestas. Orbe ▸ Ordenar mis contactos.
- **Invitar a alguien a Aló!** desde su chat: le llega un enlace, crea su cuenta, y su chat queda unido al de siempre.
- **El Paseo, completo:** 32 paradas, cada parte y cada botón, y varias se hacen de verdad.
- **«Tu año en Aló!»** es solo eso: el resumen de cada año.

## Lo nuevo de la 0.9.5: lo que fallaba, arreglado
- **Archivar archiva:** el chat se va de la lista y deja de avisar. Los que ya habías archivado en el celu vuelven solos a Archivados. También en Telegram.
- **Instagram:** los stickers salen aunque Instagram no conteste a la primera, sin botones que te manden a otra app. Si tu conexión es de las antiguas, Aló! te
  ofrece **Renovar** (un minuto, una vez): con eso se pueden subir estados. Si algo no se mandó, el motivo sale en castellano en ese mismo mensaje.
- **Reels, TikTok y YouTube se ven aquí**, aunque te los manden por WhatsApp, y el aviso dice «te mandó un reel».
- **Se puede usar mientras carga:** con cientos de chats llegando, lo que aprietas responde.
- **Mapa:** «Mejor» compara caminar, micro, auto y bici; la partida y el destino se cambian escribiendo, tocando el mapa o arrastrándolos; hasta tres paradas;
  las caminatas se ven con su tiempo; y farmacias, súper, bencina y más con un toque.
- **El celu, en un paso:** un solo QR en el PC baja la app y entra. Con el PC apagado, Aló! lo dice en segundos.
- **Videollamadas** que llenan la ventana. El Paseo, sin voz por ahora.

## Lo nuevo de la 0.9.4: el Paseo por Aló! y el vidrio del logo
- **Paseo por Aló!**, como el «Paseo por Windows XP»: escenas animadas **con voz**, y partes **de la mano** donde el foco se pone sobre el botón de verdad y tú
  lo aprietas (el orbe, abrir una conversación, contestar, mandar un zumbido, sacar una ventana de la app). Practicas con una conversación de mentira: nada le
  llega a nadie, y desaparece al terminar. A quien recién llega se le ofrece solo; después está en el orbe ▸ *Paseo por Aló!*. En el PC, el celu y el iPhone.
- **El vidrio del logo, en todo:** botones, fichas del menú, contadores, filtros, la conversación elegida, los orbes y los títulos, en oscuro y en claro.

## Lo nuevo de la 0.9.3: avisos afuera, y un mapa que encuentra tu casa
- **Los avisos salen afuera de verdad.** Con Aló! minimizada antes solo parpadeaba y sonaba: ahora aparece la ventanita abajo a la derecha, con quién te
  escribió y dónde contestarle. Y el chat que dejaste abierto ya no se marca leído si no lo estás mirando.
- **Direcciones:** el mapa conoce **1,5 millones** de la Región Metropolitana (antes 257 mil), y las entiende como uno las escribe: sin tildes, con faltas
  («vicuña makena»), «Av.», «N°», «depto 302», la comuna al final, un cruce, «farmacia», o un enlace de Google Maps. Siempre dice si es **exacta** o
  **aproximada**, y de cerca se ven los números de las casas. ¿No era justo ahí? Mueves la aguja y queda arreglada.
- **Mis lugares:** Casa, Trabajo y los que quieras, con su dibujo. Un toque y salen las rutas. Se quedan en tu equipo.
- **Sin lag:** 60 cuadros por segundo en un PC con video integrado. El fondo animado descansa mientras el mapa está abierto, y los mapas de los chats se
  mueven sin esperar.
- Al mandar una ubicación también puedes **escribir la dirección**.

## Lo nuevo de la 0.9.2: ventanas de verdad
- **En Windows, las ventanas de Aló! salen de la app:** un chat aparte, Opciones, el mapa, el reproductor… se mueven por todo el PC (y a la otra pantalla), se
  achican, se maximizan, se minimizan y tienen su botón en la barra de tareas. Recuerdan dónde las dejaste. En Windows 11, con **vidrio de verdad**: se ve
  borroso lo que hay detrás, como en Windows 7. Todas comparten el mismo motor, así que casi no pesan.
- **Más liviana:** si estás en otro programa, el fondo animado descansa y vuelve apenas la tocas. Y un botón en el orbe: **Bajar los gráficos**.

## Lo nuevo de la 0.9.1: el iPhone, estados de verdad e instalador nuevo
- **iPhone, sin pagar y sin App Store.** En el PC: orbe ▸ *Conectar mi celu* ▸ *iPhone*. Apuntas la cámara al código, y en Safari *Compartir ▸ Agregar a
  inicio*. Queda con su ícono, sin las barras de Safari, y se conecta **directo a tu PC desde cualquier lado** (WebRTC, cifrado, sin cuentas ni programas
  aparte). Los avisos llegan con la app cerrada. *Todavía no:* llamadas desde el iPhone. Y el PC tiene que estar prendido.
- **Subir estados, de verdad.** Antes decía «publicado» en todas y solo salía en WhatsApp. Ahora va a **Instagram, WhatsApp, Telegram y tus contactos de
  Aló!**, y cada una muestra ✓ solo cuando la app confirmó; si no, dice por qué y se puede *Reintentar*.
- **Te respondieron una historia:** se ve la historia, como en Instagram. **Te mencionaron:** sale la foto y la frase, sin el enlace larguísimo. También en
  los mensajes que ya te habían llegado. Los enlaces de WhatsApp traen su tarjeta.
- **Ocupa mucho menos disco:** en los grupos se manda el mismo video cientos de veces, y Aló! guardaba una copia por mensaje. Ahora guarda uno solo, y junta
  lo que ya se había repetido sin borrar nada. Si el disco se llena, avisa y no se pierde ningún mensaje.
- **Instalador nuevo:** típica (dos clics) o personalizada, nítido en cualquier pantalla. Al final solo abre Aló!.

## Lo nuevo de la 0.9: Aló! cabe en tu bolsillo
- **El celu ya no necesita el PC.** *Opciones ▸ Aló! sin el PC*: copia tus chats, archivos y correo, y desde ahí todo corre en el mismo celular
  (hace falta uno de 64 bits). Después conectas WhatsApp, Instagram y las demás ahí, una vez. El PC sigue igual, y los chats de Aló! se ven en los
  dos. Quien no tiene PC parte directo en el celu: escribe su nombre y listo.
- **Avisos que se contestan:** en Android, con el dibujo de cada app y «Responder» ahí mismo; en Windows, una ventanita de Aló! (no la de
  Windows) donde escribes sin abrir nada. En el celu, con Aló! abierto, el aviso es una barrita.
- **Se actualiza casi solo en el celu:** das una vez el permiso «instalar apps» y las próximas entran sin preguntar (Android 12 o más nuevo).
- **Mapa de Aló!** (Región Metropolitana completa): micro, Metro, trenes, auto, bici y a pie. Respeta sentidos, giros prohibidos, calles privadas y
  las que cambian según la hora; dice cuánto cuesta y te va guiando con voz. Y lo que otros no traen: **juntarse a la mitad**, **hasta dónde
  llego**, **paseo al azar**, **tus colectivos** y **calles cerradas por ti**. Se calcula en tu equipo: nadie sabe adónde vas.
  *No sabe* el taco de este minuto: usa los horarios oficiales de cada tipo de día, y las micros en vivo cuando hay internet.
- **Estudio del reproductor:** quita la voz de una canción, cambia el tono sin cambiar la velocidad (y al revés), repite un pedazo, ecualizador,
  mide el pulso y la tonalidad, letra que avanza sola, y te grabas cantando encima.
- **Tu año en Aló!**: lo que escuchaste y con quién hablaste, con luces y tu música de fondo. También por semana y por mes. Se manda como afiche.
- **Instagram:** tus historias van en «Mi estado», y las llamadas entran con la sesión que ya tienes. **Videos** con su portada. **Grupos** donde se
  nota quién habla. **Cargas** con barra de verdad y cuánto falta. **Logo nuevo** en 3D.

## Lo nuevo de la 0.8.1: llamar por WhatsApp, y que todo se vea igual
- **Llamadas y videollamadas de WhatsApp** con el WhatsApp que ya tienes conectado: 📞 y 🎥 arriba del chat. Nada que activar ni otro QR.
- **Stickers y GIF iguales en todas las apps:** mandas un GIF o un sticker y Aló! lo deja como lo quiere cada una, con movimiento y sin fondo.
  También puedes pegarlos con Ctrl+V, y guardar como sticker un GIF que te mandaron.
- **Ubicación en Instagram y Messenger:** llega la foto del mapa con el lugar marcado, y debajo el enlace.
- **Hablarle a alguien de un grupo:** un clic en su nombre.
- **Avisos con Aló! cerrado (APK):** tu celu queda conectado a tu servidor, **sin pasar por Google**. Por eso Android muestra una línea fija que
  dice «Aló! está atento». Se apaga en Opciones.

## Lo nuevo de la 0.8: no se cae y se cuida sola
- **WhatsApp e Instagram no se quedan pegados:** Aló! los revisa cada 30 segundos y los levanta solo. Si uno se está reconectando, lo ves
  arriba de tus chats; si la app te cerró la sesión de verdad (WhatsApp lo hace si no usas el celu en más de 14 días), sale un botón para volver.
- **Se actualiza al tiro y sola:** sin tocar nada. Si estás escribiendo, en una llamada o con música, espera; después vuelve al mismo chat con
  lo que tenías escrito. Si no puede, aparece el botón verde **Actualizar**. La APK (Android 12 o más nuevo) se cambia cuando sales de Aló!.
- **Candado:** patrón, PIN o **una melodía que inventas tú**. Es el mismo en el PC y el celu (*Opciones ▸ Seguridad*). Ahí también cambias tu
  contraseña y cierras a distancia un equipo que perdiste.
- **Ubicaciones con mapa** (© OpenStreetMap): las que te mandan se ven, y la tuya llega a WhatsApp y Telegram como ubicación de verdad.
- **Estados de WhatsApp:** los de las últimas 24 horas también al conectar.
- [`SEGURIDAD.md`](SEGURIDAD.md): qué protege y qué no. [`ANDROID-LIBRE.md`](ANDROID-LIBRE.md): qué hacer cuando Google restrinja las APK.

## Lo nuevo de la 0.7.7: entrar es fácil
- **En tu PC:** un clic en tu nombre y estás adentro, **sin contraseña**. Si quieres ponerte una nueva, no te pide la vieja.
- **En el celu:** Aló! encuentra tu PC solo en el WiFi. Sale un número, tu PC pregunta «¿lo dejas entrar?» con el mismo
  número, dices que sí y listo. Sin direcciones ni claves. Si el router le cambia la dirección al PC, el celu lo encuentra de nuevo.
- **El servidor parte siempre:** desde la 0.7.1, después de actualizarse solo, Aló! no encontraba el servidor y no lo prendía.
  Arreglado, y si el programa del servidor desaparece (un antivirus), Aló! lo baja de nuevo. Tus chats no se tocan.
- **Mientras se enciende** te dice cuánto lleva, en vez de «no responde».

## Lo nuevo de la 0.7.6
- **Reproductor (la base de Gemini, revisada):** cierras la ventana y la música **sigue**, con un reproductor chico al pie
  de tus chats. Carátulas de verdad, etiquetas de MP3, M4A y FLAC, soltar archivos encima, y se calla solo en las llamadas.
- **Correo como Windows Live Mail:** los correos se ven **con su diseño** (sin scripts y sin cargar imágenes de internet
  hasta que lo pidas), carpetas en el árbol, Spam y Papelera de verdad, y reenviar manda los adjuntos.
- **Ventana de llamada nueva** para WhatsApp, Telegram y Aló!: auroras del color de la red, medidores de voz de verdad y,
  con video, imagen completa con tu cámara movible. Cerrarla con la X **cuelga** (antes la llamada seguía con el micrófono abierto).
- **Personalizar cada chat** (menú ⋯ ▸ 🎨): siete fondos dibujados o tu foto, y el color de tus mensajes. Con servidor, te
  sigue a tus otros equipos.
- **Trayendo tus chats:** cuánto lleva cada app, cuánto falta (medido, no inventado) y quién acaba de llegar.

## Lo nuevo de la 0.7.5
- **Llamadas y videollamadas desde las 4 apps, dentro de Aló!** (el «harness»: no abres WhatsApp, Instagram ni Telegram):
  - **WhatsApp:** voz y **video** (H.264), entrantes y salientes.
  - **Telegram:** voz y video 1 a 1, con tu cuenta (se vincula con un QR, como Telegram Desktop).
  - **Aló! a Aló!:** voz y video directo entre dos cuentas de Aló! (WebRTC).
  - **Instagram:** el cliente de llamadas de instagram.com en una ventana de Aló! (Windows y celu): tocas 📞 y llama sola.
  - **Desde el celu:** la APK ya puede usar micrófono y cámara (ver «Llamadas» abajo).
- **Historias de Instagram en Estados**, junto a los estados de WhatsApp, sin reels ni publicidad. Verlas en Aló! **no**
  le avisa a nadie que las viste.
- **«Llevar a Instagram»**: convierte un sticker de WhatsApp (o cualquiera) en PNG transparente y, en el celu, lo abre
  directo en Instagram para crear el **recorte** (sticker tuyo para siempre).
- Al actualizar la APK, tus datos se mudan solos (la app ahora vive en `http://localhost/`, lo que deja usar el micrófono).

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

## Llamadas
| App | Cómo llama Aló! | Se activa |
|---|---|---|
| **WhatsApp** | Dentro del mismo puente, con tu sesión de WhatsApp (0.8.1). Motor: [meowcaller](https://github.com/purpshell/meowcaller) (MIT), las llamadas de WhatsApp Web en Go puro. Voz (MLow) y video (H.264) | nada: basta con tener WhatsApp conectado |
| **Telegram** | **alo-llamadas** con [gotd/td `telegram/calls`](https://github.com/gotd/td) (MIT): voz (Opus) y video (VP8) 1 a 1 | QR una vez en Telegram ▸ Dispositivos ▸ Vincular dispositivo de escritorio (y tu clave en dos pasos si tienes) |
| **Aló! a Aló!** | WebRTC directo entre los dos (las señales van por tu servidor) | nada |
| **Instagram** | El cliente de llamadas de instagram.com en una ventana de Aló! (Windows: WebView2; celu: una capa con la versión de computador). Aló! abre el chat y toca solo 📞 o 🎥 | entras una vez con tu cuenta de Instagram en esa ventana |

- Las de WhatsApp salen con **el WhatsApp de cada persona**. Las de Telegram, con la cuenta de quien las activó en el servidor.
- **En el celu:** la APK pide micrófono y cámara la primera vez. La voz va del celu a tu servidor y de ahí a WhatsApp o
  Telegram: el PC del servidor tiene que estar prendido.
- **Instagram** no tiene un protocolo de llamadas abierto (nadie lo ha implementado fuera de Meta), por eso Aló! usa su
  propia página. Si Instagram cambia sus botones, el «toca solo» puede fallar y tocas tú el 📞 (la llamada igual es
  dentro de Aló!). En Windows, después de usarla una vez, queda precargada y escondida: si te llaman, aparece y suena.
- **Telegram:** solo conexión directa por ahora (los «reflectores» de Telegram no están implementados en gotd): si
  alguno de los dos está detrás de una red muy cerrada, la llamada puede no conectar.

## Riesgos (léelo antes de usar Aló! con tus cuentas)
Aló! conecta tus cuentas de verdad usando **tecnología no oficial**. Funciona, pero tiene que quedar claro:
- **WhatsApp, Instagram, Messenger y Telegram no autorizan a Aló!.** Los puentes ([mautrix](https://github.com/mautrix),
  AGPL) y las llamadas (meowcaller, gotd) hablan con esas apps como si fueran WhatsApp Web, Instagram Web o Telegram
  Desktop. Meta y Telegram pueden **cerrar la sesión, pedir verificación o, en el peor caso, suspender la cuenta**. Es
  raro con uso normal, pero pasa. Usa Aló! con cuentas que aceptes arriesgar.
- **Instagram es la más delicada.** Aló! pide las historias como mucho cada 10 minutos y nunca más de 60 personas por
  vuelta, para no parecer un robot; aun así, Instagram puede pedirte confirmar que eres tú.
- **Tus mensajes pasan por tu PC** (el Servidor de Aló!), no por un servidor de Aló!: si tu PC está apagado, no llegan
  a Aló! (siguen llegando a tu celu normal). Quien maneje el servidor puede ver lo que pasa por él: **no instales el
  servidor de otra persona si no confías en ella**.
- **Las llamadas de Telegram salen con la cuenta de quien las activó** en el servidor.
- **La seguridad, puerta por puerta,** está en [`SEGURIDAD.md`](SEGURIDAD.md).
- **La APK de prueba está firmada con una llave pública** (`android/alo-pruebas.jks`): sirve para probar, no para
  repartirla masivamente. Antes de Google Play se cambia por una llave privada.
- **Aló! no es un producto terminado**: es un proyecto personal, sin garantías. Los errores se anotan solos en tu
  servidor (`errores.jsonl`) y nada sale a internet.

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

Se publica una versión (`bash scripts/empaquetar.sh todo` + push) y en unos 5 minutos todos se ponen al día:
- **El servidor** lee la ficha cada 5 minutos: baja la app web nueva y la sirve al tiro, actualiza los puentes y se baja
  a sí mismo a `%APPDATA%\Alo\servidor\bin` y se reinicia con esa versión. Si una huella no calza, se bota.
- **Aló! para Windows** y **la APK** bajan la app web nueva (con su huella) y la ponen solas cuando no
  estás en algo. Si cambia la cáscara misma (la ventana o la APK), también se cambia sola; en Android 11 o más viejo hay que decirle que sí a Android.
- La web (GitHub Pages o la que sirve el servidor) se recarga sola cuando hay versión nueva.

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
├── llamadas.js       llamadas y videollamadas: micrófono/parlante (AudioWorklet), Opus y video H.264/VP8 (WebCodecs), WebRTC Aló!↔Aló!
└── app.js            la app: login, barra con orbe y menú, chat, correo Hotmail, estados con fotos, perfiles, cuentas, opciones
alo-config.js         configuración de esta copia (vacía en Pages; el servidor, el .exe y la APK entregan la suya)
img/logo.svg          logo (0.7) generado por scripts/logo.py, con logo-chico.svg y alo-letras.svg; img/iconos/ en PNG
aviso.html            el globito de avisos de Aló! para Windows (abajo a la derecha, como el de MSN)
servidor/             Servidor de Aló! en Go: cuentas, chats y sync (lo básico de Matrix), sirve la app; un solo .exe
                      (correo.go: IMAP/SMTP · llamadas.go: enciende alo-llamadas · historias.go: fotos de las historias de IG)
llamadas/             alo-llamadas (Go puro): llamadas de WhatsApp (meowcaller) y de Telegram (telegram.go, gotd)
escritorio/           Aló! para Windows en Go + WebView2 (ventana propia, ícono, una sola instancia; instagram.go: llamadas de IG)
android/              Aló! para Android (WebView con la app adentro), sin Gradle: scripts/apk.sh (LlamadaInstagram.java: llamadas de IG)
scripts/puentes-alo/  lo que Aló! le agrega a los puentes de mautrix (la puerta alo/{que} y las historias de Instagram)
instalador/           el instalador NSIS de la época (avisos de Cuidandroga y Futbolini) y sus imágenes
scripts/empaquetar.sh arma todo: servidor, escritorio, instalador, apk (bash scripts/empaquetar.sh todo)
descargas/            lo que se baja desde la web (instalador, APK y version.json)
fonts/                Alo Sans = DejaVu Sans Condensed recortada (licencia libre Bitstream Vera)
manifest.webmanifest  instalable como app (PWA)
sw.js                 caché para abrir sin internet
test/                 pruebas con Playwright + servidor Matrix local
```

Orden de carga: `alo-config → util → qr → emoji → fondo-hilo → fondo → ventanas → redes → demo → matrix → puentes → musica → reproductor → medios → visor → llamadas → app` (todo con `defer`).
Estilo: identificadores en español, `"use strict"`, funciones cortas.

## Probar

```bash
node --check js/*.js sw.js                       # sintaxis
python3 -m http.server 8731 &                    # la app
node test/prueba_ui.js                           # la interfaz en iPhone, Android y PC (modo local); sale con error si algo falla
node test/prueba_entrada.js       # entrar sin contraseña en el PC y sin dirección en el celu
bash test/prueba_buscador.sh      # el buscador de la APK (Java), contra el servidor de verdad
node test/prueba_reproductor.js   # el reproductor con archivos de verdad (test/musica)
node test/prueba_musica.js                       # el cerebro del Reproductor (sin navegador)
bash scripts/empaquetar.sh servidor              # compila el servidor (Linux y Windows)
node test/prueba_servidor.js                     # 3 personas (PC, celu y APK simulada) chateando por el servidor de Aló!
bash scripts/puente-prueba.sh                    # arma el puente de PRUEBA (bridgev2 de verdad, red de mentira)
node test/prueba_puentes.js                      # «Conecta tus mensajerías» de punta a punta (+ el QR real de WhatsApp si está el puente)
node test/prueba_actualizar.js                   # el servidor se actualiza solo: app, puentes y él mismo (y bota huellas falsas)
bash test/prueba_actualizador_apk.sh             # el actualizador de la APK, en el PC (Java + org.json)
(cd test/correo-prueba && go build -o bin/correo-prueba .)   # correo de mentira (IMAP+SMTP) para prueba_servidor.js
(cd llamadas && go build -o bin/alo-llamadas .)              # las llamadas (Go 1.26), con modo prueba para prueba_puentes.js
cp llamadas/bin/alo-llamadas test/puente-prueba/bin/         # (prueba_puentes.js lo busca junto al puente de prueba)
node test/prueba_instagram.js                    # el «toca solo 📞» de Instagram contra una página falsa de Instagram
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
- **La voz de Aló!** (ella y él): **Qwen3-TTS** de Alibaba (Apache-2.0). Son voces inventadas, diseñadas describiéndolas. La de Vicente es su grabación, convertida con **Seed-VC** (GPL-3, solo como herramienta): `scripts/voz/LEEME.md`.
- **Direcciones:** © **Instituto Nacional de Estadísticas (INE)**, Marco Geoestadístico (dic. 2023), CC BY 4.0, distribuidas por AddressForAll y OpenAddresses; y © colaboradores de OpenStreetMap (ODbL).
- **Mapa:** datos © colaboradores de **OpenStreetMap** (ODbL); dibujo con **MapLibre GL** (BSD-3), **PMTiles** y estilos de **Protomaps** (BSD-3);
  recorridos y horarios de la **Red Metropolitana de Movilidad** (GTFS del DTPM); tarifas de red.cl (`mapa/precios.json` dice la fecha).
- **Letras del logo:** Caudex (SIL OFL). El teléfono es un dibujo propio en 3D hecho con Blender (`scripts/logo3d/`).
- **Noto Color Emoji** © Google, licencia SIL OFL 1.1, incluida en `fuentes/`.
- **Íconos de redes y logo:** dibujos propios en SVG que **imitan la idea** (cámara, globo, avión de papel)
  sin usar los logos oficiales de ninguna marca.
- Los contactos de muestra son **inventados**.
- **Programas:** Go (BSD), `golang.org/x/crypto` y `x/sys` (BSD), `github.com/jchv/go-webview2` (MIT) para la ventana de
  Windows, `go-winres` (0BSD) para el ícono; instalador hecho con **NSIS** (licencia zlib). El instalador trae el
  *Evergreen Bootstrapper* de **Microsoft Edge WebView2** (de Microsoft, redistribuible) por si a un PC le falta.
  La base de cada puente: **SQLite** (dominio público) con **SQLite3 Multiple Ciphers** de Ulrich Telle (MIT).
- La APK se arma con las build-tools oficiales de Android (aapt2, d8, apksigner). La llave de firma de **prueba**
  (`android/alo-pruebas.jks`) está en el repo a propósito: antes de repartir la app a mucha gente, llave privada nueva.
