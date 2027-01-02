// Testes do `jarvis commit-check` (#297): regras da mensagem, convenção do projeto, comando, hook e
// os textos do framework que o chamam. Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONVENTIONAL_TYPES,
  checkMessage,
  cleanMessageFile,
  keyFromBranch,
} from "../bin/lib/commit/message.js";
import { parseConvention } from "../bin/lib/commit/convention.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ler = (caminho) => readFileSync(join(ROOT, caminho), "utf8");

const mensagens = (problemas) => problemas.map((p) => p.message);
const passa = (texto, regras) => assert.deepEqual(checkMessage(texto, regras), [], texto);

// --- Regras da mensagem ---------------------------------------------------------------------

test("commit-check: comentários e linha de corte do arquivo não são conferidos", () => {
  const arquivo = [
    "",
    "feat(cli): criar comando",
    "# Please enter the commit message",
    "",
    "Refs: 297",
    "# ------------------------ >8 ------------------------",
    "diff --git a/x b/x",
    "+Generated with Claude Code",
  ].join("\n");
  const regras = { key: "297", refs: true, noToolMarks: true };
  const limpo = cleanMessageFile(arquivo);
  assert.equal(limpo, "\nfeat(cli): criar comando\n\n\nRefs: 297");
  passa(limpo, regras);
  // Sem a limpeza, o diff do `git commit -v` reprovaria.
  assert.equal(checkMessage(arquivo, regras).length, 1);
  assert.equal(cleanMessageFile("fix: a\n; nota\n# título", ";"), "fix: a\n\n# título");
});

test("commit-check: tipo ausente ou desconhecido lista os tipos aceitos", () => {
  for (const texto of [
    "ajustes gerais",
    "feature(cli): criar",
    "297 criar comando",
    "Feat: criar",
  ]) {
    const [problema, ...resto] = checkMessage(texto);
    assert.deepEqual(resto, [], texto);
    assert.equal(problema.line, 1);
    assert.match(problema.message, /tipo/);
    for (const tipo of CONVENTIONAL_TYPES) assert.ok(problema.fix.includes(tipo), tipo);
  }
});

test("commit-check: sem descrição mostra o formato esperado", () => {
  for (const texto of ["feat(cli):", "feat:   ", "fix", "297 feat(cli)!:"]) {
    const [problema, ...resto] = checkMessage(texto);
    assert.deepEqual(resto, [], texto);
    assert.match(problema.message, /não tem descrição/, texto);
    assert.match(problema.fix, /tipo\(escopo\): descrição/);
  }
  assert.match(checkMessage("feat(cli) criar")[0].message, /não segue o formato/);
  assert.match(checkMessage("feat:criar")[0].message, /falta o espaço/);
  assert.match(checkMessage(" \n")[0].message, /vazia/);
});

test("commit-check: sem o Refs exigido mostra a linha a acrescentar", () => {
  const regras = { key: "297", refs: true };
  const [falta] = checkMessage("feat: criar\n\n- corpo", regras);
  assert.match(falta.message, /falta a linha Refs/);
  assert.match(falta.fix, /"Refs: 297"/);
  assert.equal(checkMessage("feat: criar\n\nRefs:", regras).length, 1);
  const [outra] = checkMessage("feat: criar\n\nRefs: 298", regras);
  assert.equal(outra.line, 3);
  assert.match(outra.message, /outra tarefa: "298"/);
  for (const refs of ["Refs: 297", "Refs: #297", "Refs: 298, 297"]) {
    passa(`feat: criar\n\n${refs}`, regras);
  }
  passa("feat: criar\n\nRefs: task-12", { key: "TASK-12", refs: true });
});

test("commit-check: assunto com e sem a chave no início é aceito", () => {
  for (const chave of ["", "297 ", "#297 ", "297: ", "TASK-123 "]) {
    passa(`${chave}feat(cli): criar comando`);
    passa(`${chave}fix!: corrigir saída`);
  }
  passa("F-042 feat: criar", { key: "f-042" });
  passa("cliente-agosto feat: criar", { key: "cliente-agosto" });
  assert.equal(checkMessage("cliente-agosto feat: criar").length, 1);
});

test("commit-check: marca de IA só reprova com human-generated", () => {
  const marcas = [
    "Co-Authored-By: Claude <noreply@anthropic.com>",
    "co-authored-by: Claude Opus 4.5 <x@exemplo.com>",
    "Co-authored-by: Copilot <175728472+Copilot@users.noreply.github.com>",
    "Co-authored-by: Cursor <cursoragent@cursor.com>",
    "🤖 Generated with [Claude Code](https://claude.com/claude-code)",
    "Gerado com Claude Code",
    "Sessão: https://claude.ai/code/session_1",
  ];
  for (const marca of marcas) {
    const texto = `feat: criar\n\n${marca}`;
    passa(texto);
    const [problema, ...resto] = checkMessage(texto, { noToolMarks: true });
    assert.deepEqual(resto, [], marca);
    assert.equal(problema.line, 3);
    assert.ok(problema.message.includes(marca), marca);
  }
  for (const legitimo of [
    "Co-Authored-By: Claude Dupont <claude@dupont.fr>",
    "Co-Authored-By: Claude <claude@dupont.fr>",
    "Co-Authored-By: Devin Silva <devin@exemplo.com>",
    "- corrigir o eng.advisor e a pasta .claude",
    "- ler os arquivos gerados pelo init do Codex",
  ]) {
    passa(`feat(claude): criar\n\n${legitimo}`, { noToolMarks: true });
  }
});

