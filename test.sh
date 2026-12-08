#!/usr/bin/env bash
# Corre una función del proyecto ya deployado, para probarla. No sube
# código: corre lo último que subió deploy.sh.
#
#   ./test.sh <func> [param]   por ejemplo, ./test.sh calculoUpacp
#                              o ./test.sh resumenExpensas 11 (noviembre)
#   ./test.sh all              todos los mails del mes actual, sin
#                              mandar nada a los propietarios
set -euo pipefail

source "$(dirname "$0")/scripts/funciones.sh"

[[ $# -ge 1 && $# -le 2 && "$1" != -* ]] || {
  sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
  exit 1
}
leer_conf
verificar_cuenta
cd "$PROYECTO"
if [[ "$1" == all ]]; then
  correr calculoUpacp
  correr resumenExpensas "$((10#$(date +%m))),true"
  correr recordatorioExpensasATest
  correr recordatorioExpensasBTest
else
  correr "$1" "${2:-}"
fi
