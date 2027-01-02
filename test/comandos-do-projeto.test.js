// Guarda os comandos reais do repositório e a tabela por camada no plan.md (#293): a busca no jarvis-context-detect,
// o cabeçalho e a tabela no eng.plan, e o uso deles no eng.work e no eng.pr.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

const PLAN = "workflows/engineering/eng.plan.md";
const REGRA_PLAN = "rules-on-demand/engineering/eng.plan-rules.md";
const PLANO = "templates/engineering/plan-template.md";
const ARCHITECTURE = "templates/engineering/architecture-template.md";
const APONTA_BUSCA = /skills\/jarvis-context-detect\/SKILL\.md`, seção 2\.6 "Comandos do Projeto"/;

test("eng.plan: a Fase 2 levanta os comandos pela busca do skill e pergunta o que falta", () => {
  exige(`${PLAN} (Fase 2)`, secao(PLAN, "Fase 2: Pesquisa no Codebase"), [
    APONTA_BUSCA,
    /cada repositório que o plano toca/,
    /parta do bloco "Comandos do projeto" do `context\.md` e confira cada comando no arquivo de origem/,
    /Sem o bloco \(ou com `ENABLE_CDD=false`\)/,
    /é perguntado, nunca inventado/,
    /de 5 a 10 testes existentes/,
    /piso de estilo, não o teto/,
    /Nada é executado aqui/,
  ]);
  // A regra que proíbe rodar build e teste no planejamento continua.
  exige(REGRA_PLAN, read(REGRA_PLAN), [/❌ Executar comandos de build\/test/]);
});

test("eng.plan: projeto sem testes pergunta, com a saída manual, e hotfix leva só os comandos", () => {
  exige(`${PLAN} (Fase 2)`, secao(PLAN, "Fase 2: Pesquisa no Codebase"), [
    /Projeto sem nenhum teste:\*\* pergunte com `AskUserQuestion` quais tipos e comandos usar/,
    /Seguir sem testes automatizados \(conferência manual\)/,
    /`Run: nenhum \(conferência manual\)`/,
    /Hotfix\*\* \(`tipo: hotfix` no `context\.md` ou branch `hotfix\/`\): só os comandos/,
  ]);
  exige(PLANO, secao(PLANO, "Camadas e testes"), [/Hotfix: apague esta seção/]);
});

test("eng.plan: passe crítico e checklist conferem origem e tabela", () => {
  exige(`${PLAN} (Fase 4)`, secao(PLAN, "Fase 4: Validação"), [/todo comando do cabeçalho tem origem, e a origem o contém; a tabela "Camadas e testes" está preenchida, salvo em hotfix/]);
  exige(REGRA_PLAN, secao(REGRA_PLAN, "Checklist de Conclusão"), [
    /Todo comando do cabeçalho \(`Run`, `Build`\) tem origem.*um bloco por repositório tocado/,
    /Tabela "Camadas e testes" preenchida.*\(não vale para hotfix\)/,
  ]);
  exige(REGRA_PLAN, secao(REGRA_PLAN, "Fase 2: Pesquisa no Codebase"), [/seção 2\.6 do skill `jarvis-context-detect`/]);
});

test("plan-template: comandos no cabeçalho, no formato do skill, e a tabela por camada", () => {
  const cabecalho = read(PLANO).split("\n---\n")[0];
  const semCitacao = cabecalho.replace(/^> ?/gm, "");
  const bloco = secao(SKILL, "2.6 Comandos do Projeto").match(/```markdown\n([\s\S]*?)```/)[1];
  assert.ok(semCitacao.includes(bloco), `${PLANO}: o cabeçalho não usa o formato da 2.6 do ${SKILL}. ${DE_PROPOSITO}`);
  exige(PLANO, cabecalho, [/Um bloco por repositório/, /`Build: nenhum`/, /`Run: nenhum \(conferência manual\)`/, /`informado pelo usuário`/]);
  exige(PLANO, secao(PLANO, "Camadas e testes"), [/\| Camada \| Tipo de teste \| O que precisa cobrir \| Onde fica \| Comando \|/]);
  const testes = read(PLANO).split(/^(?=### )/m).filter((t) => /^### \d+\.T /.test(t));
  assert.equal(testes.length, 3);
  for (const t of testes) exige(PLANO, t, [/\*\*O que cobrir:\*\* .*"Camadas e testes"/, /\{comando do Run \{nome\} do cabeçalho\}/]);
});

test("sem percentual de cobertura no plano, na 6.5 do architecture.md e no eng.start", () => {
  const seisCinco = secao(ARCHITECTURE, "6.5 Estratégia de Testes");
  exige(ARCHITECTURE, seisCinco, [/\| Camada \| Tipo de teste \| O que precisa cobrir \| Prioridade \|/, /Cada linha da 6\.5\.1 tem ao menos um teste/]);
  const estrategia = secao("workflows/engineering/eng.start.md", "3.4 Estratégia de Testes");
  exige("eng.start (3.4)", estrategia, [/O que cada camada precisa cobrir/]);
  for (const [onde, texto] of [[PLANO, read(PLANO)], [ARCHITECTURE, seisCinco], [PLAN, read(PLAN)], ["eng.start (3.4)", estrategia]]) {
    assert.doesNotMatch(texto, /[Cc]obertura [Mm]ínima|Thresholds de cobertura|\{(X|\d+)?%\}/, `${onde} ainda pede percentual de cobertura. ${DE_PROPOSITO}`);
  }
});

const WORK = "workflows/engineering/eng.work.md";
const PR = "workflows/engineering/eng.pr.md";
const REGRA_PR = "rules-on-demand/engineering/eng.pr-rules.md";
const SKILL_PR = "skills/eng-global-pr/SKILL.md";
const AVISO =
  "ℹ️ plan.md sem os comandos do projeto: procuro no context.md e nos arquivos do repositório; o que não achar, pergunto.";

const VALIDACOES = [
  [WORK, "3.2 Executar Validações Locais"],
  [PR, "1.1 Executar Testes, Build, Tipos e Lint"],
];

test("eng.work e eng.pr: rodam os comandos do cabeçalho do plan.md", () => {
  for (const [arquivo, titulo] of VALIDACOES) {
    exige(`${arquivo} (${titulo})`, secao(arquivo, titulo), [
      /Rode os comandos do cabeçalho do `plan\.md`.*um de cada vez, na pasta indicada no bloco: cada `Run` e, no `Build`, cada comando separado por `;`/,
      /Qualquer falha para aqui/,
      /`Run: nenhum \(conferência manual\)`.*não diga que os testes passaram/,
    ]);
  }
  exige(WORK, secao(WORK, "3.3.3 Revalidar"), [/rode de novo os comandos da 3\.2/]);
  exige(REGRA_PR, secao(REGRA_PR, "Fase 1: Validação Pré-PR"), [/comandos do cabeçalho do `plan\.md`, como na Fase 1\.1 do workflow `eng\.pr`/]);
});

test("eng.work e eng.pr: plano sem os comandos tem o mesmo aviso e a mesma ordem de busca", () => {
  for (const [arquivo, titulo] of VALIDACOES) {
    const texto = secao(arquivo, titulo);
    assert.ok(texto.includes(AVISO), `${arquivo} sem o aviso de plano sem comandos. ${DE_PROPOSITO}`);
    exige(`${arquivo} (${titulo})`, texto, [
      /ausente ou sem esses comandos.*`context\.md`; a busca de .*seção 2\.6 "Comandos do Projeto"; a pergunta/,
      /Nunca invente o comando nem altere o plano antigo\. Guarde a resposta da pessoa no bloco "Comandos do projeto" do `context\.md`/,
    ]);
  }
});

test("nenhum workflow nem regra traz comando npm genérico", () => {
  const generico = /npm (test|run lint|run build) +# ou/;
  const arquivos = ["workflows", "rules-on-demand"].flatMap((pasta) =>
    readdirSync(join(root, pasta), { recursive: true }).filter((f) => f.endsWith(".md")).map((f) => join(pasta, f))
  );
  assert.ok(arquivos.length > 30, "a varredura não achou os arquivos");
  const achados = arquivos.filter((f) => generico.test(read(f)));
  assert.deepEqual(achados, [], `comando genérico no lugar dos comandos do plan.md. ${DE_PROPOSITO}`);
});

test("eng-global-pr: usa os comandos do plano e não esconde teste falhando", () => {
  const texto = secao(SKILL_PR, "1. Validação de Qualidade");
  exige(SKILL_PR, texto, [/comandos do cabeçalho do `plan\.md`/, /sem esconder a saída/, APONTA_BUSCA, /Nunca invente o comando/]);
  assert.doesNotMatch(texto, /\|\| echo|2>\/dev\/null|npm /, `${SKILL_PR}: comando fixo ou falha escondida. ${DE_PROPOSITO}`);
});

test("eng.work e checklist do PR: a tabela por camada no lugar do percentual", () => {
  exige(WORK, secao(WORK, "3.3.2 Implementar Testes Faltantes"), [/Cobrir o que a tabela "Camadas e testes" do `plan\.md` pede/]);
  exige(REGRA_PR, secao(REGRA_PR, "Checklist de Conclusão"), [/cada linha da tabela "Camadas e testes" com ao menos um teste/]);
  for (const f of [WORK, REGRA_PR]) assert.doesNotMatch(read(f), /[Cc]obertura mínima|cobertura maior|test:coverage/, `${f} ainda pede percentual`);
});

test("a detecção tem ordem de gravar os comandos no context.md", () => {
  exige(SKILL, secao(SKILL, "2.6 Comandos do Projeto"), [/A detecção a usa para gravar o `context\.md`/]);
});

test("conferência manual: ninguém exige nem cria teste, nem diz que passou", () => {
  exige(WORK, secao(WORK, "3.3 Análise e Implementação de Testes"), [
    /Com `Run: nenhum \(conferência manual\)`.*pule a 3\.3\.1 e a 3\.3\.2 e não crie testes/,
  ]);
  exige(REGRA_PR, secao(REGRA_PR, "Checklist de Conclusão"), [/com `Run: nenhum`, conferida à mão/]);
  exige(PLANO, read(PLANO), [/Com `Run: nenhum`, troque as duas por `manual:` com o roteiro de conferência manual/]);
  exige(ARCHITECTURE, secao(ARCHITECTURE, "6.5 Estratégia de Testes"), [/ou a conferência manual, se o projeto segue sem testes automatizados/]);
  exige(SKILL_PR, read(SKILL_PR), [/não diga que os testes passaram/, /com `Run: nenhum`: conferência manual feita/]);
  for (const f of [WORK, PR, SKILL_PR]) exige(f, read(f), [/Run: nenhum`.*"— sem testes automatizados/]);
});
