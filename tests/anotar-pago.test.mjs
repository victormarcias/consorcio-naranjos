import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  anotarPago_,
  bloqueDelMes_,
} from "../source/comprobantes/AnotarPago.js";

const FECHA = new Date(2026, 11, 16);
const MARCA = "'Comprobantes'!I2";
let filas;
let get;
let batchUpdate;

// Fila de la planilla, con los datos de cada expensa en sus columnas.
const fila = (etiqueta, a = [], b = []) => ["", etiqueta, ...a, "", ...b];

// Bloque de diciembre: el mes en la fila 2 de la pestaña, las doce unidades
// y las filas de corte.
const planilla = () => [
  ["encabezado"],
  fila("diciembre"),
  ...Array.from({ length: 12 }, (_, i) => fila("Perez, Ana " + (i + 1))),
  fila("Subtotal"),
  fila("Subtotal gastos"),
  fila("Saldo a favor"),
  fila("Balance total"),
];

beforeEach(() => {
  filas = planilla();
  get = vi.fn(() => ({ values: filas }));
  batchUpdate = vi.fn();
  vi.stubGlobal("Sheets", {
    Spreadsheets: {
      get: () => ({
        sheets: [{ properties: { title: "2026", sheetId: 7 } }],
      }),
      Values: { get, batchUpdate },
    },
  });
});

const anotar = (cambios = {}, marca = MARCA) =>
  anotarPago_({ unidad: 3, tipo: "A", monto: 100, ...cambios }, FECHA, marca);

describe("anotarPago_", () => {
  it("suma el monto y escribe la marca en la misma llamada", () => {
    filas[4] = fila("Perez, Ana", [500, 20, 50, 470]);
    expect(anotar()).toEqual({
      unidad: 3,
      tipo: "A",
      monto: 100,
      mes: FECHA,
      celda: "'2026'!E5",
      previo: 50,
      recargos: 20,
      saldo: 370,
      nombre: "Ana Perez",
    });
    expect(batchUpdate).toHaveBeenCalledExactlyOnceWith(
      {
        valueInputOption: "RAW",
        data: [
          { range: "'2026'!E5", values: [[150]] },
          { range: MARCA, values: [["'2026'!E5"]] },
        ],
      },
      "planilla",
    );
  });

  it.each([
    [1, "A", "'2026'!E3"],
    [12, "A", "'2026'!E14"],
    [1, "B", "'2026'!K3"],
  ])("ubica la unidad %d, expensa %s, en %s", (unidad, tipo, celda) => {
    expect(anotar({ unidad, tipo }).celda).toBe(celda);
  });

  it("toma como cero la celda vacía", () => {
    expect(anotar().previo).toBe(0);
    expect(batchUpdate.mock.calls[0][0].data[0].values).toEqual([[100]]);
  });

  it("sin marca no escribe nada", () => {
    expect(anotar({}, null).celda).toBe("'2026'!E5");
    expect(batchUpdate).toHaveBeenCalledTimes(0);
  });

  it.each([0, -1, 13, 1.5, "3"])("rechaza la unidad %j", (unidad) => {
    expect(() => anotar({ unidad })).toThrow(
      "No se encuentra la unidad " + unidad + " en diciembre de 2026.",
    );
    expect(batchUpdate).toHaveBeenCalledTimes(0);
  });

  it("rechaza un bloque al que le falta una unidad", () => {
    filas.splice(5, 1);
    expect(() => anotar()).toThrow("No se encuentra la unidad 3");
    expect(batchUpdate).toHaveBeenCalledTimes(0);
  });

  it("rechaza una celda que no es un número", () => {
    filas[4] = fila("Perez, Ana", [0, 0, "pagado"]);
    expect(() => anotar()).toThrow("La celda del pago no tiene un número.");
    expect(batchUpdate).toHaveBeenCalledTimes(0);
  });

  it("falla si la planilla no responde", () => {
    get.mockImplementation(() => {
      throw new Error("sin conexión");
    });
    expect(() => anotar()).toThrow("sin conexión");
    expect(batchUpdate).toHaveBeenCalledTimes(0);
  });
});

describe("bloqueDelMes_", () => {
  it("lee el bloque del mes en la pestaña del año", () => {
    expect(bloqueDelMes_(FECHA)).toMatchObject({ inicio: 1, subtotal: 14 });
    expect(get).toHaveBeenCalledWith("planilla", "'2026'", {
      valueRenderOption: "UNFORMATTED_VALUE",
    });
  });

  it("falla si no está la pestaña del año", () => {
    expect(() => bloqueDelMes_(new Date(2027, 0, 1))).toThrow(
      "No está la pestaña 2027 en la planilla.",
    );
  });
});
