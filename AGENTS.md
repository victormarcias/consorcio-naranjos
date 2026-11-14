# consorcio-naranjos

Automatizaciones para el consorcio Naranjos. Todo el repo está en castellano,
incluidos los nombres en el código, los mensajes y los commits.

## Estructura

- `scripts/`: un solo proyecto de Google Apps Script con todas las tareas,
  una carpeta por tarea y el código compartido en `scripts/comun/`. Se
  deploya con `scripts/deploy.sh`. `.clasp.json` y `Config.gs` están en el
  `.gitignore`, con sus plantillas al lado. Ver `scripts/README.md`.
- `scripts/calculo-upacp/`: sueldo mensual del encargado de limpieza de los
  espacios comunes, enviado por mail el día 1 de cada mes.
