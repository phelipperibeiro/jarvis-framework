// Testes da migração entre IDEs (ide-migrate.js, #279). Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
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
import { stripVTControlCharacters } from "node:util";
import { join, relative, sep } from "node:path";
import {
  applyIdeMigration,
  migrateEnvText,
  planIdeMigration,
} from "../bin/lib/core/ide-migrate.js";
import { GENERATED_TOML_HEADER, GENERATED_YAML_HEADER } from "../bin/lib/core/codex-assets.js";
import { logMigrationSummary } from "../bin/commands/init.js";
import { IDES } from "../bin/lib/config/ide-config.js";
import { setTestMode } from "../bin/lib/utils/logger.js";

const SECRET = "valor-que-nunca-pode-aparecer-123";

function write(path, content = "x") {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, content);
}

/** Framework mínimo: uma skill, um workflow (que no Codex vira skill), um agent e uma rule. */
function buildFramework(root) {
  write(join(root, "skills", "eng-backend", "SKILL.md"));
  write(join(root, "workflows", "engineering", "eng.start.md"));
  write(join(root, "agents", "eng.agent.md"));
  write(join(root, "rules", "engineering", "eng-rules.md"));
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
  write(join(c, "agents", "engineering", "meu-agent.md"), "meu agent");
  write(join(c, "commands", "meu-fluxo.md"), "meu workflow");
  write(join(c, "rules", "engineering", "eng-rules.md"));
  write(join(c, "rules", "minha-regra.md"), "minha regra");
  write(join(c, "rules", "acme-rules.md"), "cópia do overlay feita pelo sync");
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
    // .md próprios: avisados, não copiados; os do framework e a cópia do overlay ficam de fora
    assert.deepEqual(plan.userFiles, [
      "agents/engineering/meu-agent.md",
      "commands/meu-fluxo.md",
      "rules/minha-regra.md",
    ]);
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

test("planIdeMigration acha os .md próprios em rules-on-demand e numa origem com outra pasta de workflows", () => {
  withWorkspace((ws, framework) => {
    write(join(framework, "rules-on-demand", "engineering", "eng.work-rules.md"));
    const w = join(ws, ".windsurf");
    write(join(w, "ENV.md"), "IDE=windsurf\n");
    write(join(w, "workflows", "eng.start.md"));
    write(join(w, "workflows", "meu-fluxo.md"));
    write(join(w, "rules-on-demand", "engineering", "eng.work-rules.md"));
    write(join(w, "rules-on-demand", "minha-sob-demanda.md"));
    write(join(w, "rules", "engineering", "minha-sub.md"));

    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "windsurf",
      to: "codex",
      frameworkRoot: framework,
    });

    assert.deepEqual(plan.userFiles, [
      "rules-on-demand/minha-sob-demanda.md",
      "rules/engineering/minha-sub.md",
      "workflows/meu-fluxo.md",
    ]);
  });
});

test("planIdeMigration no Kiro: steering/ com workflows, cópias de rule e skills não vira arquivo próprio", () => {
  withWorkspace((ws, framework) => {
    const k = join(ws, ".kiro");
    write(join(k, "ENV.md"), "IDE=kiro\n");
    write(join(k, "steering", "eng.start.md"));
    write(join(k, "steering", "eng-rules.md"));
    write(join(k, "steering", "skills", "skill-eng-backend.md"));
    write(join(k, "steering", "meu-steering.md"));

    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "kiro",
      to: "codex",
      frameworkRoot: framework,
    });

    assert.deepEqual(plan.userFiles, ["steering/meu-steering.md"]);
  });
});

test("planIdeMigration no Kiro: a rule própria e a de um overlay não aparecem de novo pela cópia em steering/", () => {
  withWorkspace((ws, framework) => {
    const k = join(ws, ".kiro");
    write(join(k, "ENV.md"), "IDE=kiro\n");
    write(join(k, "rules", "minha.md"));
    write(join(k, "steering", "minha.md"));
    write(join(k, "overlays", "acme", "rules", "acme.md"));
    write(join(k, "steering", "acme.md"));
    write(join(k, "steering", "eng-rules.md")); // cópia de uma rule do framework
    write(join(k, "steering", "meu-fluxo.md")); // workflow do usuário: continua no aviso

    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "kiro",
      to: "codex",
      frameworkRoot: framework,
    });

    assert.deepEqual(plan.userFiles, ["rules/minha.md", "steering/meu-fluxo.md"]);
  });
});

