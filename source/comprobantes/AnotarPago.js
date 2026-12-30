// Suma el pago a la celda de la unidad en el bloque del mes de la fecha y
// devuelve el pago con la celda, lo que ya tenía (previo), los recargos y el
// nombre de la fila, lo que falta pagar después del pago (saldo) y el mes.
// Con marca, escribe además la celda en la marca, en la misma llamada; sin
// marca, no escribe nada.
function anotarPago_({ unidad, tipo, monto }, fecha, marca) {
  const id = CONFIG.resumenMensual.idPlanilla;
  const anio = String(fecha.getFullYear());
  const bloque = bloqueDelMes_(fecha);
  if (!Number.isInteger(unidad) || unidad < 1
    || unidad > UNIDADES_PLANILLA
    || bloque.subtotal !== bloque.inicio + UNIDADES_PLANILLA + 1) {
    throw new Error("No se encuentra la unidad " + unidad + " en "
      + MESES_[fecha.getMonth()] + " de " + anio + ".");
  }
  const fila = bloque.inicio + unidad;
  const columna = COLUMNAS_PLANILLA[tipo].pagado;
  const actual = bloque.filas[fila][columna] || 0;
  if (typeof actual !== "number") {
    throw new Error("La celda del pago no tiene un número.");
  }
  const celda = "'" + anio + "'!" + String.fromCharCode(65 + columna)
    + (fila + 1);
  if (marca) {
    Sheets.Spreadsheets.Values.batchUpdate({
      valueInputOption: "RAW",
      data: [
        { range: celda, values: [[actual + monto]] },
        { range: marca, values: [[celda]] },
      ],
    }, id);
  }
  const { recargos, saldo, nombre }
    = ResumenMensual.unidades(bloque)[unidad - 1][tipo];
  return {
    unidad: unidad,
    tipo: tipo,
    monto: monto,
    mes: fecha,
    celda: celda,
    previo: actual,
    recargos: recargos,
    saldo: redondear_(saldo - monto),
    nombre: nombre,
  };
}

function bloqueDelMes_(fecha) {
  return ResumenMensual.leerBloque(
    CONFIG.resumenMensual.idPlanilla,
    String(fecha.getFullYear()),
    MESES_[fecha.getMonth()],
  );
}
