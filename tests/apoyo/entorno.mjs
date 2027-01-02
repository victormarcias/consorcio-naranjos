// Dobles de los servicios de Google y de los archivos que los usan. Se
// renuevan antes de cada test, que ajusta los que necesita.
import { afterEach, beforeEach, vi } from "vitest";
import "../../source/utils/Formato.js";
import "../../source/utils/Planilla.js";
import "../../source/resumen-mensual/ResumenMensual.js";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("CONFIG", {
    calculoUpacp: { fechaDeIngreso: "2022-03-15" },
    resumenMensual: { idPlanilla: "planilla" },
  });
  vi.stubGlobal("FIRMA_ASUNTO", " - Firma");
  vi.stubGlobal("Session", { getScriptTimeZone: () => "zona" });
  vi.stubGlobal("Utilities", {
    formatDate: vi.fn((fecha, zona, formato) =>
      `${formato}@${zona}:${fecha.getMonth() + 1}/${fecha.getFullYear()}`),
  });
  vi.stubGlobal("enviarMail_", vi.fn());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
