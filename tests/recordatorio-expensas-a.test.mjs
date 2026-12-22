import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  RecordatorioExpensasA,
  recordatorioExpensasA,
  recordatorioExpensasAFinDeMes,
  recordatorioExpensasATest,
} from "../source/recordatorio-expensas-a/RecordatorioExpensasA.js";

const MAYO = new Date(2026, 4, 1);
const DEUDOR = {
  unidad: 1, nombre: "Fila Uno", cuota: 1000, deuda: 0, recargos: 0,
  pagado: 0, saldo: 1000,
};
const AVISO = { venceHoy: false, vencido: false, finDeMes: false };
const datos = (deudor, aviso, mes = MAYO) => RecordatorioExpensasA.datos(
  { ...DEUDOR, ...deudor }, "Vecino", mes, { ...AVISO, ...aviso });

describe("datos", () => {
  it("sin vencer, cobra la cuota sin recargo", () => {
    expect(datos()).toEqual({
      nombre: "Vecino",
      mes: "mayo",
      vencimiento: null,
      total: "1.000,00",
      detalle: [{ titulo: "Cuota de mayo", importe: "$1.000,00" }],
      proximo: null,
    });
  });

  it("el día del vencimiento anuncia el 20% de mañana", () => {
    const { vencimiento, total, proximo } = datos({}, { venceHoy: true });
    expect(vencimiento).toBe("Vencen hoy, día 10.");
    expect(total).toBe("1.000,00");
    expect(proximo).toEqual({
      desde: "mañana", porcentaje: 20, total: "1.200,00", nota: null,
    });
  });

  it("vencida, suma el 20%", () => {
    expect(datos({}, { vencido: true })).toEqual({
      nombre: "Vecino",
      mes: "mayo",
      vencimiento: "Vencieron el día 10.",
      total: "1.200,00",
      detalle: [
        { titulo: "Cuota de mayo", importe: "$1.000,00" },
        {
          titulo: "Recargo 20% de mayo (pasado el día 10)",
          importe: "$200,00",
        },
      ],
      proximo: null,
    });
  });

  it("a fin de mes anuncia el 50% del mes siguiente", () => {
    const { total, proximo } = datos({}, { vencido: true, finDeMes: true });
    expect(total).toBe("1.200,00");
    expect(proximo).toEqual({
      desde: "el 1 de junio", porcentaje: 50, total: "1.500,00",
      nota: "Sin contar la cuota de junio.",
    });
  });

  it("después de diciembre viene enero", () => {
    const { proximo } = datos({}, { finDeMes: true }, new Date(2026, 11, 1));
    expect(proximo.desde).toBe("el 1 de enero");
  });

  it("no recarga la deuda anterior, solo la cuota", () => {
    const { total, detalle } = datos(
      { deuda: 2000, recargos: 500, saldo: 3500 }, { vencido: true });
    expect(total).toBe("3.700,00");
    expect(detalle).toEqual([
      { titulo: "Saldo anterior", importe: "$2.000,00" },
      { titulo: "Recargos", importe: "$500,00" },
      { titulo: "Cuota de mayo", importe: "$1.000,00" },
      {
        titulo: "Recargo 20% de mayo (pasado el día 10)",
        importe: "$200,00",
      },
    ]);
  });

  it("con un pago parcial, recarga solo lo que falta de la cuota", () => {
    const { total, detalle } = datos(
      { pagado: 600, saldo: 400 }, { vencido: true });
    expect(total).toBe("480,00");
    expect(detalle.at(-1)).toEqual(
      { titulo: "Pagado en mayo", importe: "-$600,00" });
  });

  it("muestra el saldo a favor en negativo", () => {
    expect(datos({ deuda: -300, saldo: 700 }).detalle[0]).toEqual(
      { titulo: "Saldo a favor", importe: "-$300,00" });
  });
});

