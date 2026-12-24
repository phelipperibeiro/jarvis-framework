// Testes do filtro de rules por perfil. Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
  readFileSync,
  readdirSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { isRuleEnabled, listRules } from "../bin/lib/core/profile-filter.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("isRuleEnabled: artifact-style-rules.md só com human-generated, rtk-rules.md só com o RTK, o resto entra (#263)", () => {
  assert.equal(isRuleEnabled("artifact-style-rules.md"), false);
  assert.equal(isRuleEnabled("artifact-style-rules.md", { artifactStyle: "ai-generated" }), false);
  assert.equal(
    isRuleEnabled("artifact-style-rules.md", { artifactStyle: " human-generated " }),
    true
  );
  assert.equal(isRuleEnabled("rtk-rules.md"), false);
  assert.equal(isRuleEnabled("rtk-rules.md", { rtkEnabled: true }), true);
  // Decide o nome exato do arquivo, em qualquer pasta e com qualquer separador.
  assert.equal(isRuleEnabled("engineering\\rtk-rules.md"), false);
  for (const rel of ["engineering/eng-rules.md", "product/prod-rules.md", "minha-rtk-rules.md"]) {
    assert.equal(isRuleEnabled(rel), true, rel);
    assert.equal(isRuleEnabled(rel, { artifactStyle: "human-generated", rtkEnabled: true }), true);
  }
});

