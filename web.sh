#!/usr/bin/env bash
# Publica la web del consorcio (web/) en Netlify, en <SITIO>.netlify.app.
#
#   ./web.sh    login a Netlify si hace falta, crea el sitio la primera
#               vez y publica
set -euo pipefail

# Valores a ajustar
SITIO=consorcio-naranjos

source "$(dirname "$0")/scripts/funciones.sh"
NETLIFY=(npx --yes netlify-cli@27.29.0)

cd "$RAIZ"
"${NETLIFY[@]}" login

if ! "${NETLIFY[@]}" sites:list --json |
  node -e '
    // Sin sitios en la cuenta, la salida viene vacía.
    const salida = require("fs").readFileSync(0, "utf8").trim();
    const sitios = JSON.parse(salida || "[]");
    process.exit(sitios.some(s => s.name === process.argv[1]) ? 0 : 1);
  ' "$SITIO"; then
  echo "▶ Creando el sitio $SITIO"
  "${NETLIFY[@]}" sites:create --name "$SITIO" --disable-linking ||
    fallar "No se pudo crear $SITIO: el nombre puede estar tomado."
fi

# El logo y el favicon salen de assets/ y public/; las copias en web/ están
# en el .gitignore.
cp assets/logo.png web/logo.png
cp public/favicon.png web/favicon.png

echo "▶ Publicando web/"
"${NETLIFY[@]}" deploy --prod --no-build --dir web --site "$SITIO"
echo "✅ Publicado en https://$SITIO.netlify.app/"
