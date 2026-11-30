// Copiar a Config.gs y completar. Config.gs está en el .gitignore.
// Datos privados de cada tarea, agrupados por tarea.
const CONFIG = {
  // Mails que reciben en copia oculta todo mail automático: la cuenta
  // del consorcio, que corre los scripts, y el administrador.
  systemEmails: ['consorcio@ejemplo.com', 'admin@ejemplo.com'],
  calculoUpacp: {
    // Fecha de ingreso del encargado, en formato AAAA-MM-DD.
    fechaDeIngreso: 'AAAA-MM-DD',
  },
  resumenExpensas: {
    // ID de la planilla: la parte de la URL entre /d/ y /edit.
    idPlanilla: 'ID_DE_LA_PLANILLA',
    // ID del documento de novedades, que va en PDF después del resumen.
    idNewsletterDoc: 'ID_DEL_DOCUMENTO',
    // ID de la carpeta de Drive donde se guarda el PDF de cada mes.
    idCarpetaResumenes: 'ID_DE_LA_CARPETA',
    // Etiqueta de Google Contacts con los mails que van en CCO.
    grupoContactos: 'NOMBRE_DE_LA_ETIQUETA',
  },
};
