import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CalculoUpacp,
  calculoUpacp,
  calculoUpacpTest,
} from "../source/calculo-upacp/CalculoUpacp.js";

const URL = "https://upacp.org.ar/sueldos/";
const PAGINA = "<h2>ESCALA A PARTIR DEL 1 DE MAYO DE 2026</h2>"
  + "<p>CUARTA CATEGORIA</p><td>Hora: $ 9.999,00</td>"
  + "<p>QUINTA CATEGORIA</p><td>Hora: $ 1.000,50</td>"
  + "<td>Hora: $ 2.000,00</td>";
let pagina;

beforeEach(() => {
  pagina = PAGINA;
  vi.stubGlobal("UrlFetchApp", {
    fetch: vi.fn(() => ({ getContentText: () => pagina })),
  });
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
      asunto: "Sueldo de limpieza — MM/yyyy@zona:5/2026: $33.296,64",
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
        ],
        total: "33.296,64",
        categoria: "Quinta categoría (tareas generales), con retiro",
        vigencia: "A PARTIR DEL 1 DE MAYO DE 2026",
        fuente: URL,
      },
      texto: [
        "Sueldo de mayo 2026",
        "Quinta categoría (tareas generales), con retiro.",
        "",
        "Básico (32 h × $1.000,50): $32.016,00",
        "Antigüedad (4 años × 1%): $1.280,64",
        "Total: $33.296,64",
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
      expect(mailEnviado().datos.filas[2]).toEqual({
        concepto: "Aguinaldo (SAC)",
        detalle: "50% de $33.296,64",
        importe: "16.648,32",
      });
      expect(mailEnviado().datos.total).toBe("49.944,96");
    });

  it("marca el mail de prueba", () => {
    vi.setSystemTime(new Date(2026, 4, 1, 9));
    calculoUpacpTest();
    expect(mailEnviado().prueba).toBe(true);
    expect(mailEnviado().asunto).toBe(
      "Prueba: Sueldo de limpieza — MM/yyyy@zona:5/2026: $33.296,64");
  });

  it("no manda nada si no se puede leer la escala", () => {
    pagina = "";
    expect(() => calculoUpacp()).toThrow("No se encontró");
    expect(globalThis.enviarMail_).toHaveBeenCalledTimes(0);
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
