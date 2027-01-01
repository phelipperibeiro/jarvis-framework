/**
 * @fileoverview Chave e pasta da sessão de uma tarefa, para os comandos que leem os documentos dela
 * (`jarvis proofs`, `jarvis validate`). A chave vira nome de pasta: a validação é o que impede `../`.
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
 * Pasta da sessão que tem o documento pedido; o nome dela é a chave em minúsculas.
 * @param {Record<string, unknown>} flags - `ide`, `env`
 * @param {string} cwd
 * @param {string} key - Chave já validada por `parseTaskKey`
 * @param {string} file - Documento que precisa existir (`plan.md`)
 * @returns {{ root: string, session: string, envPath: string }}
 * @throws {TaskSessionError}
 */
export function findTaskSession(flags, cwd, key, file) {
  let root;
  let sessions;
  let envPath;
  try {
    const { path, root: found } = resolveEnvPath(cwd, flags);
    envPath = path;
    root = found || cwd;
    sessions = resolve(root, expandEnvPath(loadEnv(cwd, path), "SESSIONS_DIR"), "eng");
  } catch (err) {
    throw new TaskSessionError(err.message);
  }
  const folders = [key.toLowerCase(), key].map((name) => join(sessions, name));
  const session = folders.find((dir) => existsSync(join(dir, file)));
  if (!session) throw new TaskSessionError(`${file} não encontrado: ${join(folders[0], file)}`);
  return { root, session, envPath };
}
