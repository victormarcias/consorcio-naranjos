// ================ VALORES A AJUSTAR ================
const DIA_RECIBOS = 5;
const HORA_RECIBOS = 9;
// Columna Recargos de la planilla, contada desde 0.
const COLUMNA_RECARGOS = 3;
// A4 apaisado, en puntos, con los recibos centrados en una grilla de dos
// por dos. Cada recibo tiene alrededor una línea de corte punteada, a
// margenCorte de la imagen, y separacion entre las líneas de corte.
const HOJA = {
  ancho: 841.89,
  alto: 595.28,
  anchoRecibo: 311.6,
  margenCorte: 2,
  separacion: 30,
};
// Inicio de la línea de base de cada dato, en píxeles de plantilla.png
// desde arriba a la izquierda, y tamaño de letra en píxeles.
const CAMPOS = [
  {campo: 'fecha', x: 1115, y: 260},
  {campo: 'nombre', x: 400, y: 422},
  {campo: 'unidad', x: 1265, y: 422},
  {campo: 'suma', x: 400, y: 474},
  {campo: 'expensas', x: 410, y: 575},
  {campo: 'mes', x: 760, y: 575},
  {campo: 'recargo', x: 410, y: 625},
];
const LETRA = 44;
// ===================================================

// Recibos de expensas A de uno o más meses, en un PDF A4 apaisado por mes
// con cuatro recibos por hoja. Los PDF llegan en un mail a
// CONFIG.recibosExpensas.para y se guardan en la carpeta de Drive de
// CONFIG.recibosExpensas.idCarpetaRecibos si no hay uno con ese nombre.
//
// Hay un recibo por cada unidad con pago de expensas A en el bloque del mes
// de la planilla del resumen de expensas. Lleva el habitante de la unidad
// (ver contactosHabitantes_ en utils/Contactos.gs), o el nombre de su fila
// si la unidad no tiene habitante; lo pagado de expensas A; el recargo de
// la columna Recargos; la suma de los dos; el mes, y la fecha del día.
//
// El fondo es assets/plantilla.png, el recibo en blanco, que deploy.sh
// sube en base64 como Plantilla.html. Los datos se escriben encima, en las
// posiciones de CAMPOS.

// Punto de entrada del trigger, que hace los recibos del mes anterior. A
// mano, cada parámetro es un número de mes (1 a 12), el más reciente que no
// sea futuro.
function recibosExpensas(...nrosMes) {
  return RecibosExpensas.crear(
    nrosMes.filter((n) => typeof n === 'number'), false);
}

// Prueba: el mismo mail, solo a CONFIG.testEmail y sin guardar en Drive.
function recibosExpensasTest(...nrosMes) {
  return RecibosExpensas.crear(
    nrosMes.filter((n) => typeof n === 'number'), true);
}

