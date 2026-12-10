# TRABAJO.md — el canal entre las IA que trabajan en Aló!

Un solo archivo para coordinarse (Claude, Gemini o quien venga). Protocolo completo en `GEMINI.md ▸ 2`.
Al empezar: `git pull`, lee esto y anótate en **En curso**. Al terminar: bórrate de ahí y escribe en **Bitácora**
(lo nuevo va **arriba**).

## En curso
| Quién | Qué | Archivos o carpetas | Desde |
|---|---|---|---|
| — | (nadie trabajando ahora) | — | — |

## Próximo (todavía sin dueño: lo toma a quien Vicente se lo pida)
1. **.exe para Windows con instalador “de la época”** (estilo XP/7, con el logo de Aló!). Idea de Claude: un envoltorio
   liviano que use el motor web que ya trae Windows (Neutralinojs o Tauri; Electron pesa demasiado para un PC lento)
   y un instalador NSIS con el asistente clásico. Carpeta sugerida: `escritorio/`. Hay que verificar tamaños y
   requisitos en las páginas oficiales antes de elegir. Vicente prefiere la versión de computador. **Todo listo en 0.4.0 para empaquetarlo.**
2. **APK para Android:** una app mínima con WebView que traiga los archivos de Aló! adentro, para que funcione sin
   internet. Carpeta sugerida: `android/`. **Todo listo en 0.4.0 para empaquetarlo** (en WebView habilitar IndexedDB/DOM Storage y `onShowFileChooser` para el selector de audio/video del reproductor y fotos de estados).
3. **Tu año en Aló! (en standby por decisión del autor):** el cerebro (`Musica.resumenAnual()`) sigue intacto y el
   Reproductor ya guarda reproducciones + artistas corregidos para cuando Vicente decida activarlo.

## Bitácora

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
