#!/usr/bin/env bash
# Corre una función del proyecto ya deployado, para probarla. No sube
# código: corre lo último que subió deploy.sh.
#
#   ./test.sh <func> [param]   por ejemplo, ./test.sh calculoUpacpTest
#                              o ./test.sh resumenExpensasTest 11
#   ./test.sh all              todos los mails del mes actual, solo a
#                              CONFIG.testEmail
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
  mes="$((10#$(date +%m)))"
  correr calculoUpacpTest
  correr resumenExpensasTest "$mes"
  correr recordatorioExpensasATest
  correr recordatorioExpensasBTest
  correr recibosExpensasTest "$mes"
  correr comprobantesTest
else
  correr "$1" "${2:-}"
fi
