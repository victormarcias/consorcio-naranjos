import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CalculoUpacp,
  calculoUpacp,
  calculoUpacpTest,
} from "../source/calculo-upacp/CalculoUpacp.js";
import "../source/comprobantes/AnotarPago.js";

const URL = "https://upacp.org.ar/sueldos/";
const PAGINA = "<h2>ESCALA A PARTIR DEL 1 DE MAYO DE 2026</h2>"
  + "<p>CUARTA CATEGORIA</p><td>Hora: $ 9.999,00</td>"
  + "<p>QUINTA CATEGORIA</p><td>Hora: $ 1.000,50</td>"
  + "<td>Hora: $ 2.000,00</td>";
const ANOTADO = "Anotado en la planilla de expensas.";
const YA_CARGADO = "La planilla ya tenía el monto cargado y no se cambió.";
const SIN_ANOTAR
  = "No se pudo anotar en la planilla, hay que cargarlo a mano: ";
let pagina;
let filas;
let batchUpdate;

// Bloque de un mes, desde la fila 2 de la pestaña: las filas de gastos van
// entre "Subtotal" (3) y "Subtotal gastos".
const planilla = (mes, ...gastos) => [
  [],
  ["", mes],
  ["", "Subtotal"],
  ...gastos,
  ["", "Subtotal gastos"],
  ["", "Saldo a favor"],
  ["", "Balance total"],
];

