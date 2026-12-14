/**
 * @fileoverview Migração entre IDEs (#279): `jarvis init --ide {destino} --from {origem}` copia
 * para a pasta da IDE nova o que é do usuário na pasta da IDE atual. A origem nunca é escrita e
 * continua funcionando; no destino, nada que já existe é sobrescrito. O resto da instalação
 * (agents, skills e workflows do framework, rules, templates) vem do sync normal, depois.
 * Nada aqui imprime valores: do `ENV.md` só as chaves `IDE` e `FLOWS_FOLDER` mudam, e dos
 * arquivos de MCP só os nomes dos servidores são lidos.
 * @module core/ide-migrate
 */

import {
  copyFileSync,
  constants as fsConstants,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { parse as parseToml } from "smol-toml";
import {
  getIDEFolder,
  getMCPTargets,
  getWorkflowsFolder,
  isIDESupported,
} from "../config/ide-config.js";
import { LOCK_FILE, SYNC_DIRS } from "../config/constants.js";
import { MCP_SERVERS } from "./mcp-config.js";
import {
  GENERATED_TOML_HEADER,
  GENERATED_YAML_HEADER,
  SKILL_NAME,
  codexCopyUserEntries,
  isGeneratedWorkflowSkill,
  pathExists,
  workflowSkillNames,
} from "./codex-assets.js";

/** Itens da raiz da pasta da IDE que são do usuário e vão inteiros para o destino. */
const USER_ITEMS = Object.freeze(["overlays", "taxonomy.md", "members.md"]);

/** Itens da raiz que o sync recria no destino (ou que a migração trata à parte). */
const INSTALL_ITEMS = Object.freeze([...SYNC_DIRS, LOCK_FILE, "AGENTS.md", "ENV.md"]);

/** `child` está dentro de `parent` (ou é ele)? */
function isInside(parent, child) {
  const rel = relative(resolve(parent), resolve(child));
  return rel === "" || (rel.split(sep)[0] !== ".." && !isAbsolute(rel));
}

/**
 * Arquivos de `dir`, recursivo, como caminhos relativos com `/`. Ocultos (`.DS_Store`) ficam de
 * fora, e link simbólico não é seguido.
 */
function filesIn(dir, prefix = "") {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...filesIn(join(dir, entry.name), rel));
    else if (entry.isFile()) out.push(rel);
  }
  return out;
}

/** `.toml` de agent gerado pelo Jarvis no Codex (o sync o refaz no destino, se for o Codex). */
function isGeneratedToml(file) {
  try {
    return file.endsWith(".toml") && readFileSync(file, "utf-8").startsWith(GENERATED_TOML_HEADER);
  } catch {
    return false;
  }
}

/**
 * Arquivos de agents, workflows e rules da origem que o framework não traz (`.md` e qualquer
 * outro formato, como `.toml`, `.rules` e `.mdc`): são do usuário e a migração não os copia (o
 * sync recria os do framework). Os `.toml` gerados pelo Jarvis ficam de fora. As cópias de rule de um overlay da origem
 * ficam de fora: o overlay é migrado e o sync as refaz no destino.
 * @returns {string[]} caminhos relativos à pasta da IDE, ordenados
 */
