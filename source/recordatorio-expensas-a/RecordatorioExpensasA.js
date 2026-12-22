// ================ VALORES A AJUSTAR ================
const DIA_VENCIMIENTO_A = 10; // ese día sale el aviso
const HORA_AVISO_A = 7;
const RECARGO_A = 20; // % pasado el vencimiento
const RECARGO_MES_SIGUIENTE_A = 50; // % desde el mes siguiente
// ===================================================

// Recordatorio de las expensas ordinarias (A) al habitante de cada unidad
// que las debe (ver utils/Contactos.js). Si el habitante no tiene mail, no
// hay aviso.
//
// Usa la planilla del resumen de expensas (ver ResumenExpensas.js): la cuota
// está en la fila del mes, y cada unidad tiene lo que debe de meses
// anteriores, los recargos, lo que pagó en el mes y el saldo, que es lo que
// falta pagar.
//
// Según el reglamento:
// - Después del vencimiento, la cuota del mes sin pagar suma un recargo que
//   no se acumula. Hay aviso el mismo día, temprano, con el importe de hoy y
//   el de mañana.
// - Desde el mes siguiente, en lugar de ese recargo suma uno mayor, que se
//   acumula con los de meses anteriores. Hay aviso el último día del mes,
//   con el importe de hoy y el del mes siguiente.
// Los pagos cubren primero lo más viejo.

// Punto de entrada del trigger del vencimiento.
function recordatorioExpensasA() {
  RecordatorioExpensasA.recordar({});
}

// Corre todos los días y solo avisa el último del mes.
function recordatorioExpensasAFinDeMes() {
  const manana = new Date();
  manana.setDate(manana.getDate() + 1);
  if (manana.getDate() !== 1) return;
  RecordatorioExpensasA.recordar({ finDeMes: true });
}

// Prueba: los avisos del vencimiento y de fin de mes, sea el día que sea,
// todos a CONFIG.testEmail, sin copia, y no a los habitantes.
function recordatorioExpensasATest() {
  RecordatorioExpensasA.recordar({ prueba: true, venceHoy: true });
  RecordatorioExpensasA.recordar({ prueba: true, finDeMes: true });
}

const RecordatorioExpensasA = {
  // Tareas para utils/Tareas.js, una por trigger.
  tareas() {
    return [
      {funcion: "recordatorioExpensasA", programar: (trigger) =>
        trigger.onMonthDay(DIA_VENCIMIENTO_A).atHour(HORA_AVISO_A)},
      {funcion: "recordatorioExpensasAFinDeMes", programar: (trigger) =>
        trigger.everyDays(1).atHour(9)},
    ];
  },

  // venceHoy fuerza el aviso del día del vencimiento sea cual sea la fecha.
  recordar({ prueba = false, finDeMes = false, venceHoy = false }) {
    const hoy = new Date();
    const mes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const aviso = {
      finDeMes: finDeMes,
      venceHoy: venceHoy
        || (!finDeMes && hoy.getDate() === DIA_VENCIMIENTO_A),
      vencido: finDeMes || (!venceHoy && hoy.getDate() > DIA_VENCIMIENTO_A),
    };
    const habitantes = {};
    contactosHabitantes_().forEach((h) => {
      if (h.mail && !habitantes[h.unidad]) habitantes[h.unidad] = h;
    });
    const sufijo = aviso.finDeMes
      ? ": último día antes del recargo"
      : aviso.venceHoy ? ": vencen hoy" : "";
    this.deudores(mes).forEach((deudor) => {
      const habitante = habitantes[deudor.unidad];
      if (!habitante) return;
      enviarMail_({
        para: prueba ? null : habitante.mail,
        prueba: prueba,
        asunto: (prueba ? "Prueba: " : "") + "Expensas ordinarias de "
          + capitalizar_(nombreDelMes_(mes)) + sufijo
          + FIRMA_ASUNTO,
        titulo: "Aviso de expensas ordinarias",
        plantilla: "recordatorio-expensas-a/Contenido",
        datos: this.datos(
          deudor,
          habitante.nombre || deudor.nombre,
          mes,
          aviso,
        ),
      });
    });
  },

  // Unidades con algo pendiente en el bloque del mes.
  deudores(mes) {
    const bloque = ResumenExpensas.leerBloque(
      CONFIG.resumenExpensas.idPlanilla,
      String(mes.getFullYear()),
      MESES_[mes.getMonth()],
    );
    const cuota = ResumenExpensas.cuotas(bloque).A;
    return ResumenExpensas.unidades(bloque)
      .map((u) => ({ unidad: u.unidad, cuota: cuota, ...u.A }))
      .filter((d) => d.saldo > 0);
  },

  // Datos de la plantilla. El detalle va de lo más viejo a lo más nuevo, y
  // los porcentajes se aplican sobre la parte de la cuota sin pagar.
  datos(deudor, nombre, mes, { venceHoy, vencido, finDeMes }) {
    const { cuota, deuda, recargos, pagado, saldo: pendiente } = deudor;
    const sobreCuota = (porcentaje) =>
      Math.min(cuota, pendiente) * porcentaje / 100;
    const porVencido = vencido ? sobreCuota(RECARGO_A) : 0;
    const esteMes = MESES_[mes.getMonth()];
    const siguiente = MESES_[(mes.getMonth() + 1) % 12];
    // Recargo que se viene: desde cuándo, cuánto y el importe que queda.
    const proximo = (desde, porcentaje, nota) => ({
      desde: desde,
      porcentaje: porcentaje,
      total: formatearPesos_(pendiente + sobreCuota(porcentaje)),
      nota: nota,
    });
    const lineas = [
      {
        titulo: deuda < 0 ? "Saldo a favor" : "Saldo anterior",
        importe: deuda,
      },
      { titulo: "Recargos", importe: recargos },
      { titulo: "Cuota de " + esteMes, importe: cuota },
      {titulo: "Recargo " + RECARGO_A + "% de " + esteMes
        + " (pasado el día " + DIA_VENCIMIENTO_A + ")", importe: porVencido},
      { titulo: "Pagado en " + esteMes, importe: -pagado },
    ];
    return {
      nombre: nombre,
      mes: esteMes,
      vencimiento: venceHoy
        ? "Vencen hoy, día " + DIA_VENCIMIENTO_A + "."
        : vencido ? "Vencieron el día " + DIA_VENCIMIENTO_A + "." : null,
      total: formatearPesos_(pendiente + porVencido),
      detalle: lineas.filter((l) => l.importe !== 0).map((l) => ({
        titulo: l.titulo,
        importe: (l.importe < 0 ? "-$" : "$")
          + formatearPesos_(Math.abs(l.importe)),
      })),
      proximo: finDeMes
        ? proximo(
            "el 1 de " + siguiente,
            RECARGO_MES_SIGUIENTE_A,
            "Sin contar la cuota de " + siguiente + ".",
          )
        : venceHoy ? proximo("mañana", RECARGO_A, null) : null,
    };
  },
};
