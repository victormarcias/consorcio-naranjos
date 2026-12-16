// Suma el pago a la celda de la unidad en el bloque del mes de la fecha y
// devuelve la celda. Con marca, escribe además esa celda en la marca, en la
// misma llamada; sin marca, no escribe nada.
function anotarPago_({unidad, tipo, monto}, fecha, marca) {
  const id = CONFIG.resumenExpensas.idPlanilla;
  const anio = String(fecha.getFullYear());
  const bloque = bloqueDelMes_(fecha);
  if (!Number.isInteger(unidad) || unidad < 1 ||
    unidad > UNIDADES_PLANILLA ||
    bloque.subtotal !== bloque.inicio + UNIDADES_PLANILLA + 1) {
    throw new Error('No se encuentra la unidad ' + unidad + ' en ' +
      MESES_[fecha.getMonth()] + ' de ' + anio + '.');
  }
  const fila = bloque.inicio + unidad;
  const columna = COLUMNAS_PLANILLA[tipo].pagado;
  const actual = bloque.filas[fila][columna] || 0;
  if (typeof actual !== 'number') {
    throw new Error('La celda del pago no tiene un número.');
  }
  const celda = "'" + anio + "'!" + String.fromCharCode(65 + columna) +
    (fila + 1);
  if (marca) {
    Sheets.Spreadsheets.Values.batchUpdate({
      valueInputOption: 'RAW',
      data: [
        {range: celda, values: [[actual + monto]]},
        {range: marca, values: [[celda]]},
      ],
    }, id);
  }
  return celda;
}

function bloqueDelMes_(fecha) {
  return ResumenExpensas.leerBloque(CONFIG.resumenExpensas.idPlanilla,
    String(fecha.getFullYear()), MESES_[fecha.getMonth()]);
}
