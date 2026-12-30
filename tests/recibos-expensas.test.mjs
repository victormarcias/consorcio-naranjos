import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  RecibosExpensas,
} from "../source/recibos-expensas/RecibosExpensas.js";

const DICIEMBRE = new Date(2026, 11, 1);
const HABITANTE = { unidad: 4, nombre: "Ana Perez", mail: "ana@example.com" };
const DUENIO = { unidad: 4, nombre: "Luis Gil", mail: "luis@example.com" };
let drawText;
let drawImage;
let addPage;
let setName;
let newBlob;

const pago = (cambios = {}) => ({
  unidad: 4,
  tipo: "A",
  monto: 18000,
  mes: DICIEMBRE,
  previo: 0,
  recargos: 0,
  saldo: 0,
  nombre: "Fila Cuatro",
  enviar: true,
  ...cambios,
});

beforeEach(() => {
  drawText = vi.fn();
  drawImage = vi.fn();
  addPage = vi.fn(() => ({ drawText, drawImage }));
  setName = vi.fn();
  newBlob = vi.fn((bytes, tipo) => ({ bytes, tipo, setName }));
  vi.setSystemTime(new Date(2026, 11, 30));
  vi.stubGlobal("contactosHabitantes_", vi.fn(() => [HABITANTE]));
  vi.stubGlobal("contactosPropietarios_", vi.fn(() => [DUENIO]));
  vi.stubGlobal("crearBorrador_", vi.fn());
  vi.stubGlobal("imagen_", vi.fn(() => ({ getBytes: () => [1, 2] })));
  Utilities.newBlob = newBlob;
  vi.stubGlobal("PDFLib", {
    StandardFonts: { Helvetica: "helvetica" },
    PDFDocument: {
      create: async () => ({
        embedPng: async () => ({ width: 3116, height: 1000 }),
        embedFont: async (fuente) => fuente,
        addPage,
        save: async () => "bytes",
      }),
    },
  });
});

const entregado = async (cambios, prueba = false) => {
  await RecibosExpensas.entregar([pago(cambios)], prueba);
  return enviarMail_.mock.calls[0][0];
};

describe("confirmación de expensas A", () => {
  it("lleva el recibo si el saldo queda en cero", async () => {
    const mail = await entregado();
    expect(mail).toMatchObject({
      para: "ana@example.com",
      asunto: "Recibo de expensas de diciembre 2026 - Firma",
      titulo: "Recibo de expensas",
      plantilla: "recibos-expensas/Contenido",
      datos: {
        nombre: "Ana Perez",
        mes: "diciembre 2026",
        importe: "18.000",
        expensas: "ordinarias",
        conRecibo: true,
        pendiente: "",
      },
      dePropietarios: false,
    });
    expect(mail.adjuntos).toEqual([
      { bytes: "bytes", tipo: "application/pdf", setName },
    ]);
    expect(setName).toHaveBeenCalledWith(
      "RECIBO - yyyy.MM@zona:12/2026 - Unidad 4.pdf",
    );
  });

  it("lleva el recibo si queda saldo a favor", async () => {
    const mail = await entregado({ saldo: -500 });
    expect(mail.datos).toMatchObject({ conRecibo: true, pendiente: "" });
    expect(mail.adjuntos).toHaveLength(1);
  });

  it("va sin recibo y con el saldo si falta pagar", async () => {
    const mail = await entregado({ saldo: 18000 });
    expect(mail).toMatchObject({
      asunto: "Pago registrado de diciembre 2026 - Firma",
      titulo: "Pago registrado",
      datos: {
        importe: "18.000",
        expensas: "ordinarias",
        conRecibo: false,
        pendiente: "18.000",
      },
      dePropietarios: false,
    });
    expect(mail.adjuntos).toEqual([]);
    expect(newBlob).toHaveBeenCalledTimes(0);
  });
});

describe("confirmación de expensas B", () => {
  it.each([0, 50000])("va sin recibo ni saldo, con saldo %d", async (saldo) => {
    const mail = await entregado({ tipo: "B", saldo });
    expect(mail).toMatchObject({
      para: "luis@example.com",
      titulo: "Pago registrado",
      datos: {
        expensas: "extraordinarias", conRecibo: false, pendiente: "",
      },
      adjuntos: [],
      dePropietarios: true,
    });
  });
});

