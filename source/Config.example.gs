// Copiar a Config.gs y completar. Config.gs está en el .gitignore.
// Datos privados de cada tarea, agrupados por tarea.
const CONFIG = {
  // Mails que reciben en copia oculta todo mail automático: el
  // administrador y quien mantiene la automatización.
  systemEmails: ['admin@ejemplo.com', 'mantenimiento@ejemplo.com'],
  // Único destino de los mails de prueba.
  testEmail: 'mantenimiento@ejemplo.com',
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
  comprobantes: {
    // En false no anota nada: solo corre ./test.sh comprobantesTest.
    activo: false,
    // Los mails anteriores a esta fecha no se leen, en formato AAAA-MM-DD.
    // Los pagos ya anotados a mano tienen que quedar antes.
    desde: 'AAAA-MM-DD',
    // CBU, CVU o alias donde se cobran las expensas A y las B. Si es la
    // misma cuenta, va en las dos listas.
    cuentasA: ['CBU_O_ALIAS'],
    cuentasB: ['CBU_O_ALIAS'],
  },
  recibosExpensas: {
    // Destino del mail con los recibos.
    para: 'admin@ejemplo.com',
    // Etiqueta de Google Contacts con los habitantes de cada unidad.
    grupoContactos: 'NOMBRE_DE_LA_ETIQUETA',
    // ID de la carpeta de Drive donde se guarda el PDF de cada mes.
    idCarpetaRecibos: 'ID_DE_LA_CARPETA',
  },
};
