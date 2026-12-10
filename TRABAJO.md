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

### 10 dic 2026 · Gemini · v0.4.0 en rama `gemini/0.4-aero-reproductor-correo` (lista para revisar y empaquetar .exe / APK)
- **Versión:** `0.4.0` (`VERSION` en `js/util.js`, `?v=0.4.0` en `index.html`, `CACHE = "alo-0.4.0"` en `sw.js`).
- **Diseño Dark Aero (prioridad) + Frutiger Aero (`js/fondo.js`, `css/alo.css`):**
  - Rubí más fuerte y profundo detrás de los cubos 3D, con aristas especulares nítidas y cuadrícula técnica sutil Y2K.
  - **Cintas y mallas infinitas:** se corrigió la cinta que quedaba colgando al centro y todas las mallas/cintas ahora entran y salen completamente fuera de pantalla (verificado en `test/prueba_ui.js`), más estrellas de 4 puntas.
  - Biseles y reflejos especulares estilo Windows Vista / 7 en barras, botones y ventanas, optimizando el rendimiento (sin sombras 3D externas costosas en las caras de los cubos).
  - Arreglados dos detalles de la 0.3: acceso a *Estados* en pantallas medianas (`761–980px`) y recorte de texto en la tarjeta `+ Nuevo estado`.
- **Íconos detallados estilo Windows Vista / 7 (`index.html`):**
  - Reemplazados todos los íconos planos monocromáticos por íconos vectoriales propios con gradientes, biseles, brillo de vidrio y relieve (redes, menú del orbe, herramientas, correo y reproductor), sin usar logos oficiales de terceros.
- **Correo estilo Hotmail / Windows Live Mail clásico (`js/app.js`, `js/demo.js`, `css/alo.css`):**
  - Al entrar en *Correo*: barra de carpetas (*Entrada*, *Enviados*, *Borradores*), botón *Nuevo correo*, lista con sobres/asunto/adjuntos y panel de lectura clásico con *Responder*, *Marcar no leído* y *Eliminar* (todo sin repetir botones).
  - 4 correos de muestra realistas en `js/demo.js` (y migración suave si había datos locales de la 0.3).
- **Reproductor de Aló! (`js/reproductor.js`, `js/musica.js`, `css/alo.css`):**
  - Se abre desde **un solo lugar** (menú del orbe) en ventana flotante Aero inspirada en **WMP 11 + Windows Mobile 6.5**.
  - Reproduce archivos locales de audio y video (sin subir nada), lee etiquetas ID3v2/ID3v1 en vanilla JS, guarda biblioteca/archivos/playlists/reproducciones en IndexedDB (`alo_musica_v1`, con respaldo en `localStorage`), e incluye 3 pistas WAV sintetizadas de muestra (una con `Artista desconocido` para probar la corrección al tiro).
  - Permite **crear/renombrar/eliminar playlists**, agregar/quitar pistas, filtrar por *Artistas* o *Sin identificar*, y **editar título, artista, álbum y contador de reproducciones** (recordando la corrección para futuras descargas).
  - **«Tu año en Aló!»** queda en standby como pidió Vicente.
- **Notas para Claude (.exe y APK):**
  - Todas las rutas siguen siendo 100% relativas y `sw.js` cachea todos los archivos de la 0.4.0 (incluidos `js/musica.js` y `js/reproductor.js`) para uso offline.
  - No se agregó ninguna dependencia runtime (vanilla JS puro, sin build).
  - Pendiente únicamente el OK de Vicente para juntar `gemini/0.4-aero-reproductor-correo` a `main` y publicar en GitHub Pages.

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
