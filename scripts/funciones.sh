# Funciones compartidas por deploy.sh y test.sh. Se carga con source.

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLASP=(npx --yes @google/clasp@3.4.1)

fallar() {
  echo "❌ $*" >&2
  exit 1
}

leer_conf() {
  [[ -f "$RAIZ/deploy.conf" ]] ||
    fallar "Falta scripts/deploy.conf: copiá deploy.example.conf."
  # shellcheck source=/dev/null
  source "$RAIZ/deploy.conf"
  [[ -n "${CUENTA:-}" ]] || fallar "Falta CUENTA en deploy.conf."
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

correr() {
  local funcion="$1" salida
  echo "▶ Corriendo $funcion"
  if ! salida="$("${CLASP[@]}" run "$funcion" 2>&1)" ||
    grep -qiE 'error|exception|unable' <<<"$salida"; then
    echo "$salida" >&2
    if grep -q 'do not have permission' <<<"$salida"; then
      fallar "Al login le faltan permisos del script: corré" \
        "./deploy.sh --login y aceptá todos."
    fi
    fallar "No se pudo correr $funcion. La primera vez, el proyecto tiene" \
      "que usar el proyecto de Google Cloud de credenciales.json: ver" \
      "scripts/README.md."
  fi
  echo "$salida"
}
