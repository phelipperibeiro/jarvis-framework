/**
 * @fileoverview Tamanho da tarefa e em que documento estão as tarefas e as provas dela (#311): o
 * `plan.md` ou, na tarefa pequena, os passos do `architecture.md`. O valor e a regra de sugestão são
 * os do skill `jarvis-context-detect` ("Tamanho da tarefa").
 * @module core/task-document
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { TaskSessionError, findTaskSession } from "./task-session.js";

/** @typedef {"pequeno"|"médio"|"grande"} TaskSize */

/**
 * Valor de `tamanho` do `context.md`. Sem ele, ou fora dos três, `grande`: o caminho completo.
 * @param {string} [contextText]
 * @returns {TaskSize}
 */
export function readSize(contextText = "") {
  const value = contextText.normalize("NFC").match(/^[\s>*-]*tamanho\**:\**\s*(\p{L}+)/imu)?.[1];
  const plain = (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return { pequeno: "pequeno", medio: "médio" }[plain] ?? "grande";
}

/**
 * @param {string} session - Pasta da sessão
 * @returns {TaskSize}
 */
export function sessionSize(session) {
  const path = join(session, "context.md");
  return existsSync(path) ? readSize(readFileSync(path, "utf8")) : "grande";
}

/**
 * Sessão e documento que têm as tarefas e as provas. Com `plan.md`, ele vale em qualquer tamanho; sem
 * ele, o `architecture.md` vale só na tarefa pequena.
 * @param {Record<string, unknown>} flags - `ide`, `env`
 * @param {string} cwd
 * @param {string} key - Chave já validada por `parseTaskKey`
 * @returns {ReturnType<typeof findTaskSession> & { file: "plan.md"|"architecture.md" }}
 * @throws {TaskSessionError}
 */
export function findTaskDocument(flags, cwd, key) {
  try {
    return { ...findTaskSession(flags, cwd, key, "plan.md"), file: "plan.md" };
  } catch (err) {
    if (!(err instanceof TaskSessionError)) throw err;
    let found;
    try {
      found = findTaskSession(flags, cwd, key, "architecture.md");
    } catch {
      throw err;
    }
    if (sessionSize(found.session) !== "pequeno") throw err;
    return { ...found, file: "architecture.md" };
  }
}