test("planIdeMigration avisa os arquivos próprios em qualquer formato e deixa de fora os .toml gerados", () => {
  withWorkspace((ws, framework) => {
    const x = join(ws, ".codex");
    write(join(x, "ENV.md"), "IDE=codex\n");
    write(join(x, "agents", "eng.agent.md"));
    write(join(x, "agents", "eng-agent.toml"), `${GENERATED_TOML_HEADER}agents/eng.agent.md; x\n`);
    write(join(x, "agents", "meu.toml"), 'name = "meu"\n');
    write(join(x, "rules", "default.rules"), 'prefix_rule(pattern = ["ls"])\n');
    write(join(x, "rules", ".DS_Store"), "lixo do sistema");
    const c = join(ws, ".cursor");
    write(join(c, "ENV.md"), "IDE=cursor\n");
    write(join(c, "rules", "minha.mdc"), "---\nalwaysApply: true\n---\n");

    const plan = (from) =>
      planIdeMigration({ workspaceDir: ws, from, to: "claude", frameworkRoot: framework });

    assert.deepEqual(plan("codex").userFiles, ["agents/meu.toml", "rules/default.rules"]);
    assert.deepEqual(plan("cursor").userFiles, ["rules/minha.mdc"]);
  });
});

test("planIdeMigration com origem Codex não copia a skill gerada de um workflow do usuário", () => {
  withWorkspace((ws, framework) => {
    const x = join(ws, ".codex");
    write(join(x, "ENV.md"), "IDE=codex\n");
    write(join(x, "workflows", "meu-fluxo.md"), "meu workflow");
    write(
      join(x, "skills", "meu-fluxo", "SKILL.md"),
      "---\nname: meu-fluxo\ndescription: x\nmetadata:\n  area: global\n  source: jarvis-workflow\n---\n"
    );
    write(join(x, "skills", "minha-skill", "SKILL.md"), "---\nname: minha-skill\n---\n");

    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "codex",
      to: "claude",
      frameworkRoot: framework,
    });

    assert.deepEqual(
      plan.copy.filter((c) => c.name.startsWith("skills/")).map((c) => c.name),
      ["skills/minha-skill"]
    );
    assert.deepEqual(plan.userFiles, ["workflows/meu-fluxo.md"]);
  });
});

test("applyIdeMigration com origem Codex não leva o agents/openai.yaml gerado; o do usuário vai", () => {
  withWorkspace((ws, framework) => {
    const x = join(ws, ".codex");
    write(join(x, "ENV.md"), "IDE=codex\n");
    write(join(x, "skills", "minha-skill", "SKILL.md"), "---\nname: minha-skill\n---\n");
    write(
      join(x, "skills", "minha-skill", "agents", "openai.yaml"),
      `${GENERATED_YAML_HEADER}; o próximo sync sobrescreve.\ninterface: {}\n`
    );
    write(join(x, "skills", "outra", "SKILL.md"), "---\nname: outra\n---\n");
    write(join(x, "skills", "outra", "agents", "openai.yaml"), "interface: {}\n");

    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "codex",
      to: "claude",
      frameworkRoot: framework,
    });
    const report = applyIdeMigration(plan);

    const c = join(ws, ".claude", "skills");
    assert.ok(existsSync(join(c, "minha-skill", "SKILL.md")));
    assert.ok(!existsSync(join(c, "minha-skill", "agents")), "sem pasta agents/ vazia");
    assert.ok(existsSync(join(c, "outra", "agents", "openai.yaml")));
    assert.deepEqual(report.errors, []);
  });
});

test("planIdeMigration com origem Codex lista o que o usuário criou na cópia .agents/skills", () => {
  withWorkspace((ws, framework) => {
    const x = join(ws, ".codex");
    write(join(x, "ENV.md"), "IDE=codex\n");
    write(join(x, "skills", "eng-start", "SKILL.md"), "---\nname: eng-start\n---\n");
    // cópia sem link: o marcador diz que só eng-start veio de .codex/skills
    const copy = join(ws, ".agents", "skills");
    write(
      join(copy, ".jarvis-copy"),
      "# Cópia de .codex/skills feita pelo jarvis init (sem link)\neng-start\n"
    );
    write(join(copy, "eng-start", "SKILL.md"), "cópia");
    write(join(copy, "minha-codex", "SKILL.md"), "do usuário");

    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "codex",
      to: "claude",
      frameworkRoot: framework,
    });

    assert.deepEqual(plan.userFiles, [".agents/skills/minha-codex"]);
    // com o link (ou sem a cópia), não há o que listar
    rmSync(copy, { recursive: true });
    symlinkSync(join("..", ".codex", "skills"), copy, "junction");
    assert.deepEqual(
      planIdeMigration({ workspaceDir: ws, from: "codex", to: "claude", frameworkRoot: framework })
        .userFiles,
      []
    );
  });
});

