// Recordatorio de las expensas B a quienes no las pagaron en el mes actual,
// el día 25 de cada mes. Un mail por propietario, con copia oculta a la
// cuenta del consorcio y a CONFIG.mailAdmin.
//
// Usa la planilla del resumen de expensas: en el bloque del mes, la fila de
// cada propietario empieza con su unidad entre paréntesis, la columna de
// expensas B tiene lo que pagó y la columna Deuda B lo que arrastra de
// meses anteriores. Quien tiene cero pagado en expensas B y saldo mayor a
// cero recibe el recordatorio, con lo que le falta pagar este mes, la cuota
// B, y la deuda total de expensas B, que suma la Deuda B. La cuota B es el
// importe más repetido entre los pagos de quienes no arrastran deuda B. El
// mail sale al contacto de Propietarios cuya unidad funcional es la de la
// fila (ver comun/Contactos.gs).

// Punto de entrada del trigger.
function recordatorioExpensasB() {
  RecordatorioExpensasB.recordar(false);
}

// Prueba: los mismos mails, pero todos a CONFIG.mailAdmin y sin copia
// oculta.
function recordatorioExpensasBTest() {
  RecordatorioExpensasB.recordar(true);
}

const RecordatorioExpensasB = {
  funcion: 'recordatorioExpensasB',
  programar: (trigger) => trigger.onMonthDay(25).atHour(9),

  // Columna Deuda B de la planilla, contada desde 0.
  COLUMNA_DEUDA_B: 2,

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
    const cuota = this.cuotaB(bloque);
    this.deudores(bloque).forEach((deudor) => {
      const destino = prueba ? CONFIG.mailAdmin : mails[deudor.unidad];
      if (!destino) return sinContacto.push(deudor.unidad);
      const titulo = 'Recordatorio de Expensas Extraordinarias';
      enviarMail_({
        para: destino,
        asunto: (prueba ? 'Prueba: ' : '') + titulo + ' - ' +
          capitalizar_(nombreDelMes_(mes)),
        titulo: titulo,
        plantilla: 'recordatorio-expensas-b/Contenido',
        datos: {
          nombre: deudor.nombre,
          mes: nombreDelMes_(mes),
          mensual: formatearPesos_(cuota),
          total: deudor.deuda > 0 ?
            formatearPesos_(deudor.deuda + cuota) : null,
        },
        cco: prueba ? [] : [cuentaPropia_(), CONFIG.mailAdmin],
      });
    });
    if (sinContacto.length) {
      throw new Error('No hay contacto con mail para las unidades ' +
        sinContacto.join(', ') + '.');
    }
  },

  // Importe de la cuota B: el pago de expensas B más repetido entre quienes
  // no arrastran deuda B.
  cuotaB(bloque) {
    const indiceB = ResumenExpensas.COLUMNAS[1].indice;
    const cantidades = {};
    bloque.filas
      .slice(bloque.inicio + 1, bloque.subtotal)
      .filter((f) => !(Number(f[this.COLUMNA_DEUDA_B]) > 0) &&
        Number(f[indiceB]) > 0)
      .forEach((f) => {
        cantidades[f[indiceB]] = (cantidades[f[indiceB]] || 0) + 1;
      });
    const [cuota] = Object.entries(cantidades)
      .sort((a, b) => b[1] - a[1])[0] || [];
    if (!cuota) {
      throw new Error('No se pudo saber la cuota de expensas B: nadie al ' +
        'día la pagó todavía.');
    }
    return Number(cuota);
  },

  // Unidades sin pago de expensas B en el bloque y con saldo a pagar, con
  // su deuda B de meses anteriores.
  deudores(bloque) {
    const indiceB = ResumenExpensas.COLUMNAS[1].indice;
    const numero = (valor) => Number(valor) || 0;
    return bloque.filas
      .slice(bloque.inicio + 1, bloque.subtotal)
      .filter((f) => numero(f[indiceB]) <= 0 &&
        numero(f[ResumenExpensas.COLUMNA_SALDO]) > 0)
      .map((f) => {
        const datos = String(f[0]).match(/^\((\d+)\)\s*(.*)$/);
        return datos && {
          unidad: Number(datos[1]),
          nombre: datos[2].trim(),
          deuda: numero(f[this.COLUMNA_DEUDA_B]),
        };
      })
      .filter(Boolean);
  },
};
