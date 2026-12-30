# Changelog

Los cambios del consorcio, según
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).
Las versiones siguen
[SemVer](https://semver.org/lang/es/).

## [Unreleased]

### Agregado

- Skill `invoice`, que carga un gasto desde la foto de su comprobante.

### Cambiado

- El recibo de expensas A va solo con el saldo en cero. Si falta pagar algo,
  la confirmación dice cuánto.

## [1.0.0] - 2026-12-22

### Agregado

- Carga automática de comprobantes de transferencia en la planilla.
- Confirmación de cada pago, con recibo en las expensas A.
- Expensas extraordinarias y contratistas en la web de propietarios.
- Diagrama de arquitectura en el README.
- Revisión de los pull requests con PR Agent.
- Tests locales, hook de pre-commit y mutación.
- Registro de la decisión sobre la plataforma.

### Cambiado

- Un solo mail de administrador recibe la copia de los mails.
- El acceso del agente al Drive se limita a la carpeta del consorcio.
- Scripts adaptados al formato 2027 de la planilla.
- Archivos de Apps Script en `.js`.
- La tarea del resumen se llama `resumenMensual`.
- Etiquetas de Gmail `Comprobante`, `Revisar` y `Procesado`.

## [0.1.0] - 2026-12-16

### Agregado

- Mail mensual con el sueldo de limpieza y el aguinaldo.
- Resumen mensual de expensas, con las novedades en PDF.
- Recordatorios de expensas A y B sin pagar.
- Web con expensas, contactos, reglamento, plano y cuentas de las unidades.
- Scripts de deploy, login, prueba y preview.
