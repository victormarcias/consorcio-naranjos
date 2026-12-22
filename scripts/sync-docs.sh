#!/usr/bin/env bash
# Baja a web/ las planillas públicas del consorcio que muestra la web
# (DOCS_WEB, en el .gitignore). ./deploy.sh lo corre antes de publicar.
#
#   ./scripts/sync-docs.sh
set -euo pipefail

# shellcheck source=funciones.sh
source "$(dirname "$0")/funciones.sh"

[[ -f "$RAIZ/config/web.conf" ]] ||
  fallar "Falta config/web.conf: copiá config/web.example.conf."
# shellcheck source=/dev/null
source "$RAIZ/config/web.conf"
[[ -n "${CONTACTOS_PLANILLA:-}" ]] ||
  fallar "Falta CONTACTOS_PLANILLA en config/web.conf."
[[ -n "${CUENTAS_PLANILLA:-}" ]] ||
  fallar "Falta CUENTAS_PLANILLA en config/web.conf."

[[ -n "${CONTRATISTAS_PLANILLA:-}" ]] ||
  fallar "Falta CONTRATISTAS_PLANILLA en config/web.conf."

echo "▶ Bajando los contactos útiles"
planillas="https://docs.google.com/spreadsheets/d"
curl -fsSL -o "$RAIZ/web/inquilinos/contactos.csv" \
  "$planillas/$CONTACTOS_PLANILLA/export?format=csv" ||
  fallar "No se pudo bajar la planilla de contactos: tiene que ser pública."

echo "▶ Bajando las cuentas de las unidades"
curl -fsSL -o "$RAIZ/web/propietarios/servicios.csv" \
  "$planillas/$CUENTAS_PLANILLA/export?format=csv" ||
  fallar "No se pudo bajar la planilla de cuentas: tiene que ser pública."

echo "▶ Bajando los contratistas"
contratistas="$planillas/$CONTRATISTAS_PLANILLA/export?format=csv"
curl -fsSL -o "$RAIZ/web/propietarios/contratistas.csv" \
  "$contratistas&gid=${CONTRATISTAS_GID:-0}" ||
  fallar "No se pudo bajar la planilla de contratistas: tiene que ser pública."
echo "✅ Docs bajados a web/"
