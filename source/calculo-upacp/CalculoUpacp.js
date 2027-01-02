// ================ VALORES A AJUSTAR ================
const DIA_AVISO_SUELDO = 1;
const HORA_AVISO_SUELDO = 9;
const HORAS_MENSUALES = 32;
const URL_ESCALA = "https://upacp.org.ar/sueldos/";
const CATEGORIA = "Quinta categoría (tareas generales), con retiro";
const CATEGORIA_EN_LA_ESCALA = "QUINTA CATEGORIA";
// La antigüedad no cuenta antes de esta fecha (los meses van de 0 a 11).
const INICIO_ANTIGUEDAD = new Date(2020, 8, 1);
const PORCENTAJE_POR_ANIO = 1;
const MESES_CON_SAC = [5, 11]; // junio y diciembre
const PORCENTAJE_SAC = 50;
// El sueldo y el SAC van al múltiplo más cercano de este monto.
const REDONDEO_SUELDO = 1000;
// ===================================================

// Sueldo mensual del encargado de limpieza de los espacios comunes, según
// la escala de sueldos mínimos de UPACP: quinta categoría (tareas
// generales), con retiro, valor hora. Con menos de 24 horas semanales el
// sueldo se liquida por hora, así que el total del mes es el valor hora
// por las horas trabajadas en el mes, más el adicional por antigüedad. En
// junio y diciembre se suma el aguinaldo (SAC, Ley 26.844): la mitad de la
// mejor remuneración mensual del semestre, que es la del mes en curso
// porque la escala y la antigüedad solo suben.
// El sueldo y el aguinaldo se anotan en sus filas de gastos de expensas A
// del mes, en la planilla de CONFIG.resumenMensual, si están vacías. El mail
// dice si quedaron anotados, y sale aunque la planilla falle.
// El mail va a la cuenta del consorcio, con CONFIG.admin en copia
// oculta, y la fecha de ingreso está en CONFIG.calculoUpacp (Config.js).

// Punto de entrada del trigger.
function calculoUpacp() {
  CalculoUpacp.enviar(false);
}

// Prueba: el mismo mail, solo a CONFIG.testEmail y sin tocar la planilla.
function calculoUpacpTest() {
  CalculoUpacp.enviar(true);
}

