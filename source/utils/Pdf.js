// Une PDFs en uno solo, en el orden recibido. Devuelve una promesa del blob:
// pdf-lib es asíncrona y Apps Script termina la ejecución recién cuando se
// resuelven todas las promesas.
// Apps Script no tiene setTimeout, que pdf-lib usa para ceder el turno en
// PDFs grandes: por eso lee y guarda sin ceder el turno.
async function unirPdfs_(blobs) {
  const unido = await PDFLib.PDFDocument.create();
  for (const blob of blobs) {
    // getBytes() devuelve bytes con signo: pdf-lib pide un Uint8Array.
    const origen = await PDFLib.PDFDocument.load(
      new Uint8Array(blob.getBytes()),
      { parseSpeed: PDFLib.ParseSpeeds.Fastest },
    );
    const paginas = await unido.copyPages(origen, origen.getPageIndices());
    paginas.forEach((pagina) => unido.addPage(pagina));
  }
  const bytes = await unido.save({ objectsPerTick: Infinity });
  return Utilities.newBlob(bytes, "application/pdf");
}