test("applyIdeMigration não deixa pastas vazias de um overlay que só tinha o openai.yaml gerado", () => {
  withWorkspace((ws, framework) => {
    const x = join(ws, ".codex");
    write(join(x, "ENV.md"), "IDE=codex\n");
    write(join(x, "overlays", "acme", "rules", "r.md"), "regra");
    write(
      join(x, "overlays", "acme", "skills", "so-yaml", "agents", "openai.yaml"),
      `${GENERATED_YAML_HEADER}; o próximo sync sobrescreve.\n`
    );

    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "codex",
      to: "claude",
      frameworkRoot: framework,
    });
    const report = applyIdeMigration(plan);

    const acme = join(ws, ".claude", "overlays", "acme");
    assert.ok(existsSync(join(acme, "rules", "r.md")));
    assert.ok(!existsSync(join(acme, "skills")), "skills/so-yaml/agents/ não ficam vazias");
    assert.deepEqual(report.errors, []);
  });
});

test("applyIdeMigration: pasta que já existia no destino fica, e pasta vazia da origem é copiada", () => {
  withWorkspace((ws, framework) => {
    const x = join(ws, ".codex");
    write(join(x, "ENV.md"), "IDE=codex\n");
    write(join(x, "skills", "minha-skill", "SKILL.md"), "---\nname: minha-skill\n---\n");
    write(
      join(x, "skills", "minha-skill", "agents", "openai.yaml"),
      `${GENERATED_YAML_HEADER}; o próximo sync sobrescreve.\n`
    );
    mkdirSync(join(x, "skills", "minha-skill", "vazia"));
    // a pasta agents/ já existia (vazia) no destino: não é do Jarvis, não sai
    mkdirSync(join(ws, ".claude", "skills", "minha-skill", "agents"), { recursive: true });

    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "codex",
      to: "claude",
      frameworkRoot: framework,
    });
    const report = applyIdeMigration(plan);

    const dest = join(ws, ".claude", "skills", "minha-skill");
    assert.ok(existsSync(join(dest, "agents")));
    assert.deepEqual(readdirSync(join(dest, "vazia")), []);
    assert.deepEqual(report.errors, []);
  });
});

test(
  "applyIdeMigration copia o openai.yaml que não dá para ler (trata como do usuário)",
  { skip: process.getuid?.() === 0 && "root lê qualquer arquivo" },
  () => {
    withWorkspace((ws, framework) => {
      const x = join(ws, ".codex");
      write(join(x, "ENV.md"), "IDE=codex\n");
      write(join(x, "skills", "minha-skill", "SKILL.md"), "---\nname: minha-skill\n---\n");
      const yaml = join(x, "skills", "minha-skill", "agents", "openai.yaml");
      write(yaml, `${GENERATED_YAML_HEADER}; o próximo sync sobrescreve.\n`);
      chmodSync(yaml, 0o000);
      try {
        const plan = planIdeMigration({
          workspaceDir: ws,
          from: "codex",
          to: "claude",
          frameworkRoot: framework,
        });
        const report = applyIdeMigration(plan);
        // sem conseguir ler a marca, não dá para provar que é gerado: trata como do usuário e
        // tenta copiar; a falha de leitura vai para o relatório, sem derrubar a migração
        assert.deepEqual(report.errors, [".claude/skills/minha-skill: EACCES"]);
        assert.ok(existsSync(join(ws, ".claude", "ENV.md")));
      } finally {
        chmodSync(yaml, 0o644);
      }
    });
  }
);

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

test("planIdeMigration: mcpServers ausente não lista nada; nulo ou array é ilegível; BOM é aceito; MCP global não é lido", () => {
  withWorkspace((ws, framework) => {
    const plan = (from = "claude") =>
      planIdeMigration({ workspaceDir: ws, from, to: "codex", frameworkRoot: framework });
    const mcp = join(ws, ".mcp.json");

    write(mcp, JSON.stringify({ outra: {} }));
    assert.deepEqual([plan().mcpManual, plan().mcpUnreadable], [[], []]);

    for (const servers of [null, ["github"], "x"]) {
      write(mcp, JSON.stringify({ mcpServers: servers }));
      assert.deepEqual([plan().mcpManual, plan().mcpUnreadable], [[], [".mcp.json"]]);
    }

    write(mcp, `\uFEFF${JSON.stringify({ mcpServers: { github: { env: { T: SECRET } } } })}`);
    assert.deepEqual(plan().mcpManual, [{ file: ".mcp.json", servers: ["github"] }]);

    // Windsurf só tem MCP global (~/): a migração não lê a pasta do usuário
    write(join(ws, ".windsurf", "ENV.md"), "IDE=windsurf\n");
    assert.deepEqual([plan("windsurf").mcpManual, plan("windsurf").mcpUnreadable], [[], []]);
  });
});

