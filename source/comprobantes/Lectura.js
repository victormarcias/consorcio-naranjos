// Lectura del texto de un comprobante de transferencia. No usa servicios de
// Google, así que corre también fuera de Apps Script.

// Datos del comprobante:
// - tipos: expensas ('A', 'B') cuya cuenta de destino aparece en el texto.
// - montos: importes distintos, en pesos, con punto de miles y coma
//   decimal. Otro formato no cuenta.
// - fecha: la de la transferencia, o la del mail si no se lee una cercana.
// - operacion: número de operación, o null.
function leerComprobante_(texto, { cuentasA = [], cuentasB = [] }, fechaMail) {
  const compacto = (t) => t.toLowerCase().replace(/[\s.-]/g, "");
  const corrido = compacto(texto);
  const nombra = (cuentas) =>
    cuentas.some((c) => c && corrido.includes(compacto(c)));
  const montos = [...texto.matchAll(
    /\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?!\.?\d)(?:,(\d{1,2}))?/g,
  )]
    .map((m) => Number(m[1].replace(/\./g, "") + "." + (m[2] || "0")))
    .filter((n) => n > 0);
  const operacion = texto.match(new RegExp(
    "(?:operaci[oó]n|transacci[oó]n|referencia|comprobante)"
    + "\\D{0,30}?(\\d{6,})",
    "i",
  ));
  return {
    tipos: [["A", cuentasA], ["B", cuentasB]]
      .filter(([, cuentas]) => nombra(cuentas)).map(([tipo]) => tipo),
    montos: [...new Set(montos)],
    fecha: leerFecha_(texto, fechaMail),
    operacion: operacion ? operacion[1] : null,
  };
}

// Primera fecha del texto entre 60 días antes del mail y el día del mail.
// Acepta 16/12/2026, 16 de diciembre de 2026 y 16 dic 2026.
function leerFecha_(texto, fechaMail) {
  const meses = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];
  const patron = new RegExp("\\b(\\d{1,2})(?:[/-](\\d{1,2})[/-]|"
    + "\\s*(?:de\\s+|/)?(" + meses.join("|") + ")[a-z]*\\.?\\s*(?:de\\s+|/)?)"
    + "(\\d{4}|\\d{2})\\b", "gi");
  const dia = 24 * 60 * 60 * 1000;
  for (const m of texto.matchAll(patron)) {
    const mes = m[2] ? Number(m[2]) - 1 : meses.indexOf(m[3].toLowerCase());
    const anio = Number(m[4].length === 2 ? "20" + m[4] : m[4]);
    const fecha = new Date(anio, mes, Number(m[1]));
    const atraso = fechaMail - fecha;
    if (atraso > -dia && atraso < 60 * dia) return fecha;
  }
  return fechaMail;
}

// Unidad indicada en un asunto, como "depto 3" o "UF 3", o null.
function unidadDelAsunto_(asunto) {
  const m = String(asunto || "").match(
    /\b(?:uf|depto|dpto|departamento|unidad)\.?\s*(\d{1,2})\b/i,
  );
  return m ? Number(m[1]) : null;
}

// Decide qué se anota: {pagos: [{unidad, tipo, monto}]} o {error}. Si quien
// manda paga las dos expensas y la cuenta no alcanza para distinguirlas,
// decide el monto: la suma de las dos cuotas se reparte, y un múltiplo de
// una sola cuota va a esa.
function repartirPago_({ tipos, montos }, unidades, cuotas) {
  if (!tipos.length) return { error: "La cuenta destino no es del consorcio." };
  if (montos.length !== 1) {
    return {error: montos.length
      ? "Hay más de un importe en el comprobante."
      : "No se lee el importe."};
  }
  if (!unidades.length) return { error: "No se conoce al remitente." };
  const monto = montos[0];
  const posibles = unidades.filter((u) => tipos.includes(u.tipo));
  if (posibles.length === 1) {
    return { pagos: [{ ...posibles[0], monto: monto }] };
  }
  const a = posibles.filter((u) => u.tipo === "A");
  const b = posibles.filter((u) => u.tipo === "B");
  if (a.length === 1 && b.length === 1) {
    if (monto === cuotas.A + cuotas.B) {
      return {
        pagos: [
          { ...a[0], monto: cuotas.A },
          { ...b[0], monto: cuotas.B },
        ],
      };
    }
    const justos = [a[0], b[0]].filter((u) => monto % cuotas[u.tipo] === 0);
    if (justos.length === 1) return { pagos: [{ ...justos[0], monto: monto }] };
  }
  return { error: "No se puede saber a qué unidad o expensa corresponde." };
}
