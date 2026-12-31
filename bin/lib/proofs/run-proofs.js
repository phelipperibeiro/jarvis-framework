/**
 * @fileoverview Executa as provas selecionadas e decide o resultado de cada uma (#304). Provas com o
 * mesmo comando na mesma pasta usam uma execução só, os comandos rodam um de cada vez e uma falha não
 * interrompe os seguintes, para o relatório sair completo.
 * @module proofs/run-proofs
 */

import { resolve } from "node:path";
import { runCommand } from "./run-command.js";

/** Início de teste ou eco do comando: citam o nome, mas não dizem que o teste terminou. */
const START_RE = /^\s*(?:# Subtest:|=== (?:RUN|PAUSE|CONT|NAME)\b|> )/;

const SKIP_WORDS = "skip(?:ped)?|todo|pending|ignored|disabled";

/**
 * O que está antes do nome diz que o teste foi pulado: `○ skipped nome` (Jest), `--- SKIP: nome` (Go),
 * `↓ nome` (Vitest), `- nome` (Mocha, Playwright). A palavra só vale no começo da linha e sem o sinal de
 * que passou, para uma suíte chamada "todo list" não contar como pulada.
 */
const SKIP_BEFORE_RE = new RegExp(
  `^\\s*(?:[-↓○∅↩﹣✎](?:\\s|$)|[^\\w✓✔√]*(?:${SKIP_WORDS})(?:[\\s:]|$))`,
  "i"
);

/** Progresso antes do resultado: `[gw0] [ 50%] SKIPPED nome` (pytest-xdist). */
const PROGRESS_RE = /^(?:\s*\[[^\]]*\])+\s*(?=\w)/;

/** Depois do nome: `# SKIP` (TAP), `[skipped]`, `(PENDING: …)`, `... ignored` (Rust). */
const SKIP_AFTER_RE = new RegExp(`(?:[#([]|\\.{3})\\s*(?:${SKIP_WORDS})\\b`, "i");

/** Depois do nome, em maiúsculas: `nome SKIPPED` (pytest, Gradle). */
const SKIP_UPPER_RE = /^\S*\s+(?:SKIP|SKIPPED|XFAIL|IGNORED|DISABLED|PENDING)\b/;

/**
 * A linha mostra que o teste rodou? Conta qualquer linha com o nome, menos a de início e a de teste
 * pulado. O TAP escreve `#` e `\` com uma barra na frente, por isso a linha também é lida sem ela.
 * @param {string} line - Sem cor
 * @param {string} name
 * @returns {boolean}
 */
export function showsTestRan(line, name) {
  if (START_RE.test(line)) return false;
  const wanted = name.normalize("NFC");
  for (const text of [line, line.replace(/\\([#\\])/g, "$1")]) {
    const candidate = text.normalize("NFC");
    const at = candidate.indexOf(wanted);
    if (at === -1) continue;
    const after = candidate.slice(candidate.lastIndexOf(wanted) + wanted.length);
    return !(
      SKIP_BEFORE_RE.test(candidate.slice(0, at).replace(PROGRESS_RE, "")) ||
      SKIP_AFTER_RE.test(after) ||
      SKIP_UPPER_RE.test(after)
    );
  }
  return false;
}

/**
 * @typedef {Object} Execution
 * @property {import("./plan-reader.js").RepoCommands} repo
 * @property {string} cwd
 * @property {string} command
 * @property {import("./plan-reader.js").Proof[]} proofs
 * @property {boolean} build - Está na linha `Build:` do repositório
 */

/**
 * Agrupa por pasta e comando: primeiro as provas, na ordem do plano, depois o `Build:` dos repositórios delas.
 * @param {import("./plan-reader.js").Proof[]} proofs
 * @param {string} root - Pasta do workspace
 * @returns {Execution[]}
 */
export function planExecutions(proofs, root) {
  const executions = new Map();
  const add = (repo, command) => {
    const cwd = resolve(root, repo.folder);
    const key = `${cwd}\0${command}`;
    if (!executions.has(key)) {
      executions.set(key, { repo, cwd, command, proofs: [], build: false });
    }
    return executions.get(key);
  };
  const automatic = proofs.filter((p) => p.type !== "manual");
  for (const proof of automatic) add(proof.repo, proof.command).proofs.push(proof);
  for (const repo of new Set(automatic.map((p) => p.repo))) {
    for (const command of repo.build) add(repo, command).build = true;
  }
  return [...executions.values()];
}

/** @returns {string|null} Por que o comando falhou; `null` se saiu com 0 */
function failure({ code, signal, timedOut, error }) {
  if (timedOut) return "falhou (tempo esgotado)";
  if (error) return `falhou (não iniciou: ${error})`;
  if (signal) return `falhou (sinal ${signal})`;
  return code === 0 ? null : `falhou (código ${code})`;
}

/**
 * @typedef {Object} ProofResult
 * @property {import("./plan-reader.js").Proof} proof
 * @property {"passed"|"failed"|"manual"} status
 * @property {string} label - Texto do resultado para o terminal e o relatório
 */

/**
 * Roda tudo, em sequência.
 * @param {import("./plan-reader.js").Proof[]} proofs
 * @param {{ root: string, timeout?: number, env?: NodeJS.ProcessEnv,
 *   onStart?: (execution: Execution, index: number, total: number) => void }} options
 * @returns {Promise<{ code: 0|1, results: ProofResult[],
 *   executions: Array<Execution & { result: import("./run-command.js").CommandResult, label: string, ok: boolean }> }>}
 */
export async function executeProofs(proofs, { root, timeout, env, onStart }) {
  const plan = planExecutions(proofs, root);
  const executions = [];
  const byProof = new Map();

  for (const [index, execution] of plan.entries()) {
    onStart?.(execution, index, plan.length);
    const missing = new Set(execution.proofs.map((p) => p.test).filter(Boolean));
    const result = await runCommand(execution.command, {
      cwd: execution.cwd,
      timeout,
      env,
      onLine: (line) => {
        for (const name of missing) if (showsTestRan(line, name)) missing.delete(name);
      },
    });
    const failed = failure(result);
    for (const proof of execution.proofs) {
      let status = failed ? "failed" : "passed";
      let label = failed ?? (proof.type === "command" ? "passou (só código de saída)" : "passou");
      if (!failed && proof.type === "run" && missing.has(proof.test)) {
        status = "failed";
        label = "nenhum teste rodou";
      }
      byProof.set(proof, { proof, status, label });
    }
    executions.push({ ...execution, result, ok: !failed, label: failed ?? "passou" });
  }

  const results = proofs.map(
    (proof) => byProof.get(proof) ?? { proof, status: "manual", label: "manual" }
  );
  const ok = executions.every((e) => e.ok) && results.every((r) => r.status !== "failed");
  return { code: ok ? 0 : 1, results, executions };
}
