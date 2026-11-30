// Testes do upgrade do ENV.md (env-upgrade.js). Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseEnvEntries,
  planEnvUpgrade,
  applyEnvUpgrade,
  removeEnvKeys,
  removeSpecializationItems,
  specializationItems,
  REMOVED_KEYS,
} from "../bin/lib/core/env-upgrade.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function withTempEnv(text, fn) {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-env-upgrade-"));
  try {
    const p = join(dir, "ENV.md");
    writeFileSync(p, text);
    return fn(p);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const keys = (plan) => plan.added.map((a) => a.key);

test("parseEnvEntries: chave vazia conta; comentário não", () => {
  const e = parseEnvEntries("A=1\nB=\n# C=3\n  D = x\n");
  assert.deepEqual([...e.keys()], ["A", "B"]);
  assert.equal(e.get("B"), "");
});

test("planEnvUpgrade: só chaves que faltam; existentes ficam fora (preenchida, vazia ou lista)", () => {
  const env =
    "SQUAD=CORE\nCOMPANY_PROFILE=stark-industries\nVERSION_CONTROL_ACCESS=[cli, manual]\nRTK_ENABLED=\n";
  const tpl = "COMPANY_PROFILE=acme\nVERSION_CONTROL_ACCESS=[x]\nRTK_ENABLED=false\nNOVA=valor\n";
  const plan = planEnvUpgrade(env, tpl);
  assert.deepEqual(plan.added, [{ key: "NOVA", value: "valor" }]);
});

test("planEnvUpgrade: lista de opções do template entra vazia", () => {
  const plan = planEnvUpgrade("SQUAD=CORE\n", "VERSION_CONTROL_ACCESS=[cli, manual]\n");
  assert.deepEqual(plan.added, [{ key: "VERSION_CONTROL_ACCESS", value: "" }]);
});

test("planEnvUpgrade: DATA_SPECIALIZATIONS entra como qualquer chave nova (sem regra do bloco DATA, #209)", () => {
  const tpl = "DATA_SPECIALIZATIONS=\n";
  assert.deepEqual(keys(planEnvUpgrade("SQUAD=CORE\n", tpl)), ["DATA_SPECIALIZATIONS"]);
});

test("planEnvUpgrade: PROD_MODE nova entra vazia e vira pendência, qualquer que seja a área (#263)", () => {
  const tpl = "PROD_MODE=\n";
  for (const env of ["AREA=ENGINEERING\n", "AREA=PRODUCT\n", "SQUAD=CORE\n"]) {
    const plan = planEnvUpgrade(env, tpl);
    assert.deepEqual(plan.added, [{ key: "PROD_MODE", value: "" }], env);
    assert.deepEqual(plan.pending, ["PROD_MODE"], env);
  }
});

const TPL_SENIORITY = [
  "SENIORITY=[junior, pleno, senior]",
  "BACKEND_SENIORITY=",
  "FRONTEND_SENIORITY=",
  "QA_SENIORITY=",
  "DATA_SENIORITY=",
  "AUTOMATION_SENIORITY=",
  "PLATFORM_SENIORITY=",
  "",
].join("\n");
const AREAS_SENIORITY = ["BACKEND", "FRONTEND", "QA", "DATA", "AUTOMATION", "PLATFORM"].map(
  (area) => `${area}_SENIORITY`
);

test("planEnvUpgrade: SENIORITY nova vem do cargo antigo, sem distinguir maiúsculas nem espaços (#263)", () => {
  const casos = [
    ["POSITION=JUNIOR\n", "junior"],
    ["POSITION=pleno\n", "pleno"],
    ["POSITION=  Junior  \n", "junior"],
    ["POSITION=SENIOR\n", "senior"],
    ["POSITION=TECH LEAD\n", "senior"],
    ["POSITION=GENERALIST\n", "senior"],
    ["POSITION=PM\n", "senior"],
  ];
  for (const [env, esperado] of casos) {
    const plan = planEnvUpgrade(env, TPL_SENIORITY);
    assert.deepEqual(plan.added[0], { key: "SENIORITY", value: esperado }, env);
    assert.deepEqual(plan.pending, [], env);
    assert.ok(plan.warnings.includes("SENIORITY_DERIVED"), env);
  }
});

test("planEnvUpgrade: sem cargo (ausente, vazio ou a lista do template), SENIORITY entra vazia e pendente (#263)", () => {
  for (const env of ["SQUAD=CORE\n", "POSITION=\n", "POSITION=[JUNIOR, PLENO, SENIOR]\n"]) {
    const plan = planEnvUpgrade(env, TPL_SENIORITY);
    assert.deepEqual(plan.added[0], { key: "SENIORITY", value: "" }, env);
    assert.deepEqual(plan.pending, ["SENIORITY"], env);
    assert.ok(!plan.warnings.includes("SENIORITY_DERIVED"), env);
  }
});

test("planEnvUpgrade: as seis SENIORITY de área entram vazias e sem pendência; SENIORITY existente nunca muda (#263)", () => {
  for (const existente of ["SENIORITY=pleno\n", "SENIORITY=\n"]) {
    const plan = planEnvUpgrade(`${existente}POSITION=JUNIOR\n`, TPL_SENIORITY);
    assert.deepEqual(
      plan.added,
      AREAS_SENIORITY.map((key) => ({ key, value: "" })),
      existente
    );
    assert.deepEqual(plan.pending, [], existente);
    assert.ok(!plan.warnings.includes("SENIORITY_DERIVED"), existente);
  }
});

test("planEnvUpgrade: PROD_MODE= existente não muda e vira pendência", () => {
  const plan = planEnvUpgrade("SQUAD=CORE\nPROD_MODE=\n", "PROD_MODE=\n");
  assert.deepEqual(plan.added, []);
  assert.deepEqual(plan.pending, ["PROD_MODE"]);
});

test("planEnvUpgrade: CENTRAL_DOCS_REPO sem CENTRAL_DOCS_STORAGE só gera aviso (nome, sem valor)", () => {
  const plan = planEnvUpgrade(
    "CENTRAL_DOCS_REPO=git@x:segredo.git\n",
    "CENTRAL_DOCS_STORAGE=filesystem\n"
  );
  assert.deepEqual(plan.warnings, ["CENTRAL_DOCS_REPO"]);
  assert.ok(!JSON.stringify(plan).includes("segredo"));
});

test("planEnvUpgrade: Central docs no layout antigo (product/) gera CENTRAL_DOCS_LAYOUT", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-env-upgrade-central-"));
  try {
    mkdirSync(join(dir, "cd/CORE/product/loja"), { recursive: true });
    const env =
      "CENTRAL_DOCS_STORAGE=filesystem\nCENTRAL_DOCS_LOCATION=cd\nSQUAD=CORE\n";
    const plan = planEnvUpgrade(env, "", { workspaceDir: dir });
    assert.ok(plan.warnings.includes("CENTRAL_DOCS_LAYOUT"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("planEnvUpgrade: Central docs já na estrutura por funcionalidade não gera CENTRAL_DOCS_LAYOUT", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-env-upgrade-central-"));
  try {
    mkdirSync(join(dir, "cd/CORE/loja/checkout"), { recursive: true });
    const env =
      "CENTRAL_DOCS_STORAGE=filesystem\nCENTRAL_DOCS_LOCATION=cd\nSQUAD=CORE\n";
    const plan = planEnvUpgrade(env, "", { workspaceDir: dir });
    assert.ok(!plan.warnings.includes("CENTRAL_DOCS_LAYOUT"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("planEnvUpgrade: CENTRAL_DOCS_LOCATION com $VAR (JARVIS_DOCS depois) gera CENTRAL_DOCS_LAYOUT no layout antigo (#228)", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-env-upgrade-central-"));
  try {
    mkdirSync(join(dir, ".jarvis/docs/jarvis/central-docs/CORE/product/loja"), { recursive: true });
    const env =
      "CENTRAL_DOCS_STORAGE=filesystem\nCENTRAL_DOCS_LOCATION=$JARVIS_DOCS/central-docs\nSQUAD=CORE\n" +
      "JARVIS_DOCS=.jarvis/$DOCS_FOLDER/jarvis\nDOCS_FOLDER=docs\n";
    const plan = planEnvUpgrade(env, "", { workspaceDir: dir });
    assert.ok(plan.warnings.includes("CENTRAL_DOCS_LAYOUT"));
    assert.deepEqual(readdirSync(dir).filter((n) => n.includes("$")), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("planEnvUpgrade: CENTRAL_DOCS_LOCATION com variável sem valor não quebra o Upgrade nem cria pasta (#228)", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-env-upgrade-central-"));
  try {
    const env = "CENTRAL_DOCS_STORAGE=filesystem\nCENTRAL_DOCS_LOCATION=$NAO_EXISTE/x\nSQUAD=CORE\n";
    const plan = planEnvUpgrade(env, "", { workspaceDir: dir });
    assert.ok(!plan.warnings.includes("CENTRAL_DOCS_LAYOUT"));
    assert.deepEqual(readdirSync(dir), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("applyEnvUpgrade: linhas antigas intactas, bloco datado no fim, idempotente", () => {
  const original = "# cabeçalho\nSQUAD=CORE\nTOKEN_X=abc\nVAZIA=\n";
  const tpl = "SQUAD=[A]\nNOVA=1\nDISCOVERIES_DOCS=$JARVIS_DOCS/discoveries\n";
  withTempEnv(original, (p) => {
    const plan = planEnvUpgrade(original, tpl);
    assert.equal(
      applyEnvUpgrade(p, plan, "2026-10-16", { DISCOVERIES_DOCS: "$PROD_DOCS/discoveries" }),
      true
    );
    const after = readFileSync(p, "utf-8");
    assert.ok(after.startsWith(original));
    assert.equal(
      after.slice(original.length),
      "\n# --- Upgrade 2026-10-16 ---\nNOVA=1\nDISCOVERIES_DOCS=$PROD_DOCS/discoveries\n"
    );
    const again = planEnvUpgrade(after, tpl);
    assert.equal(applyEnvUpgrade(p, again, "2026-10-17"), false);
    assert.equal(readFileSync(p, "utf-8"), after);
  });
});

// #209 e #239: blocos que saíram do template. O upgrade apaga as chaves sem ler o valor.
const BAR = "# =============================================================================";
const frame = (title) => [BAR, `# ${title}`, BAR];

test("planEnvUpgrade: removed traz só os nomes das chaves removidas presentes, sem valores", () => {
  const env = "SQUAD=CORE\nSMTP=google\nPASSWORD_DATABASE=segredo\nRTK_ENABLED=false\n";
  const plan = planEnvUpgrade(env, "SQUAD=[A]\n");
  assert.deepEqual(plan.removed, ["SMTP", "PASSWORD_DATABASE"]);
  assert.ok(!JSON.stringify(plan).includes("segredo"));
  assert.equal(REMOVED_KEYS.length, 34);
  // Nunca volta pelo template (um template antigo ainda com o bloco não a acrescenta).
  assert.deepEqual(planEnvUpgrade("SQUAD=CORE\n", "SMTP=[google]\nNOVA=1\n").added, [
    { key: "NOVA", value: "1" },
  ]);
  assert.ok(!REMOVED_KEYS.includes("DATA_SPECIALIZATIONS"));
});

test("planEnvUpgrade: HUB, AREA e POSITION saem como chaves removidas, sem ler os valores (#263)", () => {
  const env = "SQUAD=CORE\nHUB=FULLCYCLE\nAREA=ENGINEERING\nPOSITION=GENERALIST\n";
  const plan = planEnvUpgrade(env, "SQUAD=[CORE]\n");
  assert.deepEqual(plan.removed, ["HUB", "AREA", "POSITION"]);
  assert.ok(!/FULLCYCLE|ENGINEERING|GENERALIST/.test(JSON.stringify(plan)));
  for (const key of ["HUB", "AREA", "POSITION"]) assert.ok(REMOVED_KEYS.includes(key), key);
});

test("removeEnvKeys: os três eixos saem e a moldura Organização fica, com o SQUAD (#263)", () => {
  const org = frame("Organização (obrigatório — opções vêm do taxonomy.md)");
  const resto = ["", "", ...frame("IDE e pastas"), "IDE=claude", ""];
  const text = [...org, "SQUAD=CORE", "HUB=FULLCYCLE", "AREA=ENGINEERING", "POSITION=GENERALIST", ...resto];
  const out = removeEnvKeys(text.join("\n"), ["HUB", "AREA", "POSITION"]);
  assert.deepEqual(out.removed, ["HUB", "AREA", "POSITION"]);
  assert.equal(out.text, [...org, "SQUAD=CORE", ...resto].join("\n"));
});

test("removeEnvKeys: apaga a chave e a moldura vazia; o resto fica igual", () => {
  const text = [
    "SQUAD=CORE",
    "",
    "",
    ...frame("Mensageria (opcional)"),
    "MESSAGE_BROKER=rabbitmq",
    "MESSAGE_BROKER_URL_API=",
    "",
    "",
    ...frame("RTK — Token Killer (opcional)"),
    "RTK_ENABLED=false",
    "",
  ].join("\n");
  const out = removeEnvKeys(text, ["MESSAGE_BROKER", "MESSAGE_BROKER_URL_API"]);
  assert.deepEqual(out.removed, ["MESSAGE_BROKER", "MESSAGE_BROKER_URL_API"]);
  assert.equal(
    out.text,
    [
      "SQUAD=CORE",
      "",
      "",
      ...frame("RTK — Token Killer (opcional)"),
      "RTK_ENABLED=false",
      "",
    ].join("\n")
  );
});

test("removeEnvKeys: moldura com comentários do template sai; no fim do arquivo também", () => {
  const text = [
    "SQUAD=CORE",
    "",
    "",
    ...frame("Data Engineering (só se HUB=DATA)"),
    "# Obrigatório quando HUB=DATA. Omitir o bloco inteiro se o HUB for outro.",
    "DATA_LAKE=aws_s3",
    "# Vazio se não houver warehouse dedicado.",
    "DATA_WAREHOUSE=",
    "",
  ].join("\n");
  assert.equal(removeEnvKeys(text, ["DATA_LAKE", "DATA_WAREHOUSE"]).text, "SQUAD=CORE\n");
});

test("removeEnvKeys: moldura com chave ou comentário próprio fica; só a chave sai", () => {
  const comChave = [...frame("SMTP (opcional)"), "SMTP=ses", "MINHA_VAR=1", ""].join("\n");
  assert.equal(
    removeEnvKeys(comChave, ["SMTP"]).text,
    [...frame("SMTP (opcional)"), "MINHA_VAR=1", ""].join("\n")
  );
  const comNota = [...frame("SMTP (opcional)"), "# nota minha", "SMTP=ses", ""].join("\n");
  assert.equal(
    removeEnvKeys(comNota, ["SMTP"]).text,
    [...frame("SMTP (opcional)"), "# nota minha", ""].join("\n")
  );
});

test("removeEnvKeys: casa só o nome inteiro da chave (SMTP_HOST e linha comentada ficam)", () => {
  const text = "SMTP=ses\nSMTP_HOST=x\n# SMTP=antigo\n";
  const out = removeEnvKeys(text, ["SMTP"]);
  assert.equal(out.text, "SMTP_HOST=x\n# SMTP=antigo\n");
  assert.deepEqual(out.removed, ["SMTP"]);
  assert.deepEqual(removeEnvKeys(out.text, ["SMTP"]), { text: out.text, removed: [] });
});

test("removeEnvKeys: só mexe na moldura do bloco de onde a chave saiu", () => {
  const text = [
    ...frame("Mensageria (opcional)"),
    "MESSAGE_BROKER=x",
    "",
    "",
    ...frame("SMTP (opcional)"),
    "",
    "",
    ...frame("RTK — Token Killer (opcional)"),
    "RTK_ENABLED=false",
    "",
  ].join("\n");
  assert.equal(
    removeEnvKeys(text, ["MESSAGE_BROKER"]).text,
    [
      ...frame("SMTP (opcional)"),
      "",
      "",
      ...frame("RTK — Token Killer (opcional)"),
      "RTK_ENABLED=false",
      "",
    ].join("\n")
  );
});

test("removeEnvKeys: subconjunto das chaves do bloco mantém a moldura; duplicada sai inteira", () => {
  const text = [
    ...frame("Banco de dados (opcional)"),
    "DATABASE=pg",
    "DATABASE=my",
    "HOST_DATABASE=h",
    "",
  ].join("\n");
  const out = removeEnvKeys(text, ["DATABASE"]);
  assert.deepEqual(out.removed, ["DATABASE"]);
  assert.equal(out.text, [...frame("Banco de dados (opcional)"), "HOST_DATABASE=h", ""].join("\n"));
});

test("#239: chat e object storage saem com as molduras, sem ler os valores", () => {
  const text = [
    "SQUAD=CORE",
    "VERSION_CONTROL_ACCESS=cli",
    "",
    "",
    ...frame("Chat / comunicador (opcional)"),
    "# slack: BOT_TOKEN + SIGNING_SECRET + APP_TOKEN (Socket Mode)",
    "# discord: BOT_TOKEN (Bot) + ALERTS_CHANNEL = ID do canal",
    "# teams: BOT_TOKEN = URL do Incoming Webhook (SIGNING/APP vazios)",
    "MESSAGE_COMUNICATOR=slack",
    "MESSAGE_COMUNICATOR_BOT_TOKEN=valor-ficticio-bot",
    "MESSAGE_COMUNICATOR_SIGNING_SECRET=valor-ficticio-signing",
    "MESSAGE_COMUNICATOR_APP_TOKEN=valor-ficticio-app",
    "ALERTS_CHANNEL=C123",
    "",
    "",
    ...frame("Object storage (opcional)"),
    "OBJECT_STORAGE=aws_s3",
    "TOKEN_OBJECT_STORAGE=valor-ficticio-storage",
    "",
    "",
    ...frame("RTK — Token Killer (opcional)"),
    "RTK_ENABLED=false",
    "",
  ].join("\n");
  const plan = planEnvUpgrade(text, "SQUAD=[A]\n");
  assert.deepEqual(plan.removed, [
    "MESSAGE_COMUNICATOR",
    "MESSAGE_COMUNICATOR_BOT_TOKEN",
    "MESSAGE_COMUNICATOR_SIGNING_SECRET",
    "MESSAGE_COMUNICATOR_APP_TOKEN",
    "ALERTS_CHANNEL",
    "OBJECT_STORAGE",
    "TOKEN_OBJECT_STORAGE",
  ]);
  assert.ok(!JSON.stringify(plan).includes("valor-ficticio"));
  assert.equal(
    removeEnvKeys(text, plan.removed).text,
    [
      "SQUAD=CORE",
      "VERSION_CONTROL_ACCESS=cli",
      "",
      "",
      ...frame("RTK — Token Killer (opcional)"),
      "RTK_ENABLED=false",
      "",
    ].join("\n")
  );
  // O template atual não traz mais as chaves, e um template antigo não as acrescenta de volta.
  const tpl = readFileSync(join(root, "templates", "ENV-template.md"), "utf-8");
  assert.ok(!parseEnvEntries(tpl).has("MESSAGE_COMUNICATOR"));
  assert.deepEqual(planEnvUpgrade("SQUAD=CORE\n", "OBJECT_STORAGE=[aws_s3]\n").added, []);
});

test("#263: o bloco QA / suíte de testes sai com a moldura e os comentários, sem ler o valor", () => {
  const text = [
    "SQUAD=CORE",
    "",
    "",
    ...frame("QA / suíte de testes (opcional)"),
    "# Caminho relativo à raiz do projeto.",
    "# Cypress E2E: cypress | e2e | tests/e2e",
    "# Unit/integração: tests | test | src/__tests__",
    "TEST_FOLDER=valor-ficticio-testes",
    "",
    "",
    ...frame("RTK — Token Killer (opcional)"),
    "RTK_ENABLED=false",
    "",
  ].join("\n");
  const plan = planEnvUpgrade(text, "SQUAD=[A]\n");
  assert.deepEqual(plan.removed, ["TEST_FOLDER"]);
  assert.ok(!JSON.stringify(plan).includes("valor-ficticio"));
  assert.equal(
    removeEnvKeys(text, plan.removed).text,
    ["SQUAD=CORE", "", "", ...frame("RTK — Token Killer (opcional)"), "RTK_ENABLED=false", ""].join("\n")
  );
});

test("applyEnvUpgrade: remove e acrescenta no mesmo passe", () => {
  const original = `SQUAD=CORE\n\n\n${frame("SMTP (opcional)").join("\n")}\nSMTP=ses\n`;
  withTempEnv(original, (p) => {
    const plan = planEnvUpgrade(original, "SQUAD=[A]\nNOVA=1\n");
    assert.equal(applyEnvUpgrade(p, plan, "2026-11-01"), true);
    assert.equal(readFileSync(p, "utf-8"), "SQUAD=CORE\n\n# --- Upgrade 2026-11-01 ---\nNOVA=1\n");
  });
});

test("removeEnvKeys: ENV com CRLF", () => {
  const text = ["SQUAD=X", "", ...frame("SMTP (opcional)"), "SMTP=ses", ""].join("\r\n");
  const out = removeEnvKeys(text, ["SMTP"]);
  assert.equal(out.text, "SQUAD=X\r\n");
});

test("applyEnvUpgrade: só remoção grava, informa removedApplied e é idempotente", () => {
  const original = `SQUAD=CORE\n\n\n${frame("SMTP (opcional)").join("\n")}\nSMTP=segredo\n`;
  withTempEnv(original, (p) => {
    const plan = planEnvUpgrade(original, "SQUAD=[A]\n");
    assert.equal(applyEnvUpgrade(p, plan, "2026-11-01"), true);
    assert.deepEqual(plan.removedApplied, ["SMTP"]);
    const after = readFileSync(p, "utf-8");
    assert.equal(after, "SQUAD=CORE\n");
    const again = planEnvUpgrade(after, "SQUAD=[A]\n");
    assert.deepEqual(again.removed, []);
    assert.equal(applyEnvUpgrade(p, again, "2026-11-02"), false);
    assert.equal(readFileSync(p, "utf-8"), after);
  });
});

test("template real × ENV sem as variáveis da #157: plano traz só as duas chaves de discoveries", () => {
  const tpl = readFileSync(join(root, "templates", "ENV-template.md"), "utf-8");
  const env = [...parseEnvEntries(tpl)]
    .filter(([k]) => !k.startsWith("DISCOVERIES_"))
    .map(([k, v]) => `${k}=${v}`)
    .join("\n");
  const plan = planEnvUpgrade(`${env}\n`, tpl);
  assert.deepEqual(keys(plan), ["DISCOVERIES_FOLDER_NAME", "DISCOVERIES_DOCS"]);
  assert.deepEqual(plan.added[1], {
    key: "DISCOVERIES_DOCS",
    value: "$JARVIS_DOCS/$DISCOVERIES_FOLDER_NAME",
  });
});

test("planEnvUpgrade: WORKSPACE_MODE novo entra com o modo detectado (workspace com 1 subpasta)", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-env-upgrade-ws-"));
  try {
    mkdirSync(join(dir, "app", ".git"), { recursive: true });
    const plan = planEnvUpgrade("SQUAD=CORE\n", "WORKSPACE_MODE=\n", { workspaceDir: dir });
    assert.deepEqual(plan.added, [{ key: "WORKSPACE_MODE", value: "workspace" }]);
    assert.deepEqual(plan.warnings, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("planEnvUpgrade: WORKSPACE_MODE em raiz com .git entra como project", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-env-upgrade-ws-"));
  try {
    mkdirSync(join(dir, ".git"), { recursive: true });
    const plan = planEnvUpgrade("SQUAD=CORE\n", "WORKSPACE_MODE=\n", { workspaceDir: dir });
    assert.deepEqual(plan.added, [{ key: "WORKSPACE_MODE", value: "project" }]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("planEnvUpgrade: WORKSPACE_MODE com submódulo gera aviso só com o nome da chave", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-env-upgrade-ws-"));
  try {
    mkdirSync(join(dir, ".git"), { recursive: true });
    mkdirSync(join(dir, "lib", ".git"), { recursive: true });
    const plan = planEnvUpgrade("SQUAD=CORE\n", "WORKSPACE_MODE=\n", { workspaceDir: dir });
    assert.deepEqual(plan.warnings, ["WORKSPACE_MODE"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("planEnvUpgrade: WORKSPACE_MODE já existente nunca muda (preenchido ou vazio)", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-env-upgrade-ws-"));
  try {
    mkdirSync(join(dir, "app", ".git"), { recursive: true });
    for (const env of ["WORKSPACE_MODE=project\n", "WORKSPACE_MODE=\n"]) {
      const plan = planEnvUpgrade(env, "WORKSPACE_MODE=\n", { workspaceDir: dir });
      assert.deepEqual(plan.added, []);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("planEnvUpgrade: sem workspaceDir, WORKSPACE_MODE entra com o valor do template", () => {
  const plan = planEnvUpgrade("SQUAD=CORE\n", "WORKSPACE_MODE=\n");
  assert.deepEqual(plan.added, [{ key: "WORKSPACE_MODE", value: "" }]);
});

test("planEnvUpgrade: WORKSPACE_REPOS restringe a detecção", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-env-upgrade-ws-"));
  try {
    mkdirSync(join(dir, "a", ".git"), { recursive: true });
    const plan = planEnvUpgrade("WORKSPACE_REPOS=outro\n", "WORKSPACE_MODE=\n", {
      workspaceDir: dir,
    });
    assert.deepEqual(plan.added, [{ key: "WORKSPACE_MODE", value: "project" }]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("planEnvUpgrade: JARVIS_PROJECT vazio é preenchido; preenchido ou ausente segue a regra normal", () => {
  const tpl = "JARVIS_PROJECT=https://github.com/phelipperibeiro/jarvis-framework\n";
  assert.deepEqual(planEnvUpgrade("JARVIS_PROJECT=\n", tpl).filled, [
    { key: "JARVIS_PROJECT", value: "https://github.com/phelipperibeiro/jarvis-framework" },
  ]);
  assert.deepEqual(
    planEnvUpgrade("JARVIS_PROJECT=https://github.com/fork/jarvis\n", tpl).filled,
    []
  );
  const absent = planEnvUpgrade("SQUAD=X\n", tpl);
  assert.deepEqual(absent.filled, []);
  assert.deepEqual(keys(absent), ["JARVIS_PROJECT"]);
});

test("applyEnvUpgrade: preenche só a linha vazia do JARVIS_PROJECT, sem mexer nas vizinhas", () => {
  const original = "A=1\nJARVIS_PROJECT=\n\nB=\n";
  const tpl = "JARVIS_PROJECT=https://x/y\nB=2\n";
  withTempEnv(original, (p) => {
    const plan = planEnvUpgrade(original, tpl);
    assert.equal(applyEnvUpgrade(p, plan, "2026-10-25"), true);
    assert.equal(readFileSync(p, "utf-8"), "A=1\nJARVIS_PROJECT=https://x/y\n\nB=\n");
    assert.equal(
      applyEnvUpgrade(p, planEnvUpgrade(readFileSync(p, "utf-8"), tpl), "2026-10-26"),
      false
    );
  });
});

test("planEnvUpgrade: TOKEN_TASK_MANAGER com valor e vendor não suportado viram aviso, sem o valor do token", () => {
  const plan = planEnvUpgrade(
    "TOKEN_TASK_MANAGER=segredo\nTASK_MANAGER=asana\nVERSION_CONTROL=github\n",
    ""
  );
  assert.deepEqual(plan.warnings, ["TOKEN_TASK_MANAGER", "UNSUPPORTED:TASK_MANAGER:asana"]);
  assert.equal(JSON.stringify(plan).includes("segredo"), false);
  assert.deepEqual(planEnvUpgrade("TOKEN_TASK_MANAGER=\n", "").warnings, []);
});

test("planEnvUpgrade: *_ACCESS do template real entram vazios (lista de opções)", () => {
  const tpl = readFileSync(join(root, "templates", "ENV-template.md"), "utf-8");
  const plan = planEnvUpgrade("SQUAD=CORE\n", tpl);
  const access = plan.added.filter((a) => a.key.endsWith("_ACCESS"));
  assert.deepEqual(access, [
    { key: "TASK_MANAGER_ACCESS", value: "" },
    { key: "VERSION_CONTROL_ACCESS", value: "" },
  ]);
  assert.equal(keys(plan).includes("TOKEN_TASK_MANAGER"), false);
});

test("applyEnvUpgrade: ENV com CRLF também é preenchido; $ do valor não vira referência", () => {
  const original = "A=1\r\nJARVIS_PROJECT=\r\nB=2\r\n";
  const tpl = "JARVIS_PROJECT=https://x/$1/y\n";
  withTempEnv(original, (p) => {
    const plan = planEnvUpgrade(original, tpl);
    assert.equal(applyEnvUpgrade(p, plan, "2026-10-25"), true);
    assert.equal(readFileSync(p, "utf-8"), "A=1\r\nJARVIS_PROJECT=https://x/$1/y\r\nB=2\r\n");
    assert.deepEqual(plan.filledApplied, ["JARVIS_PROJECT"]);
  });
});

// #189: cada assunto do template fica numa moldura de três linhas (barra, título, barra), o
// formato que o /jarvis-init usa ao regravar o ENV.md. O separador fino antigo não volta.
test("ENV-template: cada assunto numa moldura de # ==== e nenhum separador # ---", () => {
  const lines = readFileSync(join(root, "templates", "ENV-template.md"), "utf-8").split("\n");
  const BAR = /^# ={77}$/;
  assert.equal(lines.filter((l) => /^# ---/.test(l)).length, 0, "separador # --- no template");
  const titles = [];
  for (let i = 7; i < lines.length; i++) {
    if (!BAR.test(lines[i])) continue;
    assert.ok(
      lines[i + 1] && /^# \S/.test(lines[i + 1]) && !BAR.test(lines[i + 1]),
      `linha ${i + 1}: barra sem título logo abaixo`
    );
    assert.ok(BAR.test(lines[i + 2] || ""), `linha ${i + 3}: moldura sem a barra de baixo`);
    titles.push(lines[i + 1].slice(2));
    i += 2;
  }
  assert.ok(titles.includes("Workspace e identidade"), titles.join(" | "));
  // #209: saíram 6 assuntos (mensageria, banco, observabilidade, SMTP, Data Engineering, code quality).
  // #239: saíram mais 2 (chat / comunicador e object storage).
  assert.ok(titles.length >= 12, `só ${titles.length} assuntos: ${titles.join(" | ")}`);
});

test("planEnvUpgrade: COMPANY_PROFILE nova entra com o default stark-industries e não vira pendência (#199)", () => {
  const tpl = readFileSync(join(root, "templates", "ENV-template.md"), "utf-8");
  const plan = planEnvUpgrade("SQUAD=CORE\n", tpl);
  const added = plan.added.find((a) => a.key === "COMPANY_PROFILE");
  assert.deepEqual(added, { key: "COMPANY_PROFILE", value: "stark-industries" });
  assert.ok(!plan.pending.includes("COMPANY_PROFILE"));
});

test("specializationItems: vírgulas, colchetes, aspas e espaços; sem vazios (#219)", () => {
  assert.deepEqual(specializationItems("a,b"), ["a", "b"]);
  assert.deepEqual(specializationItems("[ \"a\" , 'b' ,, ]"), ["a", "b"]);
  assert.deepEqual(specializationItems(""), []);
});

test("removeSpecializationItems: tira só o item, grava com vírgula e sem colchetes, e não toca no resto (#219)", () => {
  const text = [
    "SQUAD=CORE",
    "BACKEND_SPECIALIZATIONS=a,b,c",
    'FRONTEND_SPECIALIZATIONS=["x", "y"]',
    "QA_SPECIALIZATIONS=eng-qa-planner",
    "DATA_SPECIALIZATIONS=d,d,e",
    "AUTOMATION_SPECIALIZATIONS=../fora,ok",
    "PLATFORM_SPECIALIZATIONS=p",
    "",
  ].join("\n");
  const { text: out, removed } = removeSpecializationItems(text, [
    { key: "BACKEND_SPECIALIZATIONS", item: "b" },
    { key: "FRONTEND_SPECIALIZATIONS", item: "x" },
    { key: "QA_SPECIALIZATIONS", item: "eng-qa-planner" },
    { key: "DATA_SPECIALIZATIONS", item: "d" },
    { key: "AUTOMATION_SPECIALIZATIONS", item: "../fora" },
    { key: "PLATFORM_SPECIALIZATIONS", item: "nao-esta-la" },
    { key: "SQUAD", item: "CORE" }, // chave fora de *_SPECIALIZATIONS: ignorada
  ]);
  assert.equal(
    out,
    [
      "SQUAD=CORE",
      "BACKEND_SPECIALIZATIONS=a,c",
      "FRONTEND_SPECIALIZATIONS=y",
      "QA_SPECIALIZATIONS=",
      "DATA_SPECIALIZATIONS=e",
      "AUTOMATION_SPECIALIZATIONS=ok",
      "PLATFORM_SPECIALIZATIONS=p",
      "",
    ].join("\n")
  );
  assert.deepEqual(removed, [
    { key: "BACKEND_SPECIALIZATIONS", item: "b" },
    { key: "FRONTEND_SPECIALIZATIONS", item: "x" },
    { key: "QA_SPECIALIZATIONS", item: "eng-qa-planner" },
    { key: "DATA_SPECIALIZATIONS", item: "d" },
    { key: "AUTOMATION_SPECIALIZATIONS", item: "../fora" },
  ]);
});

test("removeSpecializationItems: ENV com CRLF mantém o \\r; nada a tirar devolve o texto igual (#219)", () => {
  const crlf = "SQUAD=CORE\r\nBACKEND_SPECIALIZATIONS=a,b\r\nQA_SPECIALIZATIONS=\r\n";
  const r = removeSpecializationItems(crlf, [{ key: "BACKEND_SPECIALIZATIONS", item: "a" }]);
  assert.equal(r.text, "SQUAD=CORE\r\nBACKEND_SPECIALIZATIONS=b\r\nQA_SPECIALIZATIONS=\r\n");
  const nada = removeSpecializationItems(crlf, [{ key: "QA_SPECIALIZATIONS", item: "x" }]);
  assert.equal(nada.text, crlf);
  assert.deepEqual(nada.removed, []);
});

test("removeSpecializationItems com chave duplicada: tira o item de todas as linhas da chave (#219)", () => {
  // ENV malformado (o passo 9.5 do /jarvis-init manda manter uma linha só): o item confirmado sai de
  // todas as linhas da chave, e o item só da segunda linha fica (a detecção lê a primeira).
  const r = removeSpecializationItems(
    "BACKEND_SPECIALIZATIONS=a,x\nBACKEND_SPECIALIZATIONS=x,b\n",
    [{ key: "BACKEND_SPECIALIZATIONS", item: "x" }]
  );
  assert.equal(r.text, "BACKEND_SPECIALIZATIONS=a\nBACKEND_SPECIALIZATIONS=b\n");
  assert.deepEqual(r.removed, [{ key: "BACKEND_SPECIALIZATIONS", item: "x" }]);
});

