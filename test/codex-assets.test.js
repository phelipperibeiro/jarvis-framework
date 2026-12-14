// Testes de codex-assets.js (#279): skills geradas dos workflows, agents/openai.yaml, TOML dos
// agents e o link .agents/skills. Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse as parseToml } from "smol-toml";
import {
  COPY_MARKER,
  GENERATED_TOML_HEADER,
  GENERATED_YAML_HEADER,
  buildAgentToml,
  buildWorkflowSkill,
  codexName,
  isCodexSkillsPath,
  codexCopyUserEntries,
  linkCodexSkills,
  workflowSkillArea,
  workflowSkillNames,
  writeAgentTomls,
  writeOpenAIYaml,
  writeWorkflowSkills,
} from "../bin/lib/core/codex-assets.js";
import { extractFrontmatterBlock, readDescription } from "../bin/lib/utils/frontmatter.js";

function tmp() {
  return mkdtempSync(join(tmpdir(), "jarvis-codex-"));
}

function write(path, content) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, content);
}

// ── nomes ─────────────────────────────────────────────────────────────────

test("codexName troca ponto por hífen e tira o .md", () => {
  assert.equal(codexName("eng.start.md"), "eng-start");
  assert.equal(codexName("/x/agents/qa/eng.qa.test-planner.md"), "eng-qa-test-planner");
  assert.equal(codexName("warm-up.md"), "warm-up");
});

test("codexName recusa nome que não vira um nome de skill válido", () => {
  assert.throws(() => codexName("Eng.Start.md"), /nome inválido/);
  assert.throws(() => codexName(".oculto.md"), /nome inválido/);
});

test("workflowSkillArea: product para prod-*, global para o resto", () => {
  assert.equal(workflowSkillArea("prod-spec-prd"), "product");
  assert.equal(workflowSkillArea("eng-start"), "global");
  assert.equal(workflowSkillArea("warm-up"), "global");
});

// ── skills geradas dos workflows ──────────────────────────────────────────

test("buildWorkflowSkill aponta para o workflow e marca a origem e a área", () => {
  const text = buildWorkflowSkill({
    workflowFile: "prod.spec.prd.md",
    description: 'Cria um PRD "completo"',
    workflowsFolder: "workflows",
  });
  const block = extractFrontmatterBlock(text);
  assert.match(block, /^name: prod-spec-prd$/m);
  assert.equal(readDescription(block), 'Cria um PRD "completo" (equivale a /prod.spec.prd)');
  assert.match(block, /^ {2}area: product$/m);
  assert.match(block, /^ {2}source: jarvis-workflow$/m);
  assert.match(text, /`\.codex\/workflows\/prod\.spec\.prd\.md`/);
  assert.match(text, /\$prod-spec-prd/);
});

test("buildWorkflowSkill sem descrição usa só a equivalência do comando", () => {
  const text = buildWorkflowSkill({
    workflowFile: "eng.work.md",
    description: "",
    workflowsFolder: "workflows",
  });
  assert.equal(readDescription(extractFrontmatterBlock(text)), "Equivale a /eng.work");
});

test("writeWorkflowSkills gera uma skill por workflow e pula AGENTS.md e README.md", () => {
  const ide = tmp();
  try {
    write(join(ide, "workflows", "eng.start.md"), "---\ndescription: Inicia a tarefa\n---\n# x\n");
    write(join(ide, "workflows", "prod.spec.md"), "# sem frontmatter\n");
    write(join(ide, "workflows", "AGENTS.md"), "# doc\n");
    write(join(ide, "workflows", "README.md"), "# doc\n");

    const result = writeWorkflowSkills(ide, "workflows");

    assert.deepEqual(result, {
      written: ["eng-start", "prod-spec"],
      skipped: [],
      removed: [],
      invalid: [],
    });
    assert.deepEqual(readdirSync(join(ide, "skills")).sort(), ["eng-start", "prod-spec"]);
    const skill = readFileSync(join(ide, "skills", "eng-start", "SKILL.md"), "utf-8");
    assert.match(skill, /Inicia a tarefa \(equivale a \/eng\.start\)/);
  } finally {
    rmSync(ide, { recursive: true, force: true });
  }
});

