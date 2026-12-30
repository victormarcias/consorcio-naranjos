import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { appsScript } from "./apoyo/apps-script.mjs";

// La zona horaria del proyecto, la de source/appsscript.json.
process.env.TZ = "America/Argentina/Buenos_Aires";

export default defineConfig({
  root: fileURLToPath(new URL("..", import.meta.url)),
  plugins: [appsScript()],
  test: {
    include: ["tests/**/*.test.mjs"],
    setupFiles: ["tests/apoyo/entorno.mjs"],
    coverage: {
      provider: "v8",
      reportsDirectory: "coverage",
      include: [
        "source/calculo-upacp/CalculoUpacp.js",
        "source/comprobantes/AnotarPago.js",
        "source/comprobantes/Lectura.js",
        "source/comprobantes/Registro.js",
        "source/recibos-expensas/RecibosExpensas.js",
        "source/recordatorio-expensas-a/RecordatorioExpensasA.js",
        "source/utils/Formato.js",
      ],
    },
  },
});
