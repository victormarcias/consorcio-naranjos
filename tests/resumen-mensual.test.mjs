import { describe, expect, it } from "vitest";
import { ResumenMensual } from "../source/resumen-mensual/ResumenMensual.js";
import "../source/calculo-upacp/CalculoUpacp.js";

const gasto = (concepto, importe) => ["", concepto, "", "", importe];

// Gastos entre "Subtotal" y "Subtotal gastos", con importes en las dos.
const bloque = (...gastos) => ({
  filas: [gasto("Subtotal", 9), ...gastos, gasto("Subtotal gastos", 9)],
  subtotal: 0,
  subtotalGastos: gastos.length + 1,
});

describe("hayGastosCargados", () => {
  it.each([
    ["sin gastos", [], false],
    ["solo con el sueldo y el SAC",
      [gasto("Sueldo de Ana", 5), gasto("SAC de Ana", 3)], false],
    ["con otro gasto en cero o vacío",
      [gasto("Sueldo de Ana", 5), gasto("Luz", 0), gasto("Gas")], false],
    ["solo con un importe negativo", [gasto("Rendimientos", -5)], false],
    ["con otro gasto", [gasto("Sueldo de Ana", 5), gasto("Luz", 1)], true],
    ["con un gasto sin concepto", [gasto(undefined, 1)], true],
  ])("%s", (_, gastos, hay) => {
    expect(ResumenMensual.hayGastosCargados(bloque(...gastos))).toBe(hay);
  });
});
