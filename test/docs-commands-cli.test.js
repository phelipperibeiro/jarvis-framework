// Testes de integração dos comandos `jarvis docs publish/archive/finalize/migrate` (#220,
// item 2 do gate de testes do pre-pr: nenhum tinha teste direto). Chama as funções dos comandos
// (bin/commands/docs-*.js) direto, como o skill de QA sugeriu como alternativa ao spawn do CLI;
// mais rápido e tão fiel quanto, já que o parsing de flags do commander só repassa um objeto
// plano (toLegacyFlags). Rode com: npm run test:filtro
import { test, after } from "node:test";
import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { docsPublish } from "../bin/commands/docs-publish.js";
import { docsArchive } from "../bin/commands/docs-archive.js";
import { docsFinalize } from "../bin/commands/docs-finalize.js";
import { docsMigrate } from "../bin/commands/docs-migrate.js";
import { docsSessions } from "../bin/commands/docs-sessions.js";
import { setTestMode } from "../bin/lib/utils/logger.js";

setTestMode(true);

function write(file, content) {
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, content);
}

const created = [];
function tmp() {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-docs-cli-"));
  created.push(dir);
  return dir;
}
after(() => {
  for (const dir of created) rmSync(dir, { recursive: true, force: true });
});

/** Pasta de workspace com `.claude/ENV.md` (Central docs em `central-docs/`, filesystem, sem git). */
function workspaceFixture() {
  const ws = tmp();
  const centralDocs = join(ws, "central-docs");
  mkdirSync(centralDocs, { recursive: true });
  write(
    join(ws, ".claude/ENV.md"),
    [
      "CENTRAL_DOCS_STORAGE=filesystem",
      `CENTRAL_DOCS_LOCATION=${centralDocs}`,
      "SQUAD=CORE",
      "WORKSPACE=loja",
    ].join("\n")
  );
  return { ws, envFile: join(ws, ".claude/ENV.md"), centralDocs };
}

/** Mesmo padrão de test/tasks-comment.test.js: captura o código de `process.exit`. */
async function captureRun(fn) {
  const real = process.exit;
  let code = 0;
  process.exit = (c) => {
    code = c;
    throw new Error("__exit__");
  };
  try {
    await fn();
  } catch (e) {
    if (e.message !== "__exit__") throw e;
  } finally {
    process.exit = real;
  }
  return code;
}

// --- docs publish --file (um documento só, o modo típico do /eng.spec-consolidate) --------

test("docsPublish --file: sem --file/--tipo sai com 1 (#220, rodada 2 item 3)", async () => {
  const { envFile } = workspaceFixture();
  const code = await captureRun(() => docsPublish({ "env-file": envFile }));
  assert.equal(code, 1);
});

test("docsPublish --file: tipo inválido sai com 1 (#220, rodada 2 item 3)", async () => {
  const { ws, envFile } = workspaceFixture();
  const file = join(ws, "checkout.md");
  write(file, "# Checkout\n");
  const code = await captureRun(() => docsPublish({ file, tipo: "xyz", "env-file": envFile }));
  assert.equal(code, 1);
});

test("docsPublish --file: arquivo inexistente sai com 1 (#220, rodada 2 item 3)", async () => {
  const { envFile } = workspaceFixture();
  const code = await captureRun(() =>
    docsPublish({ file: "/tmp/nao-existe-jarvis.md", tipo: "feature", "env-file": envFile })
  );
  assert.equal(code, 1);
});

test("docsPublish --file: caminho feliz publica um documento só e regenera o índice (#220, rodada 2 item 3)", async () => {
  const { ws, envFile, centralDocs } = workspaceFixture();
  const file = join(ws, "feature-checkout.md");
  write(
    file,
    "---\nid: FEAT-001\nname: Checkout\nstatus: in_production\nproduct: loja\nupdated_at: 2026-10-15\n---\n# Checkout\n"
  );

  const code = await captureRun(() => docsPublish({ file, tipo: "feature", "env-file": envFile }));

  assert.equal(code, 0);
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/checkout.md")));
  assert.ok(existsSync(join(centralDocs, "CORE/index.md")));
});

// --- docs publish --manifest ----------------------------------------------

test("docsPublish --manifest: manifesto inexistente sai com 1", async () => {
  const { envFile } = workspaceFixture();
  const code = await captureRun(() =>
    docsPublish({ manifest: "/tmp/nao-existe-jarvis.json", "env-file": envFile })
  );
  assert.equal(code, 1);
});

test("docsPublish --manifest: JSON inválido sai com 1", async () => {
  const { ws, envFile } = workspaceFixture();
  const manifest = join(ws, "consolidation/manifest.json");
  write(manifest, "{ não é json");
  const code = await captureRun(() => docsPublish({ manifest, "env-file": envFile }));
  assert.equal(code, 1);
});

