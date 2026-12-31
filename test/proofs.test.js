// Testes do `jarvis proofs` (#304): leitor do plan.md, execução das provas, relatório e comando.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { codeSpans, parsePlan, selectProofs } from "../bin/lib/proofs/plan-reader.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const APROVADO = '2026-12-31 por ana.souza: "Aprovar e implementar agora"';

/** Um plan.md com uma tarefa por item de `tarefas` (`{ "1.1": ["- CA-01: `x`"] }`). */
function plano({ aprovado = APROVADO, blocos, tarefas }) {
  const cabecalho = blocos ?? [
    "**Comandos de `app`** (rodar em `app/`):",
    "- Run unit: `npm test` (`package.json`)",
    "- Build: `npm run lint`; `npm run tipos` (`package.json`)",
  ];
  const corpo = [];
  let fase = null;
  for (const [id, provas] of Object.entries(tarefas)) {
    const f = id.split(".")[0];
    if (f !== fase) corpo.push(`## FASE ${f}: Fase ${f} [Não Iniciada ⏳]`, "");
    fase = f;
    corpo.push(`### ${id} Tarefa ${id} [Não Iniciada ⏳]`, "", "**Critérios:** CA-01", "");
    if (provas) corpo.push("**Prova:**", ...provas, "");
  }
  const linhas = ["# Plano", "", ...cabecalho.map((l) => `> ${l}`), ">"];
  if (aprovado !== null) linhas.push(`> **Aprovado em:** ${aprovado}`);
  return [...linhas, "", "## Resumo", "", "Texto.", "", ...corpo].join("\n");
}

const DOIS_REPOS = [
  "**Comandos de `api`** (rodar em `api/`):",
  "- Run unit: `npm test` (`package.json`)",
  "- Build: nenhum",
  ">".slice(1),
  "**Comandos de `web`** (rodar em `web/`):",
  "- Run unit: `npx vitest run` (informado pelo usuário)",
  "- Run e2e: `npx playwright test` (`package.json`)",
  "- Build: `npm run build` (`package.json`)",
];

const mensagens = (p) => p.errors.map((e) => `${e.line}: ${e.message}`).join("\n");

// --- Leitor do plano ------------------------------------------------------------------------

test("proofs: plano sem aprovação gravada é recusado", () => {
  const status = (aprovado) =>
    parsePlan(plano({ aprovado, tarefas: { 1.1: ["- `x`"] } })).approval.status;
  assert.equal(status(APROVADO), "approved");
  for (const v of [
    null,
    "— (aguardando aprovação)",
    '{AAAA-MM-DD} por {nome}: "{resposta}"',
    '2026-12-31 por {nome}: "Aprovar"',
    "2026-12-31",
    "✅ Aprovado",
  ]) {
    assert.equal(status(v), "missing", String(v));
  }
});

test("proofs: a aprovação do Advisor passa com aviso", () => {
  const p = parsePlan(
    plano({
      aprovado: "sem aprovação explícita (autonomia alta, Advisor)",
      tarefas: { 1.1: ["- `x`"] },
    })
  );
  assert.equal(p.approval.status, "advisor");
});

test("proofs: o cabeçalho separa Run, Build e origem", () => {
  const p = parsePlan(plano({ blocos: DOIS_REPOS, tarefas: { 1.1: ["- manual: olhar"] } }));
  assert.equal(mensagens(p), "");
  assert.deepEqual(
    p.repos.map((r) => [r.name, r.folder, [...r.runs], r.build]),
    [
      ["api", "api/", [["unit", "npm test"]], []],
      [
        "web",
        "web/",
        [
          ["unit", "npx vitest run"],
          ["e2e", "npx playwright test"],
        ],
        ["npm run build"],
      ],
    ]
  );
  const semTestes = parsePlan(
    plano({
      blocos: ["**Comandos de `app`** (rodar em `.`):", "- Run: nenhum (conferência manual)"],
      tarefas: { 1.1: ["- manual: olhar"] },
    })
  );
  assert.equal(mensagens(semTestes), "");
  assert.equal(semTestes.repos[0].runs.size, 0);
});

test("proofs: os três formatos de prova, com e sem critério", () => {
  const p = parsePlan(
    plano({
      tarefas: {
        1.1: [
          "- CA-01: `run unit | cobrança > falha suspende a conta`",
          "- CA-02, CA-03: `! git grep x | grep y`",
          "- CA-04: manual: abrir a fatura (a conferir)",
          "- CA-05: `manual: abrir o carrinho` (a conferir)",
          "- ~~CA-06: `run unit | antigo`~~",
          "- ``echo `date` `` _(nota)_",
        ],
      },
    })
  );
  assert.equal(mensagens(p), "");
  assert.deepEqual(
    p.proofs.map((x) => [x.type, x.criteria, x.command ?? x.text, x.test]),
    [
      ["run", ["CA-01"], "npm test", "cobrança > falha suspende a conta"],
      ["command", ["CA-02", "CA-03"], "! git grep x | grep y", undefined],
      ["manual", ["CA-04"], "manual: abrir a fatura (a conferir)", undefined],
      ["manual", ["CA-05"], "manual: abrir o carrinho (a conferir)", undefined],
      ["command", [], "echo `date`", undefined],
    ]
  );
});

