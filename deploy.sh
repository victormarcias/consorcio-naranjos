#!/usr/bin/env bash
# Deploya el consorcio: el proyecto de Apps Script (todas las tareas) y la
# web (web/) en Netlify, en <SITIO>.netlify.app.
#
#   ./deploy.sh           todo: script, docs (scripts/sync-docs.sh) y web
#   ./deploy.sh script    login (./login.sh), push y configurar(), que
#                         instala los triggers
#   ./deploy.sh web       login a Netlify si hace falta y publica la web
#
# Si no hay .clasp.json, crea el proyecto en la cuenta logueada, y si no
# existe el sitio de Netlify, lo crea.
set -euo pipefail

# Valores a ajustar
SITIO=consorcio-naranjos

source "$(dirname "$0")/scripts/funciones.sh"
NETLIFY=(npx --yes netlify-cli@27.29.0)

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

deploy_script() {
  cd "$PROYECTO"
  [[ -f Config.js ]] ||
    fallar "Falta source/Config.js: copiá source/Config.example.js."

  "$RAIZ/login.sh"
  [[ -f .clasp.json ]] || crear_proyecto

  # clasp solo sube scripts y .html: las imágenes van en base64, ver imagen_()
  # en utils/Mail.js.
  base64 -i "$RAIZ/assets/logo.png" >layout/Logo.html
  base64 -i "$RAIZ/web/propietarios/logo.png" \
    >layout/LogoPropietarios.html
  base64 -i "$RAIZ/assets/plantilla.png" \
    >recibos-expensas/Plantilla.html
  echo "▶ Subiendo el proyecto"
  "${CLASP[@]}" push --force
  asegurar_implementacion

  correr configurar
  echo "✅ Apps Script deployado"
}

asegurar_sitio() {
  if ! "${NETLIFY[@]}" sites:list --json |
    node -e '
      // Sin sitios en la cuenta, la salida viene vacía.
      const salida = require("fs").readFileSync(0, "utf8").trim();
      const sitios = JSON.parse(salida || "[]");
      process.exit(sitios.some(s => s.name === process.argv[1]) ? 0 : 1);
    ' "$SITIO"; then
    echo "▶ Creando el sitio $SITIO"
    "${NETLIFY[@]}" sites:create --name "$SITIO" --disable-linking ||
      fallar "No se pudo crear $SITIO: el nombre puede estar tomado."
  fi
}

deploy_web() {
  cd "$RAIZ"
  "${NETLIFY[@]}" login
  asegurar_sitio
  preparar_web
  echo "▶ Publicando web/"
  "${NETLIFY[@]}" deploy --prod --no-build --dir web --site "$SITIO"
  echo "✅ Web publicada en https://$SITIO.netlify.app/"
}

case "${1:-}" in
  -h | --help)
    sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'
    ;;
  script)
    leer_conf
    deploy_script
    ;;
  web)
    deploy_web
    ;;
  "")
    leer_conf
    deploy_script
    "$RAIZ/scripts/sync-docs.sh"
    deploy_web
    ;;
  *)
    fallar "Opción desconocida: $1. Ver ./deploy.sh --help."
    ;;
esac