function userOwnedFiles(srcDir, from, frameworkRoot) {
  const overlaysDir = join(srcDir, "overlays");
  const overlays = existsSync(overlaysDir)
    ? readdirSync(overlaysDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => join(overlaysDir, d.name))
    : [];
  // Na IDE os workflows ficam numa pasta só (`commands/eng.start.md`); no framework, em
  // subpastas (`workflows/engineering/eng.start.md`): compara pelo nome do arquivo. No Kiro a
  // pasta é a `steering/`, que também guarda a cópia de cada rule (pelo nome) e `skills/`.
  const workflowsFolder = getWorkflowsFolder(from);
  const kiroSteering = workflowsFolder === "steering";
  const baseName = (rel) => rel.split("/").pop();
  const markdown = (dir) => filesIn(dir).filter((rel) => rel.endsWith(".md"));
  // No Kiro, a cópia em `steering/` de uma rule (do framework, da própria origem ou de um
  // overlay) não é um workflow do usuário: a rule já é tratada pela pasta dela.
  const ruleDirs = kiroSteering
    ? [
        join(frameworkRoot, "rules"),
        join(srcDir, "rules"),
        ...overlays.map((o) => join(o, "rules")),
      ]
    : [];
  const frameworkWorkflows = new Set(
    [markdown(join(frameworkRoot, "workflows")), ...ruleDirs.map(markdown)].flat().map(baseName)
  );
  const pairs = [
    ["agents", "agents"],
    [workflowsFolder, "workflows"],
    ["rules", "rules"],
    ["rules-on-demand", "rules-on-demand"],
  ];
  const own = [];
  for (const [ideSub, frameworkSub] of pairs) {
    for (const rel of filesIn(join(srcDir, ideSub))) {
      if (isGeneratedToml(join(srcDir, ideSub, rel))) continue;
      if (kiroSteering && frameworkSub === "workflows" && rel.startsWith("skills/")) continue;
      const fromFramework =
        frameworkSub === "workflows"
          ? frameworkWorkflows.has(baseName(rel))
          : existsSync(join(frameworkRoot, frameworkSub, rel));
      if (fromFramework) continue;
      if (overlays.some((o) => existsSync(join(o, ideSub, rel)))) continue;
      own.push(`${ideSub}/${rel}`);
    }
  }
  return own.sort();
}

/**
 * Nomes dos servidores de MCP do arquivo (só as chaves; os valores nunca são guardados).
 * @returns {string[] | null} `null` se o arquivo não pôde ser lido
 */
function serverNames(file, target) {
  try {
    const text = readFileSync(file, "utf-8").replace(/^\uFEFF/, "");
    const data = target.format === "toml" ? parseToml(text) : JSON.parse(text);
    const servers = data?.[target.key];
    if (servers === undefined) return [];
    if (servers === null || typeof servers !== "object" || Array.isArray(servers)) return null;
    return Object.keys(servers);
  } catch {
    return null;
  }
}

/**
 * Calcula a migração sem escrever nada.
 * @param {{ workspaceDir: string, from: string, to: string, frameworkRoot: string }} p
 * @returns {{
 *   from: string, to: string, workspaceDir: string, srcDir: string, destDir: string,
 *   env: { src: string, dest: string },
 *   copy: { name: string, src: string, dest: string }[],
 *   notMigrated: string[],
 *   userFiles: string[],
 *   mcpManual: { file: string, servers: string[] }[],
 *   mcpUnreadable: string[],
 * }} `copy`: itens a copiar (nome relativo à pasta da IDE); `notMigrated`: o resto da raiz da
 *   origem, só nomes; `userFiles`: arquivos próprios em agents, workflows e rules (em qualquer
 *   formato, menos os ocultos e os `.toml` gerados) e, com origem Codex sem link, o que o
 *   usuário criou na cópia `.agents/skills` (`.agents/skills/{nome}`), que não são copiados (só avisados); `mcpManual`: servidores de MCP da origem que o Jarvis não grava (copiar à
 *   mão); `mcpUnreadable`: arquivos de MCP da origem que não puderam ser lidos.
 * @throws {Error} IDE não suportada, origem igual ao destino ou origem sem `ENV.md`
 */
