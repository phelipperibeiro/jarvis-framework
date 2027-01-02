// Testes do tamanho da tarefa (#311): leitor dos passos, documento que vale e `jarvis eng-global-proofs`.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { runProofs } from "../bin/commands/proofs.js";
import { findTaskDocument, readSize } from "../bin/lib/core/task-document.js";
import { parsePlan, parseSteps, selectProofs } from "../bin/lib/proofs/plan-reader.js";
import { SESSAO, linhaDe, repoRoot, trocar, workspace } from "./validate-helpers.js";

const CURTO = readFileSync(
  join(repoRoot, "test/fixtures/validate/architecture-pequeno.md"),
  "utf8"
);
const PENDENTE = "— (aguardando aprovação)";
const APROVADO = trocar(CURTO, PENDENTE, '2027-01-01 por ana.souza: "Aprovar e seguir"');

// O `node --test` avisa os filhos por esta variável, e o que eles imprimem muda.
const ENV = { ...process.env };
delete ENV.NODE_TEST_CONTEXT;

/** Comandos que existem em qualquer máquina no lugar dos do exemplo. */
const comComandos = (texto, run) =>
  texto.replace("Run unit: `npm test`", `Run unit: \`${run}\``).replace("`npm run lint`", "`true`");

/** Workspace com a tarefa pequena, sem plan.md. */
const pequena = (arquivos = {}) =>
  workspace({
    "api/LEIA.md": "x",
    [`${SESSAO}/plan.md`]: null,
    [`${SESSAO}/architecture.md`]: APROVADO,
    [`${SESSAO}/context.md`]: "tamanho: pequeno\n",
    ...arquivos,
  });

const mensagens = (p) => p.errors.map((e) => `${e.line}: ${e.message}`).join("\n");

// --- Leitor dos passos ----------------------------------------------------------------------

test("tamanho: o leitor devolve os passos no formato do plano, com a linha do arquivo", () => {
  const p = parseSteps(APROVADO);
  assert.equal(mensagens(p), "");
  assert.equal(p.approval.status, "approved");
  assert.deepEqual(
    p.tasks.map((t) => [t.id, t.phase, t.line, t.criteria.ids, t.hasProof]),
    [
      ["1.1", "1", linhaDe(APROVADO, "### Passo 1"), ["CA-01"], true],
      ["1.2", "1", linhaDe(APROVADO, "### Passo 2"), ["CA-02"], true],
    ]
  );
  assert.deepEqual(
    p.proofs.map((x) => [x.task, x.criteria, x.command, x.test, x.repo.folder]),
    [
      ["1.1", ["CA-01"], "npm test", "recusa o cupom vencido", "api/"],
      ["1.2", ["CA-02"], "npm test", "mantém o total quando o cupom é recusado", "api/"],
    ]
  );
  assert.deepEqual(p.repos[0].build, ["npm run lint"]);
  assert.equal(selectProofs(p, { task: "1.2" }).proofs.length, 1);
  assert.equal(selectProofs(p, { phase: "1" }).proofs.length, 2);
  assert.equal(parseSteps(CURTO).approval.status, "missing");
  assert.deepEqual(
    Object.keys(parsePlan("# P\n")).sort(),
    Object.keys(p)
      .filter((k) => k !== "section")
      .sort()
  );
});

test("tamanho: o que o leitor dos passos não entende vira erro com a linha", () => {
  const erro = (de, para) => mensagens(parseSteps(trocar(APROVADO, de, para)));
  assert.match(erro("## Passos", "## Etapas"), /falta a seção "## Passos"/);
  assert.match(
    erro("### Passo 2: Manter", "### Manter"),
    new RegExp(`^${linhaDe(APROVADO, "- CA-02: ") - 1}: Prova: fora de um passo`, "m")
  );
  assert.match(erro("### Passo 2", "### Passo 1"), /dois passos com o número 1/);
  assert.match(erro("- CA-02: `run unit |", "- CA-02: `run outro |"), /o Run "outro" não existe/);
  assert.match(mensagens(parseSteps("# A\n\n## Passos\n")), /nenhum passo tem o campo Prova:/);
  // Numerada, a seção também vale; e o que vem depois dela não é passo.
  const outra = `${trocar(APROVADO, "## Passos", "## 7. Passos")}\n## Histórico\n\n### Passo 3: X\n`;
  assert.deepEqual(
    parseSteps(outra).tasks.map((t) => t.id),
    ["1.1", "1.2"]
  );
});

