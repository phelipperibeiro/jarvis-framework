/**
 * @fileoverview Regras das lições entre tarefas (#309): validar, calcular o status, achar parecidas,
 * registrar origem e penalidade, filtrar e limpar. Não abre arquivo nem lê o relógio: a lista e a
 * data chegam por parâmetro, e cada mudança devolve uma lista nova.
 * @module lessons/lessons
 */

import { normalize } from "../validate/template.js";

/**
 * @typedef {{ task: string, place: string, signal: string, date: string }} LessonSource
 * @typedef {{ task: string, reason: string, date: string }} LessonPenalty
 * @typedef {{
 *   id: string,
 *   text: string,
 *   areas: string[],
 *   sources: LessonSource[],
 *   penalties: LessonPenalty[],
 * }} Lesson
 */

/** De que achado a lição veio. */
export const SIGNALS = Object.freeze([
  "teste_fraco",
  "criterio_impreciso",
  "criterio_sem_teste",
  "desvio_arq",
  "prova_vermelha",
  "lacuna_pre_pr",
]);

/** A lição desta área vale para toda tarefa. */
export const GENERAL_AREA = "geral";

export const AREAS = Object.freeze([
  "backend",
  "frontend",
  "qa",
  "data",
  "automation",
  "platform",
  GENERAL_AREA,
]);

/** @constant {number} Cabe uma frase geral, e não o relato do caso. */
export const MAX_TEXT = 200;

/** @constant {number} Candidata cuja última origem passou disto pode ser removida. */
export const MAX_AGE_DAYS = 45;

const MAX_SIMILAR = 5;

/** Tarefas diferentes que confirmam uma lição, ou que a suspendem. */
const TASKS_TO_CHANGE = 2;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Artigos e preposições, já sem acento: não dizem se duas lições são parecidas. */
const STOPWORDS = new Set(
  (
    "a o as os um uma uns umas de da do das dos dum duma em na no nas nos num numa nuns numas " +
    "por pela pelo pelas pelos para pra pro com sem sob sobre entre ate ao aos ante apos contra " +
    "desde perante tras"
  ).split(" ")
);

/** Entrada recusada: a mensagem vai para a pessoa, e nada é gravado. */
export class LessonError extends Error {}

/**
 * @param {string} text
 * @param {string} label - Como a mensagem chama o campo (`o texto da lição`, `o motivo`)
 * @returns {string} Texto sem espaço nas pontas
 * @throws {LessonError}
 */
export function checkText(text, label) {
  const clean = text.trim();
  const limit = `use uma linha, com até ${MAX_TEXT} caracteres`;
  if (/[\r\n\u2028\u2029]/.test(clean)) {
    throw new LessonError(`${label} tem mais de uma linha (${limit})`);
  }
  const size = [...clean].length;
  if (size > MAX_TEXT) throw new LessonError(`${label} tem ${size} caracteres (${limit})`);
  return clean;
}

/** @throws {LessonError} */
export function checkSignal(signal) {
  if (!SIGNALS.includes(signal)) {
    throw new LessonError(`sinal desconhecido: "${signal}" (use ${SIGNALS.join(", ")})`);
  }
  return signal;
}

/**
 * @param {string} raw - Áreas separadas por vírgula
 * @returns {string[]} Sem repetição
 * @throws {LessonError}
 */
export function parseAreas(raw) {
  const areas = raw.split(",").map((area) => area.trim().toLowerCase());
  const unknown = areas.filter((area) => !AREAS.includes(area));
  if (unknown.length) {
    throw new LessonError(`área desconhecida: "${unknown.join(", ")}" (use ${AREAS.join(", ")})`);
  }
  return [...new Set(areas)];
}

const sameTask = (a, b) => a.toLowerCase() === b.toLowerCase();

const countTasks = (entries) => new Set(entries.map(({ task }) => task.toLowerCase())).size;

/**
 * O status não é gravado: sai da contagem de tarefas, e assim nunca discorda dela.
 * @param {Lesson} lesson
 * @returns {"candidata"|"confirmada"|"suspensa"}
 */
export function lessonStatus({ sources, penalties }) {
  if (countTasks(penalties) >= TASKS_TO_CHANGE) return "suspensa";
  return countTasks(sources) >= TASKS_TO_CHANGE ? "confirmada" : "candidata";
}

const words = (text) =>
  new Set((normalize(text).match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !STOPWORDS.has(w)));

/**
 * Lições com ao menos metade das palavras da mais curta em comum, da mais próxima à menos.
 * @param {Lesson[]} lessons
 * @param {string} text
 * @returns {Lesson[]}
 */