export function planIdeMigration({ workspaceDir, from, to, frameworkRoot }) {
  for (const ide of [from, to]) {
    if (!isIDESupported(ide)) throw new Error(`IDE não suportada: "${ide}"`);
  }
  const srcDir = join(workspaceDir, `.${getIDEFolder(from)}`);
  const destDir = join(workspaceDir, `.${getIDEFolder(to)}`);
  if (resolve(srcDir) === resolve(destDir)) {
    throw new Error(`a origem e o destino são a mesma pasta (.${getIDEFolder(to)}/)`);
  }
  const env = { src: join(srcDir, "ENV.md"), dest: join(destDir, "ENV.md") };
  if (!existsSync(env.src)) {
    throw new Error(`.${getIDEFolder(from)}/ENV.md não existe: não há instalação para migrar`);
  }

  const copy = [];
  for (const name of USER_ITEMS) {
    if (pathExists(join(srcDir, name))) {
      copy.push({ name, src: join(srcDir, name), dest: join(destDir, name) });
    }
  }

  // Skills do usuário: as que o framework não traz e que não são geradas de workflow.
  const skillsDir = join(srcDir, "skills");
  if (existsSync(skillsDir)) {
    const generated = workflowSkillNames(join(frameworkRoot, "workflows"));
    for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
      const { name } = entry;
      if (!entry.isDirectory() || !SKILL_NAME.test(name)) continue;
      if (!existsSync(join(skillsDir, name, "SKILL.md"))) continue;
      if (existsSync(join(frameworkRoot, "skills", name)) || generated.has(name)) continue;
      // Gerada de um workflow do usuário (origem Codex): o workflow não é copiado, e a skill
      // apontaria para um arquivo que não existe no destino.
      if (isGeneratedWorkflowSkill(join(skillsDir, name))) continue;
      copy.push({
        name: `skills/${name}`,
        src: join(skillsDir, name),
        dest: join(destDir, "skills", name),
      });
    }
  }

  const known = new Set([...INSTALL_ITEMS, ...USER_ITEMS, getWorkflowsFolder(from)]);
  const notMigrated = readdirSync(srcDir)
    .filter((name) => !known.has(name))
    .sort();

  const jarvisServers = new Set(MCP_SERVERS.map((s) => s.name));
  const mcpManual = [];
  const mcpUnreadable = [];
  const destFiles = new Set(getMCPTargets(to).map((t) => t.path));
  for (const target of getMCPTargets(from)) {
    if (target.path.startsWith("~/") || destFiles.has(target.path)) continue;
    const file = join(workspaceDir, target.path);
    if (!existsSync(file)) continue;
    const names = serverNames(file, target);
    if (names === null) {
      mcpUnreadable.push(target.path);
      continue;
    }
    const servers = names.filter((n) => !jarvisServers.has(n)).sort();
    if (servers.length > 0) mcpManual.push({ file: target.path, servers });
  }

  return {
    from,
    to,
    workspaceDir,
    srcDir,
    destDir,
    env,
    copy,
    notMigrated,
    // No Codex sem link, o que o usuário criou na cópia `.agents/skills` também é dele (o
    // caminho é relativo ao workspace, não à pasta da IDE).
    userFiles: [
      ...userOwnedFiles(srcDir, from, frameworkRoot),
      ...(from === "codex"
        ? codexCopyUserEntries(workspaceDir).map((name) => `.agents/skills/${name}`)
        : []),
    ],
    mcpManual,
    mcpUnreadable,
  };
}

/**
 * Texto do `ENV.md` do destino: o da origem com `IDE` e `FLOWS_FOLDER` trocados (as duas chaves
 * derivadas da IDE, pelo template do `ENV.md`). As demais linhas ficam iguais, byte a byte.
 * Sem a linha `IDE=`, ela é acrescentada no fim; sem `FLOWS_FOLDER=`, nada é acrescentado.
 * @param {string} text - Conteúdo do `ENV.md` da origem
 * @param {string} to - IDE de destino
 * @returns {string}
 */
export function migrateEnvText(text, to) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  let out = text;
  if (/^IDE=[^\r\n]*/m.test(out)) {
    out = out.replace(/^IDE=[^\r\n]*/m, `IDE=${to}`);
  } else {
    out = `${out}${out === "" || out.endsWith("\n") ? "" : eol}IDE=${to}${eol}`;
  }
  return out.replace(/^FLOWS_FOLDER=[^\r\n]*/m, `FLOWS_FOLDER=${getWorkflowsFolder(to)}`);
}

