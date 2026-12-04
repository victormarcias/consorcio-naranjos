#!/usr/bin/env bash
# Deploya el proyecto de Apps Script del consorcio (todas las tareas).
#
#   ./deploy.sh    login (./login.sh), push y configurar(), que instala
#                  los triggers
#
# Si no hay .clasp.json, crea el proyecto en la cuenta logueada.
set -euo pipefail

source "$(dirname "$0")/scripts/funciones.sh"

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
  cd "$PROYECTO"
  [[ -f Config.gs ]] ||
    fallar "Falta source/Config.gs: copiá source/Config.example.gs."

  "$RAIZ/login.sh"
  [[ -f .clasp.json ]] || crear_proyecto

  # clasp solo sube .gs y .html: las imágenes van en base64, ver imagen_()
  # en utils/Mail.gs.
  base64 -i "$RAIZ/assets/logo.png" >layout/Logo.html
  base64 -i "$RAIZ/assets/plantilla.png" \
    >recibos-expensas/Plantilla.html
  echo "▶ Subiendo el proyecto"
  "${CLASP[@]}" push --force
  asegurar_implementacion

  correr configurar
  echo "✅ Deployado"
}

case "${1:-}" in
  -h | --help)
    sed -n '2,5p' "$0" | sed 's/^# \{0,1\}//'
    ;;
  *)
    leer_conf
    deploy
    ;;
esac
