// Sueldo mensual del encargado de limpieza de los espacios comunes, según
// la escala de sueldos mínimos de UPACP: quinta categoría (tareas
// generales), con retiro, valor hora. Con menos de 24 horas semanales el
// sueldo se liquida por hora, así que el total del mes es el valor hora
// por las horas trabajadas en el mes, más el adicional por antigüedad. En
// junio y diciembre se suma el aguinaldo (SAC, Ley 26.844): la mitad de la
// mejor remuneración mensual del semestre, que es la del mes en curso
// porque la escala y la antigüedad solo suben.
// El mail va a la cuenta del consorcio, con CONFIG.systemEmails en copia
// oculta, y la fecha de ingreso está en CONFIG.calculoUpacp (Config.gs).

// Punto de entrada del trigger.
function calculoUpacp() {
  CalculoUpacp.enviar();
}

const CalculoUpacp = {
  funcion: 'calculoUpacp',
  programar: (trigger) => trigger.onMonthDay(1).atHour(9),

  URL_ESCALA: 'https://upacp.org.ar/sueldos/',
  HORAS_MENSUALES: 32,
  CATEGORIA: 'Quinta categoría (tareas generales), con retiro',

  // Adicional por antigüedad: 1% por año completo, contado desde la fecha
  // de ingreso pero nunca antes del inicio fijado por la resolución de
  // UPACP.
  INICIO_ANTIGUEDAD: new Date(2020, 8, 1),
  PORCENTAJE_POR_ANIO: 1,

  // Meses (0 a 11) que llevan aguinaldo, y su porcentaje sobre el sueldo.
  MESES_CON_SAC: [5, 11],
  PORCENTAJE_SAC: 50,

  enviar() {
    const hoy = new Date();
    const escala = this.leerEscala();
    const basico = redondear_(escala.valorHora * this.HORAS_MENSUALES);
    const anios = this.aniosDeAntiguedad(hoy);
    const adicional = redondear_(
      basico * anios * this.PORCENTAJE_POR_ANIO / 100);
    const sueldo = redondear_(basico + adicional);
    const sac = this.MESES_CON_SAC.includes(hoy.getMonth()) ?
      redondear_(sueldo * this.PORCENTAJE_SAC / 100) : 0;
    const total = formatearPesos_(redondear_(sueldo + sac));
    const datos = {
      filas: [
        {
          concepto: 'Básico',
          detalle: this.HORAS_MENSUALES + ' h × $' +
            formatearPesos_(escala.valorHora),
          importe: formatearPesos_(basico),
        },
        {
          concepto: 'Antigüedad',
          detalle: anios + ' años × ' + this.PORCENTAJE_POR_ANIO + '%',
          importe: formatearPesos_(adicional),
        },
      ],
      total: total,
      categoria: this.CATEGORIA,
      vigencia: escala.vigencia,
      fuente: this.URL_ESCALA,
    };
    if (sac) {
      datos.filas.push({
        concepto: 'Aguinaldo (SAC)',
        detalle: this.PORCENTAJE_SAC + '% de $' + formatearPesos_(sueldo),
        importe: formatearPesos_(sac),
      });
    }
    enviarMail_({
      asunto: 'Sueldo de limpieza — ' + etiquetaDelMes_(hoy) + ': $' + total,
      titulo: 'Sueldo de ' + nombreDelMes_(hoy),
      plantilla: 'calculo-upacp/Contenido',
      datos: datos,
      texto: this.texto(nombreDelMes_(hoy), datos),
    });
  },

  // Cuerpo en texto plano, para los clientes de mail sin HTML.
  texto(mes, datos) {
    return [
      'Sueldo de ' + mes,
      datos.categoria + '.',
      '',
      ...datos.filas.map((f) =>
        f.concepto + ' (' + f.detalle + '): $' + f.importe),
      'Total: $' + datos.total,
      '',
      'Vigencia de la escala: ' + datos.vigencia,
      'Fuente: ' + datos.fuente,
    ].join('\n');
  },

  // Lee el bloque de la quinta categoría y devuelve su primer valor hora,
  // que es la columna "con retiro", junto con la vigencia de la escala.
  leerEscala() {
    const html = UrlFetchApp.fetch(this.URL_ESCALA).getContentText();
    const texto = htmlATexto_(html);

    const inicio = texto.indexOf('QUINTA CATEGORIA');
    if (inicio < 0) {
      throw new Error('No se encontró la quinta categoría en ' +
        this.URL_ESCALA);
    }
    const valor = texto.slice(inicio).match(/Hora:?\s*\$\s*([\d.,]+)/i);
    if (!valor) {
      throw new Error('No se encontró el valor hora en ' + this.URL_ESCALA);
    }

    const vigencia = texto.match(/A PARTIR DEL[^\n|]*?\d{4}/i);
    return {
      valorHora: leerPesos_(valor[1]),
      vigencia: vigencia ? vigencia[0].trim() : 'no indicada',
    };
  },

  // Años completos entre el inicio del cómputo y la fecha dada.
  aniosDeAntiguedad(fecha) {
    const [anio, mes, dia] = CONFIG.calculoUpacp.fechaDeIngreso
      .split('-').map(Number);
    const ingreso = new Date(anio, mes - 1, dia);
    const inicio = ingreso > this.INICIO_ANTIGUEDAD ?
      ingreso : this.INICIO_ANTIGUEDAD;

    let anios = fecha.getFullYear() - inicio.getFullYear();
    const cumplioEsteAnio = fecha.getMonth() > inicio.getMonth() ||
      (fecha.getMonth() === inicio.getMonth() &&
        fecha.getDate() >= inicio.getDate());
    if (!cumplioEsteAnio) anios -= 1;
    return Math.max(anios, 0);
  },
};
