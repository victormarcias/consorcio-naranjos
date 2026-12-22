// ================ VALORES A AJUSTAR ================
const DIA_AVISO_B = 20;
const HORA_AVISO_B = 9;
// ===================================================

// Recordatorio de las expensas B a quienes no las pagaron en el mes actual,
// una vez por mes. Un mail por propietario.
//
// Usa la planilla del resumen de expensas (ver ResumenExpensas.js). Quien
// tiene cero pagado en expensas B y saldo mayor a cero recibe el
// recordatorio, con la cuota del mes y su deuda total. El mail sale al
// contacto de Propietarios cuya unidad funcional es la de la fila (ver
// utils/Contactos.js).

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
  funcion: "recordatorioExpensasB",
  programar: (trigger) =>
    trigger.onMonthDay(DIA_AVISO_B).atHour(HORA_AVISO_B),

  recordar(prueba) {
    const hoy = new Date();
    const mes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const bloque = ResumenExpensas.leerBloque(
      CONFIG.resumenExpensas.idPlanilla,
      String(mes.getFullYear()),
      MESES_[mes.getMonth()],
    );
    const mails = {};
    contactosPropietarios_().forEach((c) => {
      if (c.unidad) mails[c.unidad] = c.mail;
    });
    const cuota = ResumenExpensas.cuotas(bloque).B;
    const sinContacto = [];
    this.deudores(bloque).forEach((deudor) => {
      const destino = prueba ? null : mails[deudor.unidad];
      if (!prueba && !destino) return sinContacto.push(deudor.unidad);
      const titulo = "Aviso de expensas extraordinarias";
      enviarMail_({
        para: destino,
        prueba: prueba,
        asunto: (prueba ? "Prueba: " : "") + "Expensas extraordinarias de "
          + capitalizar_(nombreDelMes_(mes)) + FIRMA_ASUNTO,
        titulo: titulo,
        plantilla: "recordatorio-expensas-b/Contenido",
        datos: {
          nombre: deudor.nombre,
          mes: nombreDelMes_(mes),
          mensual: formatearPesos_(cuota),
          total: deudor.deuda > 0
            ? formatearPesos_(deudor.deuda + cuota)
            : null,
        },
      });
    });
    if (sinContacto.length) {
      throw new Error("No hay contacto con mail para las unidades "
        + sinContacto.join(", ") + ".");
    }
  },

  // Unidades sin pago de expensas B en el bloque y con saldo a pagar, con
  // su deuda B de meses anteriores.
  deudores(bloque) {
    return ResumenExpensas.unidades(bloque)
      .filter((u) => u.B.pagado <= 0 && u.B.saldo > 0)
      .map((u) => ({
        unidad: u.unidad,
        nombre: u.B.nombre,
        deuda: u.B.deuda + u.B.recargos,
      }));
  },
};