test("docsPublish --manifest: caminho feliz publica e regenera o índice", async () => {
  const { ws, envFile, centralDocs } = workspaceFixture();
  write(
    join(ws, "consolidation/checkout.md"),
    "---\nid: FEAT-001\nname: Checkout\nstatus: in_production\nproduct: loja\nupdated_at: 2026-10-15\n---\n# Checkout\n"
  );
  write(
    join(ws, "consolidation/delivery-2026-10-15-task-1.md"),
    "---\nid: DEL-001\nfeature: checkout\ntask_key: TASK-1\npr: https://example/pr/1\ndate: 2026-10-15\n---\n"
  );
  write(
    join(ws, "consolidation/manifest.json"),
    JSON.stringify([
      { file: "checkout.md", tipo: "feature", feature: "checkout" },
      { file: "delivery-2026-10-15-task-1.md", tipo: "delivery", feature: "checkout", taskKey: "TASK-1" },
    ])
  );

  const code = await captureRun(() =>
    docsPublish({ manifest: join(ws, "consolidation/manifest.json"), slug: "task-1", "env-file": envFile })
  );

  assert.equal(code, 0);
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/checkout.md")));
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/deliveries/delivery-2026-10-15-task-1.md")));
  assert.ok(existsSync(join(centralDocs, "CORE/index.md")));
});

test("docsPublish --manifest: grava publishedAs e publishedHash por entrada, e versiona a sessão que mudou (#229)", async () => {
  const { ws, envFile, centralDocs } = workspaceFixture();
  const manifest = join(ws, "consolidation/manifest.json");
  const entries = [
    { file: "architecture.md", tipo: "architecture", feature: "checkout", taskKey: "229", fromSession: true },
    { file: "saida.txt", tipo: "history", taskKey: "229", relPath: "ferramentas/saida.txt", fromSession: true, confirmed: true },
  ];
  const publish = () => captureRun(() => docsPublish({ manifest, slug: "229", "env-file": envFile }));

  write(join(ws, "consolidation/architecture.md"), "# Arquitetura\n");
  write(join(ws, "consolidation/saida.txt"), "ok\n");
  write(manifest, JSON.stringify(entries));
  assert.equal(await publish(), 0);

  let saved = JSON.parse(readFileSync(manifest, "utf-8"));
  assert.equal(saved[0].publishedAs, "CORE/loja/checkout/decisions/architecture-229.md");
  assert.equal(saved[1].publishedAs, "CORE/loja/history/229/ferramentas/saida.txt");
  assert.equal(saved[0].publishedHash.length, 64);
  assert.equal(saved[0].feature, "checkout", "os demais campos do manifesto ficam intactos");
  assert.ok(existsSync(join(centralDocs, "CORE/loja/history/229/ferramentas/saida.txt")));

  // mesma sessão, nada mudou: nada de -v1 e o mesmo publishedAs
  write(manifest, JSON.stringify(entries));
  assert.equal(await publish(), 0);
  saved = JSON.parse(readFileSync(manifest, "utf-8"));
  assert.equal(saved[0].publishedAs, "CORE/loja/checkout/decisions/architecture-229.md");
  assert.equal(existsSync(join(centralDocs, "CORE/loja/checkout/decisions/architecture-229-v1.md")), false);

  // a sessão mudou: nova versão, e o manifesto aponta para ela
  write(join(ws, "consolidation/architecture.md"), "# Arquitetura revisada\n");
  write(manifest, JSON.stringify(entries));
  assert.equal(await publish(), 0);
  saved = JSON.parse(readFileSync(manifest, "utf-8"));
  assert.equal(saved[0].publishedAs, "CORE/loja/checkout/decisions/architecture-229-v1.md");
  assert.equal(readFileSync(join(centralDocs, "CORE/loja/checkout/decisions/architecture-229.md"), "utf-8"), "# Arquitetura\n");
});

/** Manifesto só com um arquivo de decisões novas; `decisions` são os títulos. */
function decisionManifestFixture(...titles) {
  const fx = workspaceFixture();
  const manifest = join(fx.ws, "consolidation/manifest.json");
  const entries = titles.map(
    (title) =>
      `## DEC-NOVA — ${title}\n\n- **Decisão:** d\n- **Motivo:** m\n- **O que se perde:** p\n- **Escopo:** checkout\n` +
      "- **Data:** 2027-01-01\n- **Card:** #298\n- **Status:** ativa\n"
  );
  write(
    join(fx.ws, "consolidation/decisoes.md"),
    `---\nid: DECISOES-loja\nname: Decisões de Loja\nupdated_at: 2027-01-01\n---\n\n# Decisões de Loja\n\n${entries.join("\n")}`
  );
  write(manifest, JSON.stringify([{ file: "decisoes.md", tipo: "decision-log" }]));
  const page = join(fx.centralDocs, "CORE/loja/decisoes.md");
  const publish = (flags = {}) =>
    captureRun(() => docsPublish({ manifest, slug: "298", "env-file": fx.envFile, ...flags }));
  return { ...fx, manifest, page, publish };
}

/** Roda `fn` com o log ligado e devolve o que foi escrito na saída. */
async function captureOutput(t, fn) {
  const lines = [];
  for (const name of ["log", "info", "warn", "error"]) {
    t.mock.method(console, name, (...args) => lines.push(args.join(" ")));
  }
  setTestMode(false);
  try {
    await fn();
  } finally {
    setTestMode(true);
    t.mock.restoreAll();
  }
  return lines.join("\n");
}

test("docsPublish --manifest: grava no manifesto e mostra o número de cada decisão", async (t) => {
  const { manifest, page, publish } = decisionManifestFixture("fila", "cache");
  const before = readFileSync(manifest, "utf-8");
  const preview = await captureOutput(t, async () => assert.equal(await publish({ dryRun: true }), 0));
  assert.match(preview, /novo\s+CORE\/loja\/decisoes\.md/);
  assert.match(preview, /DEC-002 — cache \(número previsto\)/);
  assert.equal(readFileSync(manifest, "utf-8"), before);
  assert.equal(existsSync(page), false);

  const output = await captureOutput(t, async () => assert.equal(await publish(), 0));
  assert.match(output, /DEC-001 — fila$/m);
  assert.match(output, /DEC-002 — cache$/m);
  const [saved] = JSON.parse(readFileSync(manifest, "utf-8"));
  assert.deepEqual(saved.decisionIds, ["DEC-001", "DEC-002"]);
  assert.equal(saved.publishedAs, "CORE/loja/decisoes.md");
});