test("writeWorkflowSkills não toca uma skill do usuário com o mesmo nome, mas regrava a gerada", () => {
  const ide = tmp();
  try {
    write(join(ide, "workflows", "eng.start.md"), "---\ndescription: Nova\n---\n");
    write(join(ide, "workflows", "eng.plan.md"), "---\ndescription: Plano\n---\n");
    const userSkill = "---\nname: eng-start\ndescription: minha\n---\nconteúdo meu\n";
    write(join(ide, "skills", "eng-start", "SKILL.md"), userSkill);
    write(
      join(ide, "skills", "eng-plan", "SKILL.md"),
      "---\nname: eng-plan\ndescription: velha\nmetadata:\n  area: global\n  source: jarvis-workflow\n---\n"
    );

    const result = writeWorkflowSkills(ide, "workflows");

    assert.deepEqual(result, {
      written: ["eng-plan"],
      skipped: ["eng-start"],
      removed: [],
      invalid: [],
    });
    assert.equal(readFileSync(join(ide, "skills", "eng-start", "SKILL.md"), "utf-8"), userSkill);
    assert.match(readFileSync(join(ide, "skills", "eng-plan", "SKILL.md"), "utf-8"), /Plano/);
  } finally {
    rmSync(ide, { recursive: true, force: true });
  }
});

test("writeWorkflowSkills apaga a skill gerada cujo workflow saiu e mantém as do usuário", () => {
  const ide = tmp();
  try {
    write(join(ide, "workflows", "eng.start.md"), "---\ndescription: A\n---\n");
    write(
      join(ide, "skills", "eng-velho", "SKILL.md"),
      "---\nname: eng-velho\ndescription: x\nmetadata:\n  area: global\n  source: jarvis-workflow\n---\n"
    );
    write(join(ide, "skills", "minha", "SKILL.md"), "---\nname: minha\ndescription: x\n---\n");

    const result = writeWorkflowSkills(ide, "workflows");

    assert.deepEqual(result.removed, ["eng-velho"]);
    assert.deepEqual(readdirSync(join(ide, "skills")).sort(), ["eng-start", "minha"]);
  } finally {
    rmSync(ide, { recursive: true, force: true });
  }
});

test("writeWorkflowSkills com um nome inválido pula só ele e gera os outros", () => {
  const ide = tmp();
  try {
    write(join(ide, "workflows", "Meu Fluxo.md"), "---\ndescription: x\n---\n");
    write(join(ide, "workflows", "eng.start.md"), "---\ndescription: Inicia\n---\n");

    const result = writeWorkflowSkills(ide, "workflows");

    assert.deepEqual(result.written, ["eng-start"]);
    assert.deepEqual(result.invalid, ["Meu Fluxo.md"]);
    assert.ok(existsSync(join(ide, "skills", "eng-start", "SKILL.md")));
  } finally {
    rmSync(ide, { recursive: true, force: true });
  }
});

test("writeWorkflowSkills sem a pasta de workflows não faz nada", () => {
  const ide = tmp();
  try {
    assert.deepEqual(writeWorkflowSkills(ide, "workflows"), {
      written: [],
      skipped: [],
      removed: [],
      invalid: [],
    });
    assert.equal(existsSync(join(ide, "skills")), false);
  } finally {
    rmSync(ide, { recursive: true, force: true });
  }
});

