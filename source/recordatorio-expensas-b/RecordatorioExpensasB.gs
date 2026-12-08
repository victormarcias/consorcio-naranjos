// ================ VALORES A AJUSTAR ================
const CUOTA_B = 50000; // cuota mensual, en pesos
const DIA_AVISO_B = 20;
const HORA_AVISO_B = 9;
const COLUMNA_DEUDA_B = 2; // columna de la planilla, contada desde 0
// ===================================================

// Recordatorio de las expensas B a quienes no las pagaron en el mes actual,
// una vez por mes. Un mail por propietario.
//
// Usa la planilla del resumen de expensas: en el bloque del mes, la fila de
// cada propietario empieza con su unidad entre paréntesis, la columna de
// expensas B tiene lo que pagó y la columna Deuda B lo que arrastra de
// meses anteriores. Quien tiene cero pagado en expensas B y saldo mayor a
// cero recibe el recordatorio, con lo que le falta pagar este mes, la cuota
// B, y la deuda total de expensas B, que suma la Deuda B. El
// mail sale al contacto de Propietarios cuya unidad funcional es la de la
// fila (ver utils/Contactos.gs).

// Punto de entrada del trigger.
function recordatorioExpensasB() {
  RecordatorioExpensasB.recordar(false);
}

// Prueba: los mismos mails, pero todos a CONFIG.testEmail, sin copia, y no a
// los propietarios.
function recordatorioExpensasBTest() {
  RecordatorioExpensasB.recordar(true);
}

const RecordatorioExpensasB = {
  funcion: 'recordatorioExpensasB',
  programar: (trigger) =>
    trigger.onMonthDay(DIA_AVISO_B).atHour(HORA_AVISO_B),

  recordar(prueba) {
    const hoy = new Date();
    const mes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const bloque = ResumenExpensas.leerBloque(
      CONFIG.resumenExpensas.idPlanilla, String(mes.getFullYear()),
      MESES_[mes.getMonth()]);
    const mails = {};
    contactosPropietarios_().forEach((c) => {
      if (c.unidad) mails[c.unidad] = c.mail;
    });
    const sinContacto = [];
    this.deudores(bloque).forEach((deudor) => {
      const destino = prueba ? null : mails[deudor.unidad];
      if (!prueba && !destino) return sinContacto.push(deudor.unidad);
      const titulo = 'Aviso de expensas extraordinarias';
      enviarMail_({
        para: destino,
        prueba: prueba,
        asunto: (prueba ? 'Prueba: ' : '') + 'Expensas extraordinarias de ' +
          capitalizar_(nombreDelMes_(mes)) + FIRMA_ASUNTO,
        titulo: titulo,
        plantilla: 'recordatorio-expensas-b/Contenido',
        datos: {
          nombre: deudor.nombre,
          mes: nombreDelMes_(mes),
          mensual: formatearPesos_(CUOTA_B),
          total: deudor.deuda > 0 ?
            formatearPesos_(deudor.deuda + CUOTA_B) : null,
        },
      });
    });
    if (sinContacto.length) {
      throw new Error('No hay contacto con mail para las unidades ' +
        sinContacto.join(', ') + '.');
    }
  },

  // Unidades sin pago de expensas B en el bloque y con saldo a pagar, con
  // su deuda B de meses anteriores.
  deudores(bloque) {
    const indiceB = ResumenExpensas.COLUMNAS[1].indice;
    const numero = (valor) => Number(valor) || 0;
    return bloque.filas
      .slice(bloque.inicio + 1, bloque.subtotal)
      .filter((f) => numero(f[indiceB]) <= 0 &&
        numero(f[COLUMNA_SALDO]) > 0)
      .map((f) => {
        const datos = String(f[0]).match(/^\((\d+)\)\s*(.*)$/);
        return datos && {
          unidad: Number(datos[1]),
          nombre: datos[2].trim(),
          deuda: numero(f[COLUMNA_DEUDA_B]),
        };
      })
      .filter(Boolean);
  },
};
