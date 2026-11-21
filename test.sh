#!/usr/bin/env bash
# Corre una función del proyecto ya deployado, para probarla. No sube
# código: corre lo último que subió deploy.sh.
#
#   ./test.sh <func> [n]   por ejemplo, ./test.sh calculoUpacp
#                          o ./test.sh resumenExpensas 11 (resume noviembre)
set -euo pipefail

source "$(dirname "$0")/funciones.sh"

[[ $# -ge 1 && $# -le 2 && "$1" != -* ]] || {
  sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//'
  exit 1
}
leer_conf
verificar_cuenta
cd "$PROYECTO"
correr "$1" "${2:-}"
