# Funciones compartidas por los scripts de la raíz. Se carga con source.

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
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

# Copia a web/ lo que no vive ahí, para deploy.sh y preview.sh; las copias
# están en el .gitignore.
preparar_web() {
  # El logo y el favicon salen de assets/ y public/.
  cp "$RAIZ/assets/logo.png" "$RAIZ/web/logo.png"
  cp "$RAIZ/public/favicon.png" "$RAIZ/web/favicon.png"

  # Los docs y planillas públicos del consorcio se bajan cada vez.
  [[ -f "$RAIZ/config/web.conf" ]] ||
    fallar "Falta config/web.conf: copiá config/web.example.conf."
  # shellcheck source=/dev/null
  source "$RAIZ/config/web.conf"
  [[ -n "${EXPENSAS_DOC:-}" ]] ||
    fallar "Falta EXPENSAS_DOC en config/web.conf."
  echo "▶ Bajando el texto de expensas"
  curl -fsSL -o "$RAIZ/web/expensas.txt" \
    "https://docs.google.com/document/d/$EXPENSAS_DOC/export?format=txt" ||
    fallar "No se pudo bajar el doc de expensas: tiene que ser público."
  [[ -n "${CONTACTOS_PLANILLA:-}" ]] ||
    fallar "Falta CONTACTOS_PLANILLA en config/web.conf."
  echo "▶ Bajando los contactos útiles"
  local planillas="https://docs.google.com/spreadsheets/d"
  curl -fsSL -o "$RAIZ/web/contactos.csv" \
    "$planillas/$CONTACTOS_PLANILLA/export?format=csv" ||
    fallar "No se pudo bajar la planilla de contactos: tiene que ser pública."
}
