// Los archivos de source/ comparten un scope global y no tienen imports. Al
// cargarlos en los tests, sus declaraciones quedan como exports y también en
// el scope global, para que las usen los demás archivos.
const DECLARACION = /^(?:async )?(?:function|const|let|class) (\w+)/gm;

export function appsScript() {
  return {
    name: "apps-script",
    enforce: "pre",
    transform(codigo, id) {
      if (!/\/source\/.*\.js$/.test(id)) return null;
      const nombres = [...codigo.matchAll(DECLARACION)]
        .map((m) => m[1])
        .filter((nombre) => !nombre.startsWith("stry"))
        .join(", ");
      return {
        code: `${codigo}\nexport { ${nombres} };\n`
          + `Object.assign(globalThis, { ${nombres} });\n`,
        map: null,
      };
    },
  };
}