test("docsPublish --manifest: mostra qual decisão foi substituída", async (t) => {
  const { ws, page, publish } = decisionManifestFixture("fila");
  assert.equal(await publish(), 0);
  const local = join(ws, "consolidation/decisoes.md");
  const next = readFileSync(local, "utf-8")
    .replace("DEC-NOVA — fila", "DEC-NOVA — evento")
    .replace("- **Status:**", "- **Substitui:** DEC-001\n- **Status:**");
  write(local, next);
  const output = await captureOutput(t, async () => assert.equal(await publish(), 0));
  assert.match(output, /DEC-002 — evento$/m);
  assert.match(output, /Substituída\(s\): DEC-001$/m);
  assert.match(readFileSync(page, "utf-8"), /^- \*\*Status:\*\* substituída por DEC-002$/m);
});

test("docsPublish --manifest: publicar de novo não repete a decisão", async (t) => {
  const { manifest, page, publish } = decisionManifestFixture("fila");
  assert.equal(await publish(), 0);
  const first = readFileSync(page, "utf-8");
  const output = await captureOutput(t, async () => assert.equal(await publish(), 0));
  assert.match(output, /DEC-001 — fila \(já publicada\)/);
  assert.equal(readFileSync(page, "utf-8"), first);
  assert.deepEqual(JSON.parse(readFileSync(manifest, "utf-8"))[0].decisionIds, ["DEC-001"]);
});

test("docsPublish: decision-log recusado sai com 1, por --file ou com a página fora do formato", async () => {
  const { ws, envFile, page, publish } = decisionManifestFixture("fila");
  const file = join(ws, "consolidation/decisoes.md");
  assert.equal(await captureRun(() => docsPublish({ file, tipo: "decision-log", "env-file": envFile })), 1);
  assert.equal(await publish({ produto: "decisoes" }), 1);
  assert.equal(existsSync(page), false);

  write(page, "# Decisões\n\n## Solta\n");
  assert.equal(await publish(), 1);
  assert.equal(readFileSync(page, "utf-8"), "# Decisões\n\n## Solta\n");
});

test("docsPublish --manifest: link relativo que não resolve no Central docs só avisa, não bloqueia (#229)", async () => {
  const { ws, envFile, centralDocs } = workspaceFixture();
  write(join(ws, "consolidation/plan.md"), "# Plano\n[código](../../../../../jarvis-framework/bin/x.js#L5)\n");
  write(
    join(ws, "consolidation/manifest.json"),
    JSON.stringify([{ file: "plan.md", tipo: "plan", feature: "checkout", taskKey: "229", fromSession: true }])
  );
  const code = await captureRun(() =>
    docsPublish({ manifest: join(ws, "consolidation/manifest.json"), slug: "229", "env-file": envFile })
  );
  assert.equal(code, 0);
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/decisions/plan-229.md")));
});

test("docsPublish --manifest: converte os links do .md da sessão (originalPath) e deixa o original intacto (#229)", async () => {
  const { ws, envFile, centralDocs } = workspaceFixture();
  const original = join(ws, ".jarvis/sessions/eng/229/plan.md");
  const text = "# Plano\n[PRD](../../../../docs/jarvis/product/prd.md) e [arquitetura](architecture.md) e [card](https://x.dev/1)\n";
  write(original, text);
  write(join(ws, ".jarvis/sessions/eng/229/architecture.md"), "# Arquitetura\n");
  write(join(ws, "consolidation/plan.md"), text);
  write(join(ws, "consolidation/architecture.md"), "# Arquitetura\n");
  write(
    join(ws, "consolidation/manifest.json"),
    JSON.stringify([
      { file: "plan.md", tipo: "plan", feature: "checkout", taskKey: "229", fromSession: true, originalPath: original },
      { file: "architecture.md", tipo: "architecture", feature: "checkout", taskKey: "229", fromSession: true, originalPath: join(ws, ".jarvis/sessions/eng/229/architecture.md") },
    ])
  );
  const code = await captureRun(() =>
    docsPublish({ manifest: join(ws, "consolidation/manifest.json"), slug: "229", "env-file": envFile })
  );
  assert.equal(code, 0);
  const published = readFileSync(join(centralDocs, "CORE/loja/checkout/decisions/plan-229.md"), "utf-8");
  assert.equal(published, "# Plano\nPRD e [arquitetura](architecture-229.md) e [card](https://x.dev/1)\n", "docs/jarvis vira texto; o resto fica");
  assert.equal(readFileSync(original, "utf-8"), text, "o original na sessão não muda");
});

