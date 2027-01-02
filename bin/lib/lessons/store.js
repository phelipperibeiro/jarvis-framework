/**
 * @fileoverview Leitura e gravação do `lessons.json` (#309), a única cópia das lições: o que não dá
 * para entender é erro, nunca lista vazia, para a gravação seguinte não apagar o que estava lá.
 * @module lessons/store
 */

import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { LessonError } from "./lessons.js";

export const LESSONS_FILE = "lessons.json";

const VERSION = 1;

const isText = (value) => typeof value === "string" && value.trim() !== "";

const isDate = (value) =>
  isText(value) && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

const isListOf = (value, check) => Array.isArray(value) && value.every(check);

const isSource = (s) => isText(s?.task) && isText(s.place) && isText(s.signal) && isDate(s.date);

const isPenalty = (p) => isText(p?.task) && isText(p.reason) && isDate(p.date);

const isLesson = (l) =>
  isText(l?.id) &&
  /^L-\d+$/.test(l.id) &&
  isText(l.text) &&
  isListOf(l.areas, isText) &&
  isListOf(l.sources, isSource) &&
  l.sources.length > 0 &&
  isListOf(l.penalties, isPenalty);

/**
 * @param {string} path
 * @returns {import("./lessons.js").Lesson[]} Vazia quando o arquivo não existe (e ele não é criado)
 * @throws {LessonError}
 */
export function readLessons(path) {
  let raw;
  try {
    raw = readFileSync(path, "utf8");
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw new LessonError(`não foi possível ler ${path} (${err.code})`);
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    // A mensagem do JSON.parse traz um trecho do arquivo: fica de fora.
    throw new LessonError(`${path} não é um JSON válido`);
  }
  if (data?.version !== undefined && data.version !== VERSION) {
    throw new LessonError(`${path} tem uma versão que este jarvis não conhece`);
  }
  if (data?.version !== VERSION || !Array.isArray(data.lessons)) {
    throw new LessonError(`${path} não tem o formato das lições`);
  }
  const wrong = data.lessons.findIndex((lesson) => !isLesson(lesson));
  if (wrong >= 0) {
    throw new LessonError(`${path} não tem o formato das lições (item ${wrong + 1} de "lessons")`);
  }
  return data.lessons;
}

/**
 * Grava num temporário da mesma pasta e troca o nome: o arquivo nunca fica pela metade.
 * @param {string} path
 * @param {import("./lessons.js").Lesson[]} lessons
 * @param {{ rename?: typeof renameSync }} [deps]
 * @throws {LessonError}
 */
export function writeLessons(path, lessons, { rename = renameSync } = {}) {
  const temp = join(dirname(path), `.${LESSONS_FILE}.${process.pid}.tmp`);
  try {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(temp, `${JSON.stringify({ version: VERSION, lessons }, null, 2)}\n`);
    rename(temp, path);
  } catch (err) {
    rmSync(temp, { force: true });
    throw new LessonError(`não foi possível gravar ${path} (${err.code ?? err.message})`);
  }
}
