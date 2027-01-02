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
export function splitFix(message) {
  const hint = message.match(/^(.*\S)\s+\(((?:use|deixe)\s.*)\)$/s);
  if (hint) return [hint[1], hint[2]];
  if (/^o Run /.test(message))
    return [message, "crie o Run no cabeçalho ou corrija o nome na prova"];
  return [message, "siga o formato do plan-template.md"];
}

/** Como o documento chama a tarefa, nas mensagens. */
const TASK_WORDS = {
  the: (id) => `a tarefa ${id}`,
  of: (id) => `da tarefa ${id}`,
  its: "dela",
  meets: "que ela atende",
  ready: "que ela está pronta",
  none: "nenhuma tarefa do plano",
  place: "cite-o na tarefa que o atende ou crie a tarefa",
};

function checkTaskCriteria(task, { old, live, known, words, noSection }, add) {
  const { id, line, criteria } = task;
  if (!criteria) {
    add(
      "tarefa-sem-criterios",
      line,
      `${words.the(id)} não tem o campo **Critérios:**`,
      `cite os CA-NN ${words.meets} ou escreva nenhum (preparação: o que prepara)`,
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
      `o campo **Critérios:** ${words.of(id)} não cita CA-NN nem diz por que não há nenhum`,
      id.endsWith(".T")
        ? "cite os CA-NN ou escreva nenhum (confere a fase)"
        : "cite os CA-NN ou escreva nenhum (preparação: o que prepara)"
    );
  }
  if (noSection) return;
  for (const ca of criteria.ids.filter((x) => !live.has(x))) {
    addUnknown(ca, criteria.line, words.the(id), known, add);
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
  const { items, anyId, found } = readCriteriaSection(architecture);
  const old = !anyId;
  // O plano cita CA-NN e o documento não tem a seção (com ou sem CA-NN solto nele): um problema
  // só, e não um por citação (#333). Plano que não cita nenhum segue como documento antigo.
  const cites =
    plan.tasks.some((t) => t.criteria?.ids.length) || plan.proofs.some((p) => p.criteria.length);
  const noSection = !found && (anyId || cites);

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

  if (noSection) {
    const first = plan.tasks.find((t) => t.criteria?.ids.length);
    add(
      "criterio-inexistente",
      first?.criteria.line ?? plan.tasks[0].line,
      'o architecture.md não tem a seção "Critérios de aceite"',
      "escreva os critérios CA-NN numa seção com esse título"
    );
  }
  checkTasks(plan, { items, old, leftover, noSection, otherFile: "architecture.md" }, add);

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

/**
 * Critério e prova de cada tarefa, e critério sem tarefa. Vale para o `plan.md` e para os passos da
 * tarefa pequena (#311), que têm o mesmo formato depois de lidos.
 * @param {ReturnType<typeof parsePlan>} plan
 * @param {{ items: ReturnType<typeof readCriteriaSection>["items"], old?: boolean,
 *   leftover?: Set<number>, noSection?: boolean, otherFile?: string, words?: typeof TASK_WORDS }} options -
 *   `otherFile`: onde estão os critérios, quando não é no próprio documento; `noSection`: o documento
 *   não tem a seção de critérios, e quem chama já apontou isso uma vez
 * @param {ReturnType<typeof problemList>["add"]} add
 */
export function checkTasks(
  plan,
  { items, old = false, leftover = new Set(), noSection = false, otherFile, words = TASK_WORDS },
  add
) {
  const known = new Set(items.map((c) => c.id));
  const live = new Set(items.filter((c) => !c.struck && c.id).map((c) => c.id));
  const proofErrors = plan.errors.filter((e) => e.line !== null).map((e) => e.line);
  const cited = new Set();
  for (const [i, task] of plan.tasks.entries()) {
    if (task.criteria && leftover.has(task.criteria.line)) continue;
    checkTaskCriteria(task, { old, live, known, words, noSection }, add);
    const ids = task.criteria?.ids ?? [];
    ids.forEach((id) => cited.add(id));
    if (!task.hasProof) {
      add(
        "tarefa-sem-prova",
        task.line,
        `${words.the(task.id)} não tem **Prova:**`,
        `diga o teste, o comando ou a conferência manual que mostra ${words.ready}`,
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
        `${words.the(task.id)} cita ${id}, mas nenhuma prova ${words.its} o confere`,
        `acrescente em Prova: uma linha que comece com ${id}:`
      );
    }
  }
  for (const proof of noSection ? [] : plan.proofs) {
    const own = plan.tasks.find((t) => t.id === proof.task)?.criteria?.ids ?? [];
    for (const ca of proof.criteria.filter((x) => !live.has(x) && !own.includes(x))) {
      addUnknown(ca, proof.line, `a prova ${words.of(proof.task)}`, known, add);
    }
  }
  for (const { id, line } of items.filter((c) => c.id && !c.struck && !cited.has(c.id))) {
    add("criterio-sem-tarefa", line, `${id} não aparece em ${words.none}`, words.place, {
      file: otherFile,
    });
  }
}
