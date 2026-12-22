# Plataforma: Google Apps Script

Las tareas corren en Google Apps Script y la web, que es estática, se publica
en Netlify. El proyecto no usa Docker.

## Razones

- **Costo cero:** el consorcio no gasta en software.
- **Sin servidor propio:** Google ejecuta el código y sus triggers, así que no
  hay nada que mantener. Apps Script tampoco admite contenedores.
- **Datos en Google:** los mails, los archivos, las planillas y los contactos
  ya están en la cuenta del consorcio.
- **Traspaso simple:** un nuevo administrador recibe el proyecto junto con la
  cuenta.

Para probar el código sin conectarse a Google, los tests simulan sus
servicios y se corren con `npm test`.

## Cuándo revisar la decisión

Cuando alguna tarea necesite un servidor propio.
