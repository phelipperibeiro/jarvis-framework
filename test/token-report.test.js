// Testes do relatório de tokens (jarvis tokens). Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildAgentReport,
  buildReport,
  estimateTokens,
  frontmatterBytes,
} from "../bin/lib/core/token-report.js";
import { buildIndex } from "../bin/lib/flow-map/index.js";
import { parseFrontmatter } from "../bin/lib/utils/frontmatter.js";

function frameworkMinimo() {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-tokens-"));
  mkdirSync(join(dir, "rules", "engineering"), { recursive: true });
  mkdirSync(join(dir, "skills", "skill-a"), { recursive: true });
  mkdirSync(join(dir, "skills", "skill-b"), { recursive: true });
  mkdirSync(join(dir, "skills", "sem-skill-md"), { recursive: true });
  mkdirSync(join(dir, "workflows"), { recursive: true });
  writeFileSync(join(dir, "rules", "AGENTS.md"), "x".repeat(100));
  writeFileSync(join(dir, "rules", "engineering", "back.md"), "y".repeat(200));
  writeFileSync(join(dir, "rules", "engineering", "front.md"), "y".repeat(300));
  // As duas exceções: só entram com ARTIFACT_STYLE=human-generated e com o RTK ligado.
  writeFileSync(join(dir, "rules", "artifact-style-rules.md"), "s".repeat(40));
  writeFileSync(join(dir, "rules", "rtk-rules.md"), "r".repeat(60));
  writeFileSync(join(dir, "skills", "AGENTS.md"), "z".repeat(999)); // não é skill
  writeFileSync(
    join(dir, "skills", "skill-a", "SKILL.md"),
    "---\nname: a\n---\n" + "corpo ".repeat(500)
  );
  writeFileSync(
    join(dir, "skills", "skill-b", "SKILL.md"),
    "sem frontmatter\n" + "corpo ".repeat(10)
  );
  writeFileSync(join(dir, "workflows", "warm-up.md"), "w".repeat(400));
  writeFileSync(join(dir, "AGENTS.md"), "a".repeat(50));
  return dir;
}

test("estimateTokens: bytes ÷ 4, arredondado", () => {
  assert.equal(estimateTokens(0), 0);
  assert.equal(estimateTokens(100), 25);
  assert.equal(estimateTokens(101), 25);
  assert.equal(estimateTokens(102), 26);
});

test("frontmatterBytes: só o bloco entre os ---, 0 sem frontmatter", () => {
  assert.equal(
    frontmatterBytes("---\nname: a\n---\ncorpo"),
    Buffer.byteLength("---\nname: a\n---")
  );
  assert.equal(frontmatterBytes("sem frontmatter"), 0);
});

