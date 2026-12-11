#!/usr/bin/env bash
# ALÓ! · scripts/puente-prueba.sh — arma el puente de PRUEBA (test/puente-prueba) para test/prueba_puentes.js.
# Usa la misma base que los puentes de verdad (bridgev2 de mautrix), así que necesita Go 1.26 (se baja solo) y gcc.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RAIZ/test/puente-prueba"
export GOTOOLCHAIN="${GOTOOLCHAIN_PUENTES:-go1.26.12}" GOFLAGS=-mod=mod CGO_ENABLED=1
go build -trimpath -tags goolm -ldflags "-s -w" -o bin/puente-prueba .
echo "listo: test/puente-prueba/bin/puente-prueba"
