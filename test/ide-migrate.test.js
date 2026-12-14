// Testes da migração entre IDEs (ide-migrate.js, #279). Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import {
  applyIdeMigration,
  migrateEnvText,
  planIdeMigration,
} from "../bin/lib/core/ide-migrate.js";

const SECRET = "valor-que-nunca-pode-aparecer-123";

function write(path, content = "x") {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, content);
}

/** Framework mínimo: uma skill do framework e um workflow (que no Codex vira skill). */
function buildFramework(root) {
  write(join(root, "skills", "eng-backend", "SKILL.md"));
  write(join(root, "workflows", "engineering", "eng.start.md"));
}

/** Instalação do Claude com o que é do usuário e o que é do framework. */
function buildClaude(ws) {
  const c = join(ws, ".claude");
  write(join(c, "ENV.md"), `WORKSPACE=ws\nIDE=claude\nFLOWS_FOLDER=commands\nTOKEN_X=${SECRET}\n`);
  write(join(c, "taxonomy.md"), "minha taxonomia");
  write(join(c, "members.md"), "membros");
  write(join(c, "overlays", "acme", "rules", "acme-rules.md"), "regra da empresa");
  write(join(c, "skills", "eng-backend", "SKILL.md"), "do framework");
  write(join(c, "skills", "minha-skill", "SKILL.md"), "minha");
  write(join(c, "skills", "minha-skill", "references", "x.md"), "ref");
  write(join(c, "skills", "eng-start", "SKILL.md"), "gerada de workflow");
  write(join(c, "skills", "Invalida", "SKILL.md"), "nome fora do padrão");
  mkdirSync(join(c, "skills", "sem-skill-md"), { recursive: true });
  write(join(c, "commands", "eng.start.md"));
  write(join(c, "agents", "eng.agent.md"));
  write(join(c, "jarvis-lock.json"), "{}");
  write(join(c, "AGENTS.md"));
  write(join(c, "settings.local.json"), `{"env":{"K":"${SECRET}"}}`);
  mkdirSync(join(c, "worktrees", "wt"), { recursive: true });
  write(
    join(ws, ".mcp.json"),
    JSON.stringify({
      mcpServers: {
        context7: { command: "npx" },
        playwright: { command: "npx" },
        github: { command: "gh-mcp", env: { GITHUB_TOKEN: SECRET } },
      },
    })
  );
}

function withWorkspace(fn) {
  const root = mkdtempSync(join(tmpdir(), "jarvis-migrate-"));
  const framework = join(root, "framework");
  const ws = join(root, "ws");
  try {
    buildFramework(framework);
    buildClaude(ws);
    return fn(ws, framework);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

/** Hash por arquivo de uma árvore (links pelo texto do link). */
function treeHashes(dir) {
  const out = {};
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      const st = lstatSync(full);
      const key = relative(dir, full).split(sep).join("/");
      if (st.isSymbolicLink()) out[key] = `link:${readlinkSync(full)}`;
      else if (st.isDirectory()) walk(full);
      else out[key] = createHash("sha256").update(readFileSync(full)).digest("hex");
    }
  };
  walk(dir);
  return out;
}

// ── plano ─────────────────────────────────────────────────────────────────

test("planIdeMigration separa o que copiar, o que não tem equivalente e o MCP à mão", () => {
  withWorkspace((ws, framework) => {
    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "claude",
      to: "codex",
      frameworkRoot: framework,
    });

    assert.deepEqual(plan.copy.map((c) => c.name).sort(), [
      "members.md",
      "overlays",
      "skills/minha-skill",
      "taxonomy.md",
    ]);
    assert.deepEqual(plan.notMigrated, ["settings.local.json", "worktrees"]);
    assert.deepEqual(plan.mcpManual, [{ file: ".mcp.json", servers: ["github"] }]);
    assert.deepEqual(plan.mcpUnreadable, []);
    assert.equal(plan.env.dest, join(ws, ".codex", "ENV.md"));
    assert.doesNotMatch(JSON.stringify(plan), new RegExp(SECRET));
  });
});