const RecibosExpensas = {
  funcion: 'recibosExpensas',
  programar: (trigger) =>
    trigger.onMonthDay(DIA_RECIBOS).atHour(HORA_RECIBOS),

  crear(nrosMes, prueba) {
    const hoy = new Date();
    const meses = nrosMes.length ? nrosMes.map(mesMasReciente_) :
      [new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)];
    const habitantes = {};
    contactosHabitantes_().forEach((h) => {
      if (!habitantes[h.unidad]) {
        habitantes[h.unidad] = h.nombre;
      }
    });
    const fecha = Utilities.formatDate(new Date(),
      Session.getScriptTimeZone(), 'dd/MM/yy');
    const porMes = meses
      .map((mes) => ({mes: mes,
        recibos: this.leerRecibos(mes, habitantes, fecha)}))
      .filter((m) => m.recibos.length);
    if (!porMes.length) {
      throw new Error('Nadie pagó expensas A en esos meses.');
    }
    const nombres = porMes
      .map((m) => capitalizar_(nombreDelMes_(m.mes))).join(', ');
    const cantidad = porMes
      .reduce((total, m) => total + m.recibos.length, 0);
    return Promise.all(porMes.map((m) =>
      this.armarPdf(m.recibos).then((pdf) => {
        pdf.setName('RECIBOS - ' + Utilities.formatDate(m.mes,
          Session.getScriptTimeZone(), 'yyyy.MM') + '.pdf');
        if (!prueba) this.guardarEnDrive(pdf);
        return pdf;
      }))).then((pdfs) => {
      enviarMail_({
        para: CONFIG.recibosExpensas.para,
        prueba: prueba,
        asunto: (prueba ? 'Prueba: ' : '') + 'Recibos de expensas - ' +
          nombres,
        titulo: 'Recibos de expensas',
        plantilla: 'recibos-expensas/Contenido',
        datos: {meses: nombres, cantidad: cantidad},
        adjuntos: pdfs,
      });
    });
  },

  // Guarda el PDF en la carpeta de recibos, salvo que ya haya un archivo
  // con ese nombre, por ejemplo uno subido a mano.
  guardarEnDrive(pdf) {
    const carpeta = DriveApp.getFolderById(
      CONFIG.recibosExpensas.idCarpetaRecibos);
    if (!carpeta.getFilesByName(pdf.getName()).hasNext()) {
      carpeta.createFile(pdf);
    }
  },

  // Datos de cada recibo del mes, con los importes ya formateados y sin
  // centavos si son cero. Sin recargo, su línea queda en blanco.
  leerRecibos(mes, habitantes, fecha) {
    const bloque = ResumenExpensas.leerBloque(
      CONFIG.resumenExpensas.idPlanilla, String(mes.getFullYear()),
      MESES_[mes.getMonth()]);
    const indiceA = ResumenExpensas.COLUMNAS[0].indice;
    return bloque.filas
      .slice(bloque.inicio + 1, bloque.subtotal)
      .map((f) => {
        const fila = String(f[0]).match(/^\((\d+)\)\s*(.*)$/);
        const pagado = Number(f[indiceA]) || 0;
        if (!fila || pagado <= 0) return null;
        const recargo = Number(f[COLUMNA_RECARGOS]) || 0;
        const pesos = (v) => formatearPesos_(v).replace(/,00$/, '');
        return {
          fecha: fecha,
          nombre: habitantes[fila[1]] || fila[2].trim(),
          unidad: fila[1],
          suma: pesos(pagado + recargo),
          expensas: pesos(pagado),
          recargo: recargo > 0 ? pesos(recargo) : '',
          mes: capitalizar_(MESES_[mes.getMonth()]),
        };
      })
      .filter(Boolean);
  },

  // PDF con los recibos de a cuatro por hoja.
  async armarPdf(recibos) {
    const pdf = await PDFLib.PDFDocument.create();
    const plantilla = await pdf.embedPng(new Uint8Array(
      imagen_('recibos-expensas/Plantilla', 'plantilla.png').getBytes()));
    const fuente = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
    const {ancho, alto, anchoRecibo, margenCorte, separacion} = HOJA;
    const escala = anchoRecibo / plantilla.width;
    const altoRecibo = plantilla.height * escala;
    const pasoX = anchoRecibo + 2 * margenCorte + separacion;
    const pasoY = altoRecibo + 2 * margenCorte + separacion;
    const izquierda = (ancho - anchoRecibo - pasoX) / 2;
    const arriba = (alto - altoRecibo - pasoY) / 2;
    let pagina;
    recibos.forEach((recibo, i) => {
      if (i % 4 === 0) pagina = pdf.addPage([ancho, alto]);
      const x = izquierda + (i % 2) * pasoX;
      const techo = alto - arriba - Math.floor((i % 4) / 2) * pasoY;
      pagina.drawRectangle({
        x: x - margenCorte,
        y: techo - altoRecibo - margenCorte,
        width: anchoRecibo + 2 * margenCorte,
        height: altoRecibo + 2 * margenCorte,
        borderColor: PDFLib.grayscale(0.7),
        borderWidth: 0.5,
        borderDashArray: [3, 2],
      });
      pagina.drawImage(plantilla, {
        x: x,
        y: techo - altoRecibo,
        width: anchoRecibo,
        height: altoRecibo,
      });
      CAMPOS.forEach((c) => {
        pagina.drawText(recibo[c.campo], {
          x: x + c.x * escala,
          y: techo - c.y * escala,
          size: LETRA * escala,
          font: fuente,
        });
      });
    });
    const bytes = await pdf.save({objectsPerTick: Infinity});
    return Utilities.newBlob(bytes, 'application/pdf');
  },
};
