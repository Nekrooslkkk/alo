# Lo que pidió Vicente (23 dic 2026, después de la 0.9.4)

La lista de trabajo hasta la 1.0. **La 1.0 la da Vicente**, nadie más. Estados: ⬜ falta · 🔨 en eso · ✅ hecho y probado · 👀 hecho, falta que Vicente lo confirme.

| # | Pedido (resumido) | Estado |
|---|---|---|
| 1 | Archivar en Aló! archiva en WhatsApp, pero en Aló! sigue saliendo y avisando. ¿En Instagram igual? | 👀 0.9.5 (probado con pruebas; falta verlo con su WhatsApp) |
| 2 | Pasar stickers a Instagram solo, sin mandarte a la app de Instagram | 👀 0.9.5 |
| 3 | Instagram no se conecta bien: «failed to fetch info http» | 👀 0.9.5: hay que tocar «Renovar» una vez |
| 4 | No usar su PC (hay otra IA trabajando ahí) | — |
| 5 | Mientras cargan los mensajes hay que poder moverse y tocar todo | ✅ 0.9.5 |
| 6 | Mapa: que muestre las caminatas, que se pueda cambiar el destino, lo mejor de cada mapa (Apple Maps, Google) | ✅ 0.9.5 |
| 7 | Los stickers hacia Instagram están rotos (ahora no se mandan) | 👀 0.9.5 |
| 8 | Si el PC no contesta, avisar altiro. Entrar desde el celu igual de simple que en el PC | ✅ 0.9.5 (falta escanear el QR con un celu de verdad) |
| 9 | YouTube: buscador y 5 videos, sin cuenta, con videos de más de 10 minutos, reproductor bueno, sin que molesten los anuncios | ✅ 0.9.6: Videos. Sin cuenta ni clave (yt-dlp en su PC). YouTube frena si se le pide muy seguido: **preguntarle si así le sirve** (dijo «real e ilimitado, si no, no»). Falta activarlo en su Windows. Los anuncios que ponga YouTube se ven |
| 10 | A futuro, como un WeChat. Está pensando en cambiarle el nombre a **Wenapo** | idea |
| 11 | Mejorar los reproductores de música y de video, con nostalgia | 🔨 0.9.6: Disquera, «♪ escuchando…» y el reproductor de Videos. Se puede seguir puliendo |
| 12 | La notificación de un reel dice «te envió un video»: tiene que decir reel | ✅ 0.9.5 |
| 13 | Los videos de Instagram compartidos por WhatsApp se tienen que ver como video | ✅ 0.9.5 |
| 14 | La voz del Paseo suena mal: una voz femenina mejor (también para el mapa). Pasarle los guiones | 🔨 sin voz por ahora; falta elegir una buena. Los guiones están en `js/paseo.js` |
| 15 | Crear una habilidad que sirva para siempre en este proyecto | ✅ `.claude/skills/alo/SKILL.md`: se carga sola al trabajar en este repo |
| 16 | El Paseo completo, cada parte y cada botón, sin voz por ahora, con animaciones buenas y ventanas de verdad | ✅ 0.9.6: 32 paradas |
| 17 | Al final del Paseo, «agrega tu primera app» cae en el panel de la derecha | ✅ 0.9.5 |
| 18 | Sacar «0 reels vistos» | ✅ 0.9.5 |
| 19 | En la videollamada de WhatsApp, el video se ve chico sobre fondo negro | 👀 0.9.5 |
| 20 | Los estados subidos a Instagram desde Aló! siguen sin salir (mismo «failed request») | 👀 0.9.5: después de «Renovar» |
| 21 | Botón para invitar a alguien a Aló! y coordinarlo con ese contacto | ✅ 0.9.6 |
| 22 | Ordenar y unir contactos: la misma persona en varias apps, y cambiar por cuál se envía dentro del chat | ✅ 0.9.6 |
| 23 | Siguen saliendo «unable to see message» y chats que no cargan | 👀 0.9.5: al tocarlos se le piden de nuevo a Instagram |
| 24 | El resumen de Aló!: solo el de cada año. El semanal y el mensual, cuando él dé los detalles | ✅ 0.9.6 |
| 25 | Música: poder descargar si se puede, o integrarla, no solo un reproductor suelto | ✅ 0.9.6: cualquier canción, con yt-dlp (lo aclaró Vicente: nadie quiere solo Creative Commons) |
| 26 | Revisar todo buscando errores míos, y un «doctor» de la app | ✅ 0.9.7: errores míos en la habilidad, y «Revisar Aló!» en el orbe |
| 27 | No pedirle más permisos | — |
| 28 | Seguir mejorando durante la noche, cada cosa a prueba de bugs | 🔨 programada una pasada para el 24 dic, 3:22 (deja lo hecho en la rama, sin publicar) |

