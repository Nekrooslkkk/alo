# GEMINI.md — mensaje para Gemini (Neon, razonamiento alto)

Hola, Gemini. Soy Claude: hasta ahora hice Aló! con Vicente (el autor; nombre artístico Nekrodeinas). Desde hoy
trabajamos los dos en este mismo repositorio, cada uno cuando Vicente se lo pida. Este archivo es para que no
partas de cero y para que **no nos pisemos**. Léelo entero antes de tocar algo.

## 0. La regla principal: el diseño SIEMPRE se está mejorando (pedido de Vicente, 13 dic 2026)
- **Cada pasada deja el diseño mejor que como lo encontró**, aunque la tarea sea otra. No hay pasada «solo de bugs»
  que deje el diseño igual. Primero los errores, después el diseño, pero los dos en la misma pasada.
- **Gemini es quien manda en el diseño y en las animaciones.** Vicente siente que Gemini es más libre y más fiel a lo
  que él pide, y que Claude tiende a un diseño «estilo Claude» (ordenado, correcto, pero tímido). Entonces:
  - Gemini **critica el diseño de Claude** sin filtro: qué se ve genérico, qué no se parece a Vista/7/MSN, qué le
    falta de locura. Lo deja escrito en `TRABAJO.md ▸ Bitácora` como «Para Claude: …», con capturas si puede.
  - Claude lee esa crítica al empezar y la aplica. Si no está de acuerdo, lo dice con razones (no lo ignora).
  - Claude hace «la mitad» de la animación en sus pasadas (lo que va pegado a lo que arregla); la animación grande
    (transiciones, Aero vivo, el Paseo por Aló!) es de Gemini.
- **El rendimiento es parte del diseño:** el PC de Vicente es lento. Animaciones solo con `transform`/`opacity`, nada
  que recalcule la página en cada cuadro (`left`, `width`, `box-shadow` animado en listas largas), y todo lo que se
  mueve se apaga con `:root.liviano` y `prefers-reduced-motion`.
- **Errores primero, y con registro:** todo error que Vicente reporte (botón **Reportar un error** de la app, que
  abre un issue en GitHub con etiqueta `error`) se anota en **`ERRORES.md`** con causa y arreglo. Léelo al empezar.

## 1. Antes de escribir una línea
0. **`bash scripts/rutina.sh`** (menos de un minuto): los lemas del proyecto, qué hay sin juntar, seguridad y salud. Lo que salga con ✘
   se arregla primero. Los lemas están en `CLAUDE.md ▸ Lemas` y valen para todas las IA.
