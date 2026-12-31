// ================ VALORES A AJUSTAR ================
const HORA_COMPROBANTES = 23; // corre una vez por día, en esa hora
const MAX_MAILS_COMPROBANTES = 30; // mails que se procesan por corrida
// Etiquetas de Gmail con el resultado de cada mail ya procesado.
const ETIQUETAS_COMPROBANTES = {
  anotado: "Comprobante", // además se archiva
  revisar: "Revisar",
  ignorado: "Procesado",
};
// ===================================================

// Carga de comprobantes de transferencia en la planilla de expensas. Lee los
// mails con adjuntos que llegan a la cuenta del consorcio, saca el texto de
// cada PDF o imagen con el OCR de Drive, agrega el pago a la pestaña
// Comprobantes y suma desde ahí las filas completas (Registro.js).
//
// La unidad es la del remitente, si está en CONFIG.comprobantes.remitentes.
// Un comprobante de CONFIG.admin es de la unidad del asunto: "depto 3" o
// "UF 3".
//
// Un pago se anota solo si todo cierra: se conoce la unidad, la cuenta
// destino es del consorcio, hay un único importe y el comprobante no se cargó
// antes. Va al mes de la fecha o, si ya está pago, al primero con saldo
// (mesAPagar_ en AnotarPago.js). Si algo no cierra, la fila queda sin unidad,
// para completar a mano, y llega un aviso a la cuenta del consorcio con el
// link al mail. La confirmación de un pago se manda sola si el remitente es de
// esa unidad; si no, queda en borradores (RecibosExpensas.js). Los adjuntos no
// se copian.
//
// CONFIG.comprobantes tiene las cuentas de destino, la fecha desde la que se
// leen los mails y "activo": en false, el trigger no hace nada y solo corre
// la prueba.

// Punto de entrada del trigger.
function comprobantes() {
  return Comprobantes.correr(false);
}

// Prueba: no anota ni etiqueta. Manda a CONFIG.testEmail lo que haría con
// cada comprobante, con el texto leído, y las confirmaciones que saldrían.
function comprobantesTest() {
  return Comprobantes.correr(true);
}

