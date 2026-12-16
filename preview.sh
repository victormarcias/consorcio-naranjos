#!/usr/bin/env bash
# Sirve la web del consorcio (web/) en http://localhost:<PUERTO>/ y la abre
# en el navegador. Ctrl+C la corta. Si ya hay un preview corriendo, actualiza
# los archivos y lo abre.
#
#   ./preview.sh
set -euo pipefail

# Valores a ajustar
PUERTO=8785

source "$(dirname "$0")/scripts/funciones.sh"

preparar_web
# Con un preview ya corriendo, alcanza con los archivos nuevos y abrirlo.
if lsof -nP -iTCP:"$PUERTO" -sTCP:LISTEN >/dev/null; then
  echo "▶ Ya hay un preview en http://localhost:$PUERTO/: lo abro"
  open "http://localhost:$PUERTO/"
  exit 0
fi
echo "▶ Sirviendo web/ en http://localhost:$PUERTO/ (Ctrl+C para cortar)"
(sleep 1 && open "http://localhost:$PUERTO/") &
python3 -m http.server "$PUERTO" --bind 127.0.0.1 --directory "$RAIZ/web"
