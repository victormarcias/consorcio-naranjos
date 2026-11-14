// Manda un mail a la cuenta que corre el script, con la versión HTML
// armada sobre comun/Layout.html y una versión en texto plano.
// - asunto, titulo: asunto del mail y título del encabezado.
// - plantilla: ruta del contenido HTML de la tarea, sin extensión.
// - datos: objeto que recibe la plantilla.
// - texto: cuerpo en texto plano.
function enviarMail_({asunto, titulo, plantilla, datos, texto}) {
  const contenido = HtmlService.createTemplateFromFile(plantilla);
  contenido.datos = datos;

  const layout = HtmlService.createTemplateFromFile('comun/Layout');
  layout.titulo = titulo;
  layout.contenido = contenido.evaluate().getContent();

  const destinatario = Session.getEffectiveUser().getEmail();
  MailApp.sendEmail(destinatario, asunto, texto, {
    htmlBody: layout.evaluate().getContent(),
  });
}
