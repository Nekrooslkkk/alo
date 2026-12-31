#!/usr/bin/env bash
# ALÓ! · scripts/nombres.sh — ¿algún archivo usa un nombre que no existe? (0.9.12.4)
# Un «red» que en ese archivo no existía dejó una ventana vacía, sin poder cerrarse y tapando toda la app en el celu de Vicente. node --check no ve eso; esto sí. Lo corre scripts/rutina.sh.
# Usa ESLint, que queda guardado afuera del repo (~/.cache/alo-eslint). Sin internet la primera vez, avisa y sigue.
set -uo pipefail; cd "$(dirname "$0")/.." || exit 2; export ALO_ESLINT="${ALO_ESLINT:-$HOME/.cache/alo-eslint}"
if [ ! -d "$ALO_ESLINT/node_modules/eslint" ]; then mkdir -p "$ALO_ESLINT" && (cd "$ALO_ESLINT" && npm init -y >/dev/null 2>&1 && npm i --silent --no-audit --no-fund eslint@9 globals@15 >/dev/null 2>&1) || { echo "⚠ nombres: no se pudo bajar ESLint (¿internet?): no se revisó"; exit 0; }; fi
"$ALO_ESLINT/node_modules/.bin/eslint" --no-warn-ignored -c scripts/nombres.config.js js && echo "✔ nombres: ningún archivo usa algo que no existe" || { echo "✘ nombres: hay algo que no existe (arriba dice dónde)"; exit 1; }