export function findSimilar(lessons, text) {
  const wanted = words(text);
  return lessons
    .map((lesson) => {
      const own = words(lesson.text);
      const common = [...wanted].filter((word) => own.has(word)).length;
      return { lesson, common, ratio: common / Math.min(wanted.size, own.size) };
    })
    .filter(({ ratio }) => ratio >= 0.5) // sem nenhuma palavra que conte, a razão é NaN e sai aqui
    .sort((a, b) => b.ratio - a.ratio || b.common - a.common)
    .slice(0, MAX_SIMILAR)
    .map(({ lesson }) => lesson);
}

/** @throws {LessonError} */
function findById(lessons, id) {
  const lesson = lessons.find((l) => l.id === id.toUpperCase());
  if (!lesson)
    throw new LessonError(`lição não encontrada: "${id}" (veja jarvis eng-global-lessons list)`);
  return lesson;
}

function nextId(lessons) {
  const last = Math.max(0, ...lessons.map(({ id }) => Number(id.slice(2))));
  return `L-${String(last + 1).padStart(3, "0")}`;
}

const replace = (lessons, changed) => lessons.map((l) => (l.id === changed.id ? changed : l));

/**
 * Registra a origem de uma lição, nova ou que já existe.
 * @param {Lesson[]} lessons
 * @param {{ text: string, areas: string[], source: LessonSource }} entry - Já conferida
 * @param {{ same?: string, isNew?: boolean }} [answer] - A resposta da pessoa sobre a parecida
 * @returns {{
 *   kind: "created"|"updated"|"similar"|"suspended",
 *   lessons: Lesson[],
 *   lesson?: Lesson,
 *   similar?: Lesson[],
 * }} Em `similar` e `suspended`, a lista volta como estava
 * @throws {LessonError}
 */
export function addLesson(lessons, { text, areas, source }, { same, isNew } = {}) {
  const pointed = same === undefined ? undefined : findById(lessons, same);
  const equal = lessons.find((l) => normalize(l.text) === normalize(text));
  const suspended = [pointed, equal].find((l) => l && lessonStatus(l) === "suspensa");
  if (suspended) return { kind: "suspended", lessons, lesson: suspended };

  const known = pointed ?? equal;
  if (known) {
    // A mesma origem de novo só renova a data.
    const others = known.sources.filter(
      (s) =>
        !(sameTask(s.task, source.task) && s.place === source.place && s.signal === source.signal)
    );
    const lesson = {
      ...known,
      areas: [...new Set([...known.areas, ...areas])],
      sources: [...others, source],
    };
    return { kind: "updated", lessons: replace(lessons, lesson), lesson };
  }

  const similar = isNew ? [] : findSimilar(lessons, text);
  if (similar.length) return { kind: "similar", lessons, similar };
  const lesson = { id: nextId(lessons), text, areas, sources: [source], penalties: [] };
  return { kind: "created", lessons: [...lessons, lesson], lesson };
}

/**
 * Registra que a lição atrapalhou uma tarefa. Cada tarefa conta uma vez: a segunda não muda nada.
 * @param {Lesson[]} lessons
 * @param {string} id
 * @param {LessonPenalty} penalty - Já conferida
 * @returns {{ changed: boolean, lessons: Lesson[], lesson: Lesson }}
 * @throws {LessonError}
 */
export function penalizeLesson(lessons, id, penalty) {
  const known = findById(lessons, id);
  if (known.penalties.some(({ task }) => sameTask(task, penalty.task))) {
    return { changed: false, lessons, lesson: known };
  }
  const lesson = { ...known, penalties: [...known.penalties, penalty] };
  return { changed: true, lessons: replace(lessons, lesson), lesson };
}

/**
 * @param {Lesson[]} lessons
 * @param {{ confirmed?: boolean, areas?: string[] }} [filter] - Com área, as gerais vêm junto
 * @returns {Lesson[]}
 */
export function filterLessons(lessons, { confirmed = false, areas } = {}) {
  const wanted = areas && [...areas, GENERAL_AREA];
  return lessons.filter(
    (lesson) =>
      (!confirmed || lessonStatus(lesson) === "confirmada") &&
      (!wanted || lesson.areas.some((area) => wanted.includes(area)))
  );
}

/** Data da última origem (`AAAA-MM-DD`). */
export const lastSourceDate = ({ sources }) =>
  sources
    .map(({ date }) => date)
    .sort()
    .at(-1);

/**
 * Candidatas que passaram do prazo sem se repetir em outra tarefa.
 * @param {Lesson[]} lessons
 * @param {string} today - `AAAA-MM-DD`
 * @returns {Lesson[]}
 */
export function expiredLessons(lessons, today) {
  return lessons.filter(
    (lesson) =>
      lessonStatus(lesson) === "candidata" &&
      (Date.parse(today) - Date.parse(lastSourceDate(lesson))) / DAY_MS > MAX_AGE_DAYS
  );
}
