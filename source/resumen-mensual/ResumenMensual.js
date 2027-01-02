// ================ VALORES A AJUSTAR ================
const DIA_RESUMEN = 1;
const HORA_RESUMEN = 9;
// Columnas de la planilla, contadas desde 0. Las ordinarias (A) van a la
// izquierda, con el habitante, y las extraordinarias (B) a la derecha, con
// el propietario.
const COLUMNAS_PLANILLA = {
  etiqueta: 1,
  A: { nombre: 1, deuda: 2, recargos: 3, pagado: 4, saldo: 5 },
  B: { nombre: 7, deuda: 8, recargos: 9, pagado: 10, saldo: 11 },
};
const UNIDADES_PLANILLA = 12; // filas de unidades debajo del mes
// Cuántas columnas van al PDF, desde la A.
const COLUMNAS_PDF = 12;
// ===================================================

// Resumen mensual de expensas para los propietarios: deja un borrador en
// Gmail con los gastos del mes anterior, separados en expensas A y B, y el
// bloque del mes de la planilla seguido del documento de novedades, unidos
// en un solo PDF, que también se guarda en la carpeta de Drive de
// CONFIG.resumenMensual.idCarpetaResumenes si no hay uno con ese nombre.
// Los propietarios van en copia oculta y el borrador se manda a mano, el
// día que se elija después de revisarlo. El mismo resumen llega por mail a
// la cuenta del consorcio, con CONFIG.admin en copia oculta. Si la
// planilla no tiene el mes, o no tiene gastos de expensas A además del sueldo
// y el SAC, que se anotan solos, en lugar del resumen manda un aviso de la
// misma forma.
//
// La planilla tiene una pestaña por año, con el año como nombre. Cada mes
// es un bloque que empieza con el nombre del mes en la columna B, con la
// cuota de cada expensa en su columna de pagos. Siguen las unidades, en
// orden, hasta la fila "Subtotal"; los gastos hasta "Subtotal gastos"; y
// "Saldo a favor" y "Balance total". Los gastos de cada tipo de expensa son
// las filas con importe en su columna de pagos, con el concepto en la columna
// de nombres de su lado, o en la B.
// La planilla y la etiqueta de Contactos están en CONFIG.resumenMensual
// (Config.js).

// Punto de entrada del trigger, que resume el mes anterior. A mano, el
// número de mes (1 a 12) resume ese mes: el más reciente que no sea futuro.
function resumenMensual(nroMes) {
  ResumenMensual.crear(typeof nroMes === "number" ? nroMes : null, false);
}

// Prueba: el resumen solo a CONFIG.testEmail, sin borrador y sin guardar el
// PDF en Drive.
function resumenMensualTest(nroMes) {
  ResumenMensual.crear(typeof nroMes === "number" ? nroMes : null, true);
}

