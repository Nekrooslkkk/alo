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
   requisitos en las páginas oficiales antes de elegir. Vicente prefiere la versión de computador.
2. **APK para Android:** una app mínima con WebView que traiga los archivos de Aló! adentro, para que funcione sin
   internet. Carpeta sugerida: `android/`.
3. **Reproductor de Aló! y Tu año en Aló!:** preparado en `PLAN.md ▸ 7` y `js/musica.js` (todavía no se carga en
   `index.html`).

## Bitácora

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
