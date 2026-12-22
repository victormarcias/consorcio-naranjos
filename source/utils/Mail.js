// ================ VALORES A AJUSTAR ================
// Cierre del asunto de los avisos a vecinos.
const FIRMA_ASUNTO = " - Consorcio Los Naranjos";
// ===================================================

// Mails de las tareas, con la versión HTML armada sobre layout/Layout.html y
// una versión en texto plano. Los dos reciben:
// - asunto, titulo: asunto del mail y título del encabezado.
// - plantilla: ruta del contenido HTML de la tarea, sin extensión.
// - datos: objeto que recibe la plantilla.

// Manda el mail a para, o a la cuenta del consorcio, que corre el script, si
// no se pasa.
// - texto: cuerpo en texto plano. Si falta, sale del HTML.
// - adjuntos: blobs adjuntos.
// - prueba: va solo a CONFIG.testEmail, sin copia.
// - dePropietarios: firma con el logo de propietarios.
// CONFIG.admin va en copia oculta en todos los mails, para ver que salieron.
function enviarMail_({
  para,
  asunto,
  titulo,
  plantilla,
  datos,
  texto,
  adjuntos,
  prueba,
  dePropietarios,
}) {
  const contenido = evaluarPlantilla_(plantilla, datos);
  const destino = prueba ? CONFIG.testEmail : para || cuentaPropia_();
  const copia = prueba || destino === CONFIG.admin ? "" : CONFIG.admin;
  const cuerpo = texto || titulo + "\n\n" + textoPlano_(contenido);
  MailApp.sendEmail(destino, asunto, cuerpo, {
    htmlBody: armarHtml_(titulo, contenido),
    inlineImages: { logo: logo_(dePropietarios) },
    attachments: adjuntos,
    bcc: copia,
  });
}

// Deja el mail en los borradores de la cuenta que corre el script, dirigido
// a para, o a esa cuenta, para revisarlo y mandarlo a mano. El texto plano
// sale del HTML de la plantilla.
// - cco: mails que van en copia oculta.
// - adjuntos: blobs adjuntos.
// - dePropietarios: firma con el logo de propietarios.
function crearBorrador_({
  para,
  asunto,
  titulo,
  plantilla,
  datos,
  cco = [],
  adjuntos,
  dePropietarios,
}) {
  const contenido = evaluarPlantilla_(plantilla, datos);
  const texto = titulo + "\n\n" + textoPlano_(contenido);
  GmailApp.createDraft(para || cuentaPropia_(), asunto, texto, {
    htmlBody: armarHtml_(titulo, contenido),
    inlineImages: { logo: logo_(dePropietarios) },
    bcc: cco.join(","),
    attachments: adjuntos,
  });
}

function evaluarPlantilla_(plantilla, datos) {
  const contenido = HtmlService.createTemplateFromFile(plantilla);
  contenido.datos = datos;
  return contenido.evaluate().getContent();
}

function armarHtml_(titulo, contenido) {
  const layout = HtmlService.createTemplateFromFile("layout/Layout");
  layout.titulo = titulo;
  layout.contenido = contenido;
  return layout.evaluate().getContent();
}

// Una línea por fila, párrafo o salto, con las celdas de cada fila
// separadas por un espacio.
function textoPlano_(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\s+/g, " ")
    .replace(/<\/?(br|tr|div)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, "\"")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .split("\n")
    .map((linea) => linea.replace(/\s+/g, " ").trim())
    .join("\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

// Logo de la firma de los mails.
function logo_(dePropietarios) {
  return imagen_(
    dePropietarios ? "layout/LogoPropietarios" : "layout/Logo",
    "logo.png",
  );
}

// PNG subido como .html en base64: clasp solo sube scripts y .html, y
// deploy.sh convierte cada imagen.
function imagen_(archivo, nombre) {
  const base64 = HtmlService.createHtmlOutputFromFile(archivo)
    .getContent().trim();
  return Utilities.newBlob(Utilities.base64Decode(base64), "image/png", nombre);
}

function cuentaPropia_() {
  return Session.getEffectiveUser().getEmail();
}