// --- Tamanho e documento que vale -----------------------------------------------------------

test("tamanho: o valor do context.md é lido, e o que não é um dos três vale grande", () => {
  const casos = {
    "tamanho: pequeno": "pequeno",
    "  tamanho: pequeno (confirmado)": "pequeno",
    "- **Tamanho:** Médio": "médio",
    "tamanho: medio": "médio",
    "tamanho: grande": "grande",
    "tamanho: a definir": "grande",
    "tamanho: [pequeno|médio|grande]": "grande",
    "tamanho: minúsculo": "grande",
    "o tamanho: pequeno": "grande",
    "": "grande",
  };
  for (const [texto, valor] of Object.entries(casos)) {
    assert.equal(readSize(`tipo: feature\n${texto}\n`), valor, texto);
  }
  assert.equal(readSize("tamanho: médio".normalize("NFD")), "médio");
  assert.equal(readSize(), "grande");
});

test("tamanho: plan.md vale sempre, e os passos só no pequeno", () => {
  const arquivo = (arquivos) => findTaskDocument({}, pequena(arquivos), "EX-1").file;
  assert.equal(arquivo({}), "architecture.md");
  assert.equal(arquivo({ [`${SESSAO}/plan.md`]: "# P\n" }), "plan.md");
  for (const contexto of ["tamanho: médio\n", "tamanho: grande\n", "tipo: bugfix\n", null]) {
    assert.throws(
      () => arquivo({ [`${SESSAO}/context.md`]: contexto }),
      /^Error: plan\.md não encontrado: /,
      String(contexto)
    );
  }
  assert.throws(
    () => arquivo({ [`${SESSAO}/architecture.md`]: null }),
    /^Error: plan\.md não encontrado: /
  );
});

// --- Comando --------------------------------------------------------------------------------

test("tamanho: proofs roda os passos da tarefa pequena e grava o proofs.md", async () => {
  const saida = `printf '✔ recusa o cupom vencido\\n✔ mantém o total quando o cupom é recusado\\n'`;
  const dir = pequena({ [`${SESSAO}/architecture.md`]: comComandos(APROVADO, saida) });
  const linhas = [];
  const r = await runProofs({ _: ["EX-1"] }, dir, { env: ENV, log: (l) => linhas.push(l) });
  assert.equal(r.code, 0, `${r.error}\n${linhas.join("\n")}`);
  const relatorio = readFileSync(join(dir, SESSAO, "proofs.md"), "utf8");
  assert.match(relatorio, /\*\*Escopo:\*\* plano inteiro/);
  assert.match(relatorio, /\| 1\.1 \| CA-01 \|.*✅/);
  assert.match(relatorio, /\| 1\.2 \| CA-02 \|.*✅/);

  const um = await runProofs({ _: ["EX-1"], tarefa: "1.2" }, dir, { env: ENV });
  assert.equal(um.code, 0);
  assert.doesNotMatch(readFileSync(um.report, "utf8"), /CA-01/);

  const falha = pequena({ [`${SESSAO}/architecture.md`]: comComandos(APROVADO, "echo nada") });
  assert.equal((await runProofs({ _: ["EX-1"] }, falha, { env: ENV })).code, 1);
});

test("tamanho: passos sem aprovação gravada saem com 2 e nada roda", async () => {
  const dir = pequena({ [`${SESSAO}/architecture.md`]: comComandos(CURTO, "touch rodou") });
  const r = await runProofs({ _: ["EX-1"] }, dir, { env: ENV });
  assert.equal(r.code, 2);
  assert.match(r.error, /o architecture\.md não tem a aprovação gravada.*\/eng\.start/);
  assert.ok(!existsSync(join(dir, "api/rodou")));
  assert.ok(!existsSync(join(dir, SESSAO, "proofs.md")));
  const lista = await runProofs({ _: ["EX-1"], dryRun: true }, dir, { env: ENV });
  assert.equal(lista.code, 0);
});

test("tamanho: sem plan.md e fora do pequeno, proofs sai com 2", async () => {
  for (const contexto of ["tamanho: médio\n", "tamanho: grande\n", "tipo: bugfix\n", null]) {
    const dir = pequena({ [`${SESSAO}/context.md`]: contexto });
    const r = await runProofs({ _: ["EX-1"] }, dir, { env: ENV });
    assert.equal(r.code, 2, String(contexto));
    assert.match(r.error, /plan\.md não encontrado/);
  }
});
