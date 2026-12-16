#!/bin/bash
# Servidor MCP de Google Drive del consorcio, en solo lectura. Usa el
# cliente OAuth de config/credenciales.json y guarda el token en
# config/drive-tokens.json. Con "auth", conecta la cuenta del consorcio
# (CUENTA en config/drive.conf); se corre una vez.
set -euo pipefail

RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
PAQUETE="@piotr-agier/google-drive-mcp@2.15.0"

if [[ ! -f "$RAIZ/config/credenciales.json" ]]; then
  echo "Falta config/credenciales.json: ver README.md." >&2
  exit 1
fi

export GOOGLE_DRIVE_OAUTH_CREDENTIALS="$RAIZ/config/credenciales.json"
export GOOGLE_DRIVE_MCP_TOKEN_PATH="$RAIZ/config/drive-tokens.json"
export GOOGLE_DRIVE_MCP_SCOPES="drive.readonly"

exec npx -y "$PAQUETE" "$@"