beforeEach(() => {
  pagina = PAGINA;
  vi.stubGlobal("UrlFetchApp", {
    fetch: vi.fn(() => ({ getContentText: () => pagina })),
  });
  filas = planilla("mayo", ["", "Luz"], ["", "Sueldo de Ana"]);
  batchUpdate = vi.fn();
  vi.stubGlobal("Sheets", {
    Spreadsheets: {
      get: () => ({ sheets: [{ properties: { title: "2026" } }] }),
      Values: { get: () => ({ values: filas }), batchUpdate },
    },
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const mailEnviado = () => globalThis.enviarMail_.mock.lastCall[0];

describe("leerEscala", () => {
  it("lee el primer valor hora de la quinta categoría y la vigencia", () => {
    expect(CalculoUpacp.leerEscala()).toEqual({
      valorHora: 1000.5,
      vigencia: "A PARTIR DEL 1 DE MAYO DE 2026",
    });
    expect(globalThis.UrlFetchApp.fetch).toHaveBeenCalledWith(URL);
  });

  it.each([
    ["QUINTA CATEGORIA Hora $1.000", 1000],
    ["QUINTA CATEGORIA hora:$1.000", 1000],
    ["QUINTA CATEGORIA Hora:  $  1.000", 1000],
  ])("acepta %j, sin vigencia", (texto, valorHora) => {
    pagina = texto;
    expect(CalculoUpacp.leerEscala())
      .toEqual({ valorHora, vigencia: "no indicada" });
  });

  it("falla si no está la categoría", () => {
    pagina = "Hora: $ 1.000";
    expect(() => CalculoUpacp.leerEscala())
      .toThrow("No se encontró la quinta categoría en " + URL);
  });

  it("falla si la categoría no tiene valor hora", () => {
    pagina = "Hora: $ 1.000 QUINTA CATEGORIA";
    expect(() => CalculoUpacp.leerEscala())
      .toThrow("No se encontró el valor hora en " + URL);
  });
});

describe("aniosDeAntiguedad", () => {
  it.each([
    ["el día antes de cumplir", new Date(2026, 2, 14), 3],
    ["el día que cumple", new Date(2026, 2, 15), 4],
    ["un mes antes, con el día pasado", new Date(2026, 1, 28), 3],
    ["un mes después, con el día por llegar", new Date(2026, 3, 1), 4],
    ["antes de entrar", new Date(2021, 0, 1), 0],
  ])("cuenta años completos %s", (_, fecha, anios) => {
    expect(CalculoUpacp.aniosDeAntiguedad(fecha)).toBe(anios);
  });

  it("no cuenta antes de septiembre de 2020", () => {
    globalThis.CONFIG.calculoUpacp.fechaDeIngreso = "2010-01-01";
    expect(CalculoUpacp.aniosDeAntiguedad(new Date(2026, 7, 31))).toBe(5);
    expect(CalculoUpacp.aniosDeAntiguedad(new Date(2026, 8, 1))).toBe(6);
  });
});

describe("enviar", () => {
  it("manda el sueldo con el básico y la antigüedad", () => {
    vi.setSystemTime(new Date(2026, 4, 1, 9));
    calculoUpacp();
    // 32 h × 1000,50 = 32.016,00; 4 años = 4% = 1.280,64
    expect(globalThis.enviarMail_).toHaveBeenCalledExactlyOnceWith({
      prueba: false,
      asunto: "Sueldo de limpieza — MM/yyyy@zona:5/2026: $33.000,00",
      titulo: "Sueldo de mayo 2026",
      plantilla: "calculo-upacp/Contenido",
      datos: {
        filas: [
          {
            concepto: "Básico",
            detalle: "32 h × $1.000,50",
            importe: "32.016,00",
          },
          {
            concepto: "Antigüedad",
            detalle: "4 años × 1%",
            importe: "1.280,64",
          },
          {
            concepto: "Redondeo",
            detalle: "Al múltiplo más cercano de $1.000,00",
            importe: "-296,64",
          },
        ],
        total: "33.000,00",
        categoria: "Quinta categoría (tareas generales), con retiro",
        vigencia: "A PARTIR DEL 1 DE MAYO DE 2026",
        fuente: URL,
        planilla: ANOTADO,
      },
      texto: [
        "Sueldo de mayo 2026",
        "Quinta categoría (tareas generales), con retiro.",
        "",
        "Básico (32 h × $1.000,50): $32.016,00",
        "Antigüedad (4 años × 1%): $1.280,64",
        "Redondeo (Al múltiplo más cercano de $1.000,00): $-296,64",
        "Total: $33.000,00",
        ANOTADO,
        "",
        "Vigencia de la escala: A PARTIR DEL 1 DE MAYO DE 2026",
        "Fuente: " + URL,
      ].join("\n"),
    });
  });

  it.each([[5, "junio"], [11, "diciembre"]])(
    "suma el aguinaldo en el mes %d (%s)", (mes) => {
      vi.setSystemTime(new Date(2026, mes, 1, 9));
      calculoUpacp();
      expect(mailEnviado().datos.filas[3]).toEqual({
        concepto: "Aguinaldo (SAC)",
        detalle: "50% de $33.000,00, redondeado",
        importe: "17.000,00",
      });
      expect(mailEnviado().datos.total).toBe("50.000,00");
    });

  it("marca el mail de prueba", () => {
    vi.setSystemTime(new Date(2026, 4, 1, 9));
    calculoUpacpTest();
    expect(mailEnviado().prueba).toBe(true);
    expect(mailEnviado().datos.planilla).toBe("");
    expect(mailEnviado().texto).toContain("Total: $33.000,00\n\nVigencia");
    expect(batchUpdate).toHaveBeenCalledTimes(0);
    expect(mailEnviado().asunto).toBe(
      "Prueba: Sueldo de limpieza — MM/yyyy@zona:5/2026: $33.000,00");
  });

  it("no manda nada si no se puede leer la escala", () => {
    pagina = "";
    expect(() => calculoUpacp()).toThrow("No se encontró");
    expect(globalThis.enviarMail_).toHaveBeenCalledTimes(0);
  });
});

describe("redondearSueldo", () => {
  it.each([[0, 0], [1499.99, 1000], [1500, 2000], [143727.52, 144000]])(
    "lleva %d a %d", (monto, redondeado) => {
      expect(CalculoUpacp.redondearSueldo(monto)).toBe(redondeado);
    });
});

describe("anotar", () => {
  const MAYO = new Date(2026, 4, 1, 9);
  const JUNIO = new Date(2026, 5, 1, 9);
  const SUELDO = ["", "Sueldo de Ana"];
  const SAC = ["", "SAC de Ana"];
  const escrito = () => batchUpdate.mock.calls[0][0].data;

  it("escribe el sueldo en la fila del mes", () => {
    expect(CalculoUpacp.anotar(MAYO, 33000, 0)).toBe(ANOTADO);
    expect(batchUpdate).toHaveBeenCalledExactlyOnceWith({
      valueInputOption: "RAW",
      data: [{ range: "'2026'!E5", values: [[33000]] }],
    }, "planilla");
  });

  it("escribe el aguinaldo en su fila", () => {
    filas = planilla("junio", SUELDO, [], SAC);
    expect(CalculoUpacp.anotar(JUNIO, 33000, 17000)).toBe(ANOTADO);
    expect(escrito()).toEqual([
      { range: "'2026'!E4", values: [[33000]] },
      { range: "'2026'!E6", values: [[17000]] },
    ]);
  });

  it("toma como vacía una celda con texto vacío", () => {
    filas = planilla("mayo", ["", " sueldo de Ana ", "", "", ""]);
    expect(CalculoUpacp.anotar(MAYO, 33000, 0)).toBe(ANOTADO);
  });

  it.each([30000, 0, "pagado"])("no toca una celda con %j", (valor) => {
    filas = planilla("mayo", [...SUELDO, "", "", valor]);
    expect(CalculoUpacp.anotar(MAYO, 33000, 0)).toBe(YA_CARGADO);
    expect(batchUpdate).toHaveBeenCalledTimes(0);
  });

  it("escribe solo el aguinaldo si el sueldo está cargado", () => {
    filas = planilla("junio", [...SUELDO, "", "", 30000], SAC);
    expect(CalculoUpacp.anotar(JUNIO, 33000, 17000)).toBe(
      "Anotado en la planilla, salvo lo que ya tenía un monto cargado.");
    expect(escrito()).toEqual([{ range: "'2026'!E5", values: [[17000]] }]);
  });

  it.each([
    ["sueldo", [["", "El sueldo"], ["", "Sueldos"], SAC]],
    ["SAC", [SUELDO, ["", "El SAC"], ["", "Saco"]]],
  ])("no escribe nada si falta la fila del %s", (nombre, gastos) => {
    filas = planilla("junio", ...gastos);
    expect(CalculoUpacp.anotar(JUNIO, 33000, 17000))
      .toBe(SIN_ANOTAR + "No está la fila del " + nombre + ".");
    expect(batchUpdate).toHaveBeenCalledTimes(0);
  });

  it("no busca la fila fuera de los gastos del mes", () => {
    filas = [SUELDO, ...planilla("mayo"), SUELDO];
    filas.splice(3, 0, SUELDO);
    expect(CalculoUpacp.anotar(MAYO, 33000, 0))
      .toBe(SIN_ANOTAR + "No está la fila del sueldo.");
  });

  it("manda el mail igual si la planilla falla", () => {
    vi.setSystemTime(MAYO);
    batchUpdate.mockImplementation(() => {
      throw new Error("sin conexión");
    });
    calculoUpacp();
    expect(mailEnviado().datos.planilla).toBe(SIN_ANOTAR + "sin conexión");
    expect(mailEnviado().texto).toContain(SIN_ANOTAR + "sin conexión");
    expect(console.error).toHaveBeenCalledTimes(1);
  });
});

describe("programar", () => {
  it("corre el día 1 a las 9", () => {
    const atHour = vi.fn(() => "trigger");
    const onMonthDay = vi.fn(() => ({ atHour }));
    expect(CalculoUpacp.programar({ onMonthDay })).toBe("trigger");
    expect(onMonthDay).toHaveBeenCalledWith(1);
    expect(atHour).toHaveBeenCalledWith(9);
    expect(CalculoUpacp.funcion).toBe("calculoUpacp");
  });
});
