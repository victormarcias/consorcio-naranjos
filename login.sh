#!/usr/bin/env bash
# Asegura que clasp esté logueado con la cuenta de config/deploy.conf
# (CUENTA), con los scopes de appsscript.json. Si está con otra, cierra la
# sesión y la abre de nuevo. deploy.sh la corre primero.
#
#   ./login.sh            login solo si clasp está con otra cuenta
#   ./login.sh --force    login siempre (cuando appsscript.json suma scopes)
set -euo pipefail

source "$(dirname "$0")/scripts/funciones.sh"
leer_conf

usuario="$(usuario_de_clasp)"
if [[ "${1:-}" == --force || "$usuario" != *"logged in as $CUENTA."* ]]; then
  echo "▶ clasp está con otra cuenta o se pidió --force: login con $CUENTA"
  "${CLASP[@]}" logout || true
  "${CLASP[@]}" login --creds "$RAIZ/config/credenciales.json" \
    --extra-scopes "$(node -e '
      const m = JSON.parse(require("fs").readFileSync(process.argv[1]));
      console.log((m.oauthScopes || []).join(","));
    ' "$PROYECTO/appsscript.json")"
fi
verificar_cuenta
