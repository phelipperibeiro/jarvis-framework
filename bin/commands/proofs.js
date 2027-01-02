import { existsSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { findTaskDocument } from "../lib/core/task-document.js";
import { TaskSessionError, parseTaskKey } from "../lib/core/task-session.js";
import { parsePlan, parseSteps, selectProofs } from "../lib/proofs/plan-reader.js";
import { executeProofs, planExecutions } from "../lib/proofs/run-proofs.js";
import { hideSecret } from "../lib/proofs/run-command.js";
import { buildReport, gitState, summary } from "../lib/proofs/report.js";
import { configureFromFlags, logger } from "../lib/utils/logger.js";
import { GREEN, YELLOW, RED, DIM, NC } from "../lib/utils/ui.js";

const USAGE =
  "Uso: jarvis eng-global-proofs {KEY} [--fase N | --tarefa N.n] [--timeout segundos] [--dry-run]";

/** @constant {number} Limite do `setTimeout`, em segundos; acima dele o tempo esgotaria na hora. */
const MAX_TIMEOUT = 2147483;

/** @constant {number} Linhas do fim da saída mostradas no terminal quando algo falha. */
const TERMINAL_TAIL = 10;

/** Nada rodou: uso errado, plano que não dá para ler ou sem aprovação. */
class NothingRan extends Error {}

/** @returns {{ key: string, phase?: string, task?: string, timeout?: number }} */
function readOptions(flags) {
  const [rawKey, ...extra] = flags._ ?? [];
  if (!rawKey) throw new NothingRan(`falta a chave da tarefa\n${USAGE}`);
  // O CLI aceita opção desconhecida; aqui, um `--fse 2` rodaria o plano inteiro sem ninguém notar.
  if (extra.length) throw new NothingRan(`argumento desconhecido: ${extra.join(" ")}\n${USAGE}`);
  const key = parseTaskKey(rawKey);
  const { fase, tarefa, timeout } = flags;
  if (fase !== undefined && tarefa !== undefined) {
    throw new NothingRan("use --fase ou --tarefa, não as duas");
  }
  if (fase !== undefined && !/^\d+$/.test(fase)) {
    throw new NothingRan(`--fase inválida: "${fase}" (use o número da fase)`);
  }
  if (tarefa !== undefined && !/^\d+\.(\d+|T)$/i.test(tarefa)) {
    throw new NothingRan(
      `--tarefa inválida: "${tarefa}" (use o número da tarefa, como 1.2 ou 1.T)`
    );
  }
  const seconds = timeout === undefined ? undefined : Number(timeout);
  if (seconds !== undefined && !(seconds > 0 && seconds <= MAX_TIMEOUT)) {
    throw new NothingRan(`--timeout inválido: "${timeout}" (use segundos, de 1 a ${MAX_TIMEOUT})`);
  }
  return { key, phase: fase, task: tarefa?.toUpperCase(), timeout: seconds };
}

/** As pastas dos comandos existem e ficam dentro do workspace. */
function checkFolders(executions, root) {
  const base = realpathSync(root);
  for (const { repo, cwd } of executions) {
    if (!existsSync(cwd) || !statSync(cwd).isDirectory()) {
      throw new NothingRan(
        `linha ${repo.line}: a pasta "${repo.folder}" de "${repo.name}" não existe`
      );
    }
    const path = relative(base, realpathSync(cwd));
    if (path === ".." || path.startsWith(`..${sep}`) || isAbsolute(path)) {
      throw new NothingRan(`linha ${repo.line}: a pasta "${repo.folder}" fica fora do workspace`);
    }
  }
}

/**
 * Roda as provas do `plan.md` (na tarefa pequena, dos passos do `architecture.md`) e grava o
 * `proofs.md`. Separado de `proofs` para ser testável.
 * Tudo é conferido antes do primeiro comando: com código 2, nada rodou e o `proofs.md` não mudou.
 * @param {Record<string, unknown>} flags - `_`, `fase`, `tarefa`, `timeout`, `dryRun`, `ide`, `env`
 * @param {string} [cwd]
 * @param {{ log?: (line: string) => void, env?: NodeJS.ProcessEnv, now?: Date }} [options]
 * @returns {Promise<{ code: 0|1|2, error?: string, unexpected?: boolean, report?: string }>}
 *   `unexpected`: o erro não é do plano nem da chamada (disco, permissão)
 */
export async function runProofs(
  flags = {},
  cwd = process.cwd(),
  { log = () => {}, env, now = new Date() } = {}
) {
  try {
    const { key, phase, task, timeout } = readOptions(flags);
    const { root, session, file } = findTaskDocument(flags, cwd, key);
    const steps = file === "architecture.md";
    const plan = (steps ? parseSteps : parsePlan)(readFileSync(join(session, file), "utf8"));

    if (plan.errors.length) {
      const list = plan.errors.map((e) => (e.line ? `linha ${e.line}: ${e.message}` : e.message));
      throw new NothingRan(`o ${file} não pode ser executado:\n  ${list.join("\n  ")}`);
    }
    const approved = plan.approval.status !== "missing";
    if (!approved && !flags.dryRun) {
      throw new NothingRan(
        `o ${file} não tem a aprovação gravada (linha \`Aprovado em:\`); ${
          steps ? "aprove o documento no /eng.start" : "aprove o plano no /eng.plan"
        } ou no /eng.work`
      );
    }
    const { proofs, error } = selectProofs(plan, { phase, task });
    if (error) throw new NothingRan(error);
    const executions = planExecutions(proofs, root);
    checkFolders(executions, root);

    const advisor = plan.approval.status === "advisor";
    if (advisor) log(`${YELLOW}⚠️  Plano sem aprovação explícita (autonomia alta, Advisor)${NC}`);
    const scope = task ? `tarefa ${task}` : phase ? `fase ${phase}` : "plano inteiro";
    const show = (e) => `${e.repo.folder} $ ${hideSecret(e.command)}`;

    if (flags.dryRun) {
      log(`Provas de ${key} (${scope}); nada foi executado:`);
      if (!approved)
        log(
          `${YELLOW}⚠️  Sem a aprovação gravada: o comando não roda este ${steps ? "documento" : "plano"}${NC}`
        );
      for (const e of executions) {
        const uses = [e.proofs.length && `${e.proofs.length} prova(s)`, e.build && "projeto"];
        log(`  ${show(e)} ${DIM}(${uses.filter(Boolean).join(", ")})${NC}`);
      }
      for (const p of proofs.filter((x) => x.type === "manual")) {
        log(`  ${p.task} ${hideSecret(p.text)}`);
      }
      return { code: 0 };
    }

    // Antes de rodar: é o código que as provas conferem, sem o que os comandos gerarem.
    const git = new Map(executions.map((e) => [e.cwd, gitState(e.cwd)]));
    const run = await executeProofs(proofs, {
      root,
      timeout,
      env,
      onStart: (e, i, total) => log(`${DIM}[${i + 1}/${total}]${NC} ${show(e)}`),
    });

    log("");
    for (const { proof, status, label } of run.results) {
      const color = { passed: GREEN, failed: RED, manual: YELLOW }[status];
      const criteria = proof.criteria.length ? ` ${proof.criteria.join(", ")}` : "";
      log(`${color}${label}${NC} · ${proof.task}${criteria} · ${hideSecret(proof.text)}`);
    }
    for (const e of run.executions.filter((x) => x.build)) {
      log(`${e.ok ? GREEN : RED}${e.label}${NC} · projeto · ${show(e)}`);
    }
    const failed = new Set(run.results.filter((r) => r.status === "failed").map((r) => r.proof));
    for (const e of run.executions.filter((x) => !x.ok || x.proofs.some((p) => failed.has(p)))) {
      log(`\n${show(e)}`);
      for (const line of e.result.tail.slice(-TERMINAL_TAIL)) log(`${DIM}  ${line}${NC}`);
    }
    const report = join(session, "proofs.md");
    writeFileSync(report, buildReport({ key, scope, date: now, advisor, run, git }));
    log(`\n${run.code === 0 ? "✅" : "❌"} ${summary(run)}`);
    log(`${DIM}Relatório: ${relative(cwd, report)}${NC}`);
    return { code: run.code, report };
  } catch (err) {
    if (err instanceof NothingRan || err instanceof TaskSessionError)
      return { code: 2, error: err.message };
    // Sem isto o Node sairia com 1, que aqui quer dizer prova vermelha.
    return { code: 2, error: `erro inesperado: ${err.message}`, unexpected: true };
  }
}

export async function proofs(flags) {
  configureFromFlags(flags);
  const { code, error, unexpected } = await runProofs(flags, process.cwd(), {
    log: (l) => logger.info(l),
  });
  // No erro inesperado, as provas podem ter rodado: só o relatório não saiu.
  if (error) logger.error(`❌ ${error}${unexpected ? "" : "\nNada foi executado."}`);
  process.exitCode = code;
}