/** Sessão do card 229 no workspace de teste, com os arquivos e o manifesto (`fromSession`). */
function sessionManifestFixture() {
  const fx = workspaceFixture();
  const sessao = join(fx.ws, ".jarvis/sessions/eng/229");
  write(join(sessao, "architecture.md"), "# Arquitetura\n");
  write(join(sessao, "plan.md"), "# Plano\n");
  write(join(sessao, "ferramentas/saida.txt"), "ok\n");
  write(join(fx.ws, "consolidation/architecture.md"), "# Arquitetura\n");
  write(join(fx.ws, "consolidation/plan.md"), "# Plano\n");
  write(join(fx.ws, "consolidation/saida.txt"), "ok\n");
  const base = { feature: "checkout", taskKey: "229", fromSession: true };
  const manifest = join(fx.ws, "consolidation/manifest.json");
  write(
    manifest,
    JSON.stringify([
      { ...base, file: "architecture.md", tipo: "architecture", originalPath: join(sessao, "architecture.md") },
      { ...base, file: "plan.md", tipo: "plan", originalPath: join(sessao, "plan.md") },
      { ...base, file: "saida.txt", tipo: "history", relPath: "ferramentas/saida.txt", confirmed: true, originalPath: join(sessao, "ferramentas/saida.txt") },
    ])
  );
  return { ...fx, sessao, manifest };
}

test("sessão pelos comandos: publicar → arquivar → finalizar apaga os arquivos da sessão e mantém as cópias (#229)", async () => {
  const { envFile, centralDocs, sessao, manifest } = sessionManifestFixture();
  assert.equal(await captureRun(() => docsPublish({ manifest, slug: "229", "env-file": envFile })), 0);
  assert.ok(existsSync(join(centralDocs, "CORE/loja/history/229/ferramentas/saida.txt")));
  assert.ok(existsSync(join(sessao, "architecture.md")), "publicar só copia");

  assert.equal(await captureRun(() => docsArchive({ manifest, "env-file": envFile })), 0);
  const saved = JSON.parse(readFileSync(manifest, "utf-8"));
  assert.deepEqual(saved.map((e) => e.archiveDestPath), [
    "CORE/loja/checkout/archive/architecture-229.md",
    "CORE/loja/checkout/archive/plan-229.md",
    "CORE/loja/checkout/archive/229/ferramentas/saida.txt",
  ]);
  assert.ok(existsSync(join(sessao, "plan.md")), "arquivar não apaga");

  assert.equal(await captureRun(() => docsFinalize({ manifest, "env-file": envFile })), 0);
  assert.equal(existsSync(join(sessao, "architecture.md")), false);
  assert.equal(existsSync(join(sessao, "plan.md")), false);
  assert.equal(existsSync(join(sessao, "ferramentas/saida.txt")), false);
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/decisions/architecture-229.md")), "a cópia publicada fica");
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/archive/229/ferramentas/saida.txt")), "e a arquivada também");
});

test("sessão pelos comandos: arquivar, finalizar e --force ignoram a entrada de decisões, que não tem original", async () => {
  for (const force of [false, true]) {
    const session = sessionManifestFixture();
    const { manifest, envFile, centralDocs, sessao } = session;
    const decisions = decisionManifestFixture("fila");
    const local = join(session.ws, "consolidation/decisoes.md");
    write(local, readFileSync(join(decisions.ws, "consolidation/decisoes.md"), "utf-8"));
    const entries = JSON.parse(readFileSync(manifest, "utf-8"));
    write(manifest, JSON.stringify([...entries, { file: "decisoes.md", tipo: "decision-log" }]));

    assert.equal(await captureRun(() => docsPublish({ manifest, slug: "229", force, "env-file": envFile })), 0);
    const page = join(centralDocs, "CORE/loja/decisoes.md");
    const published = readFileSync(page, "utf-8");
    if (!force) {
      assert.equal(await captureRun(() => docsArchive({ manifest, "env-file": envFile })), 0);
      assert.equal(JSON.parse(readFileSync(manifest, "utf-8")).at(-1).archiveDestPath, undefined);
      assert.equal(await captureRun(() => docsFinalize({ manifest, "env-file": envFile })), 0);
    }
    assert.equal(existsSync(join(sessao, "plan.md")), false);
    assert.ok(existsSync(local));
    assert.equal(readFileSync(page, "utf-8"), published);
  }
});

test("sessão pelos comandos: --force publica e apaga a sessão conferindo a cópia publicada (#229)", async () => {
  const { envFile, centralDocs, sessao, manifest } = sessionManifestFixture();
  assert.equal(await captureRun(() => docsPublish({ manifest, slug: "229", force: true, "env-file": envFile })), 0);
  for (const rel of ["architecture.md", "plan.md", "ferramentas/saida.txt"]) {
    assert.equal(existsSync(join(sessao, rel)), false, rel);
  }
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/decisions/plan-229.md")));
  assert.ok(existsSync(join(centralDocs, "CORE/loja/history/229/ferramentas/saida.txt")));
  assert.equal(existsSync(join(centralDocs, "CORE/loja/checkout/archive")), false, "--force não arquiva");
});

test("sessão pelos comandos: --force não apaga a sessão de outro card, mesmo com taskKey errado no manifesto (#229)", async () => {
  const fx = sessionManifestFixture();
  const outra = join(fx.ws, ".jarvis/sessions/eng/230/architecture.md");
  write(outra, "# Outra sessão\n");
  write(
    fx.manifest,
    JSON.stringify([
      { file: "architecture.md", tipo: "architecture", feature: "checkout", taskKey: "229", fromSession: true, originalPath: outra },
    ])
  );
  const code = await captureRun(() => docsPublish({ manifest: fx.manifest, slug: "229", force: true, "env-file": fx.envFile }));
  assert.equal(code, 1, "o --force reporta o erro de segurança");
  assert.ok(existsSync(outra), "a sessão do card 230 permanece");
  assert.ok(existsSync(join(fx.centralDocs, "CORE/loja/checkout/decisions/architecture-229.md")), "a publicação em si ocorreu");
});

