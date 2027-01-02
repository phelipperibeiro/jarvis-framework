import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv, resolveEnvPath } from "../lib/env-loader.js";
import { TaskSessionError, parseTaskKey } from "../lib/core/task-session.js";
import { DEFAULT_CONVENTION, findConvention } from "../lib/commit/convention.js";
import { installHook } from "../lib/commit/hook.js";
import { checkMessage, cleanMessageFile, keyFromBranch } from "../lib/commit/message.js";
import { configureFromFlags, logger } from "../lib/utils/logger.js";
import { GREEN, YELLOW, RED, NC } from "../lib/utils/ui.js";

const USAGE =
  'Uso: jarvis eng-global-commit-check <arquivo> | --message "<texto>" [--key <chave>]\n     jarvis eng-global-commit-check --install-hook [--ide <ide>]';

/** Chamada errada: nada foi conferido (saída 2). */
class UsageError extends Error {}

/** Herda o ambiente de propósito: dentro do hook, é ele que aponta o worktree do commit. */
function git(cwd, ...args) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function readMessage({ _: [file, ...extra] = [], message }, cwd) {
  // O CLI aceita opção desconhecida; aqui ela chega como argumento a mais.
  const unknown = [file, ...extra].filter((arg) => arg?.startsWith("-"));
  if (unknown.length || extra.length) {
    const wrong = unknown.length ? unknown : extra;
    throw new UsageError(`argumento desconhecido: ${wrong.join(" ")}\n${USAGE}`);
  }
  if (file && message !== undefined) {
    throw new UsageError(`use o arquivo ou o --message, não os dois\n${USAGE}`);
  }
  if (message !== undefined) return String(message);
  if (!file) throw new UsageError(`falta a mensagem a conferir\n${USAGE}`);
  let text;
  try {
    text = readFileSync(resolve(cwd, file), "utf8");
  } catch (err) {
    throw new UsageError(`não foi possível ler ${file} (${err.code})\n${USAGE}`);
  }
  // Com -m ou -F o git avisa o hook por GIT_EDITOR=":" e não tira comentários: "#297 feat: x" é o assunto.
  if (process.env.GIT_EDITOR === ":") return cleanMessageFile(text, null);
  // core.commentString é o nome novo da mesma opção; vazio é o padrão do git.
  const comment =
    git(cwd, "config", "core.commentString") || git(cwd, "config", "core.commentChar");
  return cleanMessageFile(text, comment || "#");
}

function readArtifactStyle(flags, cwd) {
  try {
    return loadEnv(cwd, resolveEnvPath(cwd, flags).path).ARTIFACT_STYLE;
  } catch (err) {
    // Seguir sem o ENV.md deixaria passar a marca que ele manda recusar.
    throw new UsageError(err.message);
  }
}

/**
 * Confere uma mensagem de commit pela convenção do projeto. Só lê.
 * @param {Record<string, unknown>} flags - `_` (arquivo), `message`, `key`, `ide`, `env`
 * @param {string} [cwd]
 * @returns {{
 *   code: 0|1|2,
 *   error?: string,
 *   warning?: string,
 *   problems?: import("../lib/commit/message.js").CommitProblem[],
 * }}
 */
export function runCommitCheck(flags = {}, cwd = process.cwd()) {
  try {
    const text = readMessage(flags, cwd);
    const given = flags.key === undefined ? null : parseTaskKey(flags.key);
    const noToolMarks = readArtifactStyle(flags, cwd) === "human-generated";
    const root = git(cwd, "rev-parse", "--show-toplevel");
    const convention = root ? findConvention(root) : DEFAULT_CONVENTION;
    // Quem passa --key é o Jarvis, que sempre promete o Refs:; no commit à mão, vale o projeto.
    const key = given ?? keyFromBranch(git(cwd, "symbolic-ref", "--short", "-q", "HEAD"));
    const problems = checkMessage(text, {
      types: convention.types,
      key,
      refs: given !== null || convention.refs,
      noToolMarks,
    });
    const warning =
      convention.kind === "unknown"
        ? `o formato do assunto não foi conferido: não entendi a regra de commit do ${convention.file}`
        : undefined;
    return { code: problems.length ? 1 : 0, problems, warning };
  } catch (err) {
    if (err instanceof UsageError || err instanceof TaskSessionError) {
      return { code: 2, error: err.message };
    }
    throw err;
  }
}

/**
 * Grava o hook `commit-msg` no repositório da pasta atual.
 * @param {Record<string, unknown>} flags - `ide`
 * @param {string} [cwd]
 * @returns {{ code: 0|1|2, error?: string, result?: ReturnType<typeof installHook> }}
 */
export function runInstallHook(flags = {}, cwd = process.cwd()) {
  const other = ["message", "key", "env", "env-file"].filter((name) => flags[name] !== undefined);
  if (flags._?.length || other.length) {
    return { code: 2, error: `--install-hook só aceita o --ide\n${USAGE}` };
  }
  try {
    // Confere a IDE (ela vai para dentro do script) e pede o --ide quando há mais de um ENV.md.
    resolveEnvPath(cwd, flags);
  } catch (err) {
    return { code: 2, error: err.message };
  }
  const result = installHook(cwd, flags.ide);
  return { code: result.ok ? 0 : 1, result };
}

function showInstall(flags) {
  const { code, error, result } = runInstallHook(flags);
  if (error) {
    logger.error(`❌ ${error}\nNada foi gravado.`);
  } else if (result.ok) {
    logger.info(`${GREEN}✅ hook gravado: ${result.path}${NC}`);
    if (result.shared) logger.info("Ele vale para todos os worktrees deste repositório.");
    logger.info("Para remover, apague o arquivo.");
  } else {
    const line = result.line
      ? `\nPara conferir a mensagem, acrescente ao hook:\n  ${result.line}`
      : "";
    logger.error(`${YELLOW}⚠️  hook não gravado: ${result.reason}${NC}${line}`);
  }
  return code;
}

function showCheck(flags) {
  const { code, error, warning, problems = [] } = runCommitCheck(flags);
  if (error) logger.error(`❌ ${error}\nNada foi conferido.`);
  if (warning) logger.warn(`${YELLOW}⚠️  ${warning}${NC}`);
  if (problems.length) {
    const total = problems.length === 1 ? "1 problema" : `${problems.length} problemas`;
    const shown = problems.map((p) => `  linha ${p.line}: ${p.message} → ${p.fix}`);
    logger.error([`${RED}❌ mensagem de commit: ${total}${NC}`, ...shown].join("\n"));
  } else if (code === 0 && !warning) {
    logger.info(`${GREEN}✅ mensagem de commit no padrão${NC}`);
  }
  return code;
}

export function commitCheck(flags) {
  configureFromFlags(flags);
  try {
    process.exitCode = flags.installHook ? showInstall(flags) : showCheck(flags);
  } catch (err) {
    // Sem isto o Node sairia com 1, e o hook recusaria o commit por um defeito do Jarvis.
    logger.error(`❌ erro inesperado: ${err.message}\nNada foi conferido.`);
    process.exitCode = 2;
  }
}
