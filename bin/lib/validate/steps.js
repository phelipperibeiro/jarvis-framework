/**
 * @fileoverview Regras dos passos da tarefa pequena (#311), na seção "Passos" do `architecture.md`.
 * As de critério e prova são as mesmas do `plan.md`; não há fase, então não há tarefa de testes dela.
 * @module validate/steps
 */

import { isStepsHeading, parseSteps, readLines } from "../proofs/plan-reader.js";
import { readCriteriaSection } from "./architecture.js";
import { checkTasks, splitFix } from "./plan.js";
import { checkPlaceholders, lastLine, problemList, section, templateLineTest } from "./template.js";

/** @constant {number} Acima disto, a tarefa não é pequena. */
export const MAX_STEPS = 5;

/** Regra → nível padrão. `warning` nunca reprova. */
export const STEP_RULES = Object.freeze({
  "bloco-aberto": "error",
  "passos-ausentes": "error",
  "passos-demais": "error",
  "formato-dos-passos": "error",
  "sobra-do-template": "error",
  "chave-fora-de-codigo": "warning",
  "tarefa-sem-criterios": "error",
  "criterios-formato": "error",
  "criterio-inexistente": "error",
  "tarefa-sem-prova": "error",
  "criterio-sem-prova": "error",
  "criterio-sem-tarefa": "error",
});

const number = (id) => id.slice(id.indexOf(".") + 1);
const STEP_WORDS = {
  the: (id) => `o passo ${number(id)}`,
  of: (id) => `do passo ${number(id)}`,
  its: "dele",
  meets: "que ele atende",
  ready: "que ele está pronto",
  none: "nenhum passo",
  place: "cite-o no passo que o atende ou crie o passo",
};

/**
 * @param {string} raw - Conteúdo do `architecture.md`
 * @param {{ template: string, alone?: boolean }} options - Template do `architecture.md` em uso.
 *   `alone: false`: o documento inteiro também é conferido, e o que as duas conferências veriam
 *   (bloco aberto e sobra do template) fica com a outra
 * @returns {import("./template.js").Problem[]}
 */
export function validateSteps(raw, { template, alone = true }) {
  const { problems, add } = problemList(STEP_RULES);
  const text = raw.normalize("NFC");
  const plan = parseSteps(text);
  const { lines, openFence } = readLines(text);
  const isTemplateLine = templateLineTest(template);
  const own =
    section(lines, ({ level, title }) => level === 2 && isStepsHeading(`## ${title}`))?.lines ?? [];

  if (alone) {
    if (openFence) {
      add("bloco-aberto", openFence, "bloco de código aberto e não fechado", "feche o bloco");
    }
    checkPlaceholders(own, isTemplateLine, add);
  }
  if (plan.tasks.length === 0) {
    add(
      "passos-ausentes",
      plan.section ?? lastLine(lines),
      plan.section ? "a seção Passos está sem passo" : 'falta a seção "## Passos"',
      "escreva de 1 a 5 passos como ### Passo 1: Nome, com **Critérios:** e **Prova:**"
    );
    return problems;
  }
  const leftover = new Set(own.filter((l) => isTemplateLine(l.text)).map((l) => l.number));
  for (const { line, message } of plan.errors) {
    // Sem linha = "nenhum passo tem Prova:"; aqui cada passo é apontado.
    if (line === null || line === openFence || leftover.has(line)) continue;
    add("formato-dos-passos", line, ...splitFix(message));
  }
  if (plan.tasks.length > MAX_STEPS) {
    add(
      "passos-demais",
      plan.tasks[MAX_STEPS].line,
      `a tarefa pequena tem até ${MAX_STEPS} passos, e esta tem ${plan.tasks.length}`,
      "rode o /eng.plan, que a transforma em média"
    );
  }
  checkTasks(plan, { items: readCriteriaSection(text).items, leftover, words: STEP_WORDS }, add);
  return problems;
}