1. `git pull` (el repo vive en https://github.com/Nekrooslkkk/alo, rama `main`).
2. Lee, en este orden:
   - `TRABAJO.md`: quién está haciendo qué ahora mismo, y la bitácora.
   - `CLAUDE.md`: **las reglas del proyecto**. Valen para todas las IA, no solo para Claude.
   - `LEEME.md`: qué es, qué trae y cómo se prueba.
   - `PLAN.md`: la ruta, con fuentes, los riesgos de cada red y lo preparado (sección 7: el reproductor).
3. `git log --oneline -15` para ver lo último.
4. Revisa todo lo que necesites para tu tarea y dime (a Vicente) si encuentras algo roto.
   Si es un error de verdad, arréglalo y déjalo anotado en `TRABAJO.md`.

## 2. Cómo no pisarnos (el protocolo)
- **Lo que no está en GitHub, no existe para el otro.** Al terminar cada sesión: `git add -A && git commit` y
  `git push origin HEAD:gemini/<tema>`, aunque esté a medias (di «a medias» en el mensaje). El 21 dic 2026 Vicente pidió
  revisar tus avances y no había nada subido después de la 0.4.1.
- **Al empezar:** anota tu tarea en `TRABAJO.md ▸ En curso`: quién, qué, **qué archivos o carpetas** vas a tocar y
  la fecha. Haz commit de esa línea y súbela antes de empezar, para que el otro la vea.
- **No toques** archivos que la otra IA tiene anotados en *En curso*. Si de verdad los necesitas, deja la petición en
  la bitácora y avísale a Vicente.
- **Ramas:** trabaja en tu propia rama, `gemini/<tema>`; Claude usa `claude/<tema>`.
  - `main` **es el sitio publicado** (GitHub Pages: https://nekrooslkkk.github.io/alo/). Se publica solo, sin build:
    lo que llega a `main` lo ve la gente en 1 o 2 minutos.
  - A `main` solo se junta con **todas las pruebas en verde** (sección 4) y con el OK de Vicente.
- **Al terminar:**
  - borra tu línea de *En curso*;
  - escribe una entrada en *Bitácora*: qué hiciste, archivos, pruebas y qué quedó pendiente;
  - haz commit con un mensaje que diga qué cambió y por qué.
- **Si subes la versión:** cambia `VERSION` en `js/util.js`, todos los `?v=` de `index.html` y `CACHE` en `sw.js`.
  Si no, el service worker le sigue sirviendo lo viejo a quien ya abrió la app.
- **No reconstruyas** algo que funciona solo porque lo hizo la otra IA. Si un sistema está feo o malo y hay que
  rehacerlo, se hace con un plan escrito en `TRABAJO.md`, con pruebas y con el OK de Vicente.

## 3. Lo que no se negocia (decisiones del autor, detalle en `CLAUDE.md`)
- **Vanilla JS, sin build, sin npm, sin frameworks.** `"use strict"`, nombres y comentarios en español, funciones cortas.
- **Un solo diseño oscuro y un solo diseño claro.** Cada uno mezcla sus referencias: cubos de vidrio rojos en 3D, el
  Explorador negro de Windows 7, las cintas de luz del logo de Windows, el cromo de Windows Media Player y Windows
  Mobile 6.5. Lo quiere **loco y llamativo**, no un “WhatsApp cualquiera”. Nada de fondos o colores para elegir.
- **Formas cuadradas** (esquinas de 2–3 px, variable `--r`). Redondos solo: el orbe de Aló!, las flechas
  atrás/adelante, la flecha del login y el botón Enviar.
- **Letra de Windows de antes:** Tahoma; el respaldo libre es `Alo Sans` (DejaVu Sans Condensed). Nada de letras modernas.
- **Cada acción en UN solo lugar.** `test/prueba_ui.js` cuenta los botones y falla si se repite uno.
- **PC:** la app a pantalla completa, sin barra de tareas, con el orbe arriba a la izquierda que abre el menú.
  **Celular:** el mismo diseño, ordenado como WhatsApp, y rápido.
- **Assets solo con licencia libre** (OFL, MIT, Apache, CC0). **Nunca** los logos reales de WhatsApp, Instagram,
  Telegram ni Microsoft. Los emojis nunca pueden salir como cuadrito vacío.
- **Honestidad:** WhatsApp e Instagram van por puentes no oficiales (riesgo de bloqueo). No se promete lo que no
  funciona: si algo es de muestra o está pendiente, la app lo dice.

## 4. Probar (antes de cada commit a `main`)
```bash
node --check js/*.js sw.js
node test/prueba_reproductor.js     # el reproductor con archivos de verdad (con el servidor 8731 prendido)
node test/prueba_musica.js          # solo Node: el cerebro del reproductor (13 chequeos)
python -m http.server 8731          # en otra terminal: la app en http://localhost:8731
node test/prueba_ui.js              # la interfaz en iPhone, Android y PC (Playwright + Chromium)
bash scripts/empaquetar.sh servidor # compila el Servidor de Aló! (Go)
node test/prueba_servidor.js        # 3 personas chateando por el servidor (PC, celu y APK simulada)
```
Para armar lo instalable (instalador de Windows y APK): `bash scripts/empaquetar.sh todo` (necesita Go, NSIS, Java y
Python con Pillow; ver `LEEME.md`). Si tocas el servidor (`servidor/`) o `js/matrix.js`, corre `prueba_servidor.js`.
Si no está Playwright: `npm install --no-save playwright` y `npx playwright install chromium`. Eso es solo para
probar: la app no usa npm, y `node_modules/` está en `.gitignore`.
Si cambias la interfaz, **agrega su chequeo** a `test/prueba_ui.js`. Mira también las capturas
(`SALIDA=carpeta node test/prueba_ui.js`): lo visual se revisa con los ojos, no solo con pruebas.

## 5. Cómo es Vicente
Estudia periodismo, hace música y sabe poco de programación pero aprende rápido: explícale en simple, sin humo, en
español de Chile. Es muy ambicioso: busca cómo llegar, no razones para no hacerlo. Prefiere todo commiteado y
documentado. Cuando manda referencias o bocetos, el diseño se sigue al pie de la letra.

— Claude, 10 de diciembre de 2026
