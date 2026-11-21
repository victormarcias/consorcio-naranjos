// Resumen mensual de expensas para los propietarios: deja un borrador en
// Gmail con los gastos del mes anterior, separados en expensas A y B, y el
// bloque del mes de la planilla seguido del documento de novedades, unidos
// en un solo PDF, que también se guarda en la carpeta de Drive de
// CONFIG.resumenExpensas.idCarpetaResumenes si no hay uno con ese nombre.
// Los propietarios van en copia oculta y el borrador se manda a mano, el
// día que se elija después de revisarlo. El mismo resumen llega por mail a
// CONFIG.mailAdmin. Si la planilla no tiene el mes o sus gastos de
// expensas A están en cero, en lugar del resumen manda un aviso a
// CONFIG.mailAdmin.
//
// La planilla tiene una pestaña por año, con el año como nombre. Cada mes
// es un bloque que empieza con el nombre del mes en la columna A: primero
// los propietarios hasta la fila "Subtotal", después los gastos hasta
// "Subtotal gastos", y al final el saldo y "Balance total". Los gastos de
// cada tipo de expensa son las filas con importe en su columna. La
// columna Saldo tiene lo que debe cada propietario, y su total en la fila
// "Subtotal".
// La planilla y la etiqueta de Contactos están en CONFIG.resumenExpensas
// (Config.gs).

// Punto de entrada del trigger, que resume el mes anterior. Para probar, el
// número de mes (1 a 12) resume ese mes: el más reciente que no sea futuro.
function resumenExpensas(nroMes) {
  ResumenExpensas.crear(typeof nroMes === 'number' ? nroMes : null);
}

