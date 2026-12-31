// Guarda os comandos reais do repositório e a tabela por camada no plan.md (#293): a busca no jarvis-context-detect,
// o cabeçalho e a tabela no eng.plan, e o uso deles no eng.work e no eng.pr.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "Os comandos do projeto são guardados de propósito (#293): ao mudar o texto, atualize skill, workflows, regras, templates, guias e este teste juntos.";

const SKILL = "skills/jarvis-context-detect/SKILL.md";
const CONTEXTO = "skills/jarvis-context-detect/assets/context-profile-template.md";

// Trecho de um título até o próximo título do mesmo nível ou acima. Dentro de um bloco de código, "# …" é comentário.
function secao(arquivo, titulo) {
  const linhas = read(arquivo).split("\n");
  let codigo = false;
  const niveis = linhas.map((l) => {
    if (/^\s*```/.test(l)) codigo = !codigo;
    return codigo ? 0 : (l.match(/^(#+) /)?.[1].length ?? 0);
  });
  const inicio = linhas.findIndex((l, i) => niveis[i] && l.replace(/^#+ /, "").startsWith(titulo));
  assert.notEqual(inicio, -1, `${arquivo} sem a seção "${titulo}". ${DE_PROPOSITO}`);
  const fim = niveis.findIndex((n, i) => i > inicio && n && n <= niveis[inicio]);
  return linhas.slice(inicio, fim === -1 ? undefined : fim).join("\n");
}

function exige(onde, texto, frases) {
  for (const frase of frases) assert.match(texto, frase, `${onde} sem ${frase}. ${DE_PROPOSITO}`);
}

// Roda o bloco bash de uma seção do skill numa pasta temporária com os arquivos dados.
function rodaBloco(titulo, arquivos) {
  const script = secao(SKILL, titulo).match(/```bash\n([\s\S]*?)```/)[1];
  const pasta = mkdtempSync(join(tmpdir(), "jarvis-comandos-"));
  try {
    for (const a of arquivos) {
      mkdirSync(dirname(join(pasta, a)), { recursive: true });
      writeFileSync(join(pasta, a), "");
    }
    return execFileSync("bash", ["-c", script], { cwd: pasta, encoding: "utf8" }).trim();
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

test("jarvis-context-detect: a seção 2.6 é a fonte única da busca dos comandos", () => {
  exige(`${SKILL} (2.6)`, secao(SKILL, "2.6 Comandos do Projeto"), [
    /segue só esta seção, mesmo com `ENABLE_CDD=false`/,
    /`package\.json`.*`Makefile`.*`pyproject\.toml`.*`composer\.json`.*`go\.mod`.*CI/,
    /nenhum comando é executado nesta busca/,
    /\*\*Comandos de `\{repo\}`\*\* \(rodar em `\{pasta\}`\):\n- Run \{nome\}: `\{comando\}` \(`\{arquivo de origem\}`\)/,
    /- Build: `\{build\}`; `\{tipos\}`; `\{lint\}` \(`\{arquivo de origem\}`\)/,
    /Um bloco por repositório/,
    /um por comando de teste, com nome curto e único/,
    /nenhum = `Build: nenhum`/,
    /Sem origem, o comando não entra/,
    /`no test specified`/,
    /senha ou token na linha: grave o nome do script ou da variável, nunca o valor/,
  ]);
});

test("jarvis-context-detect: o que não está em arquivo é perguntado, com o padrão da linguagem como sugestão", () => {
  exige(`${SKILL} (2.6)`, secao(SKILL, "2.6 Comandos do Projeto"), [
    /O que não está em nenhum arquivo é perguntado, nunca inventado/,
    /`go test \.\/\.\.\.` não está escrito nele/,
    /padrão da linguagem como opção recomendada; a resposta entra com a origem `informado pelo usuário`/,
    /A detecção não pergunta: grava `Run: a perguntar`/,
  ]);
  exige(SKILL, secao(SKILL, "Regras"), [/manter os comandos com origem `informado pelo usuário`/]);
});

test("jarvis-context-detect: os comandos saem no context.md, no exemplo e no template", () => {
  exige(SKILL, secao(SKILL, "Output"), [/## Comandos do projeto\n\n\*\*Comandos de `api`\*\* \(rodar em `api\/`\):\n- Run unit: .+\n- Run e2e: .+\n- Build: /]);
  exige(CONTEXTO, secao(CONTEXTO, "Comandos do projeto"), [
    /\*\*Comandos de `\{REPO\}`\*\* \(rodar em `\{PASTA\}`\):\n- Run \{NOME\}: `\{COMANDO\}` \(`\{ARQUIVO_DE_ORIGEM\}`\)\n- Build: /,
  ]);
});

test("jarvis-context-detect: a busca da 2.1 acha testes de várias linguagens e ignora dependências", () => {
  for (const arquivo of [
    "src/a.test.ts",
    "src/a.spec.jsx",
    "pkg/a_test.go",
    "tests/test_a.py",
    "tests/Unit/ATest.php",
    "src/test/java/ATest.java",
    "spec/a_spec.rb",
    "Api.Tests/ATests.cs",
    "tests/integracao.rs",
  ]) {
    assert.equal(rodaBloco("2.1 Testes Existentes", [arquivo]), `./${arquivo}`, `${SKILL} (2.1) não achou ${arquivo}`);
  }
  const semTeste = ["src/a.ts", "node_modules/x/a.test.js", "api/vendor/x/a_test.go", ".venv/lib/test_a.py"];
  assert.equal(rodaBloco("2.1 Testes Existentes", semTeste), "", `${SKILL} (2.1) contou dependência instalada como teste`);
  exige(`${SKILL} (2.1)`, secao(SKILL, "2.1 Testes Existentes"), [/Nenhum arquivo, mas a busca da 2\.6 achou comando de teste \| `testes: existentes`/]);
});

test("jarvis-context-detect: a busca da 2.4 acha o linter atual de várias linguagens", () => {
  for (const arquivo of ["eslint.config.js", ".eslintrc.json", "biome.json", "ruff.toml", ".golangci.yml", "phpstan.neon"]) {
    assert.equal(rodaBloco("2.4 Linter/Formatter", [arquivo]), arquivo, `${SKILL} (2.4) não achou ${arquivo}`);
  }
  assert.equal(rodaBloco("2.4 Linter/Formatter", ["README.md"]), "");
});
