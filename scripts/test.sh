#!/usr/bin/env bash
# Corre una función del proyecto ya deployado, para probarla. No sube
# código: corre lo último que subió deploy.sh.
#
#   ./test.sh <func>     por ejemplo, ./test.sh calculoUpacp
set -euo pipefail

source "$(dirname "$0")/funciones.sh"

[[ $# -eq 1 && "$1" != -* ]] || {
  sed -n '2,5p' "$0" | sed 's/^# \{0,1\}//'
  exit 1
}
leer_conf
verificar_cuenta
cd "$RAIZ"
correr "$1"
