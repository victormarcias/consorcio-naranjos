// Recordatorio de expensas a quienes deben las del mes actual. Las
// ordinarias (A) y las extraordinarias (B) van en mails separados: las A al
// habitante de la unidad y las B a su propietario (ver utils/Contactos.gs).
// Si el habitante no tiene mail, no hay aviso de las A.
//
// Usa la planilla del resumen de expensas: en el bloque del mes, la fila de
// cada unidad empieza con su número entre paréntesis, las columnas de
// expensas A y B tienen lo que pagó, las columnas Deuda A y Deuda B lo que
// arrastra de meses anteriores y la columna Recargos los recargos
// acumulados de las A. De cada tipo, lo que falta pagar es la deuda, más la
// cuota del mes, más los recargos, menos lo pagado en el mes. La cuota es el
// importe más repetido entre los pagos de quienes no arrastran deuda de ese
// tipo.
//
// Según el reglamento, las A vencen el día 10:
// - Después del vencimiento, la cuota del mes sin pagar suma un 20%, que no
//   se acumula. Hay aviso el mismo día 10, temprano, con el importe de hoy y
//   el de mañana.
// - Desde el mes siguiente, en lugar del 20% suma un 50%, que se acumula
//   con los de meses anteriores. Hay aviso el último día del mes, con el
//   importe de hoy y el del mes siguiente.
// Los pagos cubren primero lo más viejo. Las B no tienen recargos y su
// aviso sale el día 20.

// Puntos de entrada de los triggers.
function recordatorioExpensasA() {
  RecordatorioExpensas.recordar('A', {});
}

// Corre todos los días y solo avisa el último del mes.
function recordatorioExpensasAFinDeMes() {
  const manana = new Date();
  manana.setDate(manana.getDate() + 1);
  if (manana.getDate() !== 1) return;
  RecordatorioExpensas.recordar('A', {finDeMes: true});
}

function recordatorioExpensasB() {
  RecordatorioExpensas.recordar('B', {});
}

// Pruebas: los mismos mails, pero todos a CONFIG.testEmail, sin copia, y no
// a los habitantes ni a los propietarios. La de las A manda el aviso del
// día del vencimiento y el de fin de mes, sea el día que sea.
function recordatorioExpensasATest() {
  RecordatorioExpensas.recordar('A', {prueba: true, venceHoy: true});
  RecordatorioExpensas.recordar('A', {prueba: true, finDeMes: true});
}

function recordatorioExpensasBTest() {
  RecordatorioExpensas.recordar('B', {prueba: true});
}

