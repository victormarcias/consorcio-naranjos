// Contactos de la etiqueta de propietarios (CONFIG.resumenExpensas
// .grupoContactos): el primer mail de cada uno y su unidad funcional, que
// es el número del título de la organización del contacto.
function contactosPropietarios_() {
  const nombre = CONFIG.resumenExpensas.grupoContactos;
  const grupo = (People.ContactGroups.list({pageSize: 1000})
    .contactGroups || []).find((g) => g.name === nombre);
  if (!grupo) {
    throw new Error('No está la etiqueta ' + nombre + ' en Contactos.');
  }
  const miembros = People.ContactGroups
    .get(grupo.resourceName, {maxMembers: 1000})
    .memberResourceNames || [];
  if (!miembros.length) {
    throw new Error('La etiqueta ' + nombre + ' no tiene contactos.');
  }
  return People.People.getBatchGet({
    resourceNames: miembros,
    personFields: 'emailAddresses,organizations',
  }).responses
    .map((r) => r.person)
    .filter((p) => (p.emailAddresses || []).length)
    .map((p) => {
      const titulo = ((p.organizations || [])[0] || {}).title || '';
      const unidad = titulo.match(/\d+/);
      return {
        unidad: unidad ? Number(unidad[0]) : null,
        mail: p.emailAddresses[0].value,
      };
    });
}
