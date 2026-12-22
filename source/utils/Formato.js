// ================ VALORES A AJUSTAR ================
const MESES_ = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
// ===================================================

// Formato argentino: punto para miles, coma para decimales.
function leerPesos_(valor) {
  return Number(valor.replace(/\./g, "").replace(",", "."));
}

function formatearPesos_(valor) {
  const [entero, decimales] = valor.toFixed(2).split(".");
  return entero.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + decimales;
}

function redondear_(valor) {
  return Math.round(valor * 100) / 100;
}

// Primer día del mes con ese número (1 a 12): el más reciente que no sea
// futuro.
function mesMasReciente_(nroMes) {
  const hoy = new Date();
  return new Date(
    hoy.getFullYear() - (nroMes > hoy.getMonth() + 1 ? 1 : 0),
    nroMes - 1,
    1,
  );
}

// Mes y año en palabras, en minúscula.
function nombreDelMes_(fecha) {
  return MESES_[fecha.getMonth()] + " " + fecha.getFullYear();
}

// Primera letra en mayúscula.
function capitalizar_(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// Mes y año como MM/AAAA.
function etiquetaDelMes_(fecha) {
  return Utilities.formatDate(fecha, Session.getScriptTimeZone(), "MM/yyyy");
}

// Saca tags y entidades de una página, y deja saltos de línea entre bloques.
function htmlATexto_(html) {
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(br|\/p|\/tr|\/td|\/th|\/div|\/h\d)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&deg;|&#176;/g, "°")
    .replace(/[ \t]+/g, " ");
}
