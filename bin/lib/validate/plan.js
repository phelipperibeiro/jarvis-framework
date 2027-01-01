/**
 * @fileoverview Regras de forma do `plan.md` (#303), com os dados do leitor da #304. Recebe textos e
 * devolve problemas: não abre arquivo, não roda prova e não julga o conteúdo. Os formatos são os de
 * `eng.plan-rules.md` ("Prova da tarefa" e "Checklist de Conclusão").
 * @module validate/plan
 */

import { parsePlan, readLines } from "../proofs/plan-reader.js";
import { readCriteriaSection } from "./architecture.js";
import { checkPlaceholders, lastLine, problemList, templateLineTest } from "./template.js";

/** Regra → nível padrão. `warning` nunca reprova. */
export const PLAN_RULES = Object.freeze({
  "plano-sem-tarefas": "error",
  "formato-do-plano": "error",
  "sobra-do-template": "error",
  "chave-fora-de-codigo": "warning",
  "tarefa-sem-criterios": "error",
  "criterios-formato": "error",
  "criterio-inexistente": "error",
  "tarefa-sem-prova": "error",
  "criterio-sem-prova": "error",
  "criterio-sem-tarefa": "error",
  "fase-sem-testes": "error",
  "dependencia-invalida": "error",
});

/** O leitor põe o que fazer entre parênteses quando sabe; senão, sai daqui. */
function splitFix(message) {
  const hint = message.match(/^(.*\S)\s+\(((?:use|deixe)\s.*)\)$/s);
  if (hint) return [hint[1], hint[2]];
  if (/^o Run /.test(message))
    return [message, "crie o Run no cabeçalho ou corrija o nome na prova"];
  return [message, "siga o formato do plan-template.md"];
}

