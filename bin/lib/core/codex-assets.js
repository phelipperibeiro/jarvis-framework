/**
 * @fileoverview Transformações da instalação no Codex (#279). O sync copia os artefatos para
 * `.codex/` como nas outras IDEs; este módulo gera o que o Codex de fato lê:
 * - uma skill por workflow (`skills/{nome}/SKILL.md`), porque o Codex não tem mais custom prompts;
 * - `agents/openai.yaml` em cada skill (metadados de interface);
 * - um `.toml` por agent em `.codex/agents/` (os `.md` ficam: os workflows os citam por caminho);
 * - o link `.agents/skills` → `.codex/skills`, onde o Codex procura as skills do repositório.
 * Nomes com ponto (`eng.start`, `eng.qa.test-planner`) viram hífen (`eng-start`), dentro da regra
 * de nome de skill do Jarvis. Nada aqui lê ou imprime valores do ENV.md.
 * @module core/codex-assets
 */

import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { parse as parseToml, stringify as stringifyToml } from "smol-toml";
import { extractFrontmatterBlock, readDescription } from "../utils/frontmatter.js";

/** Marca no frontmatter das skills geradas a partir de workflows (`metadata.source`). */
export const WORKFLOW_SKILL_SOURCE = "jarvis-workflow";

/** Primeira linha dos `.toml` de agent gerados: identifica o arquivo como do Jarvis. */
export const GENERATED_TOML_HEADER = "# Gerado pelo Jarvis a partir de ";

/** Primeira linha do `agents/openai.yaml` gerado: sem ela, o arquivo é do usuário e fica. */
export const GENERATED_YAML_HEADER = "# Gerado pelo Jarvis a partir do SKILL.md";

/** Arquivo que marca `.agents/skills` como cópia do Jarvis (quando o link não pôde ser criado). */
export const COPY_MARKER = ".jarvis-copy";

/** Nome válido de skill no Jarvis (usado também pelo upgrade e pela migração). */
export const SKILL_NAME = /^[a-z0-9][a-z0-9-]*$/;

/** Arquivos de documentação de pasta que não são workflow nem agent. */
const FOLDER_DOCS = new Set(["AGENTS.md", "README.md"]);

const FRONTMATTER_WITH_FENCES = /^---\s*\n[\s\S]*?\n---[ \t]*(?:\r?\n|$)/;

/**
 * Nome no Codex de um workflow ou agent: o nome do arquivo sem `.md`, com `.` trocado por `-`.
 * @param {string} file - Caminho ou nome do arquivo (`eng.start.md`)
 * @returns {string} `eng-start`
 * @throws {Error} Se o resultado não for um nome válido (`^[a-z0-9][a-z0-9-]*$`)
 */
export function codexName(file) {
  const name = basename(file, ".md").replace(/\./g, "-");
  if (!SKILL_NAME.test(name)) {
    throw new Error(`nome inválido para o Codex: "${basename(file)}" vira "${name}"`);
  }
  return name;
}

/** Nome da skill gerada a partir de um workflow (`eng.start.md` → `eng-start`). */
export const workflowSkillName = codexName;

/**
 * Área da skill gerada (`metadata.area`, exigida por `eng.skills-rules.md`): `product` para os
 * workflows de produto, `global` para o resto (os de engenharia cobrem várias áreas).
 * @param {string} name - Nome já convertido (`prod-spec-prd`)
 * @returns {"product" | "global"}
 */
export function workflowSkillArea(name) {
  return name.startsWith("prod-") ? "product" : "global";
}

/** Texto entre aspas duplas, válido em YAML e em uma linha só. */
function quote(text) {
  const oneLine = String(text).replace(/\s*\r?\n\s*/g, " ");
  return `"${oneLine.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/** Corpo do arquivo depois do frontmatter (o arquivo inteiro, se não houver). */
function bodyAfterFrontmatter(content) {
  return content.replace(FRONTMATTER_WITH_FENCES, "");
}

/**
 * `SKILL.md` de um workflow: um ponteiro curto para o arquivo do workflow, que continua a fonte.
 * @param {{ workflowFile: string, description: string, workflowsFolder: string }} p
 *   `workflowFile`: nome do arquivo (`eng.start.md`); `workflowsFolder`: pasta dos workflows
 *   dentro de `.codex/` (`workflows`)
 * @returns {string}
 */
export function buildWorkflowSkill({ workflowFile, description, workflowsFolder }) {
  const name = workflowSkillName(workflowFile);
  const command = basename(workflowFile, ".md");
  const summary = description
    ? `${description} (equivale a /${command})`
    : `Equivale a /${command}`;
  return [
    "---",
    `name: ${name}`,
    `description: ${quote(summary)}`,
    "metadata:",
    `  area: ${workflowSkillArea(name)}`,
    `  source: ${WORKFLOW_SKILL_SOURCE}`,
    "---",
    "",
    `# /${command} (workflow do Jarvis)`,
    "",
    `Leia e siga integralmente \`.codex/${workflowsFolder}/${workflowFile}\`.`,
    "",
    `- Os argumentos do comando são o texto que o usuário escreveu junto com \`$${name}\`: use-os onde o workflow cita \`$ARGUMENTS\`.`,
    "- No texto dos workflows, `/{nome}` é a skill `$` com o mesmo nome e hífen no lugar do ponto (ex.: `/eng.plan` é `$eng-plan`).",
    "",
  ].join("\n");
}

