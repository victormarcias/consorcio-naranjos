// ================ VALORES A AJUSTAR ================
const PESTANIA_COMPROBANTES = "Comprobantes";
// Columnas de la pestaña, desde la A, contadas desde 0.
const COLUMNAS_COMPROBANTES = {
  fecha: 0,
  unidad: 1,
  tipo: 2,
  monto: 3,
  mes: 4,
  remitente: 5,
  codigo: 6,
  mail: 7,
  anotado: 8,
};
// ===================================================

// Registro de comprobantes: una fila por pago en la pestaña Comprobantes de
// la planilla de expensas. Una fila con unidad, tipo, monto y fecha o mes,
// cargada por el script o a mano, se suma a la pestaña del año y queda con
// la celda en "Anotado". Una fila marcada no se vuelve a sumar. Sin mes, el
// pago va al primero con saldo desde el de la fecha, que queda en "Mes".

// Las fechas van a la planilla como número de serie.
const DIA_CERO_PLANILLA_ = Date.UTC(1899, 11, 30);
const MS_POR_DIA_ = 24 * 60 * 60 * 1000;

function fechaASerie_(anio, mes, dia) {
  return (Date.UTC(anio, mes, dia) - DIA_CERO_PLANILLA_) / MS_POR_DIA_;
}

// Primer día del mes de un número de serie.
function mesDeSerie_(serie) {
  const f = new Date(DIA_CERO_PLANILLA_ + Math.floor(serie) * MS_POR_DIA_);
  return new Date(f.getUTCFullYear(), f.getUTCMonth(), 1);
}

const Registro = {
  // Filas debajo del encabezado.
  leer() {
    const valores = Sheets.Spreadsheets.Values.get(
      CONFIG.resumenMensual.idPlanilla,
      "'" + PESTANIA_COMPROBANTES + "'",
      { valueRenderOption: "UNFORMATTED_VALUE" },
    ).values || [];
    return valores.slice(1);
  },

  tieneCodigo(codigo) {
    return this.leer().some((fila) =>
      String(fila[COLUMNAS_COMPROBANTES.codigo] ?? "") === codigo);
  },

  // Agrega filas al final. Los datos que faltan quedan vacíos.
  agregar(filas) {
    const valores = filas.map((fila) => {
      const celdas = Object.keys(COLUMNAS_COMPROBANTES).map(() => "");
      Object.entries(fila).forEach(([campo, valor]) => {
        celdas[COLUMNAS_COMPROBANTES[campo]] = valor ?? "";
      });
      return celdas;
    });
    Sheets.Spreadsheets.Values.append(
      { values: valores },
      CONFIG.resumenMensual.idPlanilla,
      "'" + PESTANIA_COMPROBANTES + "'",
      { valueInputOption: "RAW" },
    );
  },

  // Suma a la pestaña del año cada fila completa sin marcar. La que falla
  // queda sin marcar para la próxima corrida. Devuelve los pagos sumados.
  anotarPendientes() {
    const anotados = [];
    this.leer().forEach((fila, i) => {
      const valor = (campo) => fila[COLUMNAS_COMPROBANTES[campo]];
      if (valor("anotado")) return;
      const unidad = Number(valor("unidad"));
      const tipo = String(valor("tipo") ?? "").trim().toUpperCase();
      const monto = valor("monto");
      const mes = valor("mes");
      const serie = mes || valor("fecha");
      if (!unidad || !COLUMNAS_PLANILLA[tipo] || !(monto > 0)
        || typeof serie !== "number") {
        return;
      }
      // i + 2: el encabezado, y las filas de la planilla cuentan desde 1.
      const rango = (campo) => "'" + PESTANIA_COMPROBANTES + "'!"
        + String.fromCharCode(65 + COLUMNAS_COMPROBANTES[campo]) + (i + 2);
      try {
        const datos = { unidad: unidad, tipo: tipo, monto: monto };
        const fecha = mesDeSerie_(serie);
        const pago = anotarPago_(
          datos,
          mes ? fecha : mesAPagar_(datos, fecha),
          { anotado: rango("anotado"), mes: rango("mes") },
        );
        anotados.push({ ...pago, remitente: valor("remitente") });
      } catch (error) {
        console.error(rango("anotado") + ": " + error.message);
      }
    });
    return anotados;
  },
};
