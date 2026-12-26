// Reporter de Stryker que guarda el avance de la corrida en
// ~/.cache/mutation-progress.json, para verlo desde afuera.
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";

const ARCHIVO = join(homedir(), ".cache", "mutation-progress.json");

class ReporterDeAvance {
  #nombres = new Map();
  #planeados = new Set();
  #estado = {
    phase: "preparing",
    tested: 0,
    total: 0,
    survived: 0,
    timedOut: 0,
    mutant: "",
    test: "",
    startedAt: Date.now(),
    updatedAt: 0,
  };

  constructor() {
    this.#guardar();
  }

  onDryRunCompleted({ result }) {
    for (const { id, name, fileName } of result.tests ?? []) {
      const archivo = fileName ? `${basename(fileName)} › ` : "";
      this.#nombres.set(id, `${archivo}${name}`);
    }
  }

  onMutationTestingPlanReady({ mutantPlans }) {
    for (const { plan, mutant } of mutantPlans) {
      if (plan === "Run") this.#planeados.add(mutant.id);
    }
    this.#estado.phase = "running";
    this.#estado.total = this.#planeados.size;
    this.#guardar();
  }

  onMutantTested(resultado) {
    if (!this.#planeados.has(resultado.id)) return;
    const { fileName, location, mutatorName, status } = resultado;
    const [test] = resultado.killedBy ?? resultado.coveredBy ?? [];
    this.#estado.tested++;
    if (status === "Survived") this.#estado.survived++;
    if (status === "Timeout") this.#estado.timedOut++;
    const lugar = `${basename(fileName)}:${location.start.line}`;
    this.#estado.mutant = `${lugar} ${mutatorName}`;
    this.#estado.test = this.#nombres.get(test) ?? "";
    this.#guardar();
  }

  onMutationTestReportReady() {
    this.#estado.phase = "done";
    this.#guardar();
  }

  // El avance es una cortesía: si no se puede guardar, la corrida sigue
  #guardar() {
    this.#estado.updatedAt = Date.now();
    try {
      mkdirSync(dirname(ARCHIVO), { recursive: true });
      writeFileSync(ARCHIVO, JSON.stringify(this.#estado));
    } catch {
      return;
    }
  }
}

export const strykerPlugins = [
  {
    kind: "Reporter",
    name: "avance",
    injectableClass: ReporterDeAvance,
  },
];