/** A skill da pasta foi gerada a partir de um workflow (tem a marca `metadata.source`)? */
export function isGeneratedWorkflowSkill(skillDir) {
  const skillMd = join(skillDir, "SKILL.md");
  if (!existsSync(skillMd)) return false;
  const block = extractFrontmatterBlock(readFileSync(skillMd, "utf-8"));
  return (
    block !== null && new RegExp(`^\\s+source:\\s*${WORKFLOW_SKILL_SOURCE}\\s*$`, "m").test(block)
  );
}

/**
 * Grava uma skill por workflow da pasta `.codex/{workflowsFolder}/` (já achatada pelo sync) e
 * apaga as skills geradas cujo workflow saiu. Uma pasta de skill sem a marca de gerada é do
 * usuário: não é tocada. Um workflow com nome que o Codex não aceita vai para `invalid` (pelo nome
 * do arquivo), e os demais seguem.
 * @param {string} ideDir - Pasta `.codex/`
 * @param {string} workflowsFolder - Nome da pasta de workflows dentro de `ideDir`
 * @returns {{ written: string[], skipped: string[], removed: string[], invalid: string[] }} nomes
 *   das skills (`invalid`: nomes de arquivo)
 */
export function writeWorkflowSkills(ideDir, workflowsFolder) {
  const result = { written: [], skipped: [], removed: [], invalid: [] };
  const workflowsDir = join(ideDir, workflowsFolder);
  if (!existsSync(workflowsDir)) return result;
  const files = readdirSync(workflowsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".md") && !FOLDER_DOCS.has(e.name))
    .map((e) => e.name)
    .sort();
  for (const file of files) {
    let name;
    try {
      name = workflowSkillName(file);
    } catch {
      result.invalid.push(file);
      continue;
    }
    const skillDir = join(ideDir, "skills", name);
    if (existsSync(skillDir) && !isGeneratedWorkflowSkill(skillDir)) {
      result.skipped.push(name);
      continue;
    }
    const description = readDescription(
      extractFrontmatterBlock(readFileSync(join(workflowsDir, file), "utf-8"))
    );
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(
      join(skillDir, "SKILL.md"),
      buildWorkflowSkill({ workflowFile: file, description, workflowsFolder })
    );
    result.written.push(name);
  }

  const skillsDir = join(ideDir, "skills");
  const current = new Set([...result.written, ...result.skipped]);
  for (const entry of existsSync(skillsDir)
    ? readdirSync(skillsDir, { withFileTypes: true })
    : []) {
    if (!entry.isDirectory() || current.has(entry.name)) continue;
    const skillDir = join(skillsDir, entry.name);
    if (isGeneratedWorkflowSkill(skillDir)) {
      rmSync(skillDir, { recursive: true, force: true });
      result.removed.push(entry.name);
    }
  }
  return result;
}