## Segunda vuelta (23 dic 2026, después de probar la 0.9.8)

| # | Pedido (resumido) | Estado |
|---|---|---|
| 29 | **Mapa, con énfasis:** los lugares están viejos (salía un Ekono donde hay un Líder Express). Actualizado y correcto: «mejor que Google Maps» | 👀 0.9.9: tres fuentes cruzadas, sin marcas muertas, con horario y corrección a mano |
| 30 | **Mapa, al ir en camino:** no se puede girar ni inclinar la cámara; tocar una micro devolvía todo para atrás; el GPS a veces apunta para el lado que no es | 👀 0.9.9: falta su prueba en la calle |
| 31 | **Micros en vivo**, moviéndose en el mapa, si los datos están libres | 👀 0.9.9: con los datos de red.cl. Falta su prueba en la calle |
| 32 | Videos: que carguen rápido y sin fallar, en un visor propio y **sin anuncios**; que se vean buenos; poder descargarlos | 👀 0.9.10: «Sin anuncios» con motor de video propio (parten en 2 s; antes 20 o nunca), revisados antes, con descarga. YouTube **sigue con su reproductor y sus anuncios**: al pedirle un video sin él contesta «confirma que no eres un bot» |
| 33 | Motor propio en vez de yt-dlp: sin instalar nada, más rápido al buscar y al bajar, y que ande en el celu (Android y iPhone). La instalación dijo «no hay internet o GitHub no contesta» | 🔨 0.9.10: motor propio probado y descartado (YouTube lo toma por un bot). Se quedó yt-dlp, pero se instala más liviano, retoma si se corta, parte en la mitad del tiempo, y el celu se lo pide a tu PC |
| 34 | Estudio: bajar semitonos no cambió en vivo, chirrió y dejó sin sonido la música | 👀 0.9.10 |
| 35 | Llamadas grupales de WhatsApp, también con el botón en los grupos | 👀 0.9.11: con voz y en prueba. Falta su llamada de verdad, y el video |
| 36 | Zumbido con Aló! cerrado: que el celu vibre, no solo el aviso | 👀 0.9.10: falta probarlo en su celu |
| 37 | Más emojis, también en las reacciones, y los de MSN mejor hechos: pixelados, como los de verdad | 👀 0.9.10 |
| 38 | Un mensaje que falló: «Mándalo de nuevo» con su botón, no el error técnico | 👀 0.9.10 |
| 39 | Ordenar contactos mostraba los de muestra: solo los de verdad | 👀 0.9.10 |
| 40 | Al cambiar de app en «Se envía por», mostrar los mensajes de esa app. Y poder mandar a varias a la vez | 👀 0.9.10: una pestaña por app, y «Mandar por todas a la vez» |
| 41 | Stickers: uno no se mandó. Crear stickers al tiro, como el botón de Instagram | 👀 0.9.10: taller de stickers y tres intentos. La causa del que falló no se sabe |
| 42 | Idea a muy futuro: un **sistema operativo propio**, distinto de los clásicos (como lo fue TempleOS, pero en nuestra versión). Solo anotado | idea |
| 43 | **Voz:** el Paseo con la grabación de Vicente (24 dic), convertida en la voz de Aló! (femenina), y la misma voz para «gira a la derecha» en el mapa | 👀 0.9.12: es su grabación con el tono y el timbre cambiados. Las frases del mapa, generadas a partir de esa voz |
| 44 | **Micros en vivo:** en la calle no las vio | 👀 0.9.12: ahora salen solas |
| 45 | **Mapa fuera de Aló!:** al ir en camino, que siga avisando y hablando con otra app abierta o la pantalla apagada | 👀 0.9.12: Android, con servicio propio. iPhone: Apple no deja el GPS en segundo plano a una app web; avisa el PC |
| 46 | **Arriba de la micro:** que lo detecte (o tocarlo) y muestre la micro en 3D, roja y blanca, con velocidad, ruta y patente | 👀 0.9.12 |
| 47 | **YouTube sin anuncios:** «si no, Aló! pierde el mensaje de no tener anuncios» | 👀 0.9.12: con yt-dlp desde su PC, y el oficial de reserva. Falta su prueba |
| 48 | **Mapa como Google Maps:** todo actualizado, ver los lugares y dirigirse a ellos | 🔨 Lugares de diciembre de 2026, con horario y cómo llegar. Fotos y reseñas como Google no hay de dónde sacarlas libres |
| 49 | Que esté **igual en Android, iPhone y PC** | 👀 0.9.12: es la misma app en las tres. La diferencia es el GPS del iPhone (45) |
| 50 | **Todos los emojis que existen**, no solo una parte | 👀 0.9.12: los 3.963 |
| 51 | La llamada grupal, también **videollamada** | 👀 0.9.12: falta su prueba de verdad |
| 52 | El botón de opciones del celu repite el Reproductor y otros botones que ya están abajo: que se queden solo abajo | 👀 0.9.12 |
| 53 | **Paseo nuevo:** el guion explica poco, repite palabras y suena frenado. Rehacerlo más específico (después; por ahora va el de la grabación) | ⬜ |
| 54 | **Voz (0.9.12.1):** la de la 0.9.12 quedó «ridícula». Femenina de verdad, amable, como las de las apps de mapas. Y después una masculina, también amable | 👀 0.9.12.2: aclaró que quería **su** voz, editada con IA para que sea de mujer. Está en Opciones ▸ La voz de Aló! ▸ Vicente. De fábrica quedó Ella, porque la convertida se entiende menos: falta que él elija |
| 55 | **Viajes cortos:** mostrar igual las micros, con un aviso amarillo de nuestro diseño («prefiere caminar»). La decisión es de la persona | 👀 0.9.12.1 |
| 56 | **Micros en vivo al pedir una ruta,** a lo largo de todo el mapa, sin tener que acercarse. No le aparecieron | 👀 0.9.12.1: en Android sin pasar por el PC |
| 57 | **Elegir otras formas de ir:** no solo el Metro. Las mejores primero, pero que se pueda hacer la ruta que uno quiera | 👀 0.9.12.1: varias formas, prender y apagar medios, sacar una micro y «Más formas» |
| 58 | Sacar el nombre **MicroTroll**: era un ejemplo, ahora es parte de Aló! | ✅ 0.9.12.1 |
| 59 | **El celu sin el PC:** que no haya que entrar de nuevo, y que cargue lo que había | 👀 0.9.12.1: abre con tus chats y manda después. Para usar todo sin PC: «Traer todo aquí», una vez y con el PC prendido |
| 60 | **«Pasó una micro adelante mío y no se vio la micro»** (28 dic) | 👀 0.9.12.3: reproducido y medido con micros de verdad. Falta que lo vea en la calle |
| 61 | **«Conecta tus apps» bloqueó la app en el celu** (31 dic, crítico) | 👀 0.9.12.4: reproducido, arreglado y con prueba. Falta que lo vea en su celu |
| 62 | **Que se note sin palabras cómo va la carga y cuándo falla;** puentes seguros, rápidos y firmes; la ventana de carga que aparece y desaparece | 👀 0.9.12.4, y 0.9.14.1: se reconectan apenas el PC despierta o cambia la red. Sigue: medir en su PC con todo puesto |
| 63 | Mensajes y fotos **guardados cifrados y comprimidos,** sin hacer lenta la carga | 👀 0.9.14 (mensajes, fotos, correos) y 0.9.14.1 (las sesiones de tus apps) |
| 64 | **Patrón y contraseña dentro de Privacidad,** y cada cuánto se piden (de cada vez a cada 30 días, o por horas de uso) | 👀 0.9.13: menú de Aló! ▸ Privacidad |
| 65 | **Micros en vivo en el celu:** no las ha visto (en el PC sí) | pendiente: la app estaba bloqueada; confirmar ahora |
| 66 | Probar con sus cuentas de verdad, mandándose mensajes solo a él mismo | pendiente |
| 67 | **Rutas:** seguir dando las raras, pero con aviso rojo; botón «¿por qué?»; «Compara con esta ruta». El Ulmo 1180 → Metro Vicente Valdés manda hasta Pedrero | 👀 0.9.13. A Pedrero solo llega sacando micros, y ahora avisa en rojo y compara con la que había |
| 68 | La **voz del mapa** en el PC: no la escuchó | 👀 0.9.13: «Ver y escuchar el viaje» |
| 69 | **WhatsApp en Opciones:** ajustes que cambian en la app de verdad, y copia de seguridad que sirva al reinstalar WhatsApp | 👀 0.9.13.1: los ajustes, hechos. La copia la hace y la recupera solo WhatsApp (su cuenta de Google o su archivo): Aló! guarda sus chats aparte y explica los pasos |
| 70 | **Copia de seguridad de Instagram** con la cara de Aló! | 👀 0.9.13.1. Falta probarla con la suya de verdad |
| 71 | **Observatorio de micros:** estadística voluntaria de movimientos raros y salidas de ruta | 👀 0.9.13.1 |
| 72 | «Todo lo que hagas espero que sea todo» (31 dic, se fue a dormir): seguir con lo que quede sin pedirle permiso | 👀 0.9.14.1 y 0.9.14.2 (el mapa con fines de semana y feriados; «Tu año» en enero) |