/**
 * `agents/openai.yaml` gerado pelo Jarvis numa skill do Codex: só o Codex o usa, e o sync o refaz
 * se o destino for o Codex. O do usuário (sem a marca na 1ª linha) é copiado.
 */
function isGeneratedYaml(file) {
  if (!file.endsWith(`${sep}agents${sep}openai.yaml`)) return false;
  try {
    return readFileSync(file, "utf-8").startsWith(GENERATED_YAML_HEADER);
  } catch {
    return false;
  }
}

/**
 * Copia `src` para `dest` sem sobrescrever: arquivo por arquivo, e link simbólico como link (o
 * mesmo texto, para um overlay ligado por link continuar ligado). O `agents/openai.yaml` gerado
 * fica de fora.
 */
function copyTree(src, dest, report, workspaceDir) {
  const rel = (p) => relative(workspaceDir, p).split(sep).join("/");
  const stat = lstatSync(src);
  if (pathExists(dest) && !stat.isDirectory()) {
    report.skipped.push(rel(dest));
    return;
  }
  if (stat.isSymbolicLink()) {
    mkdirSync(dirname(dest), { recursive: true });
    symlinkSync(readlinkSync(src), dest);
    report.copied.push(rel(dest));
  } else if (stat.isDirectory()) {
    if (pathExists(dest) && !lstatSync(dest).isDirectory()) {
      report.skipped.push(rel(dest));
      return;
    }
    const created = !pathExists(dest);
    mkdirSync(dest, { recursive: true });
    for (const name of readdirSync(src))
      copyTree(join(src, name), join(dest, name), report, workspaceDir);
    // Pasta que só tinha o `openai.yaml` gerado (pulado): não deixa a pasta vazia no destino.
    if (created && readdirSync(dest).length === 0 && readdirSync(src).length > 0)
      rmSync(dest, { recursive: true });
  } else if (stat.isFile()) {
    if (isGeneratedYaml(src)) return;
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(src, dest, fsConstants.COPYFILE_EXCL);
    report.copied.push(rel(dest));
  }
}

/**
 * Aplica o plano de `planIdeMigration`. Nunca escreve na pasta de origem e nunca sobrescreve um
 * arquivo do destino (o que já existe vai para `skipped`).
 * @param {ReturnType<typeof planIdeMigration>} plan
 * @returns {{ copied: string[], skipped: string[], errors: string[] }} caminhos relativos ao
 *   workspace; `errors` traz o item e o código do erro, sem conteúdo de arquivo
 */
export function applyIdeMigration(plan) {
  const { workspaceDir, srcDir, destDir, env } = plan;
  const report = { copied: [], skipped: [], errors: [] };
  const rel = (p) => relative(workspaceDir, p).split(sep).join("/");
  const guard = (dest) => {
    if (!isInside(destDir, dest) || isInside(srcDir, dest)) {
      throw new Error(`destino fora da pasta da IDE nova: ${rel(dest)}`);
    }
  };

  try {
    guard(env.dest);
    if (pathExists(env.dest)) {
      report.skipped.push(rel(env.dest));
    } else {
      mkdirSync(destDir, { recursive: true });
      writeFileSync(env.dest, migrateEnvText(readFileSync(env.src, "utf-8"), plan.to), {
        flag: "wx",
      });
      report.copied.push(rel(env.dest));
    }
  } catch (error) {
    report.errors.push(`${rel(env.dest)}: ${error.code || error.message}`);
  }

  for (const item of plan.copy) {
    try {
      guard(item.dest);
      copyTree(item.src, item.dest, report, workspaceDir);
    } catch (error) {
      report.errors.push(`${rel(item.dest)}: ${error.code || error.message}`);
    }
  }
  return report;
}
