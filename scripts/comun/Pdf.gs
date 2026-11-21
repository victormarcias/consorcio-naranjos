// Une PDFs en uno solo, en el orden recibido. Devuelve una promesa del blob:
// pdf-lib es asíncrona y Apps Script termina la ejecución recién cuando se
// resuelven todas las promesas.
async function unirPdfs_(blobs) {
  const unido = await PDFLib.PDFDocument.create();
  for (const blob of blobs) {
    // getBytes() devuelve bytes con signo: pdf-lib pide un Uint8Array.
    const origen = await PDFLib.PDFDocument.load(
      new Uint8Array(blob.getBytes()));
    const paginas = await unido.copyPages(origen, origen.getPageIndices());
    paginas.forEach((pagina) => unido.addPage(pagina));
  }
  return Utilities.newBlob(await unido.save(), 'application/pdf');
}
