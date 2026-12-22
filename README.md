<h1 align="center">
  <img src="public/icon-192.png" alt="" width="96"><br>
  consorcio-naranjos
</h1>

<p align="center">
  <a
    href="https://github.com/victormarcias/consorcio-naranjos/tags"><img
    src="https://img.shields.io/github/v/tag/victormarcias/consorcio-naranjos?label=versi%C3%B3n"
    alt="Última versión"></a>
  <a
    href="https://github.com/victormarcias/consorcio-naranjos/commits/main"><img
    src="https://img.shields.io/github/last-commit/victormarcias/consorcio-naranjos?label=%C3%BAltimo%20commit"
    alt="Último commit"></a>
  <a
    href="https://github.com/victormarcias/consorcio-naranjos/stargazers"><img
    src="https://img.shields.io/github/stars/victormarcias/consorcio-naranjos?label=estrellas"
    alt="Estrellas"></a>
  <a
    href="https://github.com/victormarcias/consorcio-naranjos/actions/workflows/pr_agent.yml"><img
    src="https://github.com/victormarcias/consorcio-naranjos/actions/workflows/pr_agent.yml/badge.svg"
    alt="PR Agent"></a>
</p>

Automatizaciones del consorcio, en un proyecto de Google Apps Script
(`source/`), y su web en Netlify (`web/`). Cambios en el
[CHANGELOG](CHANGELOG.md).

![Arquitectura](docs/arquitectura.svg)

## Preparación, una vez

1. Copiar `config/deploy.example.conf` a `config/deploy.conf`,
   `config/web.example.conf` a `config/web.conf` y
   `source/Config.example.js` a `source/Config.js`, y completarlos.
2. Seguir los pasos de [GOOGLE.md](docs/GOOGLE.md).
3. Para que el agente use el Drive del consorcio: copiar
   `config/drive.example.conf` a `config/drive.conf`, completarlo y correr
   `scripts/drive-mcp.sh auth` con la cuenta del consorcio.

## Uso

```sh
./deploy.sh          # Apps Script, planillas y web
./deploy.sh script   # solo Apps Script: push y triggers
./deploy.sh web      # solo la web
./preview.sh         # la web en local
./login.sh           # login de clasp
```

Las funciones que terminan en `Test` mandan los mails solo a
`CONFIG.testEmail`. Las demás mandan de verdad.

```sh
./test.sh all                      # todos los mails, de prueba
./test.sh resumenMensualTest 11    # una tarea, con parámetro
```

Los días, horas, montos y columnas de la planilla están al principio de cada
script, en "Valores a ajustar". Un cambio se aplica con `./deploy.sh`.

## Agregar una tarea

1. Crear `source/<tarea>/<Tarea>.js` con un objeto que tenga `funcion` y
   `programar(trigger)`, y la función global que corre el trigger.
2. Sumar el objeto a `tareas_()` en `source/utils/Tareas.js`.
3. Los datos privados van en `source/Config.js` y `Config.example.js`.
4. Los scopes nuevos van en `source/appsscript.json`, y después se corre
   `./login.sh --force`.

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