describe("destino de la confirmación", () => {
  it("la prueba va marcada como prueba", async () => {
    const mail = await entregado({ enviar: false }, true);
    expect(mail.prueba).toBe(true);
    expect(mail.asunto).toBe(
      "Prueba: Recibo de expensas de diciembre 2026 - Firma",
    );
    expect(crearBorrador_).toHaveBeenCalledTimes(0);
  });

  it("queda en borrador si no lo mandó el vecino", async () => {
    await RecibosExpensas.entregar([pago({ enviar: false })], false);
    expect(enviarMail_).toHaveBeenCalledTimes(0);
    expect(crearBorrador_.mock.calls[0][0].para).toBe("ana@example.com");
  });

  it("queda en borrador con el nombre de la fila sin contacto", async () => {
    contactosHabitantes_.mockReturnValue([]);
    await RecibosExpensas.entregar([pago()], false);
    expect(enviarMail_).toHaveBeenCalledTimes(0);
    const mail = crearBorrador_.mock.calls[0][0];
    expect(mail.para).toBeUndefined();
    expect(mail.datos.nombre).toBe("Fila Cuatro");
  });

  it("sin pagos no lee los contactos", async () => {
    await RecibosExpensas.entregar([], false);
    expect(contactosHabitantes_).toHaveBeenCalledTimes(0);
  });

  it("un pago que falla no frena a los demás", async () => {
    const error = vi.spyOn(console, "error").mockReturnValue();
    enviarMail_.mockImplementationOnce(() => {
      throw new Error("sin cuota");
    });
    await expect(RecibosExpensas.entregar([pago(), pago()], false))
      .rejects.toThrow("sin cuota");
    expect(enviarMail_).toHaveBeenCalledTimes(2);
    expect(error).toHaveBeenCalledWith(
      "Confirmación de la unidad 4: sin cuota",
    );
  });
});

describe("RecibosExpensas.porUnidad", () => {
  it("prefiere el primer contacto con mail", () => {
    const sinMail = { unidad: 4 };
    const otro = { unidad: 4, mail: "otro@example.com" };
    expect(RecibosExpensas.porUnidad([sinMail, HABITANTE, otro]))
      .toEqual({ 4: HABITANTE });
  });
});

describe("RecibosExpensas.datos", () => {
  const datos = (cambios) => RecibosExpensas.datos(pago(cambios), "Ana");

  it("arma los textos de un pago sin recargo", () => {
    expect(datos()).toEqual({
      fecha: "dd/MM/yy@zona:12/2026",
      nombre: "Ana",
      unidad: "4",
      suma: "18.000",
      expensas: "18.000",
      recargo: "",
      mes: "Diciembre",
    });
  });

  it.each([
    ["un solo pago con recargo", { monto: 36000, recargos: 18000 },
      ["36.000", "18.000", "18.000"]],
    ["dos pagos que saldan el mes", { previo: 18000, recargos: 18000 },
      ["36.000", "18.000", "18.000"]],
    ["un pago con el mes ya saldado",
      { monto: 500, previo: 36000, recargos: 18000, saldo: -500 },
      ["500", "500", ""]],
    ["centavos", { monto: 0.2, previo: 0.1 }, ["0,30", "0,30", ""]],
  ])("reparte %s", (_, cambios, [suma, expensas, recargo]) => {
    expect(datos(cambios)).toMatchObject({ suma, expensas, recargo });
  });
});

describe("RecibosExpensas.armarPdf", () => {
  it("escribe cada dato sobre la plantilla", async () => {
    await RecibosExpensas.armarPdf(
      RecibosExpensas.datos(pago(), "Ana Perez"),
    );
    const [ancho, alto] = addPage.mock.calls[0][0];
    expect(ancho).toBeCloseTo(331.6);
    expect(alto).toBeCloseTo(120);
    expect(drawImage.mock.calls[0][1]).toMatchObject({ x: 10, y: 10 });
    expect(drawText.mock.calls.map(([dato]) => dato)).toEqual([
      "dd/MM/yy@zona:12/2026",
      "Ana Perez",
      "4",
      "18.000",
      "18.000",
      "Diciembre",
      "",
    ]);
    const [texto, lugar] = drawText.mock.calls[1];
    expect(texto).toBe("Ana Perez");
    expect(lugar.x).toBeCloseTo(50);
    expect(lugar.y).toBeCloseTo(67.8);
    expect(lugar.size).toBeCloseTo(4.4);
    expect(lugar.font).toBe("helvetica");
  });
});
