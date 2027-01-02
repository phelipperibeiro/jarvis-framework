/**
 * @fileoverview Chave e pasta da sessão de uma tarefa, para os comandos que leem os documentos dela
 * (`jarvis eng-global-proofs`, `jarvis eng-global-validate`) e para o que guarda algo ao lado dela (`jarvis eng-global-lessons`).
 * A chave vira nome de pasta: a validação é o que impede `../`.
 * @module core/task-session
 */

import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { loadEnv, resolveEnvPath } from "../env-loader.js";
import { expandEnvPath } from "./env-paths.js";

/** Chave inválida ou documento que não existe: quem chama decide a saída. */
export class TaskSessionError extends Error {}

/**
 * @param {unknown} raw - Chave como foi digitada (`303`, `#303`, `TASK-123`)
 * @returns {string} Chave sem o `#`
 * @throws {TaskSessionError}
 */
export function parseTaskKey(raw) {
  const key = String(raw).replace(/^#/, "");
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(key)) {
    throw new TaskSessionError(`chave inválida: "${raw}" (use letras, números, ponto, _ e -)`);
  }
  return key;
}

/**
 * Raiz do workspace e `$SESSIONS_DIR` resolvido (a pasta pode ainda não existir).
 * @param {Record<string, unknown>} flags - `ide`, `env`
 * @param {string} cwd
 * @returns {{ root: string, sessions: string, envPath: string }}
 * @throws {TaskSessionError}
 */
export function findSessionsDir(flags, cwd) {
  try {
    const { path: envPath, root: found } = resolveEnvPath(cwd, flags);
    const root = found || cwd;
    const sessions = resolve(root, expandEnvPath(loadEnv(cwd, envPath), "SESSIONS_DIR"));
    return { root, sessions, envPath };
  } catch (err) {
    throw new TaskSessionError(err.message);
  }
}

/**
 * Pasta da sessão que tem o documento pedido; o nome dela é a chave em minúsculas.
 * @param {Record<string, unknown>} flags - `ide`, `env`
 * @param {string} cwd
 * @param {string} key - Chave já validada por `parseTaskKey`
 * @param {string} file - Documento que precisa existir (`plan.md`)
 * @returns {{ root: string, session: string, envPath: string }}
 * @throws {TaskSessionError}
 */
export function findTaskSession(flags, cwd, key, file) {
  const { root, sessions, envPath } = findSessionsDir(flags, cwd);
  const folders = [key.toLowerCase(), key].map((name) => join(sessions, "eng", name));
  const session = folders.find((dir) => existsSync(join(dir, file)));
  if (!session) throw new TaskSessionError(`${file} não encontrado: ${join(folders[0], file)}`);
  return { root, session, envPath };
}