/** Arquivos `.md` de uma pasta, recursivo, sem os de documentação de pasta. */
function collectMarkdown(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectMarkdown(full, acc);
    else if (entry.isFile() && entry.name.endsWith(".md") && !FOLDER_DOCS.has(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

/**
 * Nomes das skills que o sync gera a partir dos workflows do framework (para o upgrade não as
 * listar como obsoletas). Só lê nomes de arquivo.
 * @param {string} frameworkWorkflowsDir - `workflows/` do framework (com subpastas)
 * @returns {Set<string>}
 */
export function workflowSkillNames(frameworkWorkflowsDir) {
  const names = new Set();
  for (const file of collectMarkdown(frameworkWorkflowsDir)) {
    try {
      names.add(workflowSkillName(file));
    } catch {
      // nome fora do padrão não vira skill; o sync acusa o erro
    }
  }
  return names;
}

/** `openai.yaml` antigo, gerado pelo Jarvis na raiz da skill (duas linhas, `name` e `description`). */
const LEGACY_OPENAI_YAML = /^name: [^\n]*\ndescription: "(?:[^"\\\n]|\\.)*"\n?$/;

/** Lê `name` e `description` do `SKILL.md`. */
function readSkillMeta(skillMd) {
  const block = extractFrontmatterBlock(readFileSync(skillMd, "utf-8"));
  if (block === null) return null;
  const name = (block.match(/^name:\s*(.+)$/m) || [])[1]?.trim();
  return name ? { name, description: readDescription(block) } : null;
}

/** O arquivo foi gerado pelo Jarvis (começa com `header`)? Arquivo ilegível conta como do usuário. */
function isGenerated(path, header) {
  try {
    return readFileSync(path, "utf-8").startsWith(header);
  } catch {
    return false;
  }
}

/**
 * Grava `agents/openai.yaml` (metadados de interface do Codex) em cada skill e apaga o
 * `openai.yaml` antigo da raiz quando ele é o que o Jarvis gerava. Um `agents/openai.yaml` sem
 * a marca `GENERATED_YAML_HEADER` é do usuário (ou veio pronto da skill) e não é regravado.
 * @param {string} skillsDir - `.codex/skills/`
 * @returns {{ written: string[], skipped: string[], removedLegacy: string[] }} nomes das skills
 */
export function writeOpenAIYaml(skillsDir) {
  const result = { written: [], skipped: [], removedLegacy: [] };
  if (!existsSync(skillsDir)) return result;
  for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const skillDir = join(skillsDir, entry.name);
    const skillMd = join(skillDir, "SKILL.md");
    if (!existsSync(skillMd)) continue;
    const meta = readSkillMeta(skillMd);
    if (!meta) continue;

    const yamlPath = join(skillDir, "agents", "openai.yaml");
    if (pathExists(yamlPath) && !isGenerated(yamlPath, GENERATED_YAML_HEADER)) {
      result.skipped.push(entry.name);
    } else {
      mkdirSync(join(skillDir, "agents"), { recursive: true });
      writeFileSync(
        yamlPath,
        `${GENERATED_YAML_HEADER}; o próximo sync sobrescreve.\n` +
          `interface:\n  display_name: ${quote(meta.name)}\n  short_description: ${quote(meta.description)}\n`
      );
      result.written.push(entry.name);
    }

    const legacy = join(skillDir, "openai.yaml");
    if (existsSync(legacy) && LEGACY_OPENAI_YAML.test(readFileSync(legacy, "utf-8"))) {
      rmSync(legacy, { force: true });
      result.removedLegacy.push(entry.name);
    }
  }
  return result;
}

