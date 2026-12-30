#!/bin/bash
# Copia una foto a una carpeta como JPEG de menos de 300 KB y dice su ruta.
# Uso: scripts/foto-resize.sh <foto> <carpeta>. La foto original no se modifica.
set -euo pipefail

if [[ $# -ne 2 || ! -f "$1" || ! -d "$2" ]]; then
  echo "Uso: scripts/foto-resize.sh <foto> <carpeta>" >&2
  exit 1
fi

MAXIMO=300000
nombre="$(basename "$1")"
copia="$2/${nombre%.*}-reducida.jpg"
if [[ -e "$copia" ]]; then
  echo "Ya existe: $copia" >&2
  exit 1
fi

# El lado mayor de la original: una foto más chica no se agranda.
mayor="$(sips -g pixelWidth -g pixelHeight "$1" |
  awk '/pixel/ && $2 > m { m = $2 } END { print m + 0 }')"

for lado in 1600 1200 900 600; do
  (( lado <= mayor )) || lado="$mayor"
  sips -s format jpeg -s formatOptions 50 -Z "$lado" "$1" \
    --out "$copia" >/dev/null
  if (( $(stat -f %z "$copia") < MAXIMO )); then
    echo "$copia"
    exit 0
  fi
done
echo "No se pudo bajar de 300 KB: $copia" >&2
exit 1
