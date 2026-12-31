import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  anotarPago_,
  bloqueDelMes_,
  mesAPagar_,
} from "../source/comprobantes/AnotarPago.js";
import "../source/comprobantes/Registro.js";

const FECHA = new Date(2026, 11, 16);
const MARCAS = { anotado: "'Comprobantes'!I2", mes: "'Comprobantes'!E2" };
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

const anotar = (cambios = {}, marcas = MARCAS) =>
  anotarPago_({ unidad: 3, tipo: "A", monto: 100, ...cambios }, FECHA, marcas);

describe("anotarPago_", () => {
  it("suma el monto y escribe las marcas en la misma llamada", () => {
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
          { range: "'Comprobantes'!I2", values: [["'2026'!E5"]] },
          { range: "'Comprobantes'!E2", values: [[46357]] },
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

  it("sin marcas no escribe nada", () => {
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

describe("mesAPagar_", () => {
  const PAGO = { unidad: 3, tipo: "A" };
  const DICIEMBRE = new Date(2026, 11, 1);
  let saldos;

  // Pestañas de 2026 y 2027, con el saldo A de la unidad 3 en cada mes. El
  // saldo B es siempre 50.
  beforeEach(() => {
    saldos = { diciembre: 0, enero: 0, febrero: 100 };
    const bloque = (mes) => {
      const filasDelMes = planilla().slice(1);
      filasDelMes[0] = fila(mes);
      filasDelMes[3] = fila(
        "Perez, Ana",
        [0, 0, 0, saldos[mes]],
        ["Gil, Luis", 0, 0, 0, 50],
      );
      return filasDelMes;
    };
    Sheets.Spreadsheets.get = () => ({
      sheets: ["2026", "2027"].map((title) => ({ properties: { title } })),
    });
    get.mockImplementation((_, pestania) => ({
      values: pestania === "'2026'"
        ? bloque("diciembre")
        : [...bloque("enero"), ...bloque("febrero")],
    }));
  });

  it.each([
    ["el de la fecha si debe algo", { diciembre: 1 }, DICIEMBRE],
    ["el siguiente si está pago", { enero: 100 }, new Date(2027, 0, 1)],
    ["el siguiente si tiene saldo a favor",
      { diciembre: -5, enero: 100 }, new Date(2027, 0, 1)],
    ["el primero con saldo", {}, new Date(2027, 1, 1)],
    ["el de la fecha si no hay más meses", { febrero: 0 }, DICIEMBRE],
  ])("es %s", (_, cambios, mes) => {
    Object.assign(saldos, cambios);
    expect(mesAPagar_(PAGO, FECHA)).toEqual(mes);
  });

  it("avanza bien desde el último día de un mes", () => {
    saldos.enero = 100;
    expect(mesAPagar_(PAGO, new Date(2026, 11, 31)))
      .toEqual(new Date(2027, 0, 1));
  });

  it("mira el saldo de la expensa del pago", () => {
    expect(mesAPagar_({ ...PAGO, tipo: "B" }, FECHA)).toEqual(DICIEMBRE);
  });

  it("es el de la fecha si no existe la unidad", () => {
    expect(mesAPagar_({ ...PAGO, unidad: 99 }, FECHA)).toEqual(DICIEMBRE);
  });

  it("falla si la planilla no responde", () => {
    get.mockImplementation(() => {
      throw new Error("sin conexión");
    });
    expect(() => mesAPagar_(PAGO, FECHA)).toThrow("sin conexión");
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