test("applyIdeMigration com colisão de tipo e link já existente no destino: pula, sem erro e sem sobrescrever", () => {
  withWorkspace((ws, framework) => {
    const c = join(ws, ".claude");
    const x = join(ws, ".codex");
    // pasta na origem, arquivo no destino
    write(join(x, "skills", "minha-skill"), "arquivo do codex");
    // arquivo na origem, pasta no destino
    mkdirSync(join(x, "members.md"), { recursive: true });
    // link na origem com o destino já existente
    symlinkSync(join(ws, "..", "externo"), join(c, "overlays", "link"));
    write(join(x, "overlays", "link"), "arquivo do codex");
    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "claude",
      to: "codex",
      frameworkRoot: framework,
    });

    const report = applyIdeMigration(plan);

    assert.deepEqual(report.errors, []);
    for (const path of [".codex/skills/minha-skill", ".codex/members.md", ".codex/overlays/link"]) {
      assert.ok(report.skipped.includes(path), path);
    }
    assert.equal(readFileSync(join(x, "skills", "minha-skill"), "utf-8"), "arquivo do codex");
    assert.ok(lstatSync(join(x, "members.md")).isDirectory());
    assert.equal(readFileSync(join(x, "overlays", "link"), "utf-8"), "arquivo do codex");
  });
});

