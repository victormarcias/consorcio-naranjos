# consorcio-naranjos

Automatizaciones para el consorcio Naranjos. Todo el repo está en castellano,
incluidos los nombres en el código, los mensajes y los commits.

## Estructura

- `source/`: un solo proyecto de Google Apps Script con todas las tareas,
  una carpeta por tarea y el código compartido en `source/utils/` y
  `source/layout/`.
  `.clasp.json` y `Config.js` están en el `.gitignore`, con sus plantillas
  al lado.
- `deploy.sh`, `login.sh`, `test.sh` y `preview.sh` están en la raíz:
  deploya el proyecto y la web, loguea a `clasp`, prueba el proyecto y sirve
  la web en local. Ver `README.md`. Comparten `scripts/funciones.sh`.
- `config/`: `deploy.conf`, `credenciales.json`, `drive.conf`,
  `drive-tokens.json` y `web.conf`, en el `.gitignore`.
- `.mcp.json` y `scripts/drive-mcp.sh`: servidor MCP `drive-consorcio`, que
  lee y escribe el Google Drive del consorcio con su cuenta. Se loguea una
  vez con `scripts/drive-mcp.sh auth`. El agente nunca borra nada en Drive:
  ni archivos, ni carpetas, ni contenido, ni permisos. Trabaja solo dentro
  de la carpeta `DRIVE_CARPETA_ID` de `config/drive.conf`, y nunca con otro
  conector de Google Drive.
- `.claude/skills/invoice/`: skill que guarda el comprobante de un gasto en el
  Drive y lo suma en la planilla de expensas. Reduce la foto con
  `scripts/foto-resize.sh`.
- `assets/`: las imágenes de los mails y los recibos.
- `web/`: la web del consorcio. La home es para todos, con las
  expensas, los contactos útiles y el reglamento, que están en
  `web/inquilinos/`. `web/propietarios/` es la
  portada de propietarios, con las cuentas de cada unidad, los contratistas
  y el plano general en `web/propietarios/planos/`. Los textos de expensas son
  `web/inquilinos/expensas.html` y
  `web/propietarios/expensas-extraordinarias.html`, en el `.gitignore`.
  `scripts/sync-docs.sh` baja las planillas públicas que muestra (las cuentas
  y los contratistas vienen de planillas aparte) y `deploy.sh web` la publica en
  Netlify.
- `public/`: el favicon y los íconos del proyecto, con su manifest de PWA.
- `source/calculo-upacp/`: sueldo mensual del encargado de limpieza de los
  espacios comunes, enviado por mail el día 1 de cada mes, con el
  aguinaldo en junio y diciembre. Los anota en la planilla de expensas, si
  sus celdas están vacías.
- `source/resumen-mensual/`: gastos del mes anterior de la planilla de
  expensas. El día 1 llega por mail a la cuenta del consorcio y queda en un
  borrador de Gmail para los propietarios, que se manda a mano.
- `source/recordatorio-expensas-a/`: recordatorio por mail de las expensas
  A sin pagar, al habitante, el día del vencimiento y el último del mes,
  con sus recargos.
- `source/recordatorio-expensas-b/`: una vez por mes, recordatorio por mail de
  las expensas B sin pagar, al propietario.
- `source/recibos-expensas/`: por cada pago anotado desde los comprobantes,
  un mail de confirmación: en expensas A, al habitante, con el recibo en PDF
  si el saldo queda en cero o con el saldo pendiente si no; en expensas B, al
  propietario. Se manda solo si el comprobante llegó de alguien de la unidad;
  si no, queda en borrador.
- `source/comprobantes/`: anota en una planilla los comprobantes de
  transferencia que llegan por mail a la cuenta del consorcio, y avisa de
  los que no cierran.

- `tests/`: los tests, sus dobles de Google en `tests/apoyo/`, los hooks
  de commit y de push en `tests/hooks/` y la configuración de sus herramientas.

Los valores que se ajustan (días, horas, montos, porcentajes, columnas de la
planilla) van al principio de cada script, en "Valores a ajustar".

Todo mail automático lleva copia oculta a `CONFIG.admin`, que supervisa los
mails. `enviarMail_` lo hace solo. Los mails sin propietario como
destino van a la cuenta del consorcio, que los manda y los guarda en
Enviados.

## Testing

- Los tests, sus dobles y sus scripts viven en `tests/`. `test.sh` no es uno:
  manda mails de prueba con el proyecto deployado.
- Los tests usan `vitest` y sus aserciones.
- Cada test verifica un valor concreto. No cuentan los tests salteados o
  enfocados, las aserciones triviales ni las que solo revisan que algo exista.
- Lo que se prueba nunca se simula. Solo se simula lo externo: red, planilla,
  mails, contactos y reloj.
- Cada función cubre el camino feliz, los bordes (vacío, faltante, cero,
  negativo) y los errores (entrada inválida, dependencia que falla).
- Una tarea está terminada cuando `npm run test:cov` pasa y cada rama nueva
  está cubierta.
- Un archivo de `source/` con lógica de montos o fechas se suma a la cobertura
  (`tests/vitest.config.mjs`) y a la mutación (`tests/stryker.config.json`).
- Los pisos, las reglas del linter, los hooks y el alcance de la mutación
  cambian solo si el usuario aprueba ese cambio exacto.