describe("avisos", () => {
  const planilla = (mes) => [
    ["", mes, "", "", 1000],
    ["", "Uno, Fila", 0, 0, 0, 1000],
    ["", "Dos, Fila", 0, 0, 1000, 0],
    ["", "Tres, Fila", 0, 0, 0, 1000],
    ["", "Cuatro, Fila", 0, 0, 0, 1000],
    ["", "Subtotal"], ["", "Subtotal gastos"], ["", "Saldo a favor"],
    ["", "Balance total"],
  ];
  const enviados = () => globalThis.enviarMail_.mock.calls.map(([m]) => m);

  beforeEach(() => {
    vi.stubGlobal("Sheets", { Spreadsheets: {
      get: () => ({ sheets: [{ properties: { title: "2026", sheetId: 1 } }] }),
      Values: { get: () => ({ values: planilla("Mayo") }) },
    } });
    vi.stubGlobal("contactosHabitantes_", () => [
      { unidad: 1, nombre: "Vecino", mail: "uno@ejemplo.com" },
      { unidad: 1, nombre: "Otro", mail: "otro@ejemplo.com" },
      { unidad: 2, nombre: "Pago", mail: "dos@ejemplo.com" },
      { unidad: 3, nombre: "Sin mail", mail: "" },
      { unidad: 4, nombre: "", mail: "cuatro@ejemplo.com" },
    ]);
  });

  it("el día 10 avisa a quien debe y tiene mail", () => {
    vi.setSystemTime(new Date(2026, 4, 10, 7));
    recordatorioExpensasA();
    expect(enviados()).toHaveLength(2);
    expect(enviados()[0]).toEqual({
      para: "uno@ejemplo.com",
      prueba: false,
      asunto: "Expensas ordinarias de Mayo 2026: vencen hoy - Firma",
      titulo: "Aviso de expensas ordinarias",
      plantilla: "recordatorio-expensas-a/Contenido",
      datos: datos({}, { venceHoy: true }),
    });
    expect(enviados()[1].para).toBe("cuatro@ejemplo.com");
    expect(enviados()[1].datos.nombre).toBe("Fila Cuatro");
  });

  it.each([
    [9, null, "1.000,00"],
    [11, "Vencieron el día 10.", "1.200,00"],
  ])("el día %d el vencimiento es %j", (dia, vencimiento, total) => {
    vi.setSystemTime(new Date(2026, 4, dia, 7));
    recordatorioExpensasA();
    expect(enviados()[0].asunto)
      .toBe("Expensas ordinarias de Mayo 2026 - Firma");
    expect(enviados()[0].datos.vencimiento).toBe(vencimiento);
    expect(enviados()[0].datos.total).toBe(total);
  });

  it("el último día del mes avisa el recargo que viene", () => {
    vi.setSystemTime(new Date(2026, 4, 31, 9));
    recordatorioExpensasAFinDeMes();
    expect(enviados()[0].asunto).toBe("Expensas ordinarias de Mayo 2026: "
      + "último día antes del recargo - Firma");
    expect(enviados()[0].datos)
      .toEqual(datos({}, { vencido: true, finDeMes: true }));
  });

  it("no avisa a fin de mes si no es el último día", () => {
    vi.setSystemTime(new Date(2026, 4, 30, 9));
    recordatorioExpensasAFinDeMes();
    expect(enviados()).toEqual([]);
  });

  it("la prueba manda los dos avisos sin destinatario real", () => {
    vi.setSystemTime(new Date(2026, 4, 20, 9));
    recordatorioExpensasATest();
    expect(enviados().map((m) => [m.para, m.prueba])).toEqual(
      Array(4).fill([null, true]));
    expect(enviados()[0].asunto)
      .toBe("Prueba: Expensas ordinarias de Mayo 2026: vencen hoy - Firma");
    expect(enviados()[0].datos).toEqual(datos({}, { venceHoy: true }));
    expect(enviados()[2].datos)
      .toEqual(datos({}, { vencido: true, finDeMes: true }));
  });

  it("falla si la planilla no tiene el mes", () => {
    vi.setSystemTime(new Date(2026, 6, 10, 7));
    expect(() => recordatorioExpensasA())
      .toThrow("No está el bloque de julio en la pestaña 2026.");
  });
});

describe("tareas", () => {
  it("programa el vencimiento y la revisión diaria", () => {
    const atHour = vi.fn((hora) => hora);
    const trigger = {
      onMonthDay: vi.fn(() => ({ atHour })),
      everyDays: vi.fn(() => ({ atHour })),
    };
    const tareas = RecordatorioExpensasA.tareas();
    expect(tareas.map((t) => [t.funcion, t.programar(trigger)])).toEqual([
      ["recordatorioExpensasA", 7],
      ["recordatorioExpensasAFinDeMes", 9],
    ]);
    expect(trigger.onMonthDay).toHaveBeenCalledWith(10);
    expect(trigger.everyDays).toHaveBeenCalledWith(1);
  });
});