function checkTaskCriteria(task, { old, live, known }, add) {
  const { id, line, criteria } = task;
  if (!criteria) {
    add(
      "tarefa-sem-criterios",
      line,
      `a tarefa ${id} não tem o campo **Critérios:**`,
      "cite os CA-NN que ela atende ou escreva nenhum (preparação: o que prepara)",
      old ? { level: "warning" } : {}
    );
    return;
  }
  const none = /^nenhum\s*\(\s*preparação\s*:\s*[^\s){]/i.test(criteria.text);
  const check = id.endsWith(".T") && /^nenhum\s*\(\s*confere a fase\b/i.test(criteria.text);
  if (criteria.ids.length === 0 && !none && !check) {
    add(
      "criterios-formato",
      criteria.line,
      `o campo **Critérios:** da tarefa ${id} não cita CA-NN nem diz por que não há nenhum`,
      id.endsWith(".T")
        ? "cite os CA-NN ou escreva nenhum (confere a fase)"
        : "cite os CA-NN ou escreva nenhum (preparação: o que prepara)"
    );
  }
  for (const ca of criteria.ids.filter((x) => !live.has(x))) {
    addUnknown(ca, criteria.line, `a tarefa ${id}`, known, add);
  }
}

function addUnknown(ca, line, where, known, add) {
  add(
    "criterio-inexistente",
    line,
    known.has(ca)
      ? `${where} cita ${ca}, que foi substituído no architecture.md`
      : `${where} cita ${ca}, que não existe no architecture.md`,
    known.has(ca) ? "cite o critério novo" : "corrija o número"
  );
}

/**
 * @param {string} raw - Conteúdo do `plan.md`
 * @param {{ architecture: string, template: string }} options - Textos do `architecture.md` da mesma
 *   sessão e do template do plano em uso
 * @returns {import("./template.js").Problem[]}
 */
export function validatePlan(raw, { architecture, template }) {
  const { problems, add } = problemList(PLAN_RULES);
  const text = raw.normalize("NFC");
  const plan = parsePlan(text);
  const { lines } = readLines(text);
  const isTemplateLine = templateLineTest(template);
  const { items, anyId } = readCriteriaSection(architecture);
  const old = !anyId;
  const known = new Set(items.map((c) => c.id));
  const live = new Set(items.filter((c) => !c.struck && c.id).map((c) => c.id));

  checkPlaceholders(lines, isTemplateLine, add);
  const leftover = new Set(lines.filter((l) => isTemplateLine(l.text)).map((l) => l.number));
  for (const { line, message } of plan.errors) {
    // Sem linha = "nenhuma tarefa tem Prova:"; aqui cada tarefa é apontada. Sobra já foi apontada.
    if (line === null || leftover.has(line)) continue;
    add("formato-do-plano", line, ...splitFix(message));
  }
  if (plan.tasks.length === 0) {
    add(
      "plano-sem-tarefas",
      lastLine(lines),
      "nenhuma tarefa encontrada",
      "escreva as tarefas como ### 1.1 Nome, dentro de ## FASE 1: Nome"
    );
    return problems;
  }

  const proofErrors = plan.errors.filter((e) => e.line !== null).map((e) => e.line);
  const cited = new Set();
  for (const [i, task] of plan.tasks.entries()) {
    if (task.criteria && leftover.has(task.criteria.line)) continue;
    checkTaskCriteria(task, { old, live, known }, add);
    const ids = task.criteria?.ids ?? [];
    ids.forEach((id) => cited.add(id));
    if (!task.hasProof) {
      add(
        "tarefa-sem-prova",
        task.line,
        `a tarefa ${task.id} não tem **Prova:**`,
        "diga o teste, o comando ou a conferência manual que mostra que ela está pronta",
        old ? { level: "warning" } : {}
      );
      continue;
    }
    // Prova que não dá para ler já é um problema; apontar o critério dela seria o mesmo defeito.
    const end = plan.tasks[i + 1]?.line ?? Infinity;
    if (proofErrors.some((line) => line > task.line && line < end)) continue;
    const proved = new Set(
      plan.proofs.filter((p) => p.task === task.id).flatMap((p) => p.criteria)
    );
    for (const id of ids.filter((x) => live.has(x) && !proved.has(x))) {
      add(
        "criterio-sem-prova",
        task.criteria.line,
        `a tarefa ${task.id} cita ${id}, mas nenhuma prova dela o confere`,
        `acrescente em Prova: uma linha que comece com ${id}:`
      );
    }
  }
  for (const proof of plan.proofs) {
    const own = plan.tasks.find((t) => t.id === proof.task)?.criteria?.ids ?? [];
    for (const ca of proof.criteria.filter((x) => !live.has(x) && !own.includes(x))) {
      addUnknown(ca, proof.line, `a prova da tarefa ${proof.task}`, known, add);
    }
  }
  for (const { id, line } of items.filter((c) => c.id && !c.struck && !cited.has(c.id))) {
    add(
      "criterio-sem-tarefa",
      line,
      `${id} não aparece em nenhuma tarefa do plano`,
      "cite-o na tarefa que o atende ou crie a tarefa",
      { file: "architecture.md" }
    );
  }

  const order = plan.phaseTitles.map((p) => p.id);
  for (const { id, line } of plan.phaseTitles) {
    if (plan.tasks.some((t) => t.id === `${id}.T`)) continue;
    add(
      "fase-sem-testes",
      line,
      `a fase ${id} não tem a tarefa ${id}.T`,
      `acrescente ### ${id}.T Testes da Fase ${id} no fim da fase`
    );
  }
  for (const { phase, line, requires } of plan.dependencies) {
    for (const required of requires) {
      const reason = !order.includes(required)
        ? "que não existe"
        : required === phase
          ? "que é ela mesma"
          : order.indexOf(required) > order.indexOf(phase)
            ? "que vem depois dela"
            : null;
      if (!reason) continue;
      add(
        "dependencia-invalida",
        line,
        `a fase ${phase} depende da fase ${required}, ${reason}`,
        "corrija o número ou a ordem das fases"
      );
    }
  }
  return problems;
}
