// ================ VALORES A AJUSTAR ================
// Google permite pedir hasta 200 contactos de una vez.
const MAX_CONTACTOS = 100; // contactos que se leen de cada etiqueta
const MAX_ETIQUETAS = 100; // etiquetas que se leen de Google Contacts
// ===================================================

// Contactos de la etiqueta de propietarios (CONFIG.resumenExpensas
// .grupoContactos): el primer mail de cada uno y su unidad funcional, que
// es el número del título de la organización del contacto.
function contactosPropietarios_() {
  return contactosDeEtiqueta_(
    CONFIG.resumenExpensas.grupoContactos,
    "emailAddresses,organizations",
  )
    .filter((p) => (p.emailAddresses || []).length)
    .map((p) => ({ unidad: unidad_(p), mail: p.emailAddresses[0].value }));
}

// Contactos de la etiqueta de habitantes (CONFIG.recibosExpensas
// .grupoContactos) con unidad funcional, que es el número del título de la
// organización del contacto, su nombre y su primer mail, si tiene. Quien
// comparte la unidad con otro habitante no tiene título y queda afuera.
function contactosHabitantes_() {
  return contactosDeEtiqueta_(
    CONFIG.recibosExpensas.grupoContactos,
    "names,emailAddresses,organizations",
  )
    .map((p) => ({
      unidad: unidad_(p),
      nombre: ((p.names || [])[0] || {}).displayName || "",
      mail: ((p.emailAddresses || [])[0] || {}).value || null,
    }))
    .filter((c) => c.unidad);
}

// Número del título de la organización del contacto, o null si no tiene.
function unidad_(persona) {
  const titulo = ((persona.organizations || [])[0] || {}).title || "";
  const numero = titulo.match(/\d+/);
  return numero ? Number(numero[0]) : null;
}

// Personas de una etiqueta de Google Contacts, con los campos de la People
// API pedidos.
function contactosDeEtiqueta_(nombre, campos) {
  const grupo = (People.ContactGroups.list({ pageSize: MAX_ETIQUETAS })
    .contactGroups || []).find((g) => g.name === nombre);
  if (!grupo) {
    throw new Error("No está la etiqueta " + nombre + " en Contactos.");
  }
  const miembros = People.ContactGroups
    .get(grupo.resourceName, { maxMembers: MAX_CONTACTOS })
    .memberResourceNames || [];
  if (!miembros.length) {
    throw new Error("La etiqueta " + nombre + " no tiene contactos.");
  }
  return People.People.getBatchGet({
    resourceNames: miembros,
    personFields: campos,
  }).responses.map((r) => r.person);
}