test("workflowSkillNames lê os nomes das subpastas e ignora os de documentação", () => {
  const dir = tmp();
  try {
    write(join(dir, "engineering", "eng.start.md"), "x");
    write(join(dir, "product", "prod.spec.prd.md"), "x");
    write(join(dir, "warm-up.md"), "x");
    write(join(dir, "AGENTS.md"), "x");
    write(join(dir, "product", "README.md"), "x");
    write(join(dir, "Fora.Do.Padrao.md"), "x");

    assert.deepEqual([...workflowSkillNames(dir)].sort(), [
      "eng-start",
      "prod-spec-prd",
      "warm-up",
    ]);
    assert.equal(workflowSkillNames(join(dir, "nao-existe")).size, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("todo workflow e todo agent do framework vira um nome válido e único no Codex", () => {
  const root = join(import.meta.dirname, "..");
  const collect = (dir, acc = []) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, e.name);
      if (e.isDirectory()) collect(full, acc);
      else if (e.name.endsWith(".md") && !["AGENTS.md", "README.md"].includes(e.name))
        acc.push(full);
    }
    return acc;
  };
  for (const folder of ["workflows", "agents"]) {
    const names = collect(join(root, folder)).map((f) => codexName(f));
    assert.equal(new Set(names).size, names.length, `${folder}: nomes repetidos`);
  }
  const skills = readdirSync(join(root, "skills"));
  const clash = [...workflowSkillNames(join(root, "workflows"))].filter((n) => skills.includes(n));
  assert.deepEqual(clash, [], "skill do framework com o nome de um workflow");
});

// ── agents/openai.yaml ────────────────────────────────────────────────────

test("writeOpenAIYaml grava agents/openai.yaml com display_name e short_description", () => {
  const skills = tmp();
  try {
    write(
      join(skills, "eng-qa", "SKILL.md"),
      '---\nname: eng-qa\ndescription: "Base \\"QA\\""\n---\n'
    );

    const result = writeOpenAIYaml(skills);

    assert.deepEqual(result, { written: ["eng-qa"], skipped: [], removedLegacy: [] });
    const yaml = readFileSync(join(skills, "eng-qa", "agents", "openai.yaml"), "utf-8");
    assert.equal(
      yaml,
      `${GENERATED_YAML_HEADER}; o próximo sync sobrescreve.\n` +
        'interface:\n  display_name: "eng-qa"\n  short_description: "Base \\"QA\\""\n'
    );
  } finally {
    rmSync(skills, { recursive: true, force: true });
  }
});

test("writeOpenAIYaml apaga o openai.yaml antigo do Jarvis e mantém o do usuário", () => {
  const skills = tmp();
  try {
    write(join(skills, "a", "SKILL.md"), "---\nname: a\ndescription: A\n---\n");
    write(join(skills, "a", "openai.yaml"), 'name: a\ndescription: "A"\n');
    write(join(skills, "b", "SKILL.md"), "---\nname: b\ndescription: B\n---\n");
    const userYaml =
      "interface:\n  display_name: Meu B\npolicy:\n  allow_implicit_invocation: false\n";
    write(join(skills, "b", "openai.yaml"), userYaml);

    const result = writeOpenAIYaml(skills);

    assert.deepEqual(result.removedLegacy, ["a"]);
    assert.equal(existsSync(join(skills, "a", "openai.yaml")), false);
    assert.equal(readFileSync(join(skills, "b", "openai.yaml"), "utf-8"), userYaml);
    assert.ok(existsSync(join(skills, "b", "agents", "openai.yaml")));
  } finally {
    rmSync(skills, { recursive: true, force: true });
  }
});

test("writeOpenAIYaml não regrava o agents/openai.yaml do usuário e atualiza o gerado", () => {
  const skills = tmp();
  try {
    write(join(skills, "minha", "SKILL.md"), "---\nname: minha\ndescription: Nova\n---\n");
    const userYaml =
      'interface:\n  display_name: "Minha"\n  icon_small: "./assets/i.svg"\npolicy:\n  allow_implicit_invocation: false\n';
    write(join(skills, "minha", "agents", "openai.yaml"), userYaml);
    write(join(skills, "eng-qa", "SKILL.md"), "---\nname: eng-qa\ndescription: Nova\n---\n");
    write(
      join(skills, "eng-qa", "agents", "openai.yaml"),
      `${GENERATED_YAML_HEADER}; o próximo sync sobrescreve.\ninterface:\n  short_description: "Velha"\n`
    );

    const result = writeOpenAIYaml(skills);
    const again = writeOpenAIYaml(skills);

    assert.deepEqual(result, { written: ["eng-qa"], skipped: ["minha"], removedLegacy: [] });
    assert.deepEqual(again.skipped, ["minha"]);
    assert.equal(readFileSync(join(skills, "minha", "agents", "openai.yaml"), "utf-8"), userYaml);
    assert.match(
      readFileSync(join(skills, "eng-qa", "agents", "openai.yaml"), "utf-8"),
      /short_description: "Nova"/
    );
  } finally {
    rmSync(skills, { recursive: true, force: true });
  }
});

test("writeOpenAIYaml trata como do usuário um agents/openai.yaml que não dá para ler", () => {
  const skills = tmp();
  try {
    write(join(skills, "x", "SKILL.md"), "---\nname: x\ndescription: X\n---\n");
    mkdirSync(join(skills, "x", "agents", "openai.yaml"), { recursive: true });

    assert.deepEqual(writeOpenAIYaml(skills), { written: [], skipped: ["x"], removedLegacy: [] });
  } finally {
    rmSync(skills, { recursive: true, force: true });
  }
});

test("writeOpenAIYaml pula pasta sem SKILL.md ou sem name e arquivo solto", () => {
  const skills = tmp();
  try {
    mkdirSync(join(skills, "vazia"));
    write(join(skills, "sem-nome", "SKILL.md"), "---\ndescription: x\n---\n");
    write(join(skills, "solto.md"), "x");

    assert.deepEqual(writeOpenAIYaml(skills), { written: [], skipped: [], removedLegacy: [] });
    assert.deepEqual(writeOpenAIYaml(join(skills, "nao-existe")), {
      written: [],
      skipped: [],
      removedLegacy: [],
    });
  } finally {
    rmSync(skills, { recursive: true, force: true });
  }
});

// ── TOML dos agents ───────────────────────────────────────────────────────

test("buildAgentToml devolve o mesmo texto ao ser lido (aspas triplas, barras, acentos, controles)", () => {
  const body =
    '\r\n# Agente\r\n\r\nUse `"""` e "aspas", C:\\pasta\\nova e \\n literal.\nAção: tab\taqui, sino \u0007.\n\n';
  const text = buildAgentToml({
    relPath: "qa/eng.qa.test-planner.md",
    name: "eng-qa-test-planner",
    description: 'Planeja "testes" \\ cobertura',
    body,
  });

  assert.ok(text.startsWith(`${GENERATED_TOML_HEADER}agents/qa/eng.qa.test-planner.md;`));
  const parsed = parseToml(text);
  assert.equal(parsed.name, "eng-qa-test-planner");
  assert.equal(parsed.description, 'Planeja "testes" \\ cobertura');
  assert.equal(
    parsed.developer_instructions,
    '# Agente\n\nUse `"""` e "aspas", C:\\pasta\\nova e \\n literal.\nAção: tab\taqui, sino \u0007.\n'
  );
  assert.equal(parsed.model, undefined);
});

test("writeAgentTomls gera um .toml por agent na raiz e mantém os .md", () => {
  const ide = tmp();
  try {
    const agents = join(ide, "agents");
    write(
      join(agents, "engineering", "qa", "eng.qa.test-planner.md"),
      "---\ndescription: Planeja testes\nmodel: sonnet\n---\n\n# Planner\n\nCorpo.\n"
    );
    write(join(agents, "eng.agent.md"), "# Sem frontmatter\n");
    write(join(agents, "AGENTS.md"), "# doc\n");

    const result = writeAgentTomls(ide);

    assert.deepEqual(result, {
      written: ["eng-agent.toml", "eng-qa-test-planner.toml"],
      skipped: [],
      removed: [],
    });
    const planner = parseToml(readFileSync(join(agents, "eng-qa-test-planner.toml"), "utf-8"));
    assert.deepEqual(
      { ...planner },
      {
        name: "eng-qa-test-planner",
        description: "Planeja testes",
        developer_instructions: "# Planner\n\nCorpo.\n",
      }
    );
    const agent = parseToml(readFileSync(join(agents, "eng-agent.toml"), "utf-8"));
    assert.equal(agent.description, "eng-agent");
    assert.ok(existsSync(join(agents, "engineering", "qa", "eng.qa.test-planner.md")));
  } finally {
    rmSync(ide, { recursive: true, force: true });
  }
});

test("writeAgentTomls apaga o .toml gerado de agent que saiu e mantém o do usuário", () => {
  const ide = tmp();
  try {
    const agents = join(ide, "agents");
    write(join(agents, "eng.agent.md"), "---\ndescription: A\n---\nx\n");
    write(
      join(agents, "velho.toml"),
      `${GENERATED_TOML_HEADER}agents/velho.md; x\nname = "velho"\n`
    );
    const userToml = 'name = "meu"\ndescription = "meu"\ndeveloper_instructions = "x"\n';
    write(join(agents, "meu.toml"), userToml);

    const result = writeAgentTomls(ide);

    assert.deepEqual(result.removed, ["velho.toml"]);
    assert.equal(existsSync(join(agents, "velho.toml")), false);
    assert.equal(readFileSync(join(agents, "meu.toml"), "utf-8"), userToml);
  } finally {
    rmSync(ide, { recursive: true, force: true });
  }
});

test("writeAgentTomls não sobrescreve o .toml do usuário com o nome de um agent", () => {
  const ide = tmp();
  try {
    const agents = join(ide, "agents");
    write(join(agents, "eng.agent.md"), "---\ndescription: A\n---\nx\n");
    write(join(agents, "eng.debug.md"), "---\ndescription: D\n---\ny\n");
    const userToml = 'name = "eng-agent"\ndescription = "meu"\nmodel = "gpt-5"\n';
    write(join(agents, "eng-agent.toml"), userToml);
    write(join(agents, "eng-debug.toml"), `${GENERATED_TOML_HEADER}agents/eng.debug.md; x\n`);

    const result = writeAgentTomls(ide);

    assert.deepEqual(result, {
      written: ["eng-debug.toml"],
      skipped: ["eng-agent.toml"],
      removed: [],
    });
    assert.equal(readFileSync(join(agents, "eng-agent.toml"), "utf-8"), userToml);
    assert.equal(parseToml(readFileSync(join(agents, "eng-debug.toml"), "utf-8")).description, "D");
  } finally {
    rmSync(ide, { recursive: true, force: true });
  }
});

test("writeAgentTomls recusa dois agents com o mesmo nome no Codex", () => {
  const ide = tmp();
  try {
    write(join(ide, "agents", "a", "eng.x.md"), "x");
    write(join(ide, "agents", "b", "eng-x.md"), "x");
    assert.throws(() => writeAgentTomls(ide), /dois agents viram "eng-x"/);
  } finally {
    rmSync(ide, { recursive: true, force: true });
  }
});

test("writeAgentTomls sem a pasta agents não faz nada", () => {
  const ide = tmp();
  try {
    assert.deepEqual(writeAgentTomls(ide), { written: [], skipped: [], removed: [] });
  } finally {
    rmSync(ide, { recursive: true, force: true });
  }
});

// ── link .agents/skills ───────────────────────────────────────────────────

test("linkCodexSkills cria o link relativo e, na segunda vez, o reconhece", () => {
  const ws = tmp();
  try {
    write(join(ws, ".codex", "skills", "eng-start", "SKILL.md"), "x");

    assert.deepEqual(linkCodexSkills(ws), { status: "linked", path: ".agents/skills" });
    const link = join(ws, ".agents", "skills");
    assert.ok(lstatSync(link).isSymbolicLink());
    assert.ok(existsSync(join(link, "eng-start", "SKILL.md")));
    assert.equal(linkCodexSkills(ws).status, "present");
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("isCodexSkillsPath reconhece o link e a cópia marcada do Jarvis, e só eles", () => {
  const ws = tmp();
  try {
    const link = join(ws, ".agents", "skills");
    assert.equal(isCodexSkillsPath(ws), false, "sem .agents/skills");

    mkdirSync(join(ws, ".codex", "skills"), { recursive: true });
    mkdirSync(join(ws, ".agents"));
    symlinkSync(join("..", ".codex", "skills"), link, "junction");
    assert.equal(isCodexSkillsPath(ws), true, "link para .codex/skills");

    rmSync(link);
    mkdirSync(join(ws, "outra"));
    symlinkSync(join("..", "outra"), link, "junction");
    assert.equal(isCodexSkillsPath(ws), false, "link para outro lugar");

    rmSync(link);
    mkdirSync(link);
    write(join(link, "eng-x", "SKILL.md"), "x");
    assert.equal(isCodexSkillsPath(ws), false, "pasta real sem a marca (ex.: Gemini)");

    write(join(link, COPY_MARKER), "cópia");
    assert.equal(isCodexSkillsPath(ws), true, "cópia marcada (o link não pôde ser criado)");
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("linkCodexSkills sem .codex/skills não cria nada", () => {
  const ws = tmp();
  try {
    assert.equal(linkCodexSkills(ws).status, "missing");
    assert.equal(existsSync(join(ws, ".agents")), false);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("linkCodexSkills não toca um .agents/skills que não é do Jarvis (ex.: Gemini)", () => {
  const ws = tmp();
  try {
    write(join(ws, ".codex", "skills", "a", "SKILL.md"), "x");
    write(join(ws, ".agents", "skills", "gemini", "SKILL.md"), "gemini");

    assert.equal(linkCodexSkills(ws).status, "foreign");
    assert.deepEqual(readdirSync(join(ws, ".agents", "skills")), ["gemini"]);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("linkCodexSkills não toca um link de outro destino", () => {
  const ws = tmp();
  try {
    write(join(ws, ".codex", "skills", "a", "SKILL.md"), "x");
    mkdirSync(join(ws, "outro"));
    mkdirSync(join(ws, ".agents"));
    symlinkSync(join("..", "outro"), join(ws, ".agents", "skills"));

    assert.equal(linkCodexSkills(ws).status, "foreign");
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("linkCodexSkills copia quando o link falha e atualiza a cópia nos syncs seguintes", () => {
  const ws = tmp();
  try {
    write(join(ws, ".codex", "skills", "a", "SKILL.md"), "v1");
    const failing = () => {
      const error = new Error("EPERM: sem permissão\nmais texto");
      error.code = "EPERM";
      throw error;
    };

    assert.deepEqual(linkCodexSkills(ws, { symlink: failing }), {
      status: "copied",
      path: ".agents/skills",
      error: "EPERM",
    });
    const copy = join(ws, ".agents", "skills");
    assert.equal(lstatSync(copy).isSymbolicLink(), false);
    assert.equal(readFileSync(join(copy, "a", "SKILL.md"), "utf-8"), "v1");
    assert.ok(existsSync(join(copy, COPY_MARKER)));

    write(join(ws, ".codex", "skills", "a", "SKILL.md"), "v2");
    write(join(ws, ".codex", "skills", "b", "SKILL.md"), "nova");
    assert.equal(linkCodexSkills(ws, { symlink: failing }).status, "copied");
    assert.equal(readFileSync(join(copy, "a", "SKILL.md"), "utf-8"), "v2");
    assert.ok(existsSync(join(copy, "b", "SKILL.md")));

    // o que saiu de .codex/skills (skill inteira ou arquivo dentro dela) sai da cópia; a marca fica
    write(join(ws, ".codex", "skills", "b", "references", "r.md"), "ref");
    assert.equal(linkCodexSkills(ws, { symlink: failing }).status, "copied");
    assert.ok(existsSync(join(copy, "b", "references", "r.md")));
    rmSync(join(ws, ".codex", "skills", "a"), { recursive: true });
    rmSync(join(ws, ".codex", "skills", "b", "references"), { recursive: true });
    assert.equal(linkCodexSkills(ws, { symlink: failing }).status, "copied");
    assert.deepEqual(readdirSync(copy).sort(), [COPY_MARKER, "b"].sort());
    assert.ok(!existsSync(join(copy, "b", "references")));
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("linkCodexSkills refaz a cópia sem apagar o que o usuário criou nela", () => {
  const ws = tmp();
  try {
    write(join(ws, ".codex", "skills", "a", "SKILL.md"), "v1");
    const failing = () => {
      throw Object.assign(new Error("EPERM"), { code: "EPERM" });
    };
    assert.equal(linkCodexSkills(ws, { symlink: failing }).status, "copied");
    const copy = join(ws, ".agents", "skills");
    // o marcador lista o que veio de .codex/skills
    assert.match(readFileSync(join(copy, COPY_MARKER), "utf-8"), /^a$/m);

    // skill criada direto na cópia, e uma do Jarvis com o mesmo nome dela
    write(join(copy, "minha", "SKILL.md"), "do usuário");
    write(join(ws, ".codex", "skills", "minha", "SKILL.md"), "do Jarvis");
    assert.deepEqual(linkCodexSkills(ws, { symlink: failing }), {
      status: "copied",
      path: ".agents/skills",
      kept: ["minha"],
    });
    assert.equal(readFileSync(join(copy, "minha", "SKILL.md"), "utf-8"), "do usuário");
    assert.doesNotMatch(readFileSync(join(copy, COPY_MARKER), "utf-8"), /^minha$/m);

    // marcador editado com um caminho: não apaga nada fora da cópia
    write(join(ws, ".agents", "fora", "x.md"), "x");
    write(join(copy, COPY_MARKER), "a\n../fora\n..\n");
    linkCodexSkills(ws, { symlink: failing });
    assert.ok(existsSync(join(ws, ".agents", "fora", "x.md")));
    assert.ok(existsSync(join(copy, "minha", "SKILL.md")));

    // marcador sem a lista (só comentário): conta como trazido só o que existe em .codex/skills
    write(join(copy, COPY_MARKER), "# cópia antiga\n");
    rmSync(join(ws, ".codex", "skills", "minha"), { recursive: true });
    assert.deepEqual(linkCodexSkills(ws, { symlink: failing }).kept, ["minha"]);
    assert.equal(readFileSync(join(copy, "minha", "SKILL.md"), "utf-8"), "do usuário");
    assert.equal(readFileSync(join(copy, "a", "SKILL.md"), "utf-8"), "v1");

    // marcador só com nomes inválidos: vale como sem a lista (o que existe em .codex/skills)
    write(join(copy, COPY_MARKER), "../fora\na\\b\n..\n");
    write(join(copy, "a", "velho.md"), "sobra de uma cópia antiga");
    assert.deepEqual(linkCodexSkills(ws, { symlink: failing }).kept, ["minha"]);
    assert.ok(!existsSync(join(copy, "a", "velho.md")), "a cópia de 'a' foi refeita");
    assert.ok(existsSync(join(ws, ".agents", "fora", "x.md")));

    // arquivo solto e pasta do usuário: os dois ficam, em ordem, e o marcador não os lista
    write(join(copy, "z.md"), "nota");
    write(join(copy, "b", "SKILL.md"), "b");
    assert.deepEqual(linkCodexSkills(ws, { symlink: failing }).kept, ["b", "minha", "z.md"]);
    const marker = readFileSync(join(copy, COPY_MARKER), "utf-8");
    assert.doesNotMatch(marker, /^(b|z\.md|minha)$/m);
    assert.equal(readFileSync(join(copy, "z.md"), "utf-8"), "nota");
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("linkCodexSkills: marcador com o cabeçalho e sem nomes não apaga a pasta do usuário", () => {
  const ws = tmp();
  try {
    const failing = () => {
      throw Object.assign(new Error("EPERM"), { code: "EPERM" });
    };
    // .codex/skills vazia: a cópia não traz nada, e o marcador fica só com o cabeçalho
    mkdirSync(join(ws, ".codex", "skills"), { recursive: true });
    assert.equal(linkCodexSkills(ws, { symlink: failing }).status, "copied");
    const copy = join(ws, ".agents", "skills");
    assert.deepEqual(readdirSync(copy), [COPY_MARKER]);

    // o usuário cria "c" na cópia, e depois o Jarvis passa a ter uma skill "c"
    write(join(copy, "c", "SKILL.md"), "do usuário");
    write(join(ws, ".codex", "skills", "c", "SKILL.md"), "do Jarvis");
    assert.deepEqual(linkCodexSkills(ws, { symlink: failing }).kept, ["c"]);
    assert.equal(readFileSync(join(copy, "c", "SKILL.md"), "utf-8"), "do usuário");
    assert.deepEqual(codexCopyUserEntries(ws), ["c"]);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("codexCopyUserEntries: só com a cópia marcada; com o link ou sem .agents/skills, nada", () => {
  const ws = tmp();
  try {
    assert.deepEqual(codexCopyUserEntries(ws), []);
    write(join(ws, ".codex", "skills", "a", "SKILL.md"), "a");
    assert.equal(linkCodexSkills(ws).status, "linked");
    assert.deepEqual(codexCopyUserEntries(ws), []);
    rmSync(join(ws, ".agents", "skills"));
    write(join(ws, ".agents", "skills", "gemini", "SKILL.md"), "sem marca");
    assert.deepEqual(codexCopyUserEntries(ws), [], "pasta sem a marca não é a cópia");

    // marcador antigo, sem a lista: o que existe em .codex/skills conta como trazido
    write(join(ws, ".agents", "skills", COPY_MARKER), "# cópia antiga\n");
    write(join(ws, ".agents", "skills", "a", "SKILL.md"), "cópia de a");
    assert.deepEqual(codexCopyUserEntries(ws), ["gemini"]);
    // sem .codex/skills, nada conta como trazido: tudo é listado para a pessoa decidir
    rmSync(join(ws, ".codex"), { recursive: true });
    assert.deepEqual(codexCopyUserEntries(ws), ["a", "gemini"]);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("linkCodexSkills pede o link relativo a .agents/ e do tipo junction (Windows)", () => {
  const ws = tmp();
  try {
    write(join(ws, ".codex", "skills", "a", "SKILL.md"), "x");
    const calls = [];
    const spy = (...args) => {
      calls.push(args);
      symlinkSync(args[0], args[1], args[2]);
    };

    assert.equal(linkCodexSkills(ws, { symlink: spy }).status, "linked");
    assert.deepEqual(calls, [
      [join("..", ".codex", "skills"), join(ws, ".agents", "skills"), "junction"],
    ]);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test("linkCodexSkills sem code no erro guarda só a primeira linha da mensagem", () => {
  const ws = tmp();
  try {
    write(join(ws, ".codex", "skills", "a", "SKILL.md"), "x");
    const failing = () => {
      throw new Error("falhou\ndetalhe");
    };
    assert.equal(linkCodexSkills(ws, { symlink: failing }).error, "falhou");
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

// ── textos do Codex (Fase 4) ──────────────────────────────────────────────

const FRAMEWORK = join(import.meta.dirname, "..");
const read = (rel) => readFileSync(join(FRAMEWORK, rel), "utf-8");

test("mensagem do init no Codex ensina /skills, $nome e $jarvis-init, sem 'linguagem natural'", () => {
  const init = read("bin/commands/init.js");
  const block = init.slice(
    init.indexOf('if (ide === "codex") {'),
    init.indexOf('} else if (ide === "kiro")')
  );
  assert.match(block, /\/skills/);
  assert.match(block, /\$eng-start/);
  assert.match(block, /\$jarvis-init/);
  assert.match(block, /confie no projeto/);
  assert.doesNotMatch(block, /linguagem natural/);
});

test("template do AGENTS.md tem o bloco do Codex com as rules e os nomes com hífen", () => {
  const template = read("templates/engineering/AGENTS-template.md");
  const block = template.slice(
    template.indexOf("<!-- jarvis:codex:start -->"),
    template.indexOf("<!-- jarvis:codex:end -->")
  );
  assert.ok(block.length > 0);
  assert.match(block, /`\.codex\/rules\/`/);
  assert.match(block, /`\/eng\.plan`.*`\$eng-plan`/);
});

test("Passo 7 do /jarvis-init: texto neutro com mais de uma IDE e o bloco do Codex só com Codex", () => {
  const skill = read("skills/jarvis-init/SKILL.md");
  assert.match(skill, /a pasta da IDE ativa \(a do `IDE` do seu `ENV\.md`/);
  assert.match(skill, /sem Codex, remova-o inteiro/);
  assert.match(read("skills/jarvis-init/assets/upgrade.md"), /jarvis:codex:start/);
});

test("rules e docs não tratam mais o Codex como sem suporte ou só por linguagem natural", () => {
  assert.doesNotMatch(read("rules/engineering/eng.skills-rules.md"), /Kiro e Codex/);
  assert.match(read("rules/engineering/eng-rules.md"), /só com `skills\/`, é o link do Codex/);
  for (const rel of ["AGENTS.md", "skills/AGENTS.md", "docs/estrutura/workflows.md"]) {
    const codexLines = read(rel)
      .split("\n")
      .filter((line) => /codex/i.test(line));
    assert.ok(codexLines.length > 0, rel);
    for (const line of codexLines)
      assert.doesNotMatch(line, /linguagem natural/i, `${rel}: ${line}`);
  }
});
