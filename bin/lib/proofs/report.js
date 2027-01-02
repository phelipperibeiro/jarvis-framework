/**
 * @fileoverview Monta o texto do `proofs.md` (#304): em que commit rodou, o resultado de cada prova e o
 * fim da saída de cada comando. Só monta o texto; quem grava é o `jarvis eng-global-proofs`.
 * @module proofs/report
 */

import { execFileSync } from "node:child_process";
import { hideSecret } from "./run-command.js";

/** @constant {number} Quantos arquivos alterados citar antes de só contar o resto. */
const MAX_FILES = 20;

/**
 * Commit e mudanças pendentes da pasta do repositório.
 * @param {string} cwd
 * @returns {{ commit: string, changes: string[] }|null} `null` = não é repositório git, ou ainda sem commit
 */
export function gitState(cwd) {
  const git = (...args) =>
    execFileSync("git", ["-c", "core.quotePath=false", ...args], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 64 * 1024 * 1024,
    });
  try {
    return {
      commit: git("rev-parse", "HEAD").trim(),
      changes: git("status", "--porcelain")
        .split("\n")
        .filter(Boolean)
        .map((l) => l.slice(3)),
    };
  } catch {
    return null;
  }
}

/** Cerca de crases maior que a maior sequência que há no texto. */
const fenceFor = (text, min) =>
  "`".repeat(Math.max(min, ...(text.match(/`+/g) ?? []).map((run) => run.length + 1)));

/** Texto como trecho de código, sem o segredo que ele possa ter. */
function code(text) {
  const safe = hideSecret(text);
  const fence = fenceFor(safe, 1);
  const pad = safe.startsWith("`") || safe.endsWith("`") ? " " : "";
  return `${fence}${pad}${safe}${pad}${fence}`;
}

/** Célula de tabela: a barra vertical fecharia a célula. */
const cell = (text) => text.replaceAll("|", "\\|");

const row = (...cells) => `| ${cells.map(cell).join(" | ")} |`;

const ICONS = { passed: "✅", failed: "❌", manual: "👤" };

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const two = (n) => String(n).padStart(2, "0");

function localDate(d) {
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/**
 * Uma frase com a contagem, usada no relatório e no terminal.
 * @param {{ results: import("./run-proofs.js").ProofResult[], executions: Array<{ build: boolean, ok: boolean }> }} run
 */
export function summary({ results, executions }) {
  const count = (status) => results.filter((r) => r.status === status).length;
  const build = executions.filter((e) => e.build);
  const parts = [
    `provas: ${plural(count("passed"), "passou", "passaram")}, ${plural(count("failed"), "falhou", "falharam")}`,
  ];
  if (count("manual")) parts.push(plural(count("manual"), "manual", "manuais"));
  if (build.length) {
    const ok = build.filter((e) => e.ok).length;
    parts.push(
      `comandos do projeto: ${plural(ok, "passou", "passaram")}, ${plural(build.length - ok, "falhou", "falharam")}`
    );
  }
  return parts.join("; ");
}

/**
 * @param {Object} data
 * @param {string} data.key
 * @param {string} data.scope - `plano inteiro`, `fase N` ou `tarefa N.n`
 * @param {Date} data.date
 * @param {boolean} data.advisor - Plano sem aprovação explícita da pessoa
 * @param {Awaited<ReturnType<typeof import("./run-proofs.js").executeProofs>>} data.run
 * @param {Map<string, ReturnType<typeof gitState>>} data.git - Pasta → estado **antes** de rodar
 * @returns {string}
 */
export function buildReport({ key, scope, date, advisor, run, git }) {
  const out = [
    `# Provas: ${key}`,
    "",
    `> **Escopo:** ${scope}`,
    `> **Executado em:** ${localDate(date)}`,
    `> **Resultado:** ${run.code === 0 ? "✅" : "❌"} ${summary(run)}`,
  ];
  if (advisor) out.push("> **Aprovação do plano:** sem aprovação explícita (Advisor)");
  out.push(
    ">",
    "> Gerado pelo `jarvis eng-global-proofs`. Cada execução substitui a anterior.",
    ""
  );

  for (const repo of new Set(run.executions.map((e) => e.repo))) {
    const executions = run.executions.filter((e) => e.repo === repo);
    const state = git.get(executions[0].cwd);
    out.push(`## ${code(repo.name)} (em ${code(repo.folder)})`, "");
    if (!state) out.push("- **Commit:** a pasta não é um repositório git com commit");
    else {
      const files = state.changes.slice(0, MAX_FILES).map(code).join(", ");
      const rest = state.changes.length - MAX_FILES;
      out.push(
        `- **Commit:** ${code(state.commit)}`,
        `- **Mudança sem commit:** ${
          state.changes.length === 0
            ? "nenhuma"
            : `${plural(state.changes.length, "arquivo", "arquivos")}: ${files}${rest > 0 ? ` e mais ${rest}` : ""}`
        }`
      );
    }

    const results = run.results.filter((r) => r.proof.repo === repo);
    if (results.length) {
      out.push(
        "",
        "### Provas",
        "",
        "| Tarefa | Critério | Prova | Resultado |",
        "|---|---|---|---|"
      );
      for (const { proof, status, label } of results) {
        out.push(
          row(
            proof.task,
            proof.criteria.join(", ") || "—",
            code(proof.text),
            `${ICONS[status]} ${label}`
          )
        );
      }
    }
    const build = executions.filter((e) => e.build);
    if (build.length) {
      out.push("", "### Projeto", "", "| Comando | Resultado |", "|---|---|");
      for (const e of build) {
        out.push(row(code(e.command), `${ICONS[e.ok ? "passed" : "failed"]} ${e.label}`));
      }
    }
    out.push("", "### Fim da saída", "");
    for (const { command, result, label } of executions) {
      const text = result.tail.join("\n");
      const fence = fenceFor(text, 3);
      const seconds = (result.ms / 1000).toFixed(1).replace(".", ",");
      out.push(`${code(command)}: ${label}, ${seconds} s`, "");
      if (text) out.push(`${fence}text`, text, fence, "");
      else out.push("_(sem saída)_", "");
    }
  }

  const manual = run.results.filter((r) => r.status === "manual");
  if (manual.length) {
    out.push(
      "## Conferência manual",
      "",
      "| Tarefa | Critério | Prova | Resultado |",
      "|---|---|---|---|"
    );
    for (const { proof, label } of manual) {
      out.push(
        row(
          proof.task,
          proof.criteria.join(", ") || "—",
          hideSecret(proof.text),
          `${ICONS.manual} ${label}`
        )
      );
    }
    out.push("");
  }
  return `${out.join("\n").trimEnd()}\n`;
}
