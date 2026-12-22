# shellcheck shell=bash
# Funciones compartidas por los scripts de la raíz. Se carga con source.

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# La usan los scripts que cargan este archivo.
# shellcheck disable=SC2034
PROYECTO="$RAIZ/source"
# Usuario con nombre propio de clasp: la sesión no se pisa con la de otras
# cuentas logueadas en la misma máquina.
CLASP_USUARIO=consorcio-naranjos
CLASP=(npx --yes @google/clasp@3.4.1 --user "$CLASP_USUARIO")

fallar() {
  echo "❌ $*" >&2
  exit 1
}

leer_conf() {
  [[ -f "$RAIZ/config/deploy.conf" ]] ||
    fallar "Falta config/deploy.conf: copiá config/deploy.example.conf."
  # shellcheck source=/dev/null
  source "$RAIZ/config/deploy.conf"
  [[ -n "${CUENTA:-}" ]] || fallar "Falta CUENTA en config/deploy.conf."
}

usuario_de_clasp() {
  "${CLASP[@]}" show-authorized-user 2>&1 | head -1
}

verificar_cuenta() {
  local usuario
  usuario="$(usuario_de_clasp)"
  [[ "$usuario" == *"logged in as $CUENTA."* ]] ||
    fallar "clasp no está logueado con $CUENTA ($usuario)." \
      "Corré ./login.sh."
}

# correr <función> [parámetro]: el parámetro, si hay, se pasa a la función.
correr() {
  local funcion="$1" salida
  local parametros=()
  [[ -z "${2:-}" ]] || parametros=(--params "[$2]")
  echo "▶ Corriendo $funcion ${2:-}"
  # ${x[@]+...}: el bash de macOS falla con un array vacío bajo set -u.
  if ! salida="$("${CLASP[@]}" run "$funcion" \
    ${parametros[@]+"${parametros[@]}"} 2>&1)" ||
    grep -qiE 'error|exception|unable' <<<"$salida"; then
    echo "$salida" >&2
    if grep -q 'do not have permission' <<<"$salida"; then
      fallar "Al login le faltan permisos del script: corré" \
        "./deploy.sh --login y aceptá todos."
    fi
    fallar "No se pudo correr $funcion. La primera vez, el proyecto tiene" \
      "que usar el proyecto de Google Cloud de config/credenciales.json:" \
      "ver README.md."
  fi
  echo "$salida"
}

# Planillas del consorcio que ./scripts/sync-docs.sh baja a web/, en el
# .gitignore.
DOCS_WEB=(
  inquilinos/contactos.csv
  propietarios/servicios.csv
  propietarios/contratistas.csv
)

# Deja web/ lista para deploy.sh y preview.sh: copia lo que no vive ahí (en
# el .gitignore) y revisa que estén los textos de expensas y las
# planillas.
preparar_web() {
  # El logo y el favicon salen de assets/ y public/.
  cp "$RAIZ/assets/logo.png" "$RAIZ/web/logo.png"
  cp "$RAIZ/public/favicon.png" "$RAIZ/web/favicon.png"

  # Los textos de expensas se editan a mano, en el .gitignore.
  local archivo
  for archivo in inquilinos/expensas.html \
    propietarios/expensas-extraordinarias.html; do
    [[ -f "$RAIZ/web/$archivo" ]] ||
      fallar "Falta web/$archivo: copiá web/inquilinos/expensas.example.html."
  done

  # Las planillas las baja ./scripts/sync-docs.sh.
  for archivo in "${DOCS_WEB[@]}"; do
    [[ -f "$RAIZ/web/$archivo" ]] ||
      fallar "Falta web/$archivo: corré ./scripts/sync-docs.sh."
  done
}