test("planIdeMigration avisa o arquivo de MCP que não pôde ser lido, sem o conteúdo", () => {
  withWorkspace((ws, framework) => {
    writeFileSync(join(ws, ".mcp.json"), `{ quebrado ${SECRET}`);
    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "claude",
      to: "codex",
      frameworkRoot: framework,
    });
    assert.deepEqual(plan.mcpUnreadable, [".mcp.json"]);
    assert.deepEqual(plan.mcpManual, []);
    assert.doesNotMatch(JSON.stringify(plan), new RegExp(SECRET));
  });
});

test("planIdeMigration lê o config.toml do Codex quando a origem é o Codex", () => {
  const root = mkdtempSync(join(tmpdir(), "jarvis-migrate-"));
  try {
    const ws = join(root, "ws");
    write(join(ws, ".codex", "ENV.md"), "IDE=codex\n");
    write(
      join(ws, ".codex", "config.toml"),
      `[mcp_servers.context7]\ncommand = "npx"\n\n[mcp_servers.sentry]\ncommand = "s"\nenv = { K = "${SECRET}" }\n`
    );
    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "codex",
      to: "claude",
      frameworkRoot: root,
    });
    assert.deepEqual(plan.mcpManual, [{ file: ".codex/config.toml", servers: ["sentry"] }]);
    assert.ok(plan.notMigrated.includes("config.toml"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("planIdeMigration recusa IDE desconhecida, origem igual ao destino e origem sem ENV.md", () => {
  withWorkspace((ws, framework) => {
    const p = (from, to) => () =>
      planIdeMigration({ workspaceDir: ws, from, to, frameworkRoot: framework });
    assert.throws(p("claude", "vscode"), /IDE não suportada/);
    assert.throws(p("claude", "claude"), /mesma pasta/);
    assert.throws(p("cursor", "codex"), /\.cursor\/ENV\.md não existe/);
  });
});

// ── ENV.md ────────────────────────────────────────────────────────────────

test("migrateEnvText troca só IDE e FLOWS_FOLDER e mantém o resto byte a byte", () => {
  const text = `# c\nWORKSPACE=ws\nIDE=claude\nFLOWS_FOLDER=commands\nX=${SECRET}\n`;
  assert.equal(
    migrateEnvText(text, "codex"),
    `# c\nWORKSPACE=ws\nIDE=codex\nFLOWS_FOLDER=workflows\nX=${SECRET}\n`
  );
  assert.equal(
    migrateEnvText("IDE=codex\r\nFLOWS_FOLDER=workflows\r\n", "claude"),
    "IDE=claude\r\nFLOWS_FOLDER=commands\r\n"
  );
});

test("migrateEnvText acrescenta IDE quando falta e não inventa FLOWS_FOLDER", () => {
  assert.equal(migrateEnvText("A=1", "codex"), "A=1\nIDE=codex\n");
  assert.equal(migrateEnvText("A=1\r\n", "codex"), "A=1\r\nIDE=codex\r\n");
  assert.equal(migrateEnvText("", "codex"), "IDE=codex\n");
  assert.doesNotMatch(migrateEnvText("A=1\n", "codex"), /FLOWS_FOLDER/);
});

// ── aplicar ───────────────────────────────────────────────────────────────

test("applyIdeMigration copia o que é do usuário e deixa a origem intacta", () => {
  withWorkspace((ws, framework) => {
    const before = treeHashes(join(ws, ".claude"));
    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "claude",
      to: "codex",
      frameworkRoot: framework,
    });

    const report = applyIdeMigration(plan);

    assert.deepEqual(report.errors, []);
    assert.deepEqual(report.skipped, []);
    assert.deepEqual(treeHashes(join(ws, ".claude")), before);
    const codex = join(ws, ".codex");
    assert.equal(readFileSync(join(codex, "taxonomy.md"), "utf-8"), "minha taxonomia");
    assert.ok(existsSync(join(codex, "members.md")));
    assert.ok(existsSync(join(codex, "overlays", "acme", "rules", "acme-rules.md")));
    assert.ok(existsSync(join(codex, "skills", "minha-skill", "references", "x.md")));
    assert.ok(!existsSync(join(codex, "skills", "eng-backend")));
    assert.ok(!existsSync(join(codex, "skills", "eng-start")));
    assert.ok(!existsSync(join(codex, "skills", "Invalida")));
    assert.ok(!existsSync(join(codex, "settings.local.json")));
    const env = readFileSync(join(codex, "ENV.md"), "utf-8");
    assert.match(env, /^IDE=codex$/m);
    assert.match(env, /^FLOWS_FOLDER=workflows$/m);
    assert.ok(report.copied.includes(".codex/ENV.md"));
    assert.ok(report.copied.includes(".codex/skills/minha-skill/SKILL.md"));
    assert.doesNotMatch(JSON.stringify(report), new RegExp(SECRET));
  });
});

test("applyIdeMigration nunca sobrescreve o destino: o que existe vai para skipped", () => {
  withWorkspace((ws, framework) => {
    write(join(ws, ".codex", "ENV.md"), "IDE=codex\nMEU=1\n");
    write(join(ws, ".codex", "taxonomy.md"), "taxonomia do codex");
    write(join(ws, ".codex", "skills", "minha-skill", "SKILL.md"), "versão do codex");
    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "claude",
      to: "codex",
      frameworkRoot: framework,
    });

    const report = applyIdeMigration(plan);

    assert.deepEqual(report.errors, []);
    assert.deepEqual(report.skipped.sort(), [
      ".codex/ENV.md",
      ".codex/skills/minha-skill/SKILL.md",
      ".codex/taxonomy.md",
    ]);
    assert.equal(readFileSync(join(ws, ".codex", "ENV.md"), "utf-8"), "IDE=codex\nMEU=1\n");
    assert.equal(readFileSync(join(ws, ".codex", "taxonomy.md"), "utf-8"), "taxonomia do codex");
    // o que não existia na mesma pasta entra
    assert.ok(existsSync(join(ws, ".codex", "skills", "minha-skill", "references", "x.md")));
  });
});

