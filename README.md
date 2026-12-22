# consorcio-naranjos

Automatizaciones del consorcio, en un solo proyecto de Google Apps Script
(`source/`), y su web en Netlify (`web/`). `deploy.sh` sube el proyecto con
`clasp` e instala los triggers, sin pasos en el editor, y publica la web;
`test.sh` corre una función para probarla y `preview.sh` sirve la web en
local. Usan `scripts/funciones.sh`, y `login.sh` loguea a `clasp`. Todos los
comandos de `clasp` van con el usuario `consorcio-naranjos`, así que
loguear otra cuenta de `clasp` en la máquina no cierra la sesión de este
proyecto. `config/` tiene la cuenta de deploy y el cliente OAuth, y
`assets/` las imágenes que `deploy.sh` pasa a base64 dentro de `source/`.

## Estructura de `source/`

- `utils/`: lo que comparten las tareas. `Tareas.js` registra las tareas e
  instala sus triggers con `configurar()`; `Mail.js` manda los mails o
  deja borradores; `Formato.js` tiene los formatos de pesos y fechas.
- `layout/`: `Layout.html` es la tarjeta de todos los mails, y
  `Logo.html` es `assets/logo.png`, el logo de la firma de los borradores.
- `<tarea>/`: una carpeta por tarea, con su lógica en un objeto propio
  (todos los archivos comparten el scope global) y el contenido de su mail
  en `Contenido.html`.
- `Config.js`: datos privados de cada tarea, en el `.gitignore`, con la
  plantilla `Config.example.js`.
- `calculo-upacp/`: sueldo mensual del encargado de limpieza de los espacios
  comunes según la escala de UPACP, enviado por mail el día 1 de cada mes,
  con el aguinaldo en junio y diciembre.
- `resumen-expensas/`: gastos del mes anterior de la planilla de expensas,
  con el bloque del mes en PDF. El día 1 llega por mail a la cuenta del
  consorcio, con el administrador en copia oculta, y queda en un borrador de
  Gmail con los propietarios en copia oculta, para mandarlo después de
  revisarlo. Si la planilla está incompleta, manda un aviso.
- `recordatorio-expensas-a/`: avisa por mail las expensas A que faltan
  pagar, a quien habita la unidad, si tiene mail: el día del
  vencimiento, temprano, antes del recargo, y el último día del mes, con el
  importe que corresponde desde el mes siguiente.
- `recordatorio-expensas-b/`: una vez por mes manda un mail a cada
  propietario que no pagó las expensas B del mes, con lo que le falta este
  mes y su deuda total.
- `recibos-expensas/`: por cada pago que suma `comprobantes/`, arma una
  confirmación: la de expensas A, para quien habita la unidad y con el recibo
  en PDF; la de expensas B, para su propietario. Se manda sola si el
  comprobante llegó de alguien de la unidad; si no, queda en borradores de
  Gmail. El recibo en blanco es `assets/plantilla.png`.

- `comprobantes/`: todos los días a las 23 lee los comprobantes de
  transferencia que llegan por mail a la cuenta del consorcio, con el OCR de
  Drive, y agrega cada pago a una planilla. También suma los pagos cargados
  a mano, sin repetir los ya sumados. La unidad es la del remitente, si está
  en `CONFIG.comprobantes.remitentes`; los comprobantes de `CONFIG.admin` son
  de la unidad del asunto (`depto 3` o `UF 3`). Se anota solo si se conoce la
  unidad, la cuenta destino es del consorcio, hay un único importe y el
  comprobante no se cargó antes; si no, queda pendiente de completar y avisa
  por mail con el link al original. Cada mail queda etiquetado según el
  resultado, y los anotados se archivan. La configuración va en
  `CONFIG.comprobantes`, y anota recién con `activo: true`.

Las cuotas de cada mes salen de la planilla. Los días, las horas, los
porcentajes y las columnas de la planilla están al principio de cada script,
en "Valores a ajustar". Un cambio se aplica con `./deploy.sh`.

## Agregar una tarea

