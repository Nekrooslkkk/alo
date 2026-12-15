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