const RecordatorioExpensas = {
  // Tareas para utils/Tareas.gs, una por trigger.
  tareas() {
    const elDia = (dia, hora = 9) => (trigger) =>
      trigger.onMonthDay(dia).atHour(hora);
    return [
      {funcion: 'recordatorioExpensasA', programar: elDia(10, 7)},
      {funcion: 'recordatorioExpensasAFinDeMes',
        programar: (trigger) => trigger.everyDays(1).atHour(9)},
      {funcion: 'recordatorioExpensasB', programar: elDia(20)},
    ];
  },

  // Tipos de expensas, con sus columnas de la planilla contadas desde 0, los
  // contactos que reciben su aviso y el saludo. Con contactoObligatorio, una
  // unidad que debe y no tiene contacto es un error. Es una función porque
  // usa columnas de otras tareas, que todavía no existen cuando se carga
  // este archivo.
  tipos() {
    const [a, b] = ResumenExpensas.COLUMNAS;
    return {
      A: {nombre: 'ordinarias', pago: a.indice, deuda: 1,
        recargos: RecibosExpensas.COLUMNA_RECARGOS,
        vencimiento: {dia: 10, recargo: 20, recargoMesSiguiente: 50},
        contactos: contactosHabitantes_, saludo: 'Estimado/a'},
      B: {nombre: 'extraordinarias', pago: b.indice, deuda: 2,
        contactos: contactosPropietarios_,
        saludo: 'Estimado/a Propietario/a', contactoObligatorio: true},
    };
  },

  // Opciones: prueba, finDeMes y venceHoy, que fuerza el aviso del día del
  // vencimiento sea cual sea la fecha.
  recordar(letra, {prueba = false, finDeMes = false, venceHoy = false}) {
    const tipo = this.tipos()[letra];
    const hoy = new Date();
    const mes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const bloque = ResumenExpensas.leerBloque(
      CONFIG.resumenExpensas.idPlanilla, String(mes.getFullYear()),
      MESES_[mes.getMonth()]);
    const filas = bloque.filas.slice(bloque.inicio + 1, bloque.subtotal);
    const contactos = {};
    tipo.contactos().forEach((c) => {
      if (c.unidad && c.mail && !contactos[c.unidad]) {
        contactos[c.unidad] = c;
      }
    });
    const {dia} = tipo.vencimiento || {};
    const opciones = {
      finDeMes: finDeMes,
      venceHoy: venceHoy || (!finDeMes && hoy.getDate() === dia),
      vencido: finDeMes || (!venceHoy && hoy.getDate() > dia),
    };
    const sinContacto = [];
    this.deudores(filas, tipo).forEach((deudor) => {
      const contacto = contactos[deudor.unidad];
      if (!contacto && !tipo.contactoObligatorio) return;
      if (!contacto && !prueba) return sinContacto.push(deudor.unidad);
      const datos = this.datos(tipo, deudor,
        (contacto && contacto.nombre) || deudor.nombre, mes, opciones);
      const asunto = 'Expensas ' + tipo.nombre + ' de ' +
        capitalizar_(nombreDelMes_(mes)) +
        (opciones.finDeMes ? ': último día antes del recargo' :
          opciones.venceHoy ? ': vencen hoy' : '');
      enviarMail_({
        para: prueba ? null : contacto.mail,
        prueba: prueba,
        asunto: (prueba ? 'Prueba: ' : '') + asunto +
          ' - Consorcio Los Naranjos',
        titulo: 'Aviso de expensas ' + tipo.nombre,
        plantilla: 'recordatorio-expensas/Contenido',
        datos: datos,
      });
    });
    if (sinContacto.length) {
      throw new Error('No hay contacto con mail para las unidades ' +
        sinContacto.join(', ') + '.');
    }
  },

  // Datos de la plantilla, con los importes ya formateados. El detalle va de
  // lo más viejo a lo más nuevo, y las líneas que restan van marcadas. Los
  // porcentajes se aplican sobre la parte de la cuota del mes sin pagar.
  datos(tipo, deudor, nombre, mes, {venceHoy, vencido, finDeMes}) {
    const {cuota, deuda, recargos, pagado, pendiente} = deudor;
    const sobreCuota = (porcentaje) =>
      Math.min(cuota, pendiente) * porcentaje / 100;
    const {dia, recargo, recargoMesSiguiente} = tipo.vencimiento || {};
    const porVencido = vencido && recargo ? sobreCuota(recargo) : 0;
    const total = pendiente + porVencido;
    const esteMes = MESES_[mes.getMonth()];
    const lineas = [
      {titulo: deuda < 0 ? 'Saldo a favor' : 'Cuotas de meses anteriores',
        importe: deuda},
      {titulo: 'Recargos de meses anteriores', importe: recargos},
      {titulo: 'Cuota de ' + esteMes, importe: cuota},
      {titulo: 'Recargo ' + recargo + '% de ' + esteMes +
        ' (pasado el día ' + dia + ')', importe: porVencido},
      {titulo: 'Pagado en ' + esteMes, importe: -pagado},
    ];
    const siguiente = MESES_[(mes.getMonth() + 1) % 12];
    // Recargo que se viene: desde cuándo, cuánto y el importe que queda.
    const proximo = (desde, porcentaje, nota) => ({
      desde: desde,
      porcentaje: porcentaje,
      total: formatearPesos_(pendiente + sobreCuota(porcentaje)),
      nota: nota,
    });
    return {
      saludo: tipo.saludo,
      nombre: nombre,
      tipo: tipo.nombre,
      mes: esteMes,
      vencimiento: venceHoy ? 'Vencen hoy, día ' + dia + '.' :
        vencido && dia ? 'Vencieron el día ' + dia + '.' : null,
      total: formatearPesos_(total),
      detalle: lineas.filter((l) => l.importe !== 0).map((l) => ({
        titulo: l.titulo,
        importe: (l.importe < 0 ? '-$' : '$') +
          formatearPesos_(Math.abs(l.importe)),
      })),
      proximo: finDeMes ?
        proximo('el 1 de ' + siguiente, recargoMesSiguiente,
          'Sin contar la cuota de ' + siguiente + '.') :
        venceHoy ? proximo('mañana', recargo, null) : null,
    };
  },

  // Importe de la cuota de un tipo: el pago más repetido entre quienes no
  // arrastran deuda de ese tipo.
  cuota(filas, tipo) {
    const cantidades = {};
    filas
      .filter((f) => !(Number(f[tipo.deuda]) > 0) && Number(f[tipo.pago]) > 0)
      .forEach((f) => {
        cantidades[f[tipo.pago]] = (cantidades[f[tipo.pago]] || 0) + 1;
      });
    const [cuota] = Object.entries(cantidades)
      .sort((a, b) => b[1] - a[1])[0] || [];
    if (!cuota) {
      throw new Error('No se pudo saber la cuota de expensas ' + tipo.nombre +
        ': nadie al día la pagó todavía.');
    }
    return Number(cuota);
  },

  // Unidades con algo pendiente de ese tipo.
  deudores(filas, tipo) {
    const cuota = this.cuota(filas, tipo);
    const numero = (valor) => Number(valor) || 0;
    return filas
      .map((f) => {
        const datos = String(f[0]).match(/^\((\d+)\)\s*(.*)$/);
        if (!datos) return null;
        const deuda = numero(f[tipo.deuda]);
        const recargos = tipo.recargos ? numero(f[tipo.recargos]) : 0;
        const pagado = numero(f[tipo.pago]);
        return {
          unidad: Number(datos[1]),
          nombre: datos[2].trim(),
          cuota: cuota,
          deuda: deuda,
          recargos: recargos,
          pagado: pagado,
          pendiente: cuota + deuda + recargos - pagado,
        };
      })
      .filter((d) => d && d.pendiente > 0);
  },
};