test("buildReport: soma por tipo e total; as rules entram todas, menos as duas exceções desligadas", () => {
  const dir = frameworkMinimo();
  try {
    const r = buildReport(dir, {});
    const por = Object.fromEntries(r.categories.map((c) => [c.id, c]));

    // rules: AGENTS.md (100) + back.md (200) + front.md (300); artifact-style e rtk ficam de fora
    assert.deepEqual(por.rules.files.map((f) => f.path).sort(), [
      "AGENTS.md",
      "engineering/back.md",
      "engineering/front.md",
    ]);
    assert.equal(por.rules.bytes, 600);

    assert.equal(por["agents-md"].bytes, 50);
    assert.equal(por.warmup.bytes, 400);

    // só o skill-a tem frontmatter; skills/AGENTS.md e sem-skill-md não contam
    assert.equal(por["skills-frontmatter"].files.length, 1);
    assert.equal(por["skills-frontmatter"].bytes, Buffer.byteLength("---\nname: a\n---"));

    const soma = r.categories.reduce((s, c) => s + c.bytes, 0);
    assert.equal(r.total.bytes, soma);
    assert.equal(r.total.tokens, estimateTokens(soma));
    assert.match(r.estimate, /estimativa/);
    assert.deepEqual(r.profile, { ARTIFACT_STYLE: "ai-generated" });
    assert.equal(r.rtkEnabled, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("buildReport: ARTIFACT_STYLE=human-generated e o RTK ligado mudam só as rules", () => {
  const dir = frameworkMinimo();
  try {
    const padrao = buildReport(dir, {});
    const r = buildReport(dir, { ARTIFACT_STYLE: "human-generated" }, { rtkEnabled: true });
    const rules = r.categories.find((c) => c.id === "rules");
    assert.deepEqual(rules.files.map((f) => f.path).sort(), [
      "AGENTS.md",
      "artifact-style-rules.md",
      "engineering/back.md",
      "engineering/front.md",
      "rtk-rules.md",
    ]);
    assert.equal(rules.bytes, 700);
    for (const id of ["agents-md", "skills-frontmatter", "warmup"]) {
      const bytes = (rep) => rep.categories.find((c) => c.id === id).bytes;
      assert.equal(bytes(r), bytes(padrao), id);
    }
    assert.deepEqual(r.profile, { ARTIFACT_STYLE: "human-generated" });
    assert.equal(r.rtkEnabled, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("buildReport: framework sem warm-up nem AGENTS.md não quebra", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-tokens-"));
  try {
    mkdirSync(join(dir, "rules"));
    const r = buildReport(dir);
    assert.equal(r.total.bytes, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Orçamento de tokens do contexto base (o mesmo cálculo do `jarvis tokens`), sem RTK, com
// ARTIFACT_STYLE padrão (ai-generated), sem overlay nem ENV.md, na raiz deste repositório
// (#122, #208 fase 4). Fórmula: orçamento = Math.ceil(medido × 1,02 / 100) × 100.
// Desde a #263 as rules são as mesmas para todo mundo, e a medida é uma só. Medido em 2026-11-10,
// no fim da #237 (com o `jarvis info` e as correções de texto do AGENTS.md e da rule de
// integrações): 20.434 tokens (81.737 B; no fim da #263, 20.447; antes da #263, 25.982).
// Arquivos não rastreados em rules/ ou skills/ e CRLF mudam a medida (como na medida de rules/ do
// profile-filter). Aumento intencional: recalcule pela fórmula e atualize no mesmo PR, com o
// motivo. Reduções não exigem mudar o teste.
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ORCAMENTO = 20900;

test(`orçamento de tokens: contexto base ≤ ${ORCAMENTO}`, () => {
  const r = buildReport(root, {});
  const medido = r.total.tokens;
  if (medido <= ORCAMENTO) return;
  const maiores = r.categories
    .flatMap((c) =>
      c.files.map((f) => ({ ...f, path: c.id === "rules" ? `rules/${f.path}` : f.path }))
    )
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 5)
    .map((f) => `${f.path} (${f.bytes})`)
    .join(", ");
  assert.fail(
    `orçamento estourado: ${medido} tokens (orçamento ${ORCAMENTO}, +${medido - ORCAMENTO}). ` +
      `Maiores arquivos: ${maiores}. Se o aumento é intencional, atualize ORCAMENTO em ` +
      "test/token-report.test.js (fórmula no comentário)."
  );
});

// --- Comando `jarvis tokens` (#263): a flag, o ENV.md e os erros ao escolher o ENV.md ---

const cli = join(root, "bin", "jarvis.js");
// Sem IDE nem JARVIS_ENV_FILE herdados: o ENV.md vem só da pasta do teste.
const ENV_LIMPO = Object.fromEntries(
  Object.entries(process.env).filter(([k]) => k !== "IDE" && k !== "JARVIS_ENV_FILE")
);
const AS_DUAS_LIGADAS = "ARTIFACT_STYLE=human-generated\nRTK_ENABLED=true\n";

/**
 * Roda `jarvis tokens --json` numa pasta temporária com os ENV.md pedidos ({ claude: "texto" };
 * `null` cria o ENV.md como pasta) e as variáveis de ambiente extras.
 * `rules` são os caminhos da categoria rules do relatório (vazio quando o comando falha).
 */
function tokensNaPasta(envs, args = [], envExtra = {}) {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-tokens-cli-"));
  try {
    for (const [ide, texto] of Object.entries(envs)) {
      mkdirSync(join(dir, `.${ide}`), { recursive: true });
      if (texto === null) mkdirSync(join(dir, `.${ide}`, "ENV.md"));
      else writeFileSync(join(dir, `.${ide}`, "ENV.md"), texto);
    }
    const r = spawnSync("node", [cli, "tokens", "--json", ...args], {
      cwd: dir,
      encoding: "utf-8",
      env: { ...ENV_LIMPO, NO_COLOR: "1", ...envExtra },
    });
    const report = r.status === 0 ? JSON.parse(r.stdout) : null;
    const rules = report
      ? report.categories.find((c) => c.id === "rules").files.map((f) => f.path)
      : [];
    return { status: r.status, stdout: r.stdout, stderr: r.stderr, report, rules };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("jarvis tokens: sem ENV.md, mede com ai-generated e sem as duas exceções", () => {
  const r = tokensNaPasta({});
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.report.profile, { ARTIFACT_STYLE: "ai-generated" });
  assert.equal(r.report.rtkEnabled, false);
  assert.ok(!r.rules.includes("artifact-style-rules.md"), r.rules.join(", "));
  assert.ok(!r.rules.includes("rtk-rules.md"), r.rules.join(", "));
});

test("jarvis tokens: o ENV.md liga as duas exceções, e a flag vence o ENV.md", () => {
  const peloEnv = tokensNaPasta({ claude: AS_DUAS_LIGADAS });
  assert.equal(peloEnv.status, 0, peloEnv.stderr);
  assert.deepEqual(peloEnv.report.profile, { ARTIFACT_STYLE: "human-generated" });
  assert.ok(peloEnv.rules.includes("artifact-style-rules.md"), peloEnv.rules.join(", "));
  assert.ok(peloEnv.rules.includes("rtk-rules.md"), peloEnv.rules.join(", "));

  const pelaFlag = tokensNaPasta({ claude: AS_DUAS_LIGADAS }, ["--artifact-style", "ai-generated"]);
  assert.equal(pelaFlag.status, 0, pelaFlag.stderr);
  assert.ok(!pelaFlag.rules.includes("artifact-style-rules.md"), "a flag vence o ENV.md");
  assert.ok(pelaFlag.rules.includes("rtk-rules.md"), "sem --rtk, o RTK continua vindo do ENV.md");
});

test("jarvis tokens: --rtk sem ENV.md liga a rtk-rules.md", () => {
  const r = tokensNaPasta({}, ["--rtk"]);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(r.rules.includes("rtk-rules.md"), r.rules.join(", "));
});

test("jarvis tokens: com dois ENV.md sai com 1 e pede o --ide; com --ide, mede pelo ENV.md dela", () => {
  const dois = { claude: AS_DUAS_LIGADAS, cursor: "ARTIFACT_STYLE=ai-generated\n" };
  const semIde = tokensNaPasta(dois);
  assert.equal(semIde.status, 1, "medir com o padrão daria um número errado que parece certo");
  assert.match(semIde.stderr, /Múltiplos ENV\.md/);
  assert.match(semIde.stderr, /--ide/);
  assert.equal(semIde.stdout, "");

  const comIde = tokensNaPasta(dois, ["--ide", "claude"]);
  assert.equal(comIde.status, 0, comIde.stderr);
  assert.deepEqual(comIde.report.profile, { ARTIFACT_STYLE: "human-generated" });
});

test("jarvis tokens: --ide inválida sai com 1", () => {
  const r = tokensNaPasta({ claude: AS_DUAS_LIGADAS }, ["--ide", "xpto"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /IDE não suportada/);
  assert.equal(r.stdout, "");
});

test("jarvis tokens: --ide válida sem o ENV.md dela sai com 1", () => {
  const r = tokensNaPasta({ claude: AS_DUAS_LIGADAS }, ["--ide", "cursor"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /não encontrado para --ide cursor/);
  assert.equal(r.stdout, "");
});

test("jarvis tokens: JARVIS_ENV_FILE inexistente sai com 1 e cita a variável", () => {
  const r = tokensNaPasta({}, [], { JARVIS_ENV_FILE: "nao-existe.md" });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /JARVIS_ENV_FILE/);
  assert.equal(r.stdout, "");
});

test("jarvis tokens: ENV.md ilegível (uma pasta com esse nome) sai com 1, com a mensagem e sem stack trace", () => {
  const r = tokensNaPasta({ claude: null });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /❌/);
  assert.doesNotMatch(r.stderr, /node:fs|at loadEnv/);
  assert.equal(r.stdout, "");
});

test("jarvis tokens: --env-file inexistente não mede", () => {
  // No Node 22, quem recusa é o próprio Node, com saída 9, antes do CLI; num Node que não lê a
  // opção depois do script, é o CLI, com saída 1. Nos dois casos, nada é medido.
  const r = tokensNaPasta({}, ["--env-file", "nao-existe.md"]);
  assert.notEqual(r.status, 0);
  assert.equal(r.stdout, "");
});

// #269: o --env é o nome que o Node não confere antes do script, então o caminho inexistente
// chega ao CLI em qualquer versão: a mensagem é a do CLI, com saída 1 (nunca o 9 do Node).
test("jarvis tokens: --env inexistente sai com 1 e a mensagem do CLI (#269)", () => {
  const r = tokensNaPasta({}, ["--env", "nao-existe.md"]);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /ENV\.md não encontrado/);
  assert.match(r.stderr, /verifique o path passado em --env\b/);
  assert.doesNotMatch(r.stderr, /not found/);
  assert.equal(r.stdout, "");
});

test("jarvis tokens: --env e a alternativa --env-file escolhem o ENV.md; com os dois, vale o --env (#269)", () => {
  const envs = { claude: AS_DUAS_LIGADAS, cursor: "ARTIFACT_STYLE=ai-generated\n" };
  const porEnv = tokensNaPasta(envs, ["--env", join(".claude", "ENV.md")]);
  assert.equal(porEnv.status, 0, porEnv.stderr);
  assert.deepEqual(porEnv.report.profile, { ARTIFACT_STYLE: "human-generated" });
  const porEnvFile = tokensNaPasta(envs, ["--env-file", join(".claude", "ENV.md")]);
  assert.equal(porEnvFile.status, 0, porEnvFile.stderr);
  assert.deepEqual(porEnvFile.report.profile, { ARTIFACT_STYLE: "human-generated" });
  const osDois = tokensNaPasta(envs, [
    "--env-file",
    join(".cursor", "ENV.md"),
    "--env",
    join(".claude", "ENV.md"),
  ]);
  assert.equal(osDois.status, 0, osDois.stderr);
  assert.deepEqual(osDois.report.profile, { ARTIFACT_STYLE: "human-generated" });
});

test("jarvis tokens: com as duas flags, o ENV.md não é lido (nem com dois na pasta)", () => {
  const r = tokensNaPasta({ claude: AS_DUAS_LIGADAS, cursor: AS_DUAS_LIGADAS }, [
    "--artifact-style",
    "ai-generated",
    "--rtk",
  ]);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(r.report.profile, { ARTIFACT_STYLE: "ai-generated" });
  assert.ok(r.rules.includes("rtk-rules.md"), r.rules.join(", "));
});

// --- `--por-agente` (#299): modelo e tamanho de cada agente ---

/** Roda `fn` com uma raiz temporária feita dos arquivos pedidos ({ caminho: texto }). */
async function comAgentes(arquivos, fn) {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-agentes-"));
  try {
    for (const [caminho, texto] of Object.entries(arquivos)) {
      mkdirSync(dirname(join(dir, caminho)), { recursive: true });
      writeFileSync(join(dir, caminho), texto);
    }
    return await fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const AGENTE_COM_SKILLS = [
  "---",
  "model: opus",
  "---",
  "",
  "Fora da seção não conta: `$IDE/skills/skill-c/SKILL.md`.",
  "",
  "## Skills Disponíveis",
  "",
  "- Arquivo: `$IDE/skills/skill-a/SKILL.md`",
  "- Tema: `$IDE/skills/skill-a/references/1-tema.md`",
  "- De novo: `$IDE/skills/skill-a/SKILL.md`",
  "",
  "## Outra seção",
  "",
  "`$IDE/skills/skill-c/SKILL.md`",
  "",
].join("\n");
const AGENTE_SKILL_AUSENTE =
  "---\nmodel: haiku\n---\n\n## Skills Disponíveis\n\n- `$IDE/skills/nao-existe/SKILL.md`\n";

test("buildAgentReport: soma o agente e as skills citadas, do maior para o menor", () =>
  comAgentes(
    {
      "agents/b.md": "b".repeat(800),
      "agents/a.md": "a".repeat(800),
      "agents/eng/grande.md": AGENTE_COM_SKILLS,
      "skills/skill-a/SKILL.md": "s".repeat(1000),
      "skills/skill-a/references/1-tema.md": "é".repeat(100), // 200 bytes: conta bytes, não letras
      "skills/skill-c/SKILL.md": "c".repeat(5000),
    },
    (dir) => {
      const { agents } = buildAgentReport(dir);
      const bytes = Buffer.byteLength(AGENTE_COM_SKILLS);
      assert.ok(bytes < 800); // só com os skills ele é o maior
      assert.deepEqual(agents, [
        {
          name: "grande",
          path: "agents/eng/grande.md",
          model: "opus",
          bytes,
          skills: [
            { path: "skills/skill-a/SKILL.md", bytes: 1000 },
            { path: "skills/skill-a/references/1-tema.md", bytes: 200 },
          ],
          skillsBytes: 1200,
          tokens: Math.round((bytes + 1200) / 4),
        },
        // mesmo tamanho: pelo nome
        ...["a", "b"].map((name) => ({
          name,
          path: `agents/${name}.md`,
          model: null,
          bytes: 800,
          skills: [],
          skillsBytes: 0,
          tokens: 200,
        })),
      ]);
    }
  ));

test("buildAgentReport: skill citada que não existe conta 0 e fica marcada", () =>
  comAgentes({ "agents/x.md": AGENTE_SKILL_AUSENTE }, (dir) => {
    const [x] = buildAgentReport(dir).agents;
    assert.deepEqual(x.skills, [{ path: "skills/nao-existe/SKILL.md", bytes: 0, missing: true }]);
    assert.equal(x.skillsBytes, 0);
    assert.equal(x.tokens, estimateTokens(Buffer.byteLength(AGENTE_SKILL_AUSENTE)));
  }));

test("buildAgentReport: no Jarvis real, todo agente do índice aparece com o modelo do arquivo", () => {
  const esperado = [...buildIndex(root).items.values()]
    .filter((item) => item.type === "agent")
    .map(({ name, path }) => [
      name,
      parseFrontmatter(readFileSync(join(root, path), "utf-8")).model ?? null,
    ]);
  const { agents } = buildAgentReport(root);
  assert.ok(agents.length > 0);
  assert.deepEqual(
    Object.fromEntries(agents.map((a) => [a.name, a.model])),
    Object.fromEntries(esperado)
  );
  assert.equal(agents.length, esperado.length);
  // Nenhum agente do Jarvis cita skill que não existe.
  assert.deepEqual(
    agents.flatMap((a) => a.skills.filter((s) => s.missing)),
    []
  );
});

/** Roda `jarvis tokens` com os argumentos dados numa pasta com dois ENV.md (sem --ide, ambígua). */
function tokensComDoisEnvs(...args) {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-tokens-agente-"));
  try {
    for (const ide of ["claude", "cursor"]) {
      mkdirSync(join(dir, `.${ide}`));
      writeFileSync(join(dir, `.${ide}`, "ENV.md"), "RTK_ENABLED=true\n");
    }
    return spawnSync("node", [cli, "tokens", ...args], {
      cwd: dir,
      encoding: "utf-8",
      env: { ...ENV_LIMPO, NO_COLOR: "1" },
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// eslint-disable-next-line no-control-regex
const semCor = (texto) => texto.replace(/\x1b\[[0-9;]*m/g, "");

test("jarvis tokens --por-agente: lista os agentes com modelo e tamanho, mesmo com dois ENV.md", () => {
  const r = tokensComDoisEnvs("--por-agente");
  assert.equal(r.status, 0, r.stderr);
  const saida = semCor(r.stdout);
  const kb = (bytes) => (bytes / 1000).toFixed(1);
  const linhas = saida.split("\n").map((l) => l.trim().split(/\s{2,}/));
  const { agents } = buildAgentReport(root);
  const nomes = new Set(agents.map((a) => a.name));
  assert.deepEqual(
    linhas.filter(([nome]) => nomes.has(nome.split(" ")[0])).map((l) => l.join(" ").split(" ")),
    agents.map((a) =>
      [a.name, a.model ?? "da sessão", kb(a.bytes), kb(a.skillsBytes), String(a.tokens)]
        .join(" ")
        .split(" ")
    )
  );
  assert.match(saida, /^eng\.advisor\.agent +da sessão /m);
  assert.match(saida, /Teto: .*sem o overlay da empresa nem as especializações/s);
});

test("jarvis tokens --por-agente --json: só o JSON, com os arquivos somados", () => {
  const r = tokensComDoisEnvs("--por-agente", "--json");
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), buildAgentReport(root));
});

test("jarvis tokens: sem --por-agente, o relatório é o do início da sessão", () => {
  assert.equal(tokensComDoisEnvs("--json").status, 1); // dois ENV.md: segue pedindo o --ide
  const r = tokensComDoisEnvs("--json", "--ide", "claude");
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), buildReport(root, {}, { rtkEnabled: true }));
});

test("jarvis tokens: sem --por-agente, a tabela traz cada tipo e o total (#299)", () => {
  const r = tokensComDoisEnvs("--ide", "claude");
  assert.equal(r.status, 0, r.stderr);
  const kb = (bytes) => (bytes / 1000).toFixed(1);
  const { categories, total } = buildReport(root, {}, { rtkEnabled: true });
  const linhas = semCor(r.stdout).split("\n");
  assert.ok(linhas.includes("📏 Custo estimado no início da sessão"));
  assert.ok(linhas.includes("ARTIFACT_STYLE=ai-generated | RTK=ligado"));
  const colunas = linhas.map((l) =>
    l
      .trim()
      .split(/\s{2,}/)
      .join("|")
  );
  for (const c of categories) {
    assert.ok(
      colunas.includes([c.label, c.files.length, kb(c.bytes), c.tokens].join("|")),
      c.label
    );
  }
  assert.ok(colunas.includes(["Total", kb(total.bytes), total.tokens].join("|")));
  assert.ok(!r.stdout.includes("KB agente"));
});

test("jarvis tokens --por-agente: mostra a skill ausente", () =>
  comAgentes({ "agents/x.md": AGENTE_SKILL_AUSENTE }, (dir) => {
    const r = spawnSync("node", [cli, "tokens", "--por-agente"], {
      cwd: dir,
      encoding: "utf-8",
      env: { ...ENV_LIMPO, NO_COLOR: "1", JARVIS_ROOT: dir },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.match(semCor(r.stdout), /^ +ausente: skills\/nao-existe\/SKILL\.md \(soma 0\)$/m);
  }));