test("docsPublish --manifest --dry-run: mostra o plano sem gravar, sem alterar o manifesto e sem apagar nada, nem com --force (#229)", async () => {
  const { envFile, centralDocs, sessao, manifest } = sessionManifestFixture();
  const antes = readFileSync(manifest, "utf-8");
  const code = await captureRun(() =>
    docsPublish({ manifest, slug: "229", force: true, dryRun: true, "env-file": envFile })
  );
  assert.equal(code, 0);
  assert.equal(existsSync(join(centralDocs, "CORE")), false, "nada foi publicado");
  assert.equal(readFileSync(manifest, "utf-8"), antes, "o manifesto não ganhou publishedAs");
  for (const rel of ["architecture.md", "plan.md", "ferramentas/saida.txt"]) {
    assert.ok(existsSync(join(sessao, rel)), `${rel} continua na sessão (o --force não vale na simulação)`);
  }
});

test("workflow eng.spec-consolidate: o manifesto de exemplo do Passo 5 é aceito pelo CLI e gera os destinos descritos (#229)", async () => {
  const wf = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "..", "workflows/engineering/eng.spec-consolidate.md"),
    "utf-8"
  );
  const passo5 = wf.slice(wf.indexOf("## Passo 5"), wf.indexOf("## Passo 6"));
  const bloco = passo5.match(/```json\n([\s\S]*?)\n```/);
  assert.ok(bloco, "o Passo 5 traz o manifesto de exemplo num bloco json");

  const { ws, envFile, centralDocs } = workspaceFixture();
  const exemplo = bloco[1].replaceAll("/ws/", `${ws}/`);
  const sessao = join(ws, ".jarvis/sessions/eng/229");
  write(join(sessao, "architecture.md"), "# Arquitetura\n");
  write(join(sessao, "ferramentas/saidas/E8.txt"), "ok\n");
  write(join(sessao, "consolidation/manifest.json"), exemplo);
  write(join(sessao, "consolidation/session-229.md"), "---\nid: SES-229\nname: Sessão 229\n---\n# Sessão 229\n[arquitetura](../../checkout/decisions/architecture-229.md)\n");
  write(join(sessao, "consolidation/feature-checkout.md"), "---\nid: FEAT-1\nname: Checkout\nstatus: in_production\nproduct: loja\nupdated_at: 2026-11-06\n---\n# Checkout\n");
  write(join(sessao, "consolidation/delivery-2026-11-06-229.md"), "---\nid: DEL-1\nfeature: feature-checkout.md\ntask_key: 229\npr: \"#230\"\ndate: 2026-11-06\n---\n# Entrega\n");
  const decisoes = decisionManifestFixture("fila");
  write(join(sessao, "consolidation/decisoes.md"), readFileSync(join(decisoes.ws, "consolidation/decisoes.md"), "utf-8"));

  const manifest = join(sessao, "consolidation/manifest.json");
  assert.equal(await captureRun(() => docsPublish({ manifest, slug: "229", dryRun: true, "env-file": envFile })), 0);
  assert.equal(existsSync(join(centralDocs, "CORE")), false, "o --dry-run não grava");

  assert.equal(await captureRun(() => docsPublish({ manifest, slug: "229", "env-file": envFile })), 0);
  for (const rel of [
    "CORE/loja/checkout/decisions/architecture-229.md",
    "CORE/loja/history/229/ferramentas/saidas/E8.txt",
    "CORE/loja/history/229/229.md",
    "CORE/loja/checkout/checkout.md",
    "CORE/loja/checkout/deliveries/delivery-2026-11-06-229.md",
    "CORE/loja/decisoes.md",
  ]) {
    assert.ok(existsSync(join(centralDocs, rel)), rel);
  }
});

