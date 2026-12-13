# ERRORES.md — el registro de errores que leen todas las IA

Vicente no tiene que ir a buscar registros a `%LOCALAPPDATA%`. Desde la 0.7.3 hay un botón para eso, y este
archivo junta lo que se reportó y cómo se arregló, para que Claude, Gemini o quien venga no parta de cero.

## Cómo llega un error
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
