// Registro de tareas. Cada tarea es un objeto con:
// - funcion: nombre de la función global que corre el trigger.
// - programar(trigger): recibe un trigger temporal y le fija el horario.
// Es una función y no una constante porque Apps Script carga los archivos
// en orden y los objetos de cada tarea todavía no existen en este punto.
function tareas_() {
  return [
    CalculoUpacp,
    ResumenExpensas,
    ...RecordatorioExpensasA.tareas(),
    RecordatorioExpensasB,
    Comprobantes,
  ];
}

// La corre deploy.sh después de cada push: borra los triggers del proyecto
// y vuelve a instalar los de cada tarea, así que se puede correr siempre.
function configurar() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  tareas_().forEach((tarea) => {
    tarea.programar(ScriptApp.newTrigger(tarea.funcion).timeBased()).create();
  });
}