test("commit-check: merge, revert, fixup, squash e amend não são conferidos", () => {
  const regras = { key: "297", refs: true, noToolMarks: true };
  for (const texto of [
    "Merge branch 'main' into x",
    'Revert "feat: criar"',
    "fixup! feat: criar",
    "squash! qualquer",
    "amend! qualquer",
  ]) {
    passa(texto, regras);
  }
  assert.ok(checkMessage("Mergear a main", regras).length);
});

test("commit-check: sem chave na branch e sem --key o Refs não é exigido", () => {
  for (const [branch, chave] of [
    ["feature/297-commit-check", "297"],
    ["297-commit-check", "297"],
    ["feature/TASK-123-titulo", "TASK-123"],
    ["TASK-123", "TASK-123"],
    ["main", null],
    ["", null],
    ["fix-404-pagina", null],
    ["feature/corrigir-erro-500", null],
    ["release/9.2.0", null],
  ]) {
    assert.equal(keyFromBranch(branch), chave, branch);
  }
  passa("feat: criar", { key: null, refs: true });
});

// --- Convenção do projeto -------------------------------------------------------------------

test("commit-check: o CONTRIBUTING deste repositório vira convenção com 11 tipos e sem Refs", () => {
  const { kind, file, types, refs } = parseConvention(ler("CONTRIBUTING.md"), "CONTRIBUTING.md");
  assert.deepEqual([kind, file, refs], ["project", "CONTRIBUTING.md", false]);
  assert.deepEqual([...types].sort(), [...CONVENTIONAL_TYPES].sort());
});

test("commit-check: a convenção reconhecida traz os tipos e as partes do projeto", () => {
  const convencao = (...linhas) => parseConvention(linhas.join("\n"), "AGENTS.md");
  const modelo = parseConvention(ler("templates/engineering/AGENTS-template.md"), "AGENTS.md");
  assert.deepEqual([modelo.kind, modelo.refs], ["project", true]);

  const tabela = convencao(
    "## Commits",
    "`<type>: <description>`",
    "| Tipo | Uso |",
    "| --- | --- |",
    "| `feature` | novo |",
    "| `bugfix` | correção |"
  );
  assert.deepEqual([tabela.types, tabela.refs], [["feature", "bugfix"], false]);
  assert.equal(checkMessage("feat: criar", tabela).length, 1);
  passa("feature: criar", tabela);

  const lista = convencao("# Commits", "Conventional Commits", "- `feat`: novo", "- `docs`: guia");
  assert.deepEqual(lista.types, ["feat", "docs"]);
  const linha = convencao(
    "# Commits",
    "`{tipo}({escopo}): {descrição}`",
    "Tipos: feat, fix e wip."
  );
  assert.deepEqual(linha.types, ["feat", "fix", "wip"]);
  const solta = convencao(
    "- **Commits**: Conventional Commits (`type(scope): text`) with Refs field"
  );
  assert.deepEqual([solta.kind, solta.refs], ["project", true]);
  assert.equal(solta.types, CONVENTIONAL_TYPES);
});

test("commit-check: convenção não entendida não reprova e diz o arquivo", () => {
  for (const texto of [
    "## Commits\nUse uma frase curta no imperativo.",
    "## Commits\n`:emoji: type(scope): description`",
    "## Commits\nNão usamos Conventional Commits.",
    "- Mensagem de commit: `[PROJETO] texto`",
  ]) {
    const convencao = parseConvention(texto, "CONTRIBUTING.md");
    assert.deepEqual([convencao.kind, convencao.file], ["unknown", "CONTRIBUTING.md"], texto);
    passa("qualquer texto", convencao);
  }
  // Comentário dentro de bloco de código não é título.
  assert.equal(parseConvention("# Uso\n```bash\n# commit das mudanças\n```", "AGENTS.md"), null);
});

// --- As duas juntas -------------------------------------------------------------------------

test("commit-check: commits reais do eng.work passam com a convenção do projeto", () => {
  const { types, refs } = parseConvention(ler("CONTRIBUTING.md"), "CONTRIBUTING.md");
  for (const assunto of [
    "298 feat(docs): acrescentar decisões à página do produto ao publicar",
    "299 test(agents): corrigir achados da verificação",
    "chore(release): bump versão para 9.2.0",
  ]) {
    passa(`${assunto}\n\n- corpo\n\nCritérios: CA-01\nRefs: 298`, { types, refs, key: "297" });
  }
  assert.deepEqual(mensagens(checkMessage("update", { types, refs })), [
    'o assunto não começa com um tipo: "update"',
  ]);
});
