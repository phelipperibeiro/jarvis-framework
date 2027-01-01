// Testes do `jarvis validate plan` (#303): campos do leitor, regras do plan.md e comando.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePlan } from "../bin/lib/proofs/plan-reader.js";

// --- Leitor do plano ------------------------------------------------------------------------

test("validate: o leitor do plano devolve os critérios de cada tarefa", () => {
  const { tasks } = parsePlan(
    [
      "# Plano",
      "## FASE 1: A",
      "### 1.1 Um",
      "**Critérios:** CA-01, CA-03",
      "### 1.2 Dois",
      "**Critérios:** nenhum (preparação: prepara o CA-01)",
      "### 1.3 Três",
      "**Critérios:** ~~CA-02~~ CA-09",
      "### 1.T Testes",
      "```",
      "**Critérios:** CA-77",
      "```",
    ].join("\n")
  );
  assert.deepEqual(
    tasks.map((t) => [t.id, t.criteria && [t.criteria.ids, t.criteria.line]]),
    [
      ["1.1", [["CA-01", "CA-03"], 4]],
      ["1.2", [[], 6]],
      ["1.3", [["CA-09"], 8]],
      ["1.T", null],
    ]
  );
  assert.equal(tasks[1].criteria.text, "nenhum (preparação: prepara o CA-01)");
});

test("validate: o leitor do plano devolve as fases exigidas em cada forma de escrever", () => {
  const exigidas = (texto) =>
    parsePlan(`# P\n## FASE 9: X\n> ⚠️ **Dependência**: ${texto}\n`).dependencies.map(
      (d) => d.requires
    );
  for (const [texto, esperado] of [
    ["Requer FASE 1 completada", ["1"]],
    ["Requer a FASE 7 completada", ["7"]],
    ["Requer FASES 1 e 2 completadas", ["1", "2"]],
    ["Requer FASES 1, 2 e 4 completadas", ["1", "2", "4"]],
    ["Requer FASES 1 a 3 completadas", ["1", "2", "3"]],
    ["Requer FASES 1–3 completadas", ["1", "2", "3"]],
    ["Requer FASE 2 e FASE 3 completadas", ["2", "3"]],
    ["Requer FASE 3 completada (nomes da FASE 8)", ["3"]],
    ["Requer FASE 7 completada. Depois vem a FASE 9", ["7"]],
  ]) {
    assert.deepEqual(exigidas(texto), [esperado], texto);
  }
  assert.deepEqual(exigidas("nenhuma de código (pode ir em paralelo às Fases 1–3)"), []);
  const { dependencies, phaseTitles } = parsePlan(
    "# P\n## FASE 1: A\n## FASE 2: B\n> **Dependência**: Requer FASE 1\n"
  );
  assert.deepEqual(dependencies, [{ phase: "2", line: 4, requires: ["1"] }]);
  assert.deepEqual(phaseTitles, [
    { id: "1", line: 2 },
    { id: "2", line: 3 },
  ]);
});