test("sessão já entregue: publica só os arquivos e a página-índice, sem tocar em feature/delivery; a --proxima avança (#229)", async () => {
  const { ws, envFile, centralDocs } = workspaceFixture();
  // Central docs com a funcionalidade e a entrega do card 229 já publicadas
  const feature = "---\nid: FEAT-1\nname: Checkout\nstatus: in_production\nproduct: loja\nupdated_at: 2026-10-15\n---\n# Checkout (editado à mão)\n";
  const delivery = "---\nid: DEL-1\nfeature: feature-checkout.md\ntask_key: 229\npr: \"#230\"\ndate: 2026-10-15\n---\n# Entrega (editada à mão)\n";
  write(join(centralDocs, "CORE/loja/checkout/checkout.md"), feature);
  write(join(centralDocs, "CORE/loja/checkout/deliveries/delivery-2026-10-15-229.md"), delivery);
  // sessões 229 (entregue) e 300 (pendente, sem entrega)
  write(join(ws, ".jarvis/sessions/eng/229/architecture.md"), "# Arquitetura\n");
  write(join(ws, ".jarvis/sessions/eng/300/architecture.md"), "# Outra\n");
  write(join(ws, ".jarvis/sessions/eng/229/consolidation/session-229.md"), "---\nid: SES-229\nname: Sessão 229\n---\n# Sessão 229\n[entrega](../../checkout/deliveries/delivery-2026-10-15-229.md)\n");
  write(
    join(ws, ".jarvis/sessions/eng/229/consolidation/manifest.json"),
    JSON.stringify([
      { file: "../architecture.md", tipo: "architecture", feature: "checkout", taskKey: "229", fromSession: true, originalPath: join(ws, ".jarvis/sessions/eng/229/architecture.md") },
      { file: "session-229.md", tipo: "history", feature: "checkout", taskKey: "229", relPath: "229.md", fromSession: true },
    ])
  );
  const proxima = async () => {
    const out = [];
    const w = process.stdout.write;
    process.stdout.write = (s) => (out.push(String(s)), true);
    try {
      await docsSessions({ proxima: true, "env-file": envFile });
    } finally {
      process.stdout.write = w;
    }
    return out.join("").trim();
  };
  assert.equal(await proxima(), "229", "antes: a 229 é a primeira pendente (entregue, mas sem a página-índice)");

  const manifest = join(ws, ".jarvis/sessions/eng/229/consolidation/manifest.json");
  assert.equal(await captureRun(() => docsPublish({ manifest, slug: "229", "env-file": envFile })), 0);

  assert.equal(readFileSync(join(centralDocs, "CORE/loja/checkout/checkout.md"), "utf-8"), feature, "a página da funcionalidade não muda");
  assert.equal(readFileSync(join(centralDocs, "CORE/loja/checkout/deliveries/delivery-2026-10-15-229.md"), "utf-8"), delivery, "o registro da entrega não muda");
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/decisions/architecture-229.md")));
  assert.ok(existsSync(join(centralDocs, "CORE/loja/history/229/229.md")));
  assert.equal(await proxima(), "300", "depois: a próxima pendente é a 300");
});

test("docsPublish --manifest: arquivo de sessão sinalizado sem confirmed sai com 1 e não publica nem apaga nada, nem com --force (#229)", async () => {
  const { envFile, centralDocs, sessao, manifest } = sessionManifestFixture();
  const entries = JSON.parse(readFileSync(manifest, "utf-8")).map((e) => ({ ...e, confirmed: undefined })); // tira o confirmed do .txt
  writeFileSync(manifest, JSON.stringify(entries));
  for (const force of [false, true]) {
    const code = await captureRun(() => docsPublish({ manifest, slug: "229", force, "env-file": envFile }));
    assert.equal(code, 1, `force=${force}`);
    assert.equal(existsSync(join(centralDocs, "CORE")), false, "nada foi publicado, nem os arquivos limpos");
    for (const rel of ["architecture.md", "plan.md", "ferramentas/saida.txt"]) {
      assert.ok(existsSync(join(sessao, rel)), `${rel} continua na sessão`);
    }
  }
});

test("manifesto que é JSON válido mas não é uma lista de objetos: publish, archive e finalize saem com 1 e mensagem clara (#229)", async () => {
  const { envFile } = workspaceFixture();
  for (const conteudo of ["{}", "null", '"texto"', "[null]", "[1,2]", "[[]]"]) {
    const { ws } = workspaceFixture();
    const manifest = join(ws, "m.json");
    write(manifest, conteudo);
    const env = join(ws, ".claude/ENV.md");
    for (const [nome, fn] of [
      ["publish", () => docsPublish({ manifest, "env-file": env })],
      ["archive", () => docsArchive({ manifest, "env-file": env })],
      ["finalize", () => docsFinalize({ manifest, "env-file": env })],
    ]) {
      assert.equal(await captureRun(fn), 1, `${nome} com ${conteudo} (antes: TypeError)`);
    }
  }
  assert.ok(envFile);
});

test("docsPublish --force com o Central docs em git e commit que falha: a sessão permanece, mesmo republicando (#229)", async () => {
  const ws = tmp();
  const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const origin = join(ws, "origin.git");
  const centralDocs = join(ws, "central-docs");
  mkdirSync(origin, { recursive: true });
  git(origin, "init", "--bare", "-q", "-b", "main");
  git(ws, "clone", "-q", origin, centralDocs);
  git(centralDocs, "config", "user.email", "t@t");
  git(centralDocs, "config", "user.name", "t");
  write(join(centralDocs, "README.md"), "x\n");
  git(centralDocs, "add", ".");
  git(centralDocs, "commit", "-qm", "init");
  git(centralDocs, "push", "-qu", "origin", "main");
  const hook = join(centralDocs, ".git/hooks/pre-commit");
  write(hook, "#!/bin/sh\nexit 1\n");
  chmodSync(hook, 0o755);
  const env = join(ws, ".claude/ENV.md");
  write(env, ["CENTRAL_DOCS_STORAGE=filesystem", `CENTRAL_DOCS_LOCATION=${centralDocs}`, "SQUAD=CORE", "WORKSPACE=loja"].join("\n"));

  const sessao = join(ws, ".jarvis/sessions/eng/229");
  write(join(sessao, "architecture.md"), "# Arquitetura\n");
  const manifest = join(ws, "m.json");
  write(
    manifest,
    JSON.stringify([
      { file: ".jarvis/sessions/eng/229/architecture.md", tipo: "architecture", feature: "checkout", taskKey: "229", fromSession: true, originalPath: join(sessao, "architecture.md") },
    ])
  );
  const run = () => captureRun(() => docsPublish({ manifest, slug: "229", force: true, "env-file": env }));

  // 1) o commit falha: a publicação falha e não sobra a cópia só no índice
  assert.equal(await run(), 1);
  assert.equal(git(centralDocs, "status", "--porcelain"), "");
  // 2) de novo, ainda com o commit quebrado: antes da correção a cópia staged era vista como 'igual' e a sessão era apagada
  assert.equal(await run(), 1);
  assert.ok(existsSync(join(sessao, "architecture.md")), "a sessão permanece (nada foi para o remote)");
  assert.equal(git(origin, "branch", "--list").replace(/[\s*]/g, ""), "main", "o remote só tem a main");
  // 3) o commit volta a funcionar, mas o PR ainda não foi mesclado: o --force segue recusando
  rmSync(hook);
  assert.equal(await run(), 1);
  assert.ok(existsSync(join(sessao, "architecture.md")), "publicado na branch do PR, mas não mesclado: a sessão fica");
  // 4) PR mesclado: agora a cópia está no HEAD e a sessão pode ser apagada
  git(centralDocs, "merge", "--ff-only", "docs/core-229");
  assert.equal(await run(), 0);
  assert.equal(existsSync(join(sessao, "architecture.md")), false);
});