1. Crear `source/<tarea>/<Tarea>.js` con un objeto que tenga `funcion`
   (la función global que corre el trigger) y `programar(trigger)` (su
   horario), y esa función global.
2. Sumar el objeto a `tareas_()` en `source/utils/Tareas.js`.
3. Si usa datos privados, agregarlos a `source/Config.js` y
   `source/Config.example.js`.
4. Si necesita scopes nuevos, sumarlos a `source/appsscript.json` y correr
   `./login.sh --force`.

## Preparación, una vez

1. Copiar `config/deploy.example.conf` a `config/deploy.conf` con la
   cuenta de Google dueña del proyecto, y `source/Config.example.js` a
   `source/Config.js`.
2. Seguir los pasos de [GOOGLE.md](docs/GOOGLE.md): Apps Script API,
   proyecto de Google Cloud, cliente OAuth en `config/credenciales.json`,
   login de clasp y asociación del script al proyecto de Cloud.
3. Para que el agente lea y escriba el Drive del consorcio: copiar
   `config/drive.example.conf` a `config/drive.conf`, completarlo y
   loguear el servidor MCP con `scripts/drive-mcp.sh auth`, eligiendo la
   cuenta del consorcio.

## Deploy

```sh
./deploy.sh                # Apps Script, docs y web
./deploy.sh script         # solo Apps Script: push y configurar()
./deploy.sh web            # solo la web, en Netlify
./scripts/sync-docs.sh     # baja a web/ las planillas de la web
```

## Web

`web/` es la web del consorcio: `index.html` es la home, con el texto de
expensas y los contactos útiles desplegables y el reglamento de convivencia;
esos archivos están en `inquilinos/`.
`propietarios/` es la portada de propietarios, con su
logo y su paleta: las cuentas de impuestos y servicios de cada unidad, en
una grilla, y `propietarios/planos/`, el plano general, con un botón por
línea (agua, cloaca, pluvial) para verla u ocultarla. Los estilos
compartidos están en `estilos.css`, donde cada paleta es una clase de
`<body>`, y el JavaScript compartido en `comun.js`. Las líneas del plano
salen de las clases de `propietarios/planos/plano.svg`, la copia del plano
del Drive; una línea nueva se suma en `LINEAS`, en
`propietarios/planos/index.html`. Los textos de expensas son
`web/inquilinos/expensas.html` y
`web/propietarios/expensas-extraordinarias.html`, en el `.gitignore`
(plantilla: `web/inquilinos/expensas.example.html`).
`scripts/sync-docs.sh` baja a
`web/` la planilla de contactos, la de cuentas de las unidades y la de
contratistas, públicas, cuyos IDs van en `config/web.conf` (plantilla:
`config/web.example.conf`). La planilla de cuentas no tiene datos personales.
`deploy.sh web` publica la web en
Netlify (la primera vez loguea y crea el sitio) y `preview.sh` la sirve en
http://localhost:8785/; los dos copian a `web/` el logo de `assets/` y el
favicon de `public/`.

```sh
./preview.sh         # sirve web/ en local y la abre
```

## Probar

Las funciones que terminan en `Test` mandan los mails solo a
`CONFIG.testEmail`. Las demás mandan de verdad.

```sh
./test.sh all   # todos los mails del mes actual, de prueba
./test.sh calculoUpacpTest
./test.sh resumenExpensasTest 11   # el mes 11 en vez del anterior
./test.sh recordatorioExpensasATest
./test.sh recordatorioExpensasBTest
./test.sh comprobantesTest   # qué anotaría y qué mails saldrían
```

## Tests

`tests/` prueba en local, sin llamar a Google, la lectura de comprobantes,
los formatos, el registro de pagos, el sueldo y los recargos de las expensas
A. `tests/apoyo/` carga los archivos de `source/` y simula los servicios de
Google.

```sh
npm install             # una vez: herramientas y hook de pre-commit
npm test
npm run test:cov        # con cobertura
npm run test:mutation   # cambia el código y mide si los tests lo notan
```

El hook corre el linter y los tests en cada commit. La mutación corre también
en GitHub, en cada push a `main` y en cada pull request.