test("applyIdeMigration mantém como link o overlay ligado por link", () => {
  withWorkspace((ws, framework) => {
    const external = join(ws, "..", "overlay-externo");
    write(join(external, "rules", "r.md"), "r");
    symlinkSync(external, join(ws, ".claude", "overlays", "externo"));
    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "claude",
      to: "codex",
      frameworkRoot: framework,
    });

    const report = applyIdeMigration(plan);

    assert.deepEqual(report.errors, []);
    const link = join(ws, ".codex", "overlays", "externo");
    assert.ok(lstatSync(link).isSymbolicLink());
    assert.equal(readlinkSync(link), external);
    assert.ok(existsSync(join(link, "rules", "r.md")));
  });
});

test("applyIdeMigration recusa destino fora da pasta da IDE nova ou dentro da origem", () => {
  withWorkspace((ws, framework) => {
    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "claude",
      to: "codex",
      frameworkRoot: framework,
    });
    const before = treeHashes(join(ws, ".claude"));
    plan.copy = [
      { name: "x", src: join(ws, ".claude", "members.md"), dest: join(ws, ".claude", "copia.md") },
      { name: "y", src: join(ws, ".claude", "members.md"), dest: join(ws, "fora.md") },
    ];

    const report = applyIdeMigration(plan);

    assert.equal(report.errors.length, 2);
    assert.ok(report.errors.every((e) => /destino fora da pasta da IDE nova/.test(e)));
    assert.deepEqual(treeHashes(join(ws, ".claude")), before);
    assert.ok(!existsSync(join(ws, "fora.md")));
  });
});
