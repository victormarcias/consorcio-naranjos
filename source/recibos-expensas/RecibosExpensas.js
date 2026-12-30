// ================ VALORES A AJUSTAR ================
// El PDF es una hoja del tamaño del recibo más el margen, en puntos.
const ANCHO_RECIBO = 311.6;
const MARGEN_RECIBO = 10;
// Inicio de la línea de base de cada dato, en píxeles de plantilla.png
// desde arriba a la izquierda, y tamaño de letra en píxeles.
const CAMPOS = [
  { campo: "fecha", x: 1115, y: 260 },
  { campo: "nombre", x: 400, y: 422 },
  { campo: "unidad", x: 1265, y: 422 },
  { campo: "suma", x: 400, y: 474 },
  { campo: "expensas", x: 410, y: 575 },
  { campo: "mes", x: 760, y: 575 },
  { campo: "recargo", x: 410, y: 625 },
];
const LETRA = 44;
// ===================================================

// Confirmaciones de pago. Cada pago que se anota desde la pestaña
// Comprobantes tiene la suya: el de expensas A, para quien habita la unidad;
// el de expensas B, para su propietario, sin recibo y con el logo de
// propietarios. Se manda sola si el pago llegó por mail de alguien de la
// unidad; si no, queda en los borradores de Gmail. Sin mail del contacto, el
// borrador queda dirigido a la cuenta del consorcio.
//
// En expensas A, el recibo en PDF va solo si el pago deja el saldo en cero o
// a favor. Si falta pagar algo, la confirmación dice cuánto.
//
// El nombre es el del habitante de la unidad (ver contactosHabitantes_ en
// utils/Contactos.js), o el de su fila si no hay contacto con nombre. El
// recibo lleva además el importe, separado en la parte que cubre la columna
// Recargos y el resto; el mes, y la fecha del día. El importe suma los pagos
// del mes que todavía no tenían recibo.
//
// El fondo es assets/plantilla.png, el recibo en blanco, que deploy.sh
// sube en base64 como Plantilla.html. Los datos se escriben encima, en las
// posiciones de CAMPOS.

const RecibosExpensas = {
  // Una confirmación por cada pago, de los que devuelve anotarPago_. Los que
  // traen enviar se mandan; el resto queda en borrador. Con prueba, cada una
  // va por mail a CONFIG.testEmail. Un pago que falla no frena a los demás:
  // el error sale al final.
  async entregar(pagos, prueba) {
    if (!pagos.length) return;
    const contactos = {
      A: this.porUnidad(contactosHabitantes_()),
      B: this.porUnidad(contactosPropietarios_()),
    };
    let falla;
    for (const pago of pagos) {
      try {
        await this.entregarUno(
          pago,
          contactos[pago.tipo][pago.unidad] || {},
          prueba,
        );
      } catch (error) {
        console.error("Confirmación de la unidad " + pago.unidad + ": "
          + error.message);
        falla = error;
      }
    }
    if (falla) throw falla;
  },

  // Un contacto por unidad, con preferencia por el que tiene mail.
  porUnidad(contactos) {
    const unidades = {};
    contactos.forEach((c) => {
      if (!unidades[c.unidad] || !unidades[c.unidad].mail) {
        unidades[c.unidad] = c;
      }
    });
    return unidades;
  },

  async entregarUno(pago, contacto, prueba) {
    const nombre = contacto.nombre || pago.nombre;
    const mes = nombreDelMes_(pago.mes);
    const ordinaria = pago.tipo === "A";
    const conRecibo = ordinaria && pago.saldo <= 0;
    const adjuntos = [];
    if (conRecibo) {
      const pdf = await this.armarPdf(this.datos(pago, nombre));
      pdf.setName("RECIBO - " + Utilities.formatDate(
        pago.mes,
        Session.getScriptTimeZone(),
        "yyyy.MM",
      ) + " - Unidad "
      + pago.unidad + ".pdf");
      adjuntos.push(pdf);
    }
    const titulo = conRecibo ? "Recibo de expensas" : "Pago registrado";
    const mail = {
      para: contacto.mail,
      asunto: (prueba ? "Prueba: " : "") + titulo + " de " + mes
        + FIRMA_ASUNTO,
      titulo: titulo,
      plantilla: "recibos-expensas/Contenido",
      datos: {
        nombre: nombre,
        mes: mes,
        importe: this.pesos(pago.monto),
        expensas: ordinaria ? "ordinarias" : "extraordinarias",
        conRecibo: conRecibo,
        pendiente: ordinaria && !conRecibo ? this.pesos(pago.saldo) : "",
      },
      adjuntos: adjuntos,
      dePropietarios: !ordinaria,
    };
    if (prueba) return enviarMail_({ ...mail, prueba: true });
    if (pago.enviar && contacto.mail) return enviarMail_(mail);
    crearBorrador_(mail);
  },

  // Importe sin centavos si son cero.
  pesos(valor) {
    return formatearPesos_(valor).replace(/,00$/, "");
  },

  // Textos del recibo. Si antes del pago había saldo, el recibo incluye lo ya
  // pagado en el mes, que no tenía recibo. Sin recargo, su línea queda en
  // blanco. El recargo es lo que el importe cubre de la columna Recargos.
  datos({ unidad, monto, previo, recargos, saldo, mes }, nombre) {
    const conRecibo = redondear_(saldo + monto) > 0 ? 0 : previo;
    const pagado = previo + monto;
    const suma = redondear_(pagado - conRecibo);
    const recargo = redondear_(Math.min(recargos, pagado)
      - Math.min(recargos, conRecibo));
    return {
      fecha: Utilities.formatDate(
        new Date(),
        Session.getScriptTimeZone(),
        "dd/MM/yy",
      ),
      nombre: nombre,
      unidad: String(unidad),
      suma: this.pesos(suma),
      expensas: this.pesos(suma - recargo),
      recargo: recargo > 0 ? this.pesos(recargo) : "",
      mes: capitalizar_(MESES_[mes.getMonth()]),
    };
  },

  async armarPdf(recibo) {
    const pdf = await PDFLib.PDFDocument.create();
    const plantilla = await pdf.embedPng(new Uint8Array(
      imagen_("recibos-expensas/Plantilla", "plantilla.png").getBytes(),
    ));
    const fuente = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
    const escala = ANCHO_RECIBO / plantilla.width;
    const alto = plantilla.height * escala;
    const pagina = pdf.addPage(
      [ANCHO_RECIBO + 2 * MARGEN_RECIBO, alto + 2 * MARGEN_RECIBO],
    );
    pagina.drawImage(plantilla, {
      x: MARGEN_RECIBO,
      y: MARGEN_RECIBO,
      width: ANCHO_RECIBO,
      height: alto,
    });
    CAMPOS.forEach((c) => {
      pagina.drawText(recibo[c.campo], {
        x: MARGEN_RECIBO + c.x * escala,
        y: MARGEN_RECIBO + alto - c.y * escala,
        size: LETRA * escala,
        font: fuente,
      });
    });
    const bytes = await pdf.save({ objectsPerTick: Infinity });
    return Utilities.newBlob(bytes, "application/pdf");
  },
};