test("docsPublish --manifest --force com o Central docs em git: antes do merge do PR a cópia não está na pasta e a sessão permanece (#229)", async () => {
  const ws = tmp();
  const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf-8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const origin = join(ws, "origin.git");
  const centralDocs = join(ws, "central-docs");
  mkdirSync(origin, { recursive: true });
  git(origin, "init", "--bare", "-q", "-b", "main");
  git(ws, "clone", "-q", origin, centralDocs);
  git(centralDocs, "config", "user.email", "t@t");
  git(centralDocs, "config", "user.name", "t");
  write(join(centralDocs, "README.md"), "x\n");
  git(centralDocs, "add", ".");
  git(centralDocs, "commit", "-qm", "init");
  git(centralDocs, "push", "-qu", "origin", "main");
  write(join(ws, ".claude/ENV.md"), ["CENTRAL_DOCS_STORAGE=filesystem", `CENTRAL_DOCS_LOCATION=${centralDocs}`, "SQUAD=CORE", "WORKSPACE=loja"].join("\n"));

  const sessao = join(ws, ".jarvis/sessions/eng/229");
  write(join(sessao, "architecture.md"), "# Arquitetura\n");
  write(
    join(ws, "m.json"),
    JSON.stringify([
      { file: ".jarvis/sessions/eng/229/architecture.md", tipo: "architecture", feature: "checkout", taskKey: "229", fromSession: true, originalPath: join(sessao, "architecture.md") },
    ])
  );
  const code = await captureRun(() => docsPublish({ manifest: join(ws, "m.json"), slug: "229", force: true, "env-file": join(ws, ".claude/ENV.md") }));
  assert.equal(code, 1, "o --force recusa: a cópia publicada não está na pasta antes do merge");
  assert.ok(existsSync(join(sessao, "architecture.md")), "a sessão permanece (a única cópia)");
  assert.equal(existsSync(join(centralDocs, "CORE/loja/checkout/decisions/architecture-229.md")), false, "na branch alvo ainda não há a cópia");
  assert.equal(git(centralDocs, "branch", "--show-current"), "main");
  const saved = JSON.parse(readFileSync(join(ws, "m.json"), "utf-8"));
  assert.equal(saved[0].publishedAs, "CORE/loja/checkout/decisions/architecture-229.md", "o manifesto guarda onde foi publicado");
  assert.ok(git(origin, "branch", "--list", "docs/*").includes("docs/core-229"), "a branch com a publicação foi para o remote");

  // depois do merge do PR e do pull, o mesmo --force passa
  git(centralDocs, "merge", "--ff-only", "docs/core-229");
  const code2 = await captureRun(() => docsPublish({ manifest: join(ws, "m.json"), slug: "229", force: true, "env-file": join(ws, ".claude/ENV.md") }));
  assert.equal(code2, 0);
  assert.equal(existsSync(join(sessao, "architecture.md")), false, "depois do merge a sessão é apagada");
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/decisions/architecture-229.md")), "e a cópia publicada permanece na pasta");
});

test("docsPublish --manifest --force: publica e já apaga o original ligado (zero reversão)", async () => {
  const { ws, envFile, centralDocs } = workspaceFixture();
  const original = join(ws, "docs/jarvis/product/prd-001-checkout.md");
  const prdContent = "---\nid: PRD-001\nname: Checkout\nversion: 1.0.0\nstatus: in_progress\n---\n# PRD\n";
  write(original, prdContent);
  write(join(ws, "consolidation/prd-001-checkout.md"), prdContent);
  write(
    join(ws, "consolidation/manifest.json"),
    JSON.stringify([
      { file: "prd-001-checkout.md", tipo: "prd", feature: "checkout", originalPath: original },
    ])
  );

  const code = await captureRun(() =>
    docsPublish({
      manifest: join(ws, "consolidation/manifest.json"),
      slug: "task-force",
      force: true,
      "env-file": envFile,
    })
  );

  assert.equal(code, 0);
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/decisions/prd-001-checkout.md")));
  assert.equal(existsSync(original), false, "--force já apaga o original, sem --archive");
});

// --- docs archive -----------------------------------------------------------

test("docsArchive: sem --manifest sai com 1", async () => {
  const { envFile } = workspaceFixture();
  const code = await captureRun(() => docsArchive({ "env-file": envFile }));
  assert.equal(code, 1);
});

