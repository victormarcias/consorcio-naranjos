import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  fechaASerie_,
  mesDeSerie_,
  Registro,
} from "../source/comprobantes/Registro.js";

const ENCABEZADO = ["Fecha"];
const SERIE = 46372; // 16/12/2026
const ENERO = new Date(2027, 0, 1);
let valores;
let append;
let get;

beforeEach(() => {
  valores = [ENCABEZADO];
  get = vi.fn(() => ({ values: valores }));
  append = vi.fn();
  vi.stubGlobal("Sheets", { Spreadsheets: { Values: { get, append } } });
  vi.stubGlobal("anotarPago_", vi.fn((pago, mes, marcas) =>
    ({ ...pago, mes, marcas })));
  vi.stubGlobal("mesAPagar_", vi.fn(() => ENERO));
});

describe("fechas de la planilla", () => {
  it.each([
    [1899, 11, 30, 0],
    [1900, 0, 1, 2],
    [2026, 11, 16, SERIE],
  ])("%d-%d-%d es la serie %d y vuelve", (anio, mes, dia, serie) => {
    expect(fechaASerie_(anio, mes, dia)).toBe(serie);
    expect(mesDeSerie_(serie)).toEqual(new Date(anio, mes, 1));
  });

  it("ignora la hora de la serie", () => {
    const ultimoDia = fechaASerie_(2026, 10, 30);
    expect(mesDeSerie_(ultimoDia + 0.99)).toEqual(new Date(2026, 10, 1));
  });
});

describe("Registro.leer", () => {
  it("devuelve las filas sin el encabezado", () => {
    valores.push([1], [2]);
    expect(Registro.leer()).toEqual([[1], [2]]);
    expect(get).toHaveBeenCalledWith("planilla", "'Comprobantes'",
      { valueRenderOption: "UNFORMATTED_VALUE" });
  });

  it("devuelve una lista vacía si la pestaña está vacía", () => {
    valores = undefined;
    expect(Registro.leer()).toEqual([]);
  });
});

describe("Registro.tieneCodigo", () => {
  it("busca el código en las filas, aunque sea un número", () => {
    valores.push([], ["", "", "", "", "", "", 123456]);
    expect(Registro.tieneCodigo("123456")).toBe(true);
    expect(Registro.tieneCodigo("999")).toBe(false);
  });

  it("toma como vacío el código que falta", () => {
    valores.push([]);
    expect(Registro.tieneCodigo("")).toBe(true);
    expect(Registro.tieneCodigo("undefined")).toBe(false);
  });
});

describe("Registro.agregar", () => {
  it("ubica cada dato en su columna y deja vacío lo que falta", () => {
    Registro.agregar([
      { fecha: 1, unidad: 2, tipo: "A", monto: 0, codigo: "c" },
      { mes: 5, remitente: "r", mail: "m", anotado: null },
    ]);
    expect(append).toHaveBeenCalledExactlyOnceWith(
      {
        values: [
          [1, 2, "A", 0, "", "", "c", "", ""],
          ["", "", "", "", 5, "r", "", "m", ""],
        ],
      },
      "planilla", "'Comprobantes'", { valueInputOption: "RAW" },
    );
  });
});

describe("Registro.anotarPendientes", () => {
  const fila = (cambios = {}) => Object.values({
    fecha: SERIE, unidad: 3, tipo: "A", monto: 100, mes: "",
    remitente: "vecino", codigo: "", mail: "", anotado: "", ...cambios,
  });

  it("anota las filas completas y devuelve los pagos", () => {
    valores.push(fila(), fila({ unidad: "4", tipo: " b " }));
    expect(Registro.anotarPendientes()).toEqual([
      {
        unidad: 3, tipo: "A", monto: 100, mes: ENERO,
        marcas: {
          anotado: "'Comprobantes'!I2", mes: "'Comprobantes'!E2",
        },
        remitente: "vecino",
      },
      {
        unidad: 4, tipo: "B", monto: 100, mes: ENERO,
        marcas: {
          anotado: "'Comprobantes'!I3", mes: "'Comprobantes'!E3",
        },
        remitente: "vecino",
      },
    ]);
  });

  it("sin mes, lo busca desde el de la fecha", () => {
    valores.push(fila());
    Registro.anotarPendientes();
    expect(globalThis.mesAPagar_).toHaveBeenCalledExactlyOnceWith(
      { unidad: 3, tipo: "A", monto: 100 },
      new Date(2026, 11, 1),
    );
  });

  it("respeta el mes de la fila", () => {
    valores.push(fila({ mes: fechaASerie_(2026, 9, 1) }));
    expect(Registro.anotarPendientes()[0].mes).toEqual(new Date(2026, 9, 1));
    expect(globalThis.mesAPagar_).toHaveBeenCalledTimes(0);
  });

  it.each([
    ["ya está anotada", { anotado: "'2026'!E5" }],
    ["no tiene unidad", { unidad: "" }],
    ["no tiene tipo", { tipo: undefined }],
    ["tiene un tipo desconocido", { tipo: "C" }],
    ["tiene monto cero", { monto: 0 }],
    ["tiene monto negativo", { monto: -5 }],
    ["no tiene monto", { monto: "" }],
    ["tiene la fecha como texto", { fecha: "16/12/2026" }],
    ["no tiene fecha ni mes", { fecha: "" }],
  ])("saltea la fila que %s", (_, cambios) => {
    valores.push(fila(cambios));
    expect(Registro.anotarPendientes()).toEqual([]);
    expect(globalThis.anotarPago_).toHaveBeenCalledTimes(0);
  });

  it("sigue con las demás si una falla, y deja el error en el log", () => {
    const error = vi.spyOn(console, "error").mockReturnValue();
    globalThis.anotarPago_.mockImplementationOnce(() => {
      throw new Error("falla");
    });
    valores.push(fila(), fila({ unidad: 5 }));
    expect(Registro.anotarPendientes().map((p) => p.unidad)).toEqual([5]);
    expect(error).toHaveBeenCalledExactlyOnceWith(
      "'Comprobantes'!I2: falla");
  });
});
