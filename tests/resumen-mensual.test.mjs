import { describe, expect, it, vi } from "vitest";
import {
  ResumenMensual,
  resumenMensual,
} from "../source/resumen-mensual/ResumenMensual.js";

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

describe("crear", () => {
  it("avisa que faltan datos si el mes solo tiene el sueldo", () => {
    vi.setSystemTime(new Date(2026, 5, 1, 9));
    vi.stubGlobal("Sheets", {
      Spreadsheets: {
        get: () => ({ sheets: [{ properties: { title: "2026" } }] }),
        Values: {
          get: () => ({
            values: [
              ["", "MAYO"],
              ["", "Subtotal"],
              gasto("Sueldo de Ana", 5),
              ["", "Subtotal gastos"],
              ["", "Saldo a favor"],
              ["", "Balance total"],
            ],
          }),
        },
      },
    });
    resumenMensual();
    expect(globalThis.enviarMail_).toHaveBeenCalledTimes(1);
    expect(globalThis.enviarMail_.mock.calls[0][0]).toMatchObject({
      prueba: false,
      titulo: "Faltan datos de mayo 2026",
      plantilla: "resumen-mensual/Aviso",
      datos: {
        motivo: "No hay gastos de expensas A de mayo además del sueldo.",
      },
    });
  });
});
