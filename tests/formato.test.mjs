import { describe, expect, it, vi } from "vitest";
import {
  capitalizar_,
  etiquetaDelMes_,
  formatearPesos_,
  htmlATexto_,
  leerPesos_,
  mesMasReciente_,
  nombreDelMes_,
  redondear_,
} from "../source/utils/Formato.js";

describe("leerPesos_", () => {
  it.each([
    ["1.234.567,89", 1234567.89],
    ["3.100", 3100],
    ["0,5", 0.5],
    ["0", 0],
    ["-1.500,25", -1500.25],
    ["", 0],
  ])("lee %j", (texto, valor) => {
    expect(leerPesos_(texto)).toBe(valor);
  });

  it("da NaN si no es un número", () => {
    expect(leerPesos_("sin dato")).toBeNaN();
  });
});

describe("formatearPesos_", () => {
  it.each([
    [1234567.891, "1.234.567,89"],
    [1000, "1.000,00"],
    [999.5, "999,50"],
    [0, "0,00"],
    [-1500, "-1.500,00"],
  ])("formatea %d", (valor, texto) => {
    expect(formatearPesos_(valor)).toBe(texto);
  });
});

describe("redondear_", () => {
  it.each([
    [10.126, 10.13],
    [10.124, 10.12],
    [0, 0],
    [-2.346, -2.35],
  ])("redondea %d a centavos", (valor, esperado) => {
    expect(redondear_(valor)).toBe(esperado);
  });
});

describe("mesMasReciente_", () => {
  it.each([
    [5, 2026],
    [6, 2026],
    [7, 2025],
    [12, 2025],
  ])("en junio de 2026, el mes %d es de %d", (mes, anio) => {
    vi.setSystemTime(new Date(2026, 5, 20));
    expect(mesMasReciente_(mes)).toEqual(new Date(anio, mes - 1, 1));
  });
});

describe("nombreDelMes_", () => {
  it.each([
    "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
    "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ].map((nombre, mes) => [mes, nombre]))("el mes %d es %s", (mes, nombre) => {
    expect(nombreDelMes_(new Date(2026, mes, 1))).toBe(nombre + " 2026");
  });
});

describe("capitalizar_", () => {
  it("pasa a mayúscula solo la primera letra", () => {
    expect(capitalizar_("mayo de 2026")).toBe("Mayo de 2026");
  });

  it("deja igual un texto vacío", () => {
    expect(capitalizar_("")).toBe("");
  });
});

describe("etiquetaDelMes_", () => {
  it("pide MM/yyyy en la zona horaria del proyecto", () => {
    expect(etiquetaDelMes_(new Date(2026, 4, 1))).toBe("MM/yyyy@zona:5/2026");
  });
});

describe("htmlATexto_", () => {
  it("saca scripts y estilos con su contenido", () => {
    const html = "a<script src='x'>\nuno\n</script>b<STYLE>dos</STYLE>c";
    expect(htmlATexto_(html)).toBe("abc");
  });

  it.each([
    "<br>", "<br />", "</p>", "</tr>", "</td>", "</th>", "</div>", "</h2>",
    "</P>",
  ])("pone un salto de línea en %s", (tag) => {
    expect(htmlATexto_("a" + tag + "b")).toBe("a\nb");
  });

  it("saca los demás tags sin dejar rastro", () => {
    expect(htmlATexto_("<b class='x'>a</b><i>b</i>")).toBe("ab");
  });

  it.each(["&nbsp;", "&#160;"])("pone un espacio en %s", (entidad) => {
    expect(htmlATexto_("a" + entidad + "b")).toBe("a b");
  });

  it("traduce entidades y junta espacios", () => {
    expect(htmlATexto_("a&nbsp;&#160; \t b 1&deg; 2&#176;"))
      .toBe("a b 1° 2°");
  });

  it("deja igual un texto vacío", () => {
    expect(htmlATexto_("")).toBe("");
  });
});
