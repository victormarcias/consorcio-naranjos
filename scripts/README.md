# scripts

Un solo proyecto de Google Apps Script con todas las automatizaciones del
consorcio. `deploy.sh` lo sube con `clasp` e instala los triggers, sin pasos
en el editor, y `test.sh` corre una función para probarla. Las dos usan
`funciones.sh`.

## Estructura

- `comun/`: lo que comparten las tareas. `Tareas.gs` registra las tareas e
  instala sus triggers con `configurar()`; `Mail.gs` manda los mails o
  deja borradores sobre `Layout.html`, con `logo.png` para la firma de los
  borradores; `Formato.gs` tiene los formatos de pesos y fechas.
- `<tarea>/`: una carpeta por tarea, con su lógica en un objeto propio
  (todos los archivos comparten el scope global) y el contenido de su mail
  en `Contenido.html`.
- `Config.gs`: datos privados de cada tarea, en el `.gitignore`, con la
  plantilla `Config.example.gs`.
- `calculo-upacp/`: sueldo mensual del encargado de limpieza de los espacios
  comunes según la escala de UPACP, enviado por mail el día 1 de cada mes.
- `resumen-expensas/`: gastos del mes anterior de la planilla de expensas,
  con el bloque del mes en PDF, en un borrador de Gmail con los
  propietarios en copia oculta, creado el día 5 de cada mes, o un aviso si
  la planilla está incompleta.

## Agregar una tarea

1. Crear `<tarea>/<Tarea>.gs` con un objeto que tenga `funcion` (la función
   global que corre el trigger) y `programar(trigger)` (su horario), y esa
   función global.
2. Sumar el objeto a `tareas_()` en `comun/Tareas.gs`.
3. Si usa datos privados, agregarlos a `Config.gs` y `Config.example.gs`.
4. Si necesita scopes nuevos, sumarlos a `appsscript.json` y correr
   `./deploy.sh --login`.

## Preparación, una vez

1. Copiar `deploy.example.conf` a `deploy.conf` con la cuenta de Google
   dueña del proyecto, y `Config.example.gs` a `Config.gs`.
2. Seguir los pasos de [GOOGLE.md](GOOGLE.md): Apps Script API, proyecto de
   Google Cloud, cliente OAuth en `credenciales.json`, login de clasp y
   asociación del script al proyecto de Cloud.

## Deploy

```sh
./deploy.sh          # push y configurar()
```

## Probar

```sh
./test.sh <func>   # por ejemplo calculoUpacp, sobre lo último deployado
```