/** Texto como string multilinha básica do TOML (`"""…"""`), legível e sem ambiguidade. */
function tomlMultiline(text) {
  // Controles (menos tab e quebra de linha) não podem aparecer crus no TOML: viram \uXXXX.
  const isControl = (code) => (code < 0x20 && code !== 0x09 && code !== 0x0a) || code === 0x7f;
  const escaped = Array.from(text.replace(/\\/g, "\\\\"), (c) => {
    const code = c.charCodeAt(0);
    return isControl(code) ? `\\u${code.toString(16).padStart(4, "0")}` : c;
  })
    .join("")
    .replace(/"""/g, '""\\"');
  return `"""\n${escaped}"""`;
}

/**
 * Texto do `.toml` de um agent (sem `model`: o agent herda o modelo da sessão).
 * @param {{ relPath: string, name: string, description: string, body: string }} p
 *   `relPath`: caminho do `.md` dentro de `agents/` (vai no cabeçalho)
 * @returns {string}
 * @throws {Error} Se o TOML gerado não devolver o mesmo texto ao ser lido
 */
export function buildAgentToml({ relPath, name, description, body }) {
  const instructions = `${body.replace(/\r\n/g, "\n").trim()}\n`;
  const text =
    `${GENERATED_TOML_HEADER}agents/${relPath}; o próximo sync sobrescreve.\n` +
    stringifyToml({ name, description }) +
    `developer_instructions = ${tomlMultiline(instructions)}\n`;
  const parsed = parseToml(text);
  if (
    parsed.name !== name ||
    parsed.description !== description ||
    parsed.developer_instructions !== instructions
  ) {
    throw new Error(`TOML do agent "${name}" não confere ao ser lido de novo`);
  }
  return text;
}

/**
 * Grava `.codex/agents/{nome}.toml` para cada agent `.md` de `.codex/agents/` (recursivo) e
 * apaga os `.toml` gerados que sobraram de agents que saíram. `.toml` sem o cabeçalho de gerado
 * é do usuário: fica, e não é sobrescrito nem quando tem o nome de um agent.
 * @param {string} ideDir - Pasta `.codex/`
 * @returns {{ written: string[], skipped: string[], removed: string[] }} nomes dos arquivos `.toml`
 * @throws {Error} Se dois agents derem o mesmo nome
 */
export function writeAgentTomls(ideDir) {
  const agentsDir = join(ideDir, "agents");
  const result = { written: [], skipped: [], removed: [] };
  if (!existsSync(agentsDir)) return result;

  const byName = new Map();
  for (const file of collectMarkdown(agentsDir)) {
    const name = codexName(file);
    const rel = relative(agentsDir, file).split(sep).join("/");
    if (byName.has(name)) {
      throw new Error(`dois agents viram "${name}" no Codex: ${byName.get(name).rel} e ${rel}`);
    }
    byName.set(name, { file, rel });
  }

  for (const [name, { file, rel }] of [...byName].sort(([a], [b]) => a.localeCompare(b))) {
    const tomlPath = join(agentsDir, `${name}.toml`);
    if (pathExists(tomlPath) && !isGenerated(tomlPath, GENERATED_TOML_HEADER)) {
      result.skipped.push(`${name}.toml`);
      continue;
    }
    const content = readFileSync(file, "utf-8");
    const description = readDescription(extractFrontmatterBlock(content)) || name;
    const toml = buildAgentToml({
      relPath: rel,
      name,
      description,
      body: bodyAfterFrontmatter(content),
    });
    writeFileSync(tomlPath, toml);
    result.written.push(`${name}.toml`);
  }

  for (const entry of readdirSync(agentsDir, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".toml")) continue;
    if (byName.has(entry.name.slice(0, -".toml".length))) continue;
    const path = join(agentsDir, entry.name);
    if (isGenerated(path, GENERATED_TOML_HEADER)) {
      rmSync(path, { force: true });
      result.removed.push(entry.name);
    }
  }
  return result;
}

/** O caminho existe, mesmo que seja um link quebrado? */
export function pathExists(path) {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}

/** `link` é um link simbólico que leva a `target` (pelo destino real ou pelo texto do link)? */
function linksTo(link, target) {
  try {
    if (!lstatSync(link).isSymbolicLink()) return false;
    if (resolve(dirname(link), readlinkSync(link)) === resolve(target)) return true;
    return realpathSync(link) === realpathSync(target);
  } catch {
    return false;
  }
}

/**
 * `.agents/skills` é o link do Jarvis para `.codex/skills` (ou a cópia marcada com
 * `COPY_MARKER`)? Uma instalação que usa `.agents/` (Gemini) escreveria através dele nas skills
 * do Codex, e quem chama deve parar antes.
 * @param {string} workspaceDir - Pasta do workspace
 * @returns {boolean}
 */
export function isCodexSkillsPath(workspaceDir) {
  const link = join(workspaceDir, ".agents", "skills");
  return (
    linksTo(link, join(workspaceDir, ".codex", "skills")) || existsSync(join(link, COPY_MARKER))
  );
}

/** 1ª linha do `COPY_MARKER` gravado com a lista do que a cópia trouxe. */
const COPY_HEADER = "# Cópia de .codex/skills feita pelo jarvis init (sem link)";

/**
 * Nomes que a cópia anterior de `.agents/skills` trouxe de `.codex/skills`, gravados no
 * `COPY_MARKER` (uma linha por nome; as linhas com `#` são comentário). Só nomes simples entram,
 * para um marcador editado à mão não apontar para fora da pasta. Com o cabeçalho `COPY_HEADER`,
 * a lista vale mesmo vazia (a cópia não trouxe nada); sem ele e sem nome válido: `null`.
 * @param {string} marker - Caminho do `COPY_MARKER`
 * @returns {Set<string> | null}
 */
function copiedNames(marker) {
  const text = readFileSync(marker, "utf-8");
  const names = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .filter((n) => n === basename(n) && !n.includes("\\") && n !== "." && n !== "..");
  if (names.length) return new Set(names);
  return text.startsWith(COPY_HEADER) ? new Set() : null;
}

/**
 * O que a cópia marcada de `.agents/skills` trouxe de `.codex/skills`: a lista do marcador ou,
 * sem ela, os nomes que existem em `.codex/skills`.
 * @param {string} link - `.agents/skills`
 * @param {string} target - `.codex/skills`
 * @returns {Set<string>}
 */
function copyOwned(link, target) {
  return (
    copiedNames(join(link, COPY_MARKER)) || new Set(existsSync(target) ? readdirSync(target) : [])
  );
}

/**
 * O que o usuário criou na cópia marcada de `.agents/skills` (o que ela não trouxe de
 * `.codex/skills`), para a migração a partir do Codex listar. Com o link, ou sem a cópia: `[]`.
 * @param {string} workspaceDir
 * @returns {string[]} nomes, em ordem
 */
export function codexCopyUserEntries(workspaceDir) {
  const link = join(workspaceDir, ".agents", "skills");
  const target = join(workspaceDir, ".codex", "skills");
  try {
    if (lstatSync(link).isSymbolicLink() || !existsSync(join(link, COPY_MARKER))) return [];
    const owned = copyOwned(link, target);
    return readdirSync(link)
      .filter((name) => name !== COPY_MARKER && !owned.has(name))
      .sort();
  } catch {
    return [];
  }
}

/**
 * Faz o Codex enxergar as skills: `.agents/skills` → `.codex/skills` (junction no Windows). Sem
 * link possível, copia e grava no `COPY_MARKER` os nomes copiados, para os próximos syncs a
 * atualizarem. Se `.agents/skills` já existe e não é o link nem a cópia do Jarvis (ex.: uma
 * instalação do Gemini), não toca. A cópia marcada é refeita a cada sync, mas só apaga o que ela
 * mesma trouxe (o que saiu de `.codex/skills` sai dela também). Uma pasta que o usuário criou
 * na cópia fica como está e volta em `kept`, e uma skill do Jarvis de mesmo nome não é copiada
 * por cima dela.
 * @param {string} workspaceDir - Pasta do workspace (a que contém `.codex/`)
 * @param {{ symlink?: typeof symlinkSync }} [deps] - Para o teste simular a falha do link
 * @returns {{ status: "linked" | "present" | "foreign" | "copied" | "missing", path: string,
 *   error?: string, kept?: string[] }}
 */
export function linkCodexSkills(workspaceDir, { symlink = symlinkSync } = {}) {
  const target = join(workspaceDir, ".codex", "skills");
  const link = join(workspaceDir, ".agents", "skills");
  const marker = join(link, COPY_MARKER);
  const path = ".agents/skills";
  if (!existsSync(target)) return { status: "missing", path };
  const copy = (kept = []) => {
    mkdirSync(link, { recursive: true });
    const copied = [];
    for (const name of readdirSync(target).sort()) {
      if (name === COPY_MARKER || kept.includes(name)) continue;
      cpSync(join(target, name), join(link, name), {
        recursive: true,
        force: true,
        dereference: true,
      });
      copied.push(name);
    }
    writeFileSync(
      marker,
      `${COPY_HEADER}: é refeita a cada sync.\n` +
        "# Ponha suas skills em .codex/skills. Abaixo, o que veio de lá (um nome por linha).\n" +
        copied.map((name) => `${name}\n`).join("")
    );
  };
  if (pathExists(link)) {
    if (linksTo(link, target)) return { status: "present", path };
    // Cópia feita por um sync anterior (o link falhou): tira o que ela trouxe e copia de novo,
    // para o que saiu de `.codex/skills` (skill inteira ou arquivo dentro dela) sair também. O
    // que o usuário criou nela fica. Marcador antigo, sem a lista: só o que existe em
    // `.codex/skills` conta como trazido.
    if (existsSync(marker)) {
      const ours = copyOwned(link, target);
      const kept = [];
      for (const name of readdirSync(link)) {
        if (name === COPY_MARKER) continue;
        if (ours.has(name)) rmSync(join(link, name), { recursive: true, force: true });
        else kept.push(name);
      }
      copy(kept);
      return kept.length
        ? { status: "copied", path, kept: kept.sort() }
        : { status: "copied", path };
    }
    return { status: "foreign", path };
  }
  mkdirSync(dirname(link), { recursive: true });
  try {
    symlink(join("..", ".codex", "skills"), link, "junction");
    return { status: "linked", path };
  } catch (error) {
    copy();
    return { status: "copied", path, error: error.code || String(error.message).split("\n")[0] };
  }
}