test("docsArchive: manifesto inexistente sai com 1", async () => {
  const { envFile } = workspaceFixture();
  const code = await captureRun(() =>
    docsArchive({ manifest: "/tmp/nao-existe-jarvis.json", "env-file": envFile })
  );
  assert.equal(code, 1);
});

test("docsArchive: caminho feliz copia para archive/ e reescreve o manifesto com o hash", async () => {
  const { ws, envFile, centralDocs } = workspaceFixture();
  const original = join(ws, "docs/jarvis/product/prd-002-checkout.md");
  write(original, "---\nstatus: in_progress\n---\n# PRD\n");
  const manifestPath = join(ws, "consolidation/manifest.json");
  write(
    manifestPath,
    JSON.stringify([{ file: "prd-002-checkout.md", tipo: "prd", feature: "checkout", originalPath: original }])
  );

  const code = await captureRun(() => docsArchive({ manifest: manifestPath, "env-file": envFile }));

  assert.equal(code, 0);
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/archive/prd-002-checkout.md")));
  assert.ok(existsSync(original), "o original continua onde estava");
  const entries = JSON.parse(readFileSync(manifestPath, "utf-8"));
  assert.ok(entries[0].archiveDestPath);
  assert.equal(entries[0].archivedHash.length, 64);
});

// --- docs finalize ------------------------------------------------------------

test("docsFinalize: sem --manifest sai com 1", async () => {
  const { envFile } = workspaceFixture();
  const code = await captureRun(() => docsFinalize({ "env-file": envFile }));
  assert.equal(code, 1);
});

test("docsFinalize: entrada sem --archive antes sai com 1 e orienta o comando certo", async () => {
  const { ws, envFile } = workspaceFixture();
  const manifestPath = join(ws, "consolidation/manifest.json");
  write(manifestPath, JSON.stringify([{ file: "x.md", tipo: "prd", feature: "a", originalPath: "/tmp/x.md" }]));

  const code = await captureRun(() => docsFinalize({ manifest: manifestPath, "env-file": envFile }));
  assert.equal(code, 1);
});

test("docsFinalize: caminho feliz apaga o original já arquivado e reescreve related_*", async () => {
  const { ws, envFile, centralDocs } = workspaceFixture();
  const original = join(ws, "docs/jarvis/product/prd-003-checkout.md");
  write(original, "---\nstatus: in_progress\n---\n# PRD\n");
  write(
    join(ws, "docs/jarvis/product/frd-003-checkout.md"),
    "---\nrelated_prd: prd-003-checkout.md\n---\n# FRD\n"
  );
  const manifestPath = join(ws, "consolidation/manifest.json");
  write(
    manifestPath,
    JSON.stringify([{ file: "prd-003-checkout.md", tipo: "prd", feature: "checkout", originalPath: original }])
  );
  const archiveCode = await captureRun(() => docsArchive({ manifest: manifestPath, "env-file": envFile }));
  assert.equal(archiveCode, 0);

  const code = await captureRun(() => docsFinalize({ manifest: manifestPath, "env-file": envFile }));

  assert.equal(code, 0);
  assert.equal(existsSync(original), false);
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/archive/prd-003-checkout.md")));
  assert.match(
    readFileSync(join(ws, "docs/jarvis/product/frd-003-checkout.md"), "utf-8"),
    /related_prd:\s*CORE\/loja\/checkout\/decisions\/prd-003-checkout\.md/
  );
});

// --- docs migrate --------------------------------------------------------------

test("docsMigrate: sem SQUAD no ENV.md sai com 1", async () => {
  const ws = tmp();
  const centralDocs = join(ws, "central-docs");
  mkdirSync(centralDocs, { recursive: true });
  write(
    join(ws, ".claude/ENV.md"),
    `CENTRAL_DOCS_STORAGE=filesystem\nCENTRAL_DOCS_LOCATION=${centralDocs}\nWORKSPACE=loja\n`
  );
  const code = await captureRun(() => docsMigrate({ "env-file": join(ws, ".claude/ENV.md") }));
  assert.equal(code, 1);
});

test("docsMigrate: --squad com caminho (../) sai com 1 em vez de escrever fora do Central docs (#220 item 8)", async () => {
  const { envFile } = workspaceFixture();
  const code = await captureRun(() => docsMigrate({ squad: "../fora", "env-file": envFile }));
  assert.equal(code, 1);
});

test("docsMigrate: dry-run não altera nada; --apply move e sai com 0", async () => {
  const { envFile, centralDocs } = workspaceFixture();
  write(
    join(centralDocs, "CORE/product/loja/feature-checkout.md"),
    "---\nid: FEAT-001\nname: Checkout\nstatus: in_production\nproduct: loja\nupdated_at: 2026-10-15\nlast_delivery: delivery-2026-10-15-t-1.md\n---\n# Checkout\n"
  );
  write(join(centralDocs, "CORE/engineering/loja/delivery-2026-10-15-t-1.md"), "---\ntask_key: T-1\n---\n");

  const dryRunCode = await captureRun(() => docsMigrate({ "env-file": envFile }));
  assert.equal(dryRunCode, 0);
  assert.ok(existsSync(join(centralDocs, "CORE/product/loja/feature-checkout.md")), "dry-run não move nada");

  const applyCode = await captureRun(() => docsMigrate({ apply: true, "env-file": envFile }));
  assert.equal(applyCode, 0);
  assert.ok(existsSync(join(centralDocs, "CORE/loja/checkout/checkout.md")));
  assert.equal(existsSync(join(centralDocs, "CORE/product")), false);
});