const CalculoUpacp = {
  funcion: "calculoUpacp",
  programar: (trigger) =>
    trigger.onMonthDay(DIA_AVISO_SUELDO).atHour(HORA_AVISO_SUELDO),

  enviar(prueba) {
    const hoy = new Date();
    const escala = this.leerEscala();
    const basico = redondear_(escala.valorHora * HORAS_MENSUALES);
    const anios = this.aniosDeAntiguedad(hoy);
    const adicional = redondear_(
      basico * anios * PORCENTAJE_POR_ANIO / 100,
    );
    const exacto = redondear_(basico + adicional);
    const sueldo = this.redondearSueldo(exacto);
    const sac = MESES_CON_SAC.includes(hoy.getMonth())
      ? this.redondearSueldo(sueldo * PORCENTAJE_SAC / 100)
      : 0;
    const total = formatearPesos_(sueldo + sac);
    const datos = {
      filas: [
        {
          concepto: "Básico",
          detalle: HORAS_MENSUALES + " h × $"
            + formatearPesos_(escala.valorHora),
          importe: formatearPesos_(basico),
        },
        {
          concepto: "Antigüedad",
          detalle: anios + " años × " + PORCENTAJE_POR_ANIO + "%",
          importe: formatearPesos_(adicional),
        },
        {
          concepto: "Redondeo",
          detalle: "Al múltiplo más cercano de $"
            + formatearPesos_(REDONDEO_SUELDO),
          importe: formatearPesos_(redondear_(sueldo - exacto)),
        },
      ],
      total: total,
      categoria: CATEGORIA,
      vigencia: escala.vigencia,
      fuente: URL_ESCALA,
      planilla: prueba ? "" : this.anotar(hoy, sueldo, sac),
    };
    if (sac) {
      datos.filas.push({
        concepto: "Aguinaldo (SAC)",
        detalle: PORCENTAJE_SAC + "% de $" + formatearPesos_(sueldo)
          + ", redondeado",
        importe: formatearPesos_(sac),
      });
    }
    enviarMail_({
      prueba: prueba,
      asunto: (prueba ? "Prueba: " : "") + "Sueldo de limpieza — "
        + etiquetaDelMes_(hoy) + ": $" + total,
      titulo: "Sueldo de " + nombreDelMes_(hoy),
      plantilla: "calculo-upacp/Contenido",
      datos: datos,
      texto: this.texto(nombreDelMes_(hoy), datos),
    });
  },

  redondearSueldo(monto) {
    return Math.round(monto / REDONDEO_SUELDO) * REDONDEO_SUELDO;
  },

  // Anota el sueldo y, si hay, el aguinaldo en el bloque del mes. Solo
  // escribe en celdas vacías, y nada si falta alguna fila. Devuelve el
  // resultado en palabras, para el mail.
  anotar(fecha, sueldo, sac) {
    try {
      const bloque = bloqueDelMes_(fecha);
      const columna = COLUMNAS_PLANILLA.A.pagado;
      const gastos = [
        { patron: FILA_SUELDO, nombre: "sueldo", importe: sueldo },
        { patron: FILA_SAC, nombre: "SAC", importe: sac },
      ].filter((gasto) => gasto.importe).map(({ patron, nombre, importe }) => {
        const fila = bloque.filas.findIndex((f, i) => i > bloque.subtotal
          && i < bloque.subtotalGastos
          && patron.test(String(f[COLUMNAS_PLANILLA.etiqueta] ?? "").trim()));
        if (fila < 0) throw new Error("No está la fila del " + nombre + ".");
        return { fila: fila, importe: importe };
      });
      const vacias = gastos.filter(({ fila }) =>
        (bloque.filas[fila][columna] ?? "") === "");
      if (!vacias.length) {
        return "La planilla ya tenía el monto cargado y no se cambió.";
      }
      Sheets.Spreadsheets.Values.batchUpdate({
        valueInputOption: "RAW",
        data: vacias.map(({ fila, importe }) => ({
          range: "'" + fecha.getFullYear() + "'!"
            + String.fromCharCode(65 + columna) + (fila + 1),
          values: [[importe]],
        })),
      }, CONFIG.resumenMensual.idPlanilla);
      return vacias.length < gastos.length
        ? "Anotado en la planilla, salvo lo que ya tenía un monto cargado."
        : "Anotado en la planilla de expensas.";
    } catch (error) {
      console.error(error);
      return "No se pudo anotar en la planilla, hay que cargarlo a mano: "
        + error.message;
    }
  },

  // Cuerpo en texto plano, para los clientes de mail sin HTML.
  texto(mes, datos) {
    return [
      "Sueldo de " + mes,
      datos.categoria + ".",
      "",
      ...datos.filas.map((f) =>
        f.concepto + " (" + f.detalle + "): $" + f.importe),
      "Total: $" + datos.total,
      ...(datos.planilla ? [datos.planilla] : []),
      "",
      "Vigencia de la escala: " + datos.vigencia,
      "Fuente: " + datos.fuente,
    ].join("\n");
  },

  // Lee el bloque de la quinta categoría y devuelve su primer valor hora,
  // que es la columna "con retiro", junto con la vigencia de la escala.
  leerEscala() {
    const html = UrlFetchApp.fetch(URL_ESCALA).getContentText();
    const texto = htmlATexto_(html);

    const inicio = texto.indexOf(CATEGORIA_EN_LA_ESCALA);
    if (inicio < 0) {
      throw new Error("No se encontró la quinta categoría en "
        + URL_ESCALA);
    }
    const valor = texto.slice(inicio).match(/Hora:?\s*\$\s*([\d.,]+)/i);
    if (!valor) {
      throw new Error("No se encontró el valor hora en " + URL_ESCALA);
    }

    const vigencia = texto.match(/A PARTIR DEL[^\n|]*?\d{4}/i);
    return {
      valorHora: leerPesos_(valor[1]),
      vigencia: vigencia ? vigencia[0].trim() : "no indicada",
    };
  },

  // Años completos entre el inicio del cómputo y la fecha dada.
  aniosDeAntiguedad(fecha) {
    const [anio, mes, dia] = CONFIG.calculoUpacp.fechaDeIngreso
      .split("-").map(Number);
    const ingreso = new Date(anio, mes - 1, dia);
    const inicio = ingreso > INICIO_ANTIGUEDAD
      ? ingreso
      : INICIO_ANTIGUEDAD;

    let anios = fecha.getFullYear() - inicio.getFullYear();
    const cumplioEsteAnio = fecha.getMonth() > inicio.getMonth()
      || (fecha.getMonth() === inicio.getMonth()
        && fecha.getDate() >= inicio.getDate());
    if (!cumplioEsteAnio) anios -= 1;
    return Math.max(anios, 0);
  },
};