test("proofs: --fase e --tarefa filtram as provas", () => {
  const p = parsePlan(
    plano({
      tarefas: { 1.1: ["- `a`"], "1.T": ["- `b`"], 2.1: ["- `c`"], 11.1: ["- `d`"], 3.1: null },
    })
  );
  const comandos = (f) => selectProofs(p, f).proofs.map((x) => x.command);
  assert.deepEqual(comandos(), ["a", "b", "c", "d"]);
  assert.deepEqual(comandos({ phase: "1" }), ["a", "b"]);
  assert.deepEqual(comandos({ task: "1.t" }), ["b"]);
  assert.match(selectProofs(p, { phase: "3" }).error, /fase 3 não tem prova/);
  assert.match(selectProofs(p, { task: "3.1" }).error, /tarefa 3\.1 não tem prova/);
});

test("proofs: erro de formato, Run ou fase inexistente aponta a linha", () => {
  const erros = (prova, blocos) => {
    const texto = plano({ blocos, tarefas: { 1.1: [prova] } });
    const p = parsePlan(texto);
    const linha = texto.split("\n").indexOf(prova) + 1;
    assert.equal(p.errors.length, 1, `${prova}: ${mensagens(p)}`);
    assert.equal(p.errors[0].line, linha);
    return p.errors[0].message;
  };
  assert.match(erros("- CA-01: rodar os testes"), /formato de prova desconhecido/);
  assert.match(erros("- conferir com `npm test`"), /formato de prova desconhecido/);
  assert.match(erros("texto solto"), /fora do formato/);
  assert.match(erros("- `run unit`"), /sem o nome do Run ou do teste/);
  assert.match(erros("- `run unit | {nome do teste}`"), /sem o nome do Run ou do teste/);
  assert.match(erros("- `{comando}`"), /texto do template/);
  assert.match(erros("- manual:"), /sem dizer o que conferir/);
  assert.match(erros("- `run e2e | abre`"), /o Run "e2e" não existe/);
  assert.match(erros("- `run unit | abre`", DOIS_REPOS), /mais de um repositório tem o Run "unit"/);
  assert.match(erros("- `run api: e2e | abre`", DOIS_REPOS), /não existe no cabeçalho de "api"/);
  assert.match(erros("- `git status`", DOIS_REPOS), /em que repositório rodar/);
  assert.match(erros("- `npm test`", ["Sem bloco"]), /não tem o bloco/);
  const p = parsePlan(plano({ tarefas: { 1.1: ["- `a`"] } }));
  assert.match(selectProofs(p, { phase: "9" }).error, /fase 9 não existe/);
  assert.match(selectProofs(p, { task: "1.9" }).error, /tarefa 1\.9 não existe/);
});

test("proofs: plano sem Prova é recusado", () => {
  const p = parsePlan(plano({ tarefas: { 1.1: null } }));
  assert.match(mensagens(p), /nenhuma tarefa do plano tem o campo Prova/);
  // O "Prova:" explicativo do cabeçalho e o que está em bloco de código não contam.
  const falso = `${plano({ tarefas: { 1.1: null } })}\n\`\`\`\n**Prova:**\n- \`x\`\n\`\`\`\n`;
  assert.match(
    mensagens(parsePlan(falso.replace("# Plano", "# Plano\n\n> **Prova:** texto"))),
    /nenhuma tarefa/
  );
});

test("proofs: o leitor entende o formato do plan-template e dois repositórios", () => {
  const p = parsePlan(
    plano({
      blocos: DOIS_REPOS,
      tarefas: {
        1.1: [
          "- `run api: unit | cria`",
          "- `run e2e | abre`",
          "- `web: git status`",
          "- `npm run build`",
        ],
      },
    })
  );
  assert.equal(mensagens(p), "");
  assert.deepEqual(
    p.proofs.map((x) => [x.repo.name, x.command]),
    [
      ["api", "npm test"],
      ["web", "npx playwright test"],
      ["web", "git status"],
      ["web", "npm run build"],
    ]
  );

  // O template real, preenchido como o /eng.plan preenche.
  const template = readFileSync(join(repoRoot, "templates/engineering/plan-template.md"), "utf8");
  const preenchido = template
    .replace("— (aguardando aprovação)", APROVADO)
    .replaceAll("`{repo}`", "`app`")
    .replaceAll("`{pasta}`", "`app/`")
    .replace("Run {nome}: `{comando}`", "Run unit: `npm test`")
    .replace("Run {outro nome}: `{comando}`", "Run e2e: `npm run e2e`")
    .replace("`{build}`; `{tipos}`; `{lint}`", "`npm run build`; `npm run lint`")
    .replaceAll("run {nome} | {nome do teste}", "run unit | cria a conta")
    .replaceAll("{CA-01}", "CA-01")
    .replaceAll("{CA-03}", "CA-03")
    .replaceAll("{CA-NN}", "CA-01")
    .replaceAll("- CA-03: `{comando}`", "- CA-03: `npm run lint`")
    .replaceAll("`{comando do Run {nome} do cabeçalho}`", "`npm test`");
  const t = parsePlan(preenchido);
  assert.equal(mensagens(t), "");
  assert.equal(t.approval.status, "approved");
  assert.deepEqual(t.phases, ["1", "2", "3"]);
  assert.ok(t.tasks.length >= 8 && t.tasks.every((x) => x.hasProof));
  assert.deepEqual(t.repos[0].build, ["npm run build", "npm run lint"]);
  assert.equal(parsePlan(template).approval.status, "missing");
  assert.ok(parsePlan(template).errors.length > 0, "o template sem preencher não é executável");
});

test("proofs: codeSpans separa crases simples, duplas e o que está entre parênteses", () => {
  assert.deepEqual(
    codeSpans("`a`; ``b ` c`` (`origem`) `sem fim").map((s) => [s.text, s.inParens]),
    [
      ["a", false],
      ["b ` c", false],
      ["origem", true],
    ]
  );
});
