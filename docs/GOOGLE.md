# Configuración en Google

Pasos en Google para que `deploy.sh` y `test.sh` funcionen, con las páginas
donde se hace cada uno. Todo se hace con la cuenta de `config/deploy.conf`, la
dueña del proyecto. Los pasos se hacen una vez; en cada página se puede
volver a revisar el estado.

## 1. Apps Script API de la cuenta

Activar **Google Apps Script API** para la cuenta. Sin esto, `clasp` no
puede crear ni subir proyectos.

- <https://script.google.com/home/usersettings>

## 2. Proyecto de Google Cloud

Crear un proyecto de Google Cloud. Su **número de proyecto** (no el id) se
usa en el paso 7 y aparece en el panel del proyecto.

- Crear: <https://console.cloud.google.com/projectcreate>
- Panel, con el número: <https://console.cloud.google.com/home/dashboard>

Arriba a la izquierda de la consola tiene que estar elegido este proyecto
en todos los pasos que siguen.

## 3. APIs del proyecto de Cloud

Habilitar en el proyecto de Cloud la **Apps Script API**, la **People
API**, la **Google Sheets API**, la **Google Drive API** y la **Gmail API**.
Sin la primera, el push falla con "Apps Script API has not been used in
project … or it is disabled"; sin la People y la Sheets, el resumen de
expensas no puede leer los contactos ni la planilla; sin la Drive, no anda
el OCR de los comprobantes ni el servidor MCP `drive-consorcio`; sin la
Gmail, no se leen los comprobantes.

- <https://console.cloud.google.com/apis/library/script.googleapis.com>
- <https://console.cloud.google.com/apis/library/people.googleapis.com>
- <https://console.cloud.google.com/apis/library/sheets.googleapis.com>
- <https://console.cloud.google.com/apis/library/drive.googleapis.com>
- <https://console.cloud.google.com/apis/library/gmail.googleapis.com>

## 4. Pantalla de consentimiento OAuth

Configurarla como **Externa**, en modo de prueba, y agregar la cuenta como
**usuario de prueba**. Sin el usuario de prueba, el login falla con
"Error 403: access_denied".

- Datos de la app: <https://console.cloud.google.com/auth/branding>
- Público y usuarios de prueba:
  <https://console.cloud.google.com/auth/audience>

## 5. Cliente OAuth

Crear un cliente OAuth de tipo **App de escritorio** y descargar su JSON
como `config/credenciales.json` (está en el `.gitignore`).

- <https://console.cloud.google.com/auth/clients>

## 6. Login de clasp

```sh
./login.sh --force
```

Abre el navegador. Elegir la cuenta, entrar a **Avanzado → Ir a … (no
seguro)** (la app es propia y no está verificada) y marcar **todos** los
permisos. Si falta alguno, `configurar` falla con "You do not have
permission to call …" y hay que repetir el login. También se repite cuando
`appsscript.json` suma scopes.

- Accesos dados a la app, para revisarlos o quitarlos:
  <https://myaccount.google.com/connections>

## 7. Asociar el script al proyecto de Cloud

En el editor del script: **⚙️ Configuración del proyecto → Proyecto de
Google Cloud → Cambiar proyecto**, con el número del paso 2. La API de
ejecución solo corre funciones de scripts asociados al mismo proyecto que
el cliente OAuth.

- Lista de proyectos de Apps Script: <https://script.google.com/home>

## Revisar el script

Desde <https://script.google.com/home>, en el proyecto:

- **Activadores** (⏰): los triggers que instaló `configurar()`.
- **Ejecuciones** (☰): cada corrida, con sus logs y errores.
