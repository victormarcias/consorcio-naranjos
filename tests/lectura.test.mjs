import { describe, expect, it } from "vitest";
import {
  leerComprobante_,
  leerFecha_,
  repartirPago_,
  unidadDelAsunto_,
} from "../source/comprobantes/Lectura.js";

const FECHA_MAIL = new Date(2026, 11, 20, 10, 30);
const CUENTAS = { cuentasA: ["cuenta.uno"], cuentasB: ["000-111 222"] };
const leer = (texto, cuentas = CUENTAS) =>
  leerComprobante_(texto, cuentas, FECHA_MAIL);

describe("leerComprobante_", () => {
  it("lee todos los datos de un comprobante", () => {
    const texto = "Transferencia a CUENTA.UNO por $ 45.300,50 el 16/12/2026. "
      + "Número de operación: 12345678";
    expect(leer(texto)).toEqual({
      tipos: ["A"],
      montos: [45300.5],
      fecha: new Date(2026, 11, 16),
      operacion: "12345678",
    });
  });

  it("devuelve todo vacío y la fecha del mail si no hay texto", () => {
    expect(leer("")).toEqual({
      tipos: [], montos: [], fecha: FECHA_MAIL, operacion: null,
    });
  });

  it.each([
    ["cuenta uno", ["A"]],
    ["000111222", ["B"]],
    ["000.111-222 y cuenta.uno", ["A", "B"]],
    ["otra cuenta", []],
  ])("en %j reconoce las cuentas %j", (texto, tipos) => {
    expect(leer(texto).tipos).toEqual(tipos);
  });

  it("no reconoce cuentas vacías ni sin configurar", () => {
    expect(leer("texto", { cuentasA: [""] }).tipos).toEqual([]);
    expect(leer("texto stryker was here", {}).tipos).toEqual([]);
  });

  it.each([
    ["$1.234.567", [1234567]],
    ["$ 500", [500]],
    ["$500,5", [500.5]],
    ["$0", []],
    ["$ 100 y $100,00", [100]],
    ["$ 100 y $ 200", [100, 200]],
    ["1.000 sin signo", []],
    ["$1,234.50", [1.23]],
    ["$12.34", []],
    ["$1234.567", []],
  ])("en %j lee los montos %j", (texto, montos) => {
    expect(leer(texto).montos).toEqual(montos);
  });

  it.each([
    ["Operación 123456", "123456"],
    ["operacion n.º 1234567", "1234567"],
    ["TRANSACCIÓN: 654321", "654321"],
    ["transaccion 654321", "654321"],
    ["Referencia 111222", "111222"],
    ["Comprobante\n999888", "999888"],
    ["Operación 12345", null],
    ["Operación " + "x".repeat(29) + "123456", "123456"],
    ["Operación " + "x".repeat(30) + "123456", null],
    ["123456", null],
  ])("en %j lee la operación %j", (texto, operacion) => {
    expect(leer(texto).operacion).toBe(operacion);
  });
});

