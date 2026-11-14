#!/usr/bin/env bash
# Deploya el proyecto de Apps Script del consorcio (todas las tareas).
#
#   ./deploy.sh --login    login de clasp con los scopes del manifest
#                          (una vez, o cuando appsscript.json suma scopes)
#   ./deploy.sh            push y configurar(), que instala los triggers
#
# Si no hay .clasp.json, crea el proyecto en la cuenta logueada.
set -euo pipefail

source "$(dirname "$0")/funciones.sh"

login() {
  [[ -f "$RAIZ/credenciales.json" ]] ||
    fallar "Falta scripts/credenciales.json (cliente OAuth del proyecto" \
      "de Google Cloud). Ver scripts/README.md."
  local scopes
  scopes="$(node -e '
    const m = JSON.parse(require("fs").readFileSync(process.argv[1]));
    console.log((m.oauthScopes || []).join(","));
  ' "$RAIZ/appsscript.json")"
  "${CLASP[@]}" login --creds "$RAIZ/credenciales.json" \
    --extra-scopes "$scopes"
}

crear_proyecto() {
  local manifest
  echo "▶ Creando el proyecto en $CUENTA"
  manifest="$(mktemp)"
  cp appsscript.json "$manifest"
  "${CLASP[@]}" create --type standalone --title "consorcio-naranjos" \
    --rootDir .
  cp "$manifest" appsscript.json
  rm "$manifest"
}

# La API de ejecución necesita al menos una implementación además de @HEAD.
asegurar_implementacion() {
  local cantidad
  cantidad="$("${CLASP[@]}" --json deployments |
    node -e 'console.log(JSON.parse(require("fs").readFileSync(0)).length)')"
  if [[ "$cantidad" -le 1 ]]; then
    echo "▶ Creando la implementación para la API de ejecución"
    "${CLASP[@]}" deploy --description "API de ejecución"
  fi
}

deploy() {
  cd "$RAIZ"
  [[ -f Config.gs ]] ||
    fallar "Falta scripts/Config.gs: copiá Config.example.gs."

  verificar_cuenta
  [[ -f .clasp.json ]] || crear_proyecto

  # clasp solo sube .gs y .html: el logo va en base64, ver comun/Mail.gs.
  base64 -i comun/logo.png >comun/Logo.html
  echo "▶ Subiendo el proyecto"
  "${CLASP[@]}" push --force
  asegurar_implementacion

  correr configurar
  echo "✅ Deployado"
}

case "${1:-}" in
  -h | --help)
    sed -n '2,7p' "$0" | sed 's/^# \{0,1\}//'
    ;;
  --login)
    leer_conf
    login
    ;;
  *)
    leer_conf
    deploy
    ;;
esac