const Comprobantes = {
  funcion: "comprobantes",
  programar: (trigger) =>
    trigger.everyDays(1).atHour(HORA_COMPROBANTES),

  async correr(prueba) {
    const config = CONFIG.comprobantes;
    if (!config || !config.desde) {
      const falta = "Falta CONFIG.comprobantes en Config.js.";
      if (prueba) throw new Error(falta);
      return console.warn(falta);
    }
    if (!prueba && !config.activo) return;
    const candado = LockService.getScriptLock();
    if (!candado.tryLock(0)) return;
    try {
      const simulados = [];
      this.buscarMails(config.desde).forEach((id) =>
        this.procesarMail(id, prueba, simulados));
      const pagos = prueba ? simulados : Registro.anotarPendientes();
      await RecibosExpensas.entregar(
        pagos.map((p) => ({ ...p, enviar: this.esDelVecino(p) })),
        prueba,
      );
    } finally {
      candado.releaseLock();
    }
  },

  // Unidad y tipo de expensa de un remitente conocido.
  unidadesDe(mail) {
    return (CONFIG.comprobantes.remitentes || {})[String(mail).toLowerCase()]
      || [];
  },

  esAdmin(mail) {
    return String(mail).toLowerCase() === CONFIG.admin.toLowerCase();
  },

  // Si el pago lo mandó alguien de su unidad.
  esDelVecino({ remitente, unidad, tipo }) {
    return Boolean(remitente) && !this.esAdmin(remitente)
      && this.unidadesDe(remitente)
        .some((u) => u.unidad === unidad && u.tipo === tipo);
  },

  // Ids de los mails con adjuntos sin procesar, sin los que manda la propia
  // cuenta.
  buscarMails(desde) {
    const sinEtiquetas = Object.values(ETIQUETAS_COMPROBANTES)
      .map((e) => "-label:" + e).join(" ");
    const q = "has:attachment -from:me after:" + desde.replace(/-/g, "/")
      + " " + sinEtiquetas;
    const lista = Gmail.Users.Messages.list("me", {
      q: q,
      maxResults: MAX_MAILS_COMPROBANTES,
    });
    return (lista.messages || []).map((m) => m.id);
  },

  procesarMail(id, prueba, simulados) {
    const mail = Gmail.Users.Messages.get("me", id);
    const cabecera = (nombre) => ((mail.payload.headers || [])
      .find((h) => h.name.toLowerCase() === nombre) || {}).value || "";
    const remitente = (cabecera("from").match(/[^\s<>"]+@[^\s<>"]+/)
      || [""])[0].toLowerCase();
    const fechaMail = new Date(Number(mail.internalDate));
    let unidades;
    if (this.esAdmin(remitente)) {
      const unidad = unidadDelAsunto_(cabecera("subject"));
      unidades = unidad ? [{ tipo: "A", unidad }, { tipo: "B", unidad }] : [];
    } else {
      unidades = this.unidadesDe(remitente);
    }
    const resultados = this.adjuntos(id, mail.payload).map((adjunto) =>
      this.procesarAdjunto(adjunto, {
        link: "https://mail.google.com/mail/u/0/#all/" + mail.threadId,
        remitente: remitente,
        fecha: fechaMail,
        unidades,
      }, prueba, simulados)).filter(Boolean);
    if (prueba) return;
    const etiqueta = resultados.includes("revisar")
      ? "revisar"
      : resultados.includes("anotado") ? "anotado" : "ignorado";
    Gmail.Users.Messages.modify(
      {
        addLabelIds: [this.idEtiqueta(ETIQUETAS_COMPROBANTES[etiqueta])],
        removeLabelIds: etiqueta === "anotado" ? ["INBOX"] : [],
      },
      "me",
      id,
    );
  },

  // PDF e imágenes adjuntos, en cualquier nivel del mail.
  adjuntos(idMail, parte) {
    const propios = [];
    const esComprobante = /^(application\/pdf|image\/)/;
    if (parte.filename && esComprobante.test(parte.mimeType)) {
      let datos = parte.body.data || Gmail.Users.Messages.Attachments
        .get("me", idMail, parte.body.attachmentId).data;
      if (typeof datos === "string") {
        datos = Utilities.base64DecodeWebSafe(datos);
      }
      propios.push(Utilities.newBlob(datos, parte.mimeType, parte.filename));
    }
    return propios.concat(...(parte.parts || [])
      .map((p) => this.adjuntos(idMail, p)));
  },

  // Devuelve 'anotado', 'revisar' o null si el adjunto no es un comprobante.
  // Es comprobante si nombra una cuenta del consorcio, o si lo manda un
  // contacto y tiene un importe.
  // En una prueba, los pagos que anotaría se suman a simulados.
  procesarAdjunto(blob, mail, prueba, simulados) {
    const { link, remitente, fecha, unidades } = mail;
    let texto = "";
    let datos = { tipos: [], montos: [], fecha: fecha, operacion: null };
    let huellas = [];
    let pagos;
    let motivo;
    const guardado = PropertiesService.getScriptProperties();
    try {
      texto = this.leerTexto(blob);
      datos = leerComprobante_(texto, CONFIG.comprobantes, fecha);
      const conocido = unidades.length > 0;
      if (!datos.tipos.length && !(conocido && datos.montos.length)) {
        return null;
      }
      huellas = this.huellas(blob, datos.operacion);
      if (huellas.some((h) => guardado.getProperty(h))
        || (datos.operacion && Registro.tieneCodigo(datos.operacion))) {
        this.avisar(
          link,
          remitente,
          "El comprobante ya se había cargado.",
          prueba ? texto : "",
          prueba,
          datos,
        );
        return "revisar";
      }
      ({ pagos, error: motivo } = repartirPago_(
        datos,
        unidades,
        ResumenMensual.cuotas(bloqueDelMes_(datos.fecha)),
      ));
      if (pagos && prueba) {
        const nuevos = pagos.map((p) =>
          ({
            ...anotarPago_(p, mesAPagar_(p, datos.fecha)),
            remitente,
          }));
        simulados.push(...nuevos);
        motivo = "Se anotaría en "
          + nuevos.map((p) => p.celda).join(", ") + ".";
      }
    } catch (error) {
      console.error(error);
      if (!unidades.length) return null;
      pagos = undefined;
      motivo = "No se pudo procesar: " + error.message;
    }
    if (!prueba) {
      this.registrar(pagos, datos, remitente, link);
      (huellas.length ? huellas : this.huellas(blob, null))
        .forEach((h) => guardado.setProperty(h, PESTANIA_COMPROBANTES));
      if (pagos) return "anotado";
      motivo += " Completá la fila en la pestaña " + PESTANIA_COMPROBANTES
        + ".";
    }
    this.avisar(link, remitente, motivo, prueba ? texto : "", prueba, datos);
    return "revisar";
  },

  // Una fila por pago. Sin pagos, una sola sin unidad, que no se suma hasta
  // que se complete a mano.
  registrar(pagos, datos, remitente, link) {
    const { fecha, operacion, tipos, montos } = datos;
    const comunes = {
      fecha: fechaASerie_(
        fecha.getFullYear(),
        fecha.getMonth(),
        fecha.getDate(),
      ),
      remitente: remitente,
      codigo: operacion,
      mail: link,
    };
    const dudoso = {
      tipo: tipos.length === 1 ? tipos[0] : "",
      monto: montos.length === 1 ? montos[0] : "",
    };
    Registro.agregar((pagos || [dudoso]).map((p) => ({ ...comunes, ...p })));
  },

  // Claves para no cargar dos veces: el archivo y el número de operación.
  huellas(blob, operacion) {
    const md5 = Utilities.base64Encode(Utilities.computeDigest(
      Utilities.DigestAlgorithm.MD5,
      blob.getBytes(),
    ));
    return ["comprobante:" + md5]
      .concat(operacion ? ["operacion:" + operacion] : []);
  },

  // OCR de Drive: convierte el adjunto en un documento temporal, lee su
  // texto y lo borra. No se guarda ninguna copia del adjunto.
  leerTexto(blob) {
    const doc = Drive.Files.create(
      {
        name: "ocr-temporal",
        mimeType: "application/vnd.google-apps.document",
      },
      blob,
      { ocrLanguage: "es" },
    );
    try {
      return UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/"
        + doc.id + "/export?mimeType=text/plain", {
        headers: { Authorization: "Bearer " + ScriptApp.getOAuthToken() },
      }).getContentText();
    } finally {
      Drive.Files.remove(doc.id);
    }
  },

  avisar(link, remitente, motivo, texto, prueba, { tipos, montos, fecha }) {
    const filas = [
      { titulo: "Lo mandó", valor: remitente },
      {
        titulo: "Fecha",
        valor: Utilities.formatDate(
          fecha,
          Session.getScriptTimeZone(),
          "dd/MM/yyyy",
        ),
      },
      { titulo: "Expensas", valor: tipos.join(" y ") },
    ].filter((f) => f.valor);
    enviarMail_({
      prueba: prueba,
      asunto: (prueba ? "Prueba: " : "") + "Comprobante de " + remitente,
      titulo: "Comprobante de expensas",
      plantilla: "comprobantes/Contenido",
      datos: {
        link: link,
        motivo: motivo,
        texto: texto,
        importe: montos.length === 1 ? formatearPesos_(montos[0]) : "",
        filas: filas,
      },
    });
  },

  idEtiqueta(nombre) {
    const etiqueta = (Gmail.Users.Labels.list("me").labels || [])
      .find((e) => e.name === nombre);
    return (etiqueta || Gmail.Users.Labels.create({ name: nombre }, "me")).id;
  },
};