describe("leerFecha_", () => {
  it.each([
    "16/12/2026", "16-12-2026", "16/12/26", "16 de diciembre de 2026",
    "16 dic 2026", "16 DIC. 2026", "16/dic/2026", "16dic2026",
  ])("lee %j", (texto) => {
    expect(leerFecha_("Fecha: " + texto, FECHA_MAIL))
      .toEqual(new Date(2026, 11, 16));
  });

  it.each([
    ["ene", 0], ["feb", 1], ["mar", 2], ["abr", 3], ["may", 4], ["jun", 5],
    ["jul", 6], ["ago", 7], ["sep", 8], ["oct", 9], ["nov", 10],
    ["dic", 11],
  ])("reconoce el mes %s", (nombre, mes) => {
    expect(leerFecha_(`3 de ${nombre} de 2026`, new Date(2026, mes, 5)))
      .toEqual(new Date(2026, mes, 3));
  });

  it("saltea las fechas lejanas y toma la primera cercana", () => {
    const texto = "Alta 01/02/2020, pago 18/12/2026, vence 19/12/2026";
    expect(leerFecha_(texto, FECHA_MAIL)).toEqual(new Date(2026, 11, 18));
  });

  it.each([
    ["el límite de 60 días", "21/10/2026", new Date(2026, 9, 21, 1)],
    ["60 días justos", "21/10/2026", null],
    ["un día después del mail", "21/12/2026", null],
  ])("respeta %s", (_, texto, dentro) => {
    const mail = dentro ? new Date(2026, 11, 19, 23) : new Date(2026, 11, 20);
    const esperada = dentro ? new Date(2026, 9, 21) : mail;
    expect(leerFecha_(texto, mail)).toEqual(esperada);
  });

  it("lee la fecha del mismo día del mail", () => {
    expect(leerFecha_("20/12/2026", FECHA_MAIL))
      .toEqual(new Date(2026, 11, 20));
  });

  it("devuelve la del mail si no hay ninguna", () => {
    expect(leerFecha_("sin fecha", FECHA_MAIL)).toBe(FECHA_MAIL);
    expect(leerFecha_("", FECHA_MAIL)).toBe(FECHA_MAIL);
  });
});

describe("unidadDelAsunto_", () => {
  it.each([
    ["Pago depto 3", 3],
    ["UF 12", 12],
    ["uf3", 3],
    ["Dpto. 4 diciembre", 4],
    ["departamento 5", 5],
    ["unidad 6", 6],
    ["depto 123", null],
    ["depto", null],
    ["pago 3", null],
    ["", null],
    [null, null],
    [undefined, null],
  ])("en %j lee %j", (asunto, unidad) => {
    expect(unidadDelAsunto_(asunto)).toBe(unidad);
  });
});

describe("repartirPago_", () => {
  const CUOTAS = { A: 100, B: 70 };
  const a = { unidad: 1, tipo: "A" };
  const b = { unidad: 1, tipo: "B" };
  const repartir = (tipos, montos, unidades) =>
    repartirPago_({ tipos, montos }, unidades, CUOTAS);
  const DUDOSO = "No se puede saber a qué unidad o expensa corresponde.";

  it("anota el pago en la única expensa posible", () => {
    expect(repartir(["A"], [45], [a, b]))
      .toEqual({ pagos: [{ ...a, monto: 45 }] });
  });

  it("reparte la suma de las dos cuotas", () => {
    expect(repartir(["A", "B"], [170], [b, a])).toEqual({
      pagos: [{ ...a, monto: 100 }, { ...b, monto: 70 }],
    });
  });

  it.each([
    [100, "A"], [200, "A"], [70, "B"], [140, "B"],
  ])("asigna %d a la expensa %s", (monto, tipo) => {
    expect(repartir(["A", "B"], [monto], [a, b]))
      .toEqual({ pagos: [{ unidad: 1, tipo, monto }] });
  });

  it.each([
    ["no es múltiplo de ninguna cuota", 55, [a, b]],
    ["es múltiplo de las dos cuotas", 700, [a, b]],
    ["hay dos unidades de la misma expensa", 100, [a, { ...a, unidad: 2 }]],
    ["hay dos unidades A y una B", 170, [a, { ...a, unidad: 2 }, b]],
    ["hay una unidad A y dos B", 170, [a, b, { ...b, unidad: 2 }]],
  ])("no decide si %s", (_, monto, unidades) => {
    expect(repartir(["A", "B"], [monto], unidades)).toEqual({ error: DUDOSO });
  });

  it("no decide si el remitente no paga esa expensa", () => {
    expect(repartir(["B"], [70], [a])).toEqual({ error: DUDOSO });
  });

  it.each([
    [[], [100], [a], "La cuenta destino no es del consorcio."],
    [["A"], [], [a], "No se lee el importe."],
    [["A"], [1, 2], [a], "Hay más de un importe en el comprobante."],
    [["A"], [100], [], "No se conoce al remitente."],
  ])("con %j, %j y %j explica el error", (tipos, montos, unidades, error) => {
    expect(repartir(tipos, montos, unidades)).toEqual({ error });
  });
});