const ResumenExpensas = {
  funcion: 'resumenExpensas',
  programar: (trigger) => trigger.onMonthDay(1).atHour(9),

  // Columnas de la planilla, contadas desde 0.
  COLUMNAS: [
    {titulo: 'Expensas A', indice: 4},
    {titulo: 'Expensas B', indice: 5},
  ],
  COLUMNA_SALDO: 6,
  // Columnas que van al PDF, de la A a la Saldo. Las de balance que siguen
  // solo sirven para los totales anuales.
  COLUMNAS_PDF: 7,

  crear(nroMes) {
    const hoy = new Date();
    const mes = nroMes ?
      new Date(hoy.getFullYear() - (nroMes > hoy.getMonth() + 1 ? 1 : 0),
        nroMes - 1, 1) :
      new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
    const id = CONFIG.resumenExpensas.idPlanilla;
    let bloque;
    try {
      bloque = this.leerBloque(id, String(mes.getFullYear()),
        MESES_[mes.getMonth()]);
    } catch (error) {
      if (!error.faltanDatos) throw error;
      return this.avisar(mes, error.message);
    }
    const indiceA = this.COLUMNAS[0].indice;
    if (!(Number(bloque.filas[bloque.subtotalGastos][indiceA]) > 0)) {
      return this.avisar(mes, 'Los gastos de expensas A de ' +
        MESES_[mes.getMonth()] + ' están en cero.');
    }
    const datos = {
      mes: MESES_[mes.getMonth()] + ' de ' + mes.getFullYear(),
      secciones: this.COLUMNAS.map((c) => this.seccion(bloque, c)),
      morosidad: this.morosidad(bloque),
    };
    const titulo = 'Expensas de ' + capitalizar_(nombreDelMes_(mes));
    const asunto = 'Resumen de Expensas - ' +
      capitalizar_(nombreDelMes_(mes));
    const nombrePdf = 'RESUMEN DE EXPENSAS - ' + Utilities.formatDate(mes,
      Session.getScriptTimeZone(), 'yyyy.MM') + '.pdf';
    const cco = this.leerCco();
    unirPdfs_([
      this.exportarPdf(id, bloque),
      this.exportarNovedades(CONFIG.resumenExpensas.idNewsletterDoc),
    ]).then((pdf) => {
      pdf.setName(nombrePdf);
      const mail = {
        asunto: asunto,
        titulo: titulo,
        plantilla: 'resumen-expensas/Contenido',
        datos: datos,
        adjuntos: [pdf],
      };
      this.guardarEnDrive(pdf);
      enviarMail_(Object.assign({}, mail, {
        para: CONFIG.mailAdmin,
        asunto: 'Vista previa: ' + asunto,
      }));
      crearBorrador_(Object.assign({}, mail, {cco: cco}));
    }).catch((error) => {
      console.error(error);
      this.avisar(mes, 'No se pudo armar el borrador: ' + error.message);
    });
  },

  // Guarda el PDF en la carpeta de resúmenes, salvo que ya haya un archivo
  // con ese nombre, por ejemplo uno subido a mano.
  guardarEnDrive(pdf) {
    const carpeta = DriveApp.getFolderById(
      CONFIG.resumenExpensas.idCarpetaResumenes);
    if (!carpeta.getFilesByName(pdf.getName()).hasNext()) {
      carpeta.createFile(pdf);
    }
  },

  // Aviso al administrador de que la planilla está incompleta.
  avisar(mes, motivo) {
    const titulo = 'Faltan datos de ' + nombreDelMes_(mes);
    const url = 'https://docs.google.com/spreadsheets/d/' +
      CONFIG.resumenExpensas.idPlanilla + '/edit';
    const pasos = 'Cuando esté completa, correr resumenExpensas a mano.';
    enviarMail_({
      para: CONFIG.mailAdmin,
      asunto: 'Expensas — ' + etiquetaDelMes_(mes) + ': faltan datos',
      titulo: titulo,
      plantilla: 'resumen-expensas/Aviso',
      datos: {motivo: motivo, url: url, pasos: pasos},
      texto: [titulo, motivo, 'Planilla: ' + url, pasos].join('\n'),
    });
  },

  // Filas de la pestaña, su id para el export y la posición de cada fila de
  // corte del bloque del mes, contadas desde 0. Lee con la API de Sheets
  // y no con SpreadsheetApp, que pide permiso de escritura.
  leerBloque(id, pestania, nombreMes) {
    const hoja = Sheets.Spreadsheets.get(id, {fields: 'sheets.properties'})
      .sheets.find((h) => h.properties.title === pestania);
    if (!hoja) {
      throw this.faltanDatos('No está la pestaña ' + pestania +
        ' en la planilla.');
    }
    const filas = Sheets.Spreadsheets.Values.get(id, "'" + pestania + "'",
      {valueRenderOption: 'UNFORMATTED_VALUE'}).values || [];
    const etiquetas = filas.map((f) =>
      String(f[0] ?? '').trim().toLowerCase());
    const inicio = etiquetas.indexOf(nombreMes);
    if (inicio < 0) {
      throw this.faltanDatos('No está el bloque de ' + nombreMes +
        ' en la pestaña ' + pestania + '.');
    }
    const buscar = (patron) => {
      const i = etiquetas.findIndex((e, j) => j > inicio && patron.test(e));
      if (i < 0) {
        throw this.faltanDatos('No está la fila ' + patron +
          ' en el bloque de ' + nombreMes + '.');
      }
      return i;
    };
    return {
      gid: hoja.properties.sheetId,
      filas: filas,
      inicio: inicio,
      subtotal: buscar(/^subtotal$/),
      subtotalGastos: buscar(/^subtotal gastos$/),
      saldo: buscar(/^saldo/),
      saldoTotal: buscar(/^balance total$/),
    };
  },

  // Total adeudado y unidades con saldo mayor a cero, con el número entre
  // paréntesis del principio de la columna A. Null si nadie debe.
  morosidad(bloque) {
    const saldo = (fila) => Number(fila[this.COLUMNA_SALDO]) || 0;
    const unidades = bloque.filas
      .slice(bloque.inicio + 1, bloque.subtotal)
      .filter((f) => saldo(f) > 0)
      .map((f) => String(f[0]).match(/^\((\d+)\)/))
      .filter(Boolean)
      .map((m) => m[1]);
    const total = saldo(bloque.filas[bloque.subtotal]);
    if (!unidades.length && total <= 0) return null;
    return {total: formatearPesos_(total), unidades: unidades.join(', ')};
  },

  // Error de planilla incompleta, que crear() convierte en aviso. Los
  // demás errores fallan como siempre.
  faltanDatos(mensaje) {
    const error = new Error(mensaje);
    error.faltanDatos = true;
    return error;
  },

  seccion(bloque, {titulo, indice}) {
    const importe = (fila) => formatearPesos_(Number(fila[indice]) || 0);
    return {
      titulo: titulo,
      gastos: bloque.filas
        .slice(bloque.subtotal + 1, bloque.subtotalGastos)
        .filter((f) => typeof f[indice] === 'number')
        .map((f) => ({concepto: String(f[0]).trim(), importe: importe(f)})),
      subtotal: importe(bloque.filas[bloque.subtotalGastos]),
      saldo: importe(bloque.filas[bloque.saldo]),
    };
  },

  // Mails de los contactos con la etiqueta de la config, el primero de
  // cada contacto.
  leerCco() {
    const nombre = CONFIG.resumenExpensas.grupoContactos;
    const grupo = (People.ContactGroups.list({pageSize: 1000})
      .contactGroups || []).find((g) => g.name === nombre);
    if (!grupo) {
      throw new Error('No está la etiqueta ' + nombre + ' en Contactos.');
    }
    const miembros = People.ContactGroups
      .get(grupo.resourceName, {maxMembers: 1000})
      .memberResourceNames || [];
    if (!miembros.length) {
      throw new Error('La etiqueta ' + nombre + ' no tiene contactos.');
    }
    return People.People.getBatchGet({
      resourceNames: miembros,
      personFields: 'emailAddresses',
    }).responses
      .map((r) => (r.person.emailAddresses || [])[0])
      .filter(Boolean)
      .map((m) => m.value);
  },

  // Exporta a PDF las filas del bloque, con las columnas de COLUMNAS_PDF y
  // las filas fijas como encabezado de cada página.
  exportarPdf(id, bloque) {
    const parametros = {
      format: 'pdf',
      gid: bloque.gid,
      r1: bloque.inicio,
      r2: bloque.saldoTotal + 1,
      c1: 0,
      c2: this.COLUMNAS_PDF,
      fzr: true,
      portrait: true,
      fitw: true,
      gridlines: false,
      sheetnames: false,
      printtitle: false,
      pagenumbers: false,
    };
    const url = 'https://docs.google.com/spreadsheets/d/' + id +
      '/export?' + Object.entries(parametros)
      .map(([clave, valor]) => clave + '=' + valor).join('&');
    return UrlFetchApp.fetch(url, {
      headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()},
    }).getBlob();
  },

  // Exporta a PDF el documento de novedades.
  exportarNovedades(id) {
    const url = 'https://docs.google.com/document/d/' + id +
      '/export?format=pdf';
    return UrlFetchApp.fetch(url, {
      headers: {Authorization: 'Bearer ' + ScriptApp.getOAuthToken()},
    }).getBlob();
  },
};