test("listRules: recursivo em subpastas, sem as exceções desligadas e do maior para o menor (#263)", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-filtro-"));
  try {
    mkdirSync(join(dir, "engineering", "frontend"), { recursive: true });
    writeFileSync(join(dir, "universal.md"), "u".repeat(10));
    writeFileSync(join(dir, "engineering", "back.md"), "b".repeat(30));
    writeFileSync(join(dir, "engineering", "frontend", "front.md"), "f".repeat(20));
    writeFileSync(join(dir, "rtk-rules.md"), "r".repeat(5));
    writeFileSync(join(dir, "artifact-style-rules.md"), "a".repeat(5));
    writeFileSync(join(dir, "notas.txt"), "não é rule");

    assert.deepEqual(listRules(dir), [
      { path: "engineering/back.md", bytes: 30 },
      { path: "engineering/frontend/front.md", bytes: 20 },
      { path: "universal.md", bytes: 10 },
    ]);
    const tudo = listRules(dir, { artifactStyle: "human-generated", rtkEnabled: true });
    assert.deepEqual(
      tudo.map((r) => r.path),
      [
        "engineering/back.md",
        "engineering/frontend/front.md",
        "universal.md",
        "artifact-style-rules.md",
        "rtk-rules.md",
      ]
    );
    assert.deepEqual(listRules(join(dir, "nao-existe")), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Medida de rules/ (o que o Claude Code carrega no início da sessão), sem RTK e com ARTIFACT_STYLE
// padrão: as rules de toda instalação, desde a #263. Muda quando uma rule é acrescentada, movida,
// apagada ou editada: atualize no mesmo PR, dizendo o motivo. Arquivos não rastreados em rules/ e
// CRLF mudam a medida. As medidas antigas, por perfil, estão no histórico do git deste arquivo.
// #269: +141 B pela saída 9 na tabela de saídas da eng.integrations-rules.md (era 44619).
// #219: +185 B na eng.specializations-rules.md: "o framework traz só as bases" e a exceção do
// upgrade que tira o item sem skill com confirmação (era 44760).
// #279: +38 B: o Codex entra entre as IDEs suportadas na eng.skills-rules.md e a eng-rules.md
// diz que um `.agents/` só com `skills/` é o link do Codex, não o Gemini (era 44945).
// #216: -1813 B na eng-security-rules.md: as seções de comando (eng.pr, análise read-only,
// calibração por risco e limites) passaram para a rule sob demanda, e a nota "Por etapa" cita
// quem lê cada uma (era 44983).
// #218: as tabelas de CDD foram para a rule sob demanda eng.cdd-rules.md e o Correlation ID para
// a referência 12 da eng-backend: fora de comando não precisam estar no contexto (era 43170).
// #218: variáveis, comandos e padrão de nomes dos documentos de produto saíram da prod-rules.md
// para a rule sob demanda prod.docs-rules.md, lida pelos prod.spec*, e a prod-rules.md ganhou
// uma linha que a aponta para documentos gravados fora de comando (era 39887).
const RULES = { arquivos: 7, bytes: 34062 };

test(`rules reais: rules/ entrega ${RULES.arquivos} arquivos e ${RULES.bytes} B`, () => {
  const rules = listRules(join(root, "rules"));
  assert.equal(rules.length, RULES.arquivos);
  assert.equal(
    rules.reduce((s, r) => s + r.bytes, 0),
    RULES.bytes
  );
});

test("rules reais: artifact-style-rules.md só com ARTIFACT_STYLE=human-generated", () => {
  const tem = (opts) =>
    listRules(join(root, "rules"), opts).some((r) => r.path === "artifact-style-rules.md");
  assert.equal(tem({}), false);
  assert.equal(tem({ artifactStyle: "ai-generated" }), false);
  assert.equal(tem({ artifactStyle: "human-generated" }), true);
});

test("rules reais: a de frontend e a de spec de produto ficam em rules-on-demand/, e os comandos da área mandam lê-las (#263)", () => {
  const sobDemanda = listRules(join(root, "rules-on-demand")).map((r) => r.path);
  for (const caminho of [
    "engineering/frontend/eng.frontend-rules.md",
    "product/prod.spec-rules.md",
  ]) {
    assert.ok(sobDemanda.includes(caminho), `rules-on-demand/${caminho}`);
    assert.ok(!existsSync(join(root, "rules", caminho)), `rules/${caminho} não deveria existir`);
  }
  // A pasta rules/engineering/qa/, que só tinha um ponteiro, não existe mais.
  assert.ok(!existsSync(join(root, "rules", "engineering", "qa")));
  // Os 7 comandos de spec de produto mandam ler a prod.spec-rules.md.
  for (const w of ["prd", "frd", "epic", "issue", "breakdown", "ard", "clarify"]) {
    assert.match(
      readFileSync(join(root, "workflows", "product", `prod.spec.${w}.md`), "utf8"),
      /antes de começar, leia [^\n]*`\$IDE\/rules-on-demand\/product\/prod\.spec-rules\.md`/,
      w
    );
  }
  // Os 3 comandos de frontend e o agente mandam ler a eng.frontend-rules.md.
  for (const arquivo of [
    "workflows/engineering/frontend/eng.frontend-component.md",
    "workflows/engineering/frontend/eng.frontend-perf-audit.md",
    "workflows/engineering/frontend/eng.frontend-review.md",
    "agents/engineering/eng.frontend.agent.md",
  ]) {
    assert.match(
      readFileSync(join(root, arquivo), "utf8"),
      /\$IDE\/rules-on-demand\/engineering\/frontend\/eng\.frontend-rules\.md/,
      arquivo
    );
  }
});

test("rules reais: prod.spec-common-rules.md fica em rules-on-demand/ e os 5 workflows mandam lê-la (#83)", () => {
  const caminho = "product/prod.spec-common-rules.md";
  assert.ok(
    listRules(join(root, "rules-on-demand")).some((r) => r.path === caminho),
    "rule comum dos prod.spec.* em rules-on-demand/"
  );
  // As 3 seções não voltam para rules/, que é carregada no início da sessão.
  const todas = { artifactStyle: "human-generated", rtkEnabled: true };
  for (const r of listRules(join(root, "rules"), todas)) {
    assert.doesNotMatch(
      readFileSync(join(root, "rules", r.path), "utf8"),
      /^### Busca de contexto/m,
      `${r.path} não deve ter a seção Busca de contexto`
    );
  }
  // Os 5 workflows (prd, frd, epic, issue, breakdown) mandam ler a rule antes de começar.
  for (const w of ["prd", "frd", "epic", "issue", "breakdown"]) {
    assert.match(
      readFileSync(join(root, "workflows", "product", `prod.spec.${w}.md`), "utf8"),
      /antes de começar, leia `\$IDE\/rules-on-demand\/product\/prod\.spec-common-rules\.md`/
    );
  }
});

test("rules reais: as seções de comando da eng-security-rules ficam sob demanda, e quem as usa manda lê-las (#216)", () => {
  const ler = (arquivo) => readFileSync(join(root, arquivo), "utf8");
  const sobDemanda = "rules-on-demand/engineering/eng.security-rules.md";
  const merge = "Fase: eng.pr (Merge)";
  const leitura = "Analise Read-Only de Seguranca";
  const calibracao = "Calibracao CDD por Risco";
  const limites = "Quando o risco excede estas regras";
  const todas = { artifactStyle: "human-generated", rtkEnabled: true };
  for (const titulo of [merge, leitura, calibracao, limites]) {
    assert.ok(ler(sobDemanda).includes(`\n## ${titulo}\n`), `${sobDemanda}: ${titulo}`);
    // Não voltam para rules/, que é carregada no início da sessão.
    for (const r of listRules(join(root, "rules"), todas)) {
      assert.ok(!ler(`rules/${r.path}`).includes(`## ${titulo}`), `rules/${r.path}: ${titulo}`);
    }
  }
  // Cada ponto de leitura cita o arquivo e, na mesma linha, as seções que usa.
  for (const [arquivo, secoes] of [
    ["workflows/engineering/eng.pr.md", [merge]],
    ["rules-on-demand/engineering/eng.pr-rules.md", [merge]],
    ["workflows/engineering/eng.pre-pr.md", [calibracao, limites]],
    ["workflows/engineering/eng.debug.md", [leitura, limites]],
    ["agents/engineering/eng.dev-code-reviewer.md", [calibracao, limites]],
  ]) {
    const linhas = ler(arquivo).split("\n");
    assert.ok(
      linhas.some(
        (l) =>
          /\bleia\b/i.test(l) &&
          l.includes(`$IDE/${sobDemanda}`) &&
          secoes.every((s) => l.includes(`"${s}"`))
      ),
      `${arquivo} deve mandar ler: ${secoes.join(", ")}`
    );
  }
  // Fora de comando, quem avisa é a nota da rule carregada.
  assert.match(
    ler("rules/engineering/eng-security-rules.md"),
    /mesmo sem comando, leia esse arquivo/
  );
});

// Não basta citar o caminho: a mesma linha manda ler.
const mandaLer = (arquivo, caminho) =>
  readFileSync(join(root, arquivo), "utf8")
    .split("\n")
    .some((l) => /\bleia\b/.test(l) && l.includes(`$IDE/${caminho}`));

test("rules reais: CDD e Correlation ID ficam fora de rules/, e quem os usa manda lê-los (#218)", () => {
  const ler = (arquivo) => readFileSync(join(root, arquivo), "utf8");
  const cdd = "rules-on-demand/engineering/eng.cdd-rules.md";
  const referencia = "skills/eng-backend/references/12-erros-logging.md";
  // Um marcador por bloco movido: o conteúdo não some do destino em silêncio.
  for (const [arquivo, marcadores] of [
    [
      cdd,
      [
        "### Documentação por Tipo de Tarefa",
        "**Bug fix isolado**",
        "### Testes por Contexto do Projeto",
        "**Projeto sem testes existentes**",
        "### Code Review por Tamanho de PR",
        "**> 500 linhas**",
        "### Rigor por Urgência",
        "Branch `hotfix/*`",
      ],
    ],
    [
      referencia,
      [
        "| HTTP de saída |",
        "| RabbitMQ/AMQP |",
        'grep -rn "HttpService',
        'grep -rn "\\.emit(',
        "DÉBITO-TÉCNICO P2",
      ],
    ],
  ]) {
    for (const m of marcadores) assert.ok(ler(arquivo).includes(m), `${arquivo}: ${m}`);
  }
  assert.match(ler(referencia), /^## 🔗 CORRELATION ID/m);
  const todas = { artifactStyle: "human-generated", rtkEnabled: true };
  for (const r of listRules(join(root, "rules"), todas)) {
    assert.doesNotMatch(ler(`rules/${r.path}`), /Regras Graduais por Contexto|CORRELATION ID/);
  }
  for (const arquivo of [
    "workflows/engineering/eng.start.md",
    "workflows/engineering/eng.plan.md",
    "workflows/engineering/eng.work.md",
    "workflows/engineering/eng.pre-pr.md",
    "workflows/engineering/eng.debug.md",
    "workflows/engineering/frontend/eng.frontend-review.md",
    "agents/engineering/eng.dev-code-reviewer.md",
    "agents/engineering/qa/eng.qa.test-planner.md",
  ]) {
    assert.ok(mandaLer(arquivo, cdd), `${arquivo} não manda ler ${cdd}`);
  }
  for (const arquivo of [
    "workflows/engineering/eng.work.md",
    "workflows/engineering/eng.debug.md",
    "agents/engineering/eng.dev-code-reviewer.md",
  ]) {
    assert.ok(mandaLer(arquivo, referencia), `${arquivo} não manda ler ${referencia}`);
  }
  assert.match(
    ler("skills/eng-backend/SKILL.md"),
    /leia a seção "Correlation ID" de \[`references\/12-erros-logging\.md`\]/
  );
  assert.ok(
    ler("skills/eng-global-investigation/references/caso-investigar.md").includes(
      `$IDE/${referencia}`
    )
  );
});

test("rules reais: variáveis, comandos e nomes de produto ficam sob demanda, e os prod.spec* mandam lê-los (#218)", () => {
  const ler = (arquivo) => readFileSync(join(root, arquivo), "utf8");
  const sobDemanda = "rules-on-demand/product/prod.docs-rules.md";
  const secoes = [
    "Variáveis de ambiente",
    "Arquivos de instruções e comandos",
    "Padrão de nomes e pastas",
  ];
  for (const titulo of secoes) {
    assert.ok(ler(sobDemanda).includes(`\n## ${titulo}\n`), `${sobDemanda}: ${titulo}`);
    assert.ok(!ler("rules/product/prod-rules.md").includes(`## ${titulo}`), titulo);
  }
  const comandos = readdirSync(join(root, "workflows", "product")).filter((n) =>
    /^prod\.spec.*\.md$/.test(n)
  );
  for (const m of [
    "PROD_DOCS`.",
    "prd-{id}-{nome}",
    "frd-{id}-{nome}",
    "epic-{id}-{nome}",
    "{story|task}-{id}-{nome}",
    "discovery-{id}-{nome}",
  ]) {
    assert.ok(ler(sobDemanda).includes(m), `${sobDemanda}: ${m}`);
  }
  assert.ok(mandaLer("rules/product/prod-rules.md", sobDemanda));
  assert.ok(comandos.length >= 9);
  for (const nome of comandos) {
    assert.ok(
      ler(`workflows/product/${nome}`).includes(`antes de começar, leia \`$IDE/${sobDemanda}\``),
      `${nome} não manda ler ${sobDemanda}`
    );
  }
});