const ResumenMensual = {
  funcion: "resumenMensual",
  programar: (trigger) =>
    trigger.onMonthDay(DIA_RESUMEN).atHour(HORA_RESUMEN),

  // Unidades del bloque, con sus datos de cada expensa.
  unidades(bloque) {
    const nombre = (texto) =>
      String(texto ?? "").split(",").reverse().join(" ").trim();
    const datos = (fila, columnas) => ({
      nombre: nombre(fila[columnas.nombre]),
      deuda: Number(fila[columnas.deuda]) || 0,
      recargos: Number(fila[columnas.recargos]) || 0,
      pagado: Number(fila[columnas.pagado]) || 0,
      saldo: Number(fila[columnas.saldo]) || 0,
    });
    return bloque.filas.slice(bloque.inicio + 1, bloque.subtotal)
      .map((f, i) => ({
        unidad: i + 1,
        A: datos(f, COLUMNAS_PLANILLA.A),
        B: datos(f, COLUMNAS_PLANILLA.B),
      }));
  },

  // Cuota de cada expensa en el mes del bloque.
  cuotas(bloque) {
    const fila = bloque.filas[bloque.inicio];
    return {
      A: Number(fila[COLUMNAS_PLANILLA.A.pagado]) || 0,
      B: Number(fila[COLUMNAS_PLANILLA.B.pagado]) || 0,
    };
  },

  crear(nroMes, prueba) {
    const hoy = new Date();
    const mes = nroMes
      ? mesMasReciente_(nroMes)
      : new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
    const id = CONFIG.resumenMensual.idPlanilla;
    let bloque;
    try {
      bloque = this.leerBloque(
        id,
        String(mes.getFullYear()),
        MESES_[mes.getMonth()],
      );
    } catch (error) {
      if (!error.faltanDatos) throw error;
      return this.avisar(mes, error.message, prueba);
    }
    if (!this.hayGastosCargados(bloque)) {
      return this.avisar(mes, "No hay gastos de expensas A de "
        + MESES_[mes.getMonth()] + " además del sueldo.", prueba);
    }
    const datos = {
      mes: MESES_[mes.getMonth()] + " de " + mes.getFullYear(),
      secciones: ["A", "B"].map((tipo) => this.seccion(bloque, tipo)),
      morosidad: this.morosidad(bloque),
    };
    const titulo = "Expensas de " + capitalizar_(nombreDelMes_(mes));
    const asunto = "Resumen de Expensas - "
      + capitalizar_(nombreDelMes_(mes));
    const nombrePdf = "RESUMEN DE EXPENSAS - " + Utilities.formatDate(
      mes,
      Session.getScriptTimeZone(),
      "yyyy.MM",
    ) + ".pdf";
    const cco = prueba ? [] : this.leerCco();
    unirPdfs_([
      this.exportarPdf(id, bloque),
      this.exportarNovedades(CONFIG.resumenMensual.idNewsletterDoc),
    ]).then((pdf) => {
      pdf.setName(nombrePdf);
      const mail = {
        asunto: asunto,
        titulo: titulo,
        plantilla: "resumen-mensual/Contenido",
        datos: datos,
        adjuntos: [pdf],
      };
      enviarMail_(Object.assign({}, mail, {
        asunto: (prueba ? "Prueba: " : "Vista previa: ") + asunto,
        prueba: prueba,
      }));
      if (!prueba) {
        this.guardarEnDrive(pdf);
        crearBorrador_(Object.assign({}, mail, { cco: cco }));
      }
    }).catch((error) => {
      console.error(error);
      this.avisar(
        mes,
        "No se pudo armar el borrador: " + error.message,
        prueba,
      );
    });
  },

  // Guarda el PDF en la carpeta de resúmenes, salvo que ya haya un archivo
  // con ese nombre, por ejemplo uno subido a mano.
  guardarEnDrive(pdf) {
    const carpeta = DriveApp.getFolderById(
      CONFIG.resumenMensual.idCarpetaResumenes,
    );
    if (!carpeta.getFilesByName(pdf.getName()).hasNext()) {
      carpeta.createFile(pdf);
    }
  },

  // Aviso al administrador de que la planilla está incompleta.
  avisar(mes, motivo, prueba) {
    const titulo = "Faltan datos de " + nombreDelMes_(mes);
    const url = "https://docs.google.com/spreadsheets/d/"
      + CONFIG.resumenMensual.idPlanilla + "/edit";
    const pasos = "Cuando esté completa, correr resumenMensual a mano.";
    enviarMail_({
      prueba: prueba,
      asunto: (prueba ? "Prueba: " : "") + "Expensas — "
        + etiquetaDelMes_(mes) + ": faltan datos",
      titulo: titulo,
      plantilla: "resumen-mensual/Aviso",
      datos: { motivo: motivo, url: url, pasos: pasos },
      texto: [titulo, motivo, "Planilla: " + url, pasos].join("\n"),
    });
  },

  // Filas de la pestaña, su id para el export y la posición de cada fila de
  // corte del bloque del mes, contadas desde 0. Lee con la API de Sheets.
  leerBloque(id, pestania, nombreMes) {
    const hoja = Sheets.Spreadsheets.get(id, { fields: "sheets.properties" })
      .sheets.find((h) => h.properties.title === pestania);
    if (!hoja) {
      throw this.faltanDatos("No está la pestaña " + pestania
        + " en la planilla.");
    }
    const filas = Sheets.Spreadsheets.Values.get(
      id,
      "'" + pestania + "'",
      { valueRenderOption: "UNFORMATTED_VALUE" },
    ).values || [];
    const etiquetas = filas.map((f) =>
      String(f[COLUMNAS_PLANILLA.etiqueta] ?? "").trim().toLowerCase());
    const inicio = etiquetas.indexOf(nombreMes);
    if (inicio < 0) {
      throw this.faltanDatos("No está el bloque de " + nombreMes
        + " en la pestaña " + pestania + ".");
    }
    const buscar = (patron) => {
      const i = etiquetas.findIndex((e, j) => j > inicio && patron.test(e));
      if (i < 0) {
        throw this.faltanDatos("No está la fila " + patron
          + " en el bloque de " + nombreMes + ".");
      }
      return i;
    };
    return {
      gid: hoja.properties.sheetId,
      filas: filas,
      inicio: inicio,
      subtotal: buscar(/^subtotal$/),
      subtotalGastos: buscar(/^subtotal gastos$/),
      saldo: buscar(/^saldo a favor$/),
      saldoTotal: buscar(/^balance total$/),
    };
  },

  // Si hay algún gasto de expensas A además del sueldo y el SAC.
  hayGastosCargados(bloque) {
    return bloque.filas.slice(bloque.subtotal + 1, bloque.subtotalGastos)
      .some((f) => {
        const concepto = String(f[COLUMNAS_PLANILLA.etiqueta] ?? "").trim();
        return Number(f[COLUMNAS_PLANILLA.A.pagado]) > 0
          && !FILA_SUELDO.test(concepto) && !FILA_SAC.test(concepto);
      });
  },

  // Total adeudado y unidades con saldo mayor a cero. Null si nadie debe.
  morosidad(bloque) {
    const deuda = this.unidades(bloque)
      .map((u) => ({ unidad: u.unidad, saldo: u.A.saldo + u.B.saldo }));
    const unidades = deuda.filter((u) => u.saldo > 0).map((u) => u.unidad);
    const total = deuda.reduce((suma, u) => suma + u.saldo, 0);
    if (!unidades.length && total <= 0) return null;
    return { total: formatearPesos_(total), unidades: unidades.join(", ") };
  },

  // Error de planilla incompleta, que crear() convierte en aviso. Los
  // demás errores fallan como siempre.
  faltanDatos(mensaje) {
    const error = new Error(mensaje);
    error.faltanDatos = true;
    return error;
  },

  seccion(bloque, tipo) {
    const indice = COLUMNAS_PLANILLA[tipo].pagado;
    const importe = (fila) => formatearPesos_(Number(fila[indice]) || 0);
    return {
      titulo: "Expensas " + tipo,
      gastos: bloque.filas
        .slice(bloque.subtotal + 1, bloque.subtotalGastos)
        .filter((f) => typeof f[indice] === "number")
        .map((f) => ({
          concepto: String(f[COLUMNAS_PLANILLA[tipo].nombre]
            || f[COLUMNAS_PLANILLA.etiqueta]).trim(),
          importe: importe(f),
        })),
      subtotal: importe(bloque.filas[bloque.subtotalGastos]),
      saldo: importe(bloque.filas[bloque.saldo]),
    };
  },

  // Mails de los propietarios, para la copia oculta.
  leerCco() {
    return contactosPropietarios_().map((c) => c.mail);
  },

  // Exporta a PDF las filas del bloque, con las columnas de COLUMNAS_PDF y
  // las filas fijas como encabezado de cada página.
  exportarPdf(id, bloque) {
    const parametros = {
      format: "pdf",
      gid: bloque.gid,
      r1: bloque.inicio,
      r2: bloque.saldoTotal + 1,
      c1: 0,
      c2: COLUMNAS_PDF,
      fzr: true,
      portrait: false,
      fitw: true,
      gridlines: false,
      sheetnames: false,
      printtitle: false,
      pagenumbers: false,
    };
    const url = "https://docs.google.com/spreadsheets/d/" + id
      + "/export?" + Object.entries(parametros)
      .map(([clave, valor]) => clave + "=" + valor).join("&");
    return UrlFetchApp.fetch(url, {
      headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() },
    }).getBlob();
  },

  // Exporta a PDF el documento de novedades.
  exportarNovedades(id) {
    const url = "https://docs.google.com/document/d/" + id
      + "/export?format=pdf";
    return UrlFetchApp.fetch(url, {
      headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() },
    }).getBlob();
  },
};