test("applyIdeMigration mantém válido o overlay ligado por link relativo", () => {
  withWorkspace((ws, framework) => {
    write(join(ws, "overlays-da-empresa", "acme2", "rules", "r.md"), "r");
    const rel = join("..", "..", "overlays-da-empresa", "acme2");
    symlinkSync(rel, join(ws, ".claude", "overlays", "acme2"));
    const plan = planIdeMigration({
      workspaceDir: ws,
      from: "claude",
      to: "codex",
      frameworkRoot: framework,
    });

    applyIdeMigration(plan);

    const link = join(ws, ".codex", "overlays", "acme2");
    assert.equal(readlinkSync(link), rel);
    assert.equal(readFileSync(join(link, "rules", "r.md"), "utf-8"), "r");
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

// ── resumo da migração ──────────────────────────────────────────────────

/** O que `fn` imprime pelo logger (sem cor), com o modo de teste desligado só durante a chamada. */
function captureLog(fn) {
  const lines = [];
  const { log, error } = console;
  console.log = (...a) => lines.push(a.join(" "));
  console.error = (...a) => lines.push(a.join(" "));
  setTestMode(false);
  try {
    fn();
  } finally {
    setTestMode(true);
    console.log = log;
    console.error = error;
  }
  // eslint-disable-next-line no-control-regex
  return lines.join("\n").replace(/\x1b\[[0-9;]*m/g, "");
}

const PLAN_BASE = {
  from: "claude",
  to: "codex",
  notMigrated: [],
  userFiles: [],
  mcpManual: [],
  mcpUnreadable: [],
};

test("logMigrationSummary mostra copiado com '… e mais N', pulado, erro, sem equivalente, arquivos próprios e MCP", () => {
  const copied = Array.from({ length: 17 }, (_, i) => `.codex/item-${i}`);
  const out = captureLog(() =>
    logMigrationSummary(
      {
        ...PLAN_BASE,
        notMigrated: ["settings.local.json", "worktrees"],
        userFiles: ["agents/meu.toml"],
        mcpManual: [{ file: ".mcp.json", servers: ["github"] }],
        mcpUnreadable: [".cursor/mcp.json"],
      },
      { copied, skipped: [".codex/taxonomy.md"], errors: [".codex/members.md: EACCES"] }
    )
  );

  assert.match(out, /Copiado \(17\):/);
  assert.match(out, /item-14/);
  assert.doesNotMatch(out, /item-15/);
  assert.match(out, /… e mais 2/);
  assert.match(out, /Pulado, já existia no destino \(1\):\n\s+\.codex\/taxonomy\.md/);
  assert.match(out, /✗ \.codex\/members\.md: EACCES/);
  assert.match(out, /Sem equivalente, ficou só em \.claude\/: settings\.local\.json, worktrees/);
  assert.match(out, /Seus, fora do framework e não copiados .*\(1\):\n\s+agents\/meu\.toml/);
  assert.match(out, /MCP para copiar à mão de \.mcp\.json para \.codex\/config\.toml: github/);
  assert.match(out, /\.cursor\/mcp\.json não pôde ser lido/);
  assert.match(out, /rode \$jarvis-init upgrade/);
});

test("logMigrationSummary sem pulados, erros nem MCP só mostra o copiado e os avisos; fora do Codex é /jarvis-init", () => {
  const out = captureLog(() =>
    logMigrationSummary(
      { ...PLAN_BASE, from: "codex", to: "cursor" },
      { copied: [".cursor/ENV.md"], skipped: [], errors: [] }
    )
  );

  assert.match(out, /MIGRAÇÃO \.codex\/ → \.cursor\//);
  assert.match(out, /Copiado \(1\):\n\s+\.cursor\/ENV\.md/);
  for (const absent of [
    /Pulado/,
    /✗/,
    /Sem equivalente/,
    /Seus, fora/,
    /MCP para copiar/,
    /e mais/,
  ]) {
    assert.doesNotMatch(out, absent);
  }
  assert.match(out, /dois ENV\.md \(\.codex\/ e \.cursor\/\)/);
  assert.match(out, /use --ide cursor/);
  assert.match(out, /rode \/jarvis-init upgrade/);
});

// ── jarvis init --ide codex --from claude (CLI real, pasta temporária) ────

const CLI = join(import.meta.dirname, "..", "bin", "jarvis.js");

function runInit(cwd, ...args) {
  return spawnSync(process.execPath, [CLI, "init", ...args], {
    cwd,
    input: "",
    encoding: "utf-8",
    stdio: "pipe",
    env: { ...process.env, JARVIS_SKIP_CLI_CHECK: "1", NO_COLOR: "1" },
  });
}

/** Workspace com uma instalação do Claude (só o que a migração precisa) e um repositório. */
function withClaudeWorkspace(fn) {
  const ws = mkdtempSync(join(tmpdir(), "jarvis-init-from-"));
  try {
    write(join(ws, "app", ".git", "HEAD"), "");
    write(
      join(ws, ".claude", "ENV.md"),
      `WORKSPACE=ws\nIDE=claude\nFLOWS_FOLDER=commands\nRTK_ENABLED=false\nSEGREDO=${SECRET}\n`
    );
    write(join(ws, ".claude", "taxonomy.md"), "minha taxonomia");
    write(join(ws, ".claude", "overlays", "acme", "rules", "acme-rules.md"), "regra");
    write(
      join(ws, ".claude", "skills", "minha-skill", "SKILL.md"),
      "---\nname: minha-skill\n---\n"
    );
    write(join(ws, ".claude", "settings.local.json"), `{"k":"${SECRET}"}`);
    write(join(ws, ".claude", "agents", "meu-agent.md"), "meu agent");
    write(
      join(ws, ".mcp.json"),
      JSON.stringify({ mcpServers: { github: { command: "x", env: { T: SECRET } } } })
    );
    return fn(ws);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
}

test("init --ide codex --from claude: instala o Codex com o que é do usuário e não muda a origem", () => {
  withClaudeWorkspace((ws) => {
    const before = treeHashes(join(ws, ".claude"));

    const r = runInit(ws, "--ide", "codex", "--from", "claude");

    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(treeHashes(join(ws, ".claude")), before);
    const codex = join(ws, ".codex");
    const env = readFileSync(join(codex, "ENV.md"), "utf-8");
    assert.match(env, /^IDE=codex$/m);
    assert.match(env, /^FLOWS_FOLDER=workflows$/m);
    assert.match(env, /^RTK_ENABLED=false$/m, "valores da origem ficam (keepEnvValues)");
    assert.match(env, new RegExp(`^SEGREDO=${SECRET}$`, "m"));
    assert.equal(readFileSync(join(codex, "taxonomy.md"), "utf-8"), "minha taxonomia");
    assert.ok(existsSync(join(codex, "overlays", "acme", "rules", "acme-rules.md")));
    assert.ok(existsSync(join(codex, "skills", "minha-skill", "SKILL.md")));
    assert.ok(existsSync(join(codex, "skills", "eng-start", "SKILL.md")), "skills dos workflows");
    assert.ok(lstatSync(join(ws, ".agents", "skills")).isSymbolicLink());
    // as rules seguem o ENV.md migrado (RTK_ENABLED=false): a do RTK não chega ao destino
    assert.ok(existsSync(join(codex, "rules", "engineering", "eng-rules.md")));
    assert.ok(!existsSync(join(codex, "rules", "rtk-rules.md")), "filterRulesByEnv na migração");
    // sem ARTIFACT_STYLE, o padrão (ai-generated) tira esta rule só pelo filtro, com ou sem rtk
    assert.ok(!existsSync(join(codex, "rules", "artifact-style-rules.md")), "filterRulesByEnv");
    // resumo: listas, MCP à mão e os avisos; nenhum valor aparece
    const out = r.stdout + r.stderr;
    assert.match(out, /MIGRAÇÃO \.claude\/ → \.codex\//);
    assert.match(out, /Sem equivalente, ficou só em \.claude\/: settings\.local\.json/);
    assert.match(out, /Seus, fora do framework e não copiados .*\(1\):/);
    assert.match(out, /^\S*\s+agents\/meu-agent\.md/m);
    assert.ok(!existsSync(join(codex, "agents", "meu-agent.md")), "o agent próprio não é copiado");
    assert.match(out, /MCP para copiar à mão de \.mcp\.json para \.codex\/config\.toml: github/);
    assert.match(out, /dois ENV\.md/);
    assert.match(out, /use --ide codex/);
    assert.match(out, /\$jarvis-init upgrade/);
    assert.doesNotMatch(out, new RegExp(SECRET));
  });
});

test("init --from claude sem --ide: o menu escolhe o Codex e a migração segue", () => {
  withClaudeWorkspace((ws) => {
    const codexOption = IDES.findIndex((i) => i.value === "codex") + 1;
    const r = spawnSync(process.execPath, [CLI, "init", "--from", "claude"], {
      cwd: ws,
      input: `${codexOption}\n`,
      encoding: "utf-8",
      stdio: "pipe",
      env: { ...process.env, JARVIS_SKIP_CLI_CHECK: "1", NO_COLOR: "1" },
    });

    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /MIGRAÇÃO \.claude\/ → \.codex\//);
    assert.match(readFileSync(join(ws, ".codex", "ENV.md"), "utf-8"), /^IDE=codex$/m);
  });
});

test("init --from em modo projeto (raiz com .git): .codex/ e .agents/skills ficam fora do git status", () => {
  withClaudeWorkspace((ws) => {
    rmSync(join(ws, "app"), { recursive: true, force: true });
    const git = (...args) => spawnSync("git", args, { cwd: ws, encoding: "utf-8" });
    assert.equal(git("init", "-q").status, 0);

    const r = runInit(ws, "--ide", "codex", "--from", "claude");

    assert.equal(r.status, 0, r.stdout + r.stderr);
    const status = git("status", "--porcelain", "--untracked-files=all").stdout;
    assert.doesNotMatch(status, /\.codex\//, status);
    assert.doesNotMatch(status, /\.agents\//, status);
    assert.match(readFileSync(join(ws, ".gitignore"), "utf-8"), /^\.agents\/skills$/m);
  });
});

test("init --from: recusa --upgrade, a mesma IDE, origem sem ENV.md e destino já instalado, sem escrever nada", () => {
  withClaudeWorkspace((ws) => {
    const cases = [
      [["--ide", "codex", "--from", "claude", "--upgrade"], /rode sem --upgrade/],
      [["--ide", "codex", "--from", "claude", "--force"], /rode sem --force/],
      [["--ide", "claude", "--from", "claude"], /mesma pasta/],
      [["--ide", "codex", "--from", "cursor"], /\.cursor\/ENV\.md não existe/],
      [["--ide", "codex", "--from", "vscode"], /IDE não suportada/],
    ];
    for (const [args, message] of cases) {
      const r = runInit(ws, ...args);
      assert.equal(r.status, 1, args.join(" "));
      assert.match(r.stdout + r.stderr, message);
      assert.ok(!existsSync(join(ws, ".codex")), args.join(" "));
    }

    write(join(ws, ".codex", "ENV.md"), "IDE=codex\n");
    const r = runInit(ws, "--ide", "codex", "--from", "claude");
    assert.equal(r.status, 1);
    assert.match(r.stdout + r.stderr, /\.codex\/ENV\.md já existe/);
    assert.equal(readFileSync(join(ws, ".codex", "ENV.md"), "utf-8"), "IDE=codex\n");
    assert.deepEqual(readdirSync(join(ws, ".codex")), ["ENV.md"]);
  });
});

test("init --from com .codex/ só com o config.toml do Codex: migra, mantém o config.toml e sincroniza as rules", () => {
  withClaudeWorkspace((ws) => {
    const config = '[model_providers.meu]\nname = "meu"\n';
    write(join(ws, ".codex", "config.toml"), config);

    const r = runInit(ws, "--ide", "codex", "--from", "claude");

    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout, /Reinstalar/);
    const after = readFileSync(join(ws, ".codex", "config.toml"), "utf-8");
    assert.ok(after.startsWith(config), "o config.toml do usuário fica (o Jarvis só acrescenta)");
    assert.match(r.stdout, /Rules sincronizadas/);
    assert.ok(existsSync(join(ws, ".codex", "rules", "engineering", "eng-rules.md")));
  });
});

test("init --ide gemini com o link do Codex em .agents/skills: para sem escrever e não muda o .codex/", () => {
  withClaudeWorkspace((ws) => {
    assert.equal(runInit(ws, "--ide", "codex", "--from", "claude").status, 0);
    const before = treeHashes(join(ws, ".codex"));

    const blocked = (args) => {
      const r = runInit(ws, ...args);
      assert.equal(r.status, 1, args.join(" "));
      assert.match(r.stdout + r.stderr, /Codex e Gemini no mesmo workspace não são suportados/);
      assert.deepEqual(treeHashes(join(ws, ".codex")), before, args.join(" "));
    };
    for (const args of [
      ["--ide", "gemini", "--from", "codex"],
      ["--ide", "gemini"],
    ]) {
      blocked(args);
      assert.deepEqual(readdirSync(join(ws, ".agents")), ["skills"], args.join(" "));
    }
    // upgrade de um Gemini já instalado (ENV.md em .agents/) também para antes do sync
    write(join(ws, ".agents", "ENV.md"), "WORKSPACE=ws\nIDE=gemini\n");
    blocked(["--ide", "gemini", "--upgrade"]);
    assert.deepEqual(readdirSync(join(ws, ".agents")).sort(), ["ENV.md", "skills"]);

    // as outras IDEs não usam .agents/ e não são barradas pelo link
    const cursor = runInit(ws, "--ide", "cursor");
    assert.equal(cursor.status, 0, cursor.stderr);
    assert.doesNotMatch(cursor.stdout + cursor.stderr, /Codex e Gemini/);
    assert.deepEqual(treeHashes(join(ws, ".codex")), before);
  });
});

test("init --from codex: o resumo lista o que o usuário criou na cópia .agents/skills", () => {
  withClaudeWorkspace((ws) => {
    assert.equal(runInit(ws, "--ide", "codex", "--from", "claude").status, 0);
    // o link vira a cópia marcada (como quando o sistema não deixa criar o link)
    const copy = join(ws, ".agents", "skills");
    rmSync(copy);
    write(
      join(copy, ".jarvis-copy"),
      "# Cópia de .codex/skills feita pelo jarvis init (sem link)\n"
    );
    write(join(copy, "minha-codex", "SKILL.md"), "do usuário");

    const r = runInit(ws, "--ide", "cursor", "--from", "codex");

    assert.equal(r.status, 0, r.stdout + r.stderr);
    const out = stripVTControlCharacters(r.stdout + r.stderr);
    assert.match(
      out,
      /Seus, fora do framework e não copiados \(copie à mão o que quiser em \.cursor\/\) \(1\):\n\s+\.agents\/skills\/minha-codex\n/
    );
    assert.ok(!existsSync(join(ws, ".cursor", "skills", "minha-codex")), "só listada, não copiada");
  });
});

test("init --ide codex com o Gemini instalado: para sem escrever, também na migração", () => {
  withClaudeWorkspace((ws) => {
    assert.equal(runInit(ws, "--ide", "gemini", "--from", "claude").status, 0);
    const before = treeHashes(join(ws, ".agents"));

    for (const args of [
      ["--ide", "codex", "--from", "gemini"],
      ["--ide", "codex"],
      ["--ide", "codex", "--from", "claude"],
    ]) {
      const r = runInit(ws, ...args);
      assert.equal(r.status, 1, args.join(" "));
      const out = r.stdout + r.stderr;
      assert.match(out, /Codex e Gemini no mesmo workspace não são suportados/);
      if (args.includes("gemini")) {
        // a ponte é uma IDE que ainda não está instalada (não a .claude/, nem Codex ou Gemini)
        const bridge = out.match(
          /jarvis init --ide (\S+) --from gemini; depois tire a pasta \.agents\/ \(guarde antes o que é seu: o resumo da migração lista o que não foi copiado\); e jarvis init --ide codex --from (\S+)\./
        );
        assert.ok(bridge, out);
        assert.equal(bridge[1], bridge[2]);
        assert.ok(!["claude", "codex", "gemini"].includes(bridge[1]), bridge[1]);
      } else {
        assert.ok(
          out.includes(
            "migre por uma IDE que ainda não está instalada aqui (jarvis init --ide {outra} --from {atual}), tire a instalação da IDE que sai (no Codex, .codex/ e o link .agents/skills; no Gemini, a pasta .agents/; guarde antes o que é seu: o resumo da migração lista o que não foi copiado) e rode jarvis init --ide {nova} --from {outra}."
          ),
          out
        );
      }
      assert.ok(!existsSync(join(ws, ".codex")), args.join(" "));
      assert.deepEqual(treeHashes(join(ws, ".agents")), before, args.join(" "));
    }

    // upgrade de um Codex que já tem ENV.md também para antes de escrever
    write(join(ws, ".codex", "ENV.md"), "WORKSPACE=ws\nIDE=codex\n");
    const r = runInit(ws, "--ide", "codex", "--upgrade");
    assert.equal(r.status, 1);
    assert.match(r.stdout + r.stderr, /Codex e Gemini no mesmo workspace não são suportados/);
    assert.deepEqual(readdirSync(join(ws, ".codex")), ["ENV.md"]);
    assert.deepEqual(treeHashes(join(ws, ".agents")), before);
  });
});

test("init --ide codex com o Gemini instalado só pela CLI (sem ENV.md): para sem escrever", () => {
  withClaudeWorkspace((ws) => {
    assert.equal(runInit(ws, "--ide", "gemini").status, 0);
    assert.ok(!existsSync(join(ws, ".agents", "ENV.md")), "o ENV.md só nasce no /jarvis-init");
    const before = treeHashes(join(ws, ".agents"));

    // sem ENV.md do Gemini não há o que migrar: a recusa manda só tirar .agents/, sem a ponte
    // (que pararia no primeiro passo), e repete o --from quando ele não é o próprio Gemini
    for (const [args, again] of [
      [["--ide", "codex"], "jarvis init --ide codex."],
      [["--ide", "codex", "--from", "claude"], "jarvis init --ide codex --from claude."],
      [["--ide", "codex", "--from", "gemini"], "jarvis init --ide codex."],
    ]) {
      const r = runInit(ws, ...args);
      const out = r.stdout + r.stderr;
      assert.equal(r.status, 1, args.join(" "));
      assert.match(out, /o Gemini está instalado em \.agents\//);
      assert.ok(
        out.includes(
          `O Gemini aqui não tem .agents/ENV.md, então não há configuração dele para migrar: tire a pasta .agents/ (guarde antes o que é seu) e rode ${again}`
        ),
        out
      );
      assert.doesNotMatch(out, /passe por uma IDE|migre por uma IDE/);
      assert.ok(!existsSync(join(ws, ".codex")), args.join(" "));
      assert.deepEqual(treeHashes(join(ws, ".agents")), before, args.join(" "));
    }

    // o upgrade de um Codex também para, sem escrever em .codex/ nem em .agents/
    write(join(ws, ".codex", "ENV.md"), "WORKSPACE=ws\nIDE=codex\n");
    const up = runInit(ws, "--ide", "codex", "--upgrade");
    assert.equal(up.status, 1);
    assert.match(up.stdout + up.stderr, /o Gemini está instalado em \.agents\//);
    // no upgrade, a mensagem repete o --upgrade (sem ele, o comando cairia no menu)
    assert.ok(
      (up.stdout + up.stderr).includes(
        "tire a pasta .agents/ (guarde antes o que é seu) e rode jarvis init --ide codex --upgrade."
      ),
      up.stdout + up.stderr
    );
    assert.deepEqual(readdirSync(join(ws, ".codex")), ["ENV.md"]);
    assert.deepEqual(treeHashes(join(ws, ".agents")), before);
  });
});

test("init --ide gemini --from codex: a recusa mostra a ponte por uma IDE não instalada", () => {
  withClaudeWorkspace((ws) => {
    assert.equal(runInit(ws, "--ide", "codex", "--from", "claude").status, 0);

    const r = runInit(ws, "--ide", "gemini", "--from", "codex");

    assert.equal(r.status, 1);
    assert.match(
      r.stdout + r.stderr,
      /jarvis init --ide (?!claude)\S+ --from codex; depois tire \.codex\/ e o link \.agents\/skills \(guarde antes o que é seu: o resumo da migração lista o que não foi copiado\); e jarvis init --ide gemini --from \S+\./
    );

    // com todas as outras IDEs já instaladas, não há ponte para sugerir: o comando traz {outra}
    for (const folder of [".windsurf", ".cursor", ".opencode", ".kiro"])
      mkdirSync(join(ws, folder));
    const all = runInit(ws, "--ide", "gemini", "--from", "codex");
    assert.equal(all.status, 1);
    assert.match(all.stdout + all.stderr, /jarvis init --ide \{outra\} --from codex;/);
  });
});

test(
  "init --from: erro ao copiar um item sai com 1, mostra o item e a instalação segue",
  { skip: process.getuid?.() === 0 },
  () => {
    withClaudeWorkspace((ws) => {
      const blocked = join(ws, ".claude", "taxonomy.md");
      chmodSync(blocked, 0o000);
      try {
        const r = runInit(ws, "--ide", "codex", "--from", "claude");

        assert.equal(r.status, 1);
        assert.match(r.stdout + r.stderr, /\.codex\/taxonomy\.md: EACCES/);
        assert.ok(existsSync(join(ws, ".codex", "skills", "minha-skill", "SKILL.md")));
        assert.ok(existsSync(join(ws, ".codex", "skills", "eng-start", "SKILL.md")));
      } finally {
        chmodSync(blocked, 0o644);
      }
    });
  }
);
