import {
  existsSync,
  mkdirSync,
  cpSync,
  readdirSync,
  renameSync,
  readFileSync,
  realpathSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { execSync } from "node:child_process";
import { join, relative, basename, dirname, sep } from "node:path";
import { getFrameworkRoot } from "../utils/paths.js";
import { getIDEFolder } from "../config/ide-config.js";
import { extractFrontmatterBlock, readDescription } from "../utils/frontmatter.js";
import { readCompanyProfile } from "./company-profile.js";
import {
  linkCodexSkills,
  writeAgentTomls,
  writeOpenAIYaml,
  writeWorkflowSkills,
} from "./codex-assets.js";
import { isRuleEnabled } from "./profile-filter.js";
import {
  SYNC_DIRS,
  SYNC_ROOT_FILES,
  SYNC_EXCLUDE,
  OBSOLETE_PATHS,
  LOCK_FILE,
  OPENCODE_MODEL_MAP,
  OPENCODE_DEFAULT_PERMISSIONS,
} from "../config/constants.js";

/**
 * Indica se um arquivo de uma pasta de SYNC_DIRS fica de fora da cópia para a IDE
 * (documentação de pasta, ver SYNC_EXCLUDE).
 * @param {string} dir - Pasta de SYNC_DIRS (ex.: "workflows")
 * @param {string} relPath - Caminho relativo à pasta, com `/` (vazio para a própria pasta)
 * @returns {boolean}
 */
export function isExcludedFromSync(dir, relPath) {
  const rules = SYNC_EXCLUDE[dir];
  return rules ? rules.some((re) => re.test(relPath)) : false;
}

export function syncAssets(targetDir, ide, opts = {}) {
  const frameworkRoot = getFrameworkRoot();
  const ideDir = join(targetDir, `.${getIDEFolder(ide)}`);
  const result = { copied: [], skipped: [], errors: [] };

  if (!opts.dryRun) {
    mkdirSync(ideDir, { recursive: true });
  }

  for (const dir of SYNC_DIRS) {
    const src = join(frameworkRoot, dir);
    // Se for "workflows" e a IDE usa outro nome, usa o nome configurado
    const destDirName = dir === "workflows" && opts.workflowsFolder ? opts.workflowsFolder : dir;
    const dest = join(ideDir, destDirName);

    if (!existsSync(src)) {
      result.skipped.push(`${dir}/ (não existe no framework)`);
      continue;
    }

    try {
      if (!opts.dryRun) {
        cpSync(src, dest, {
          recursive: true,
          force: opts.force ?? true,
          filter: (srcPath) =>
            !isExcludedFromSync(dir, relative(src, srcPath).split(sep).join("/")),
        });
      }
      result.copied.push(`${destDirName}/`);
    } catch (err) {
      result.errors.push(`${destDirName}/: ${err.message}`);
    }
  }

  // RuleResolver (#199): rules/ e rules-on-demand/ do overlay do perfil ativo por cima das do core.
  applyRuleOverlay(ideDir, result, { dryRun: opts.dryRun });

  // Copy root files to IDE folder
  for (const file of SYNC_ROOT_FILES) {
    const src = join(frameworkRoot, file);
    const dest = join(ideDir, file);

    if (!existsSync(src)) continue;

    if (existsSync(dest) && !opts.force) {
      result.skipped.push(`${file} (já existe)`);
      continue;
    }

    try {
      if (!opts.dryRun) {
        cpSync(src, dest);
      }
      result.copied.push(file);
    } catch (err) {
      result.errors.push(`${file}: ${err.message}`);
    }
  }

  // Flatten workflows subfolders — todas as IDEs requerem arquivos na raiz sem subpastas.
  // No Kiro a pasta de workflows é a própria steering/, onde o transformKiroAssets grava
  // steering/skills/: achatá-la no upgrade soltava os skill-*.md na raiz (#83).
  const workflowsDest = join(ideDir, opts.workflowsFolder || "workflows");
  if (existsSync(workflowsDest)) {
    const moved = flattenDir(workflowsDest, undefined, ide === "kiro" ? ["skills"] : []);
    if (moved > 0) result.copied.push(`(flatten) ${moved} workflows movidos para raiz`);
  }

  // Cleanup leftover metrics skill copies from older installs
  const legacyMetricsDir = join(ideDir, "metrics");
  if (existsSync(legacyMetricsDir) && !opts.dryRun) {
    try {
      rmSync(legacyMetricsDir, { recursive: true, force: true });
      result.copied.push(`(cleanup) .${ide}/metrics/ removed`);
    } catch {}
  }

  // Cleanup de caminhos que saíram do framework (lista explícita em OBSOLETE_PATHS)
  for (const obsolete of OBSOLETE_PATHS) {
    const obsoletePath = join(ideDir, obsolete);
    if (existsSync(obsoletePath) && !opts.dryRun) {
      try {
        rmSync(obsoletePath, { recursive: true, force: true });
        result.copied.push(`(cleanup) .${getIDEFolder(ide)}/${obsolete} removed`);
      } catch {}
    }

    // Workflows ficam achatados na pasta de workflows da IDE (ex: .claude/commands/),
    // então o caminho do framework nunca existe lá: remove pelo nome exato do arquivo.
    if (!obsolete.startsWith("workflows/")) continue;
    const flatPath = join(workflowsDest, basename(obsolete));
    if (existsSync(flatPath) && !opts.dryRun) {
      try {
        rmSync(flatPath, { force: true });
        result.copied.push(`(cleanup) .${getIDEFolder(ide)}/${relative(ideDir, flatPath)} removed`);
      } catch {}
    }
  }

  if (!opts.dryRun) {
    writeLockFile(targetDir, ideDir, ide, frameworkRoot);
  }

  // RTK: detectar e reconciliar RTK_ENABLED + rtk-rules.md
  if (!opts.dryRun) {
    const rtkResult = reconcileRtk(ideDir, targetDir, ide, { keepEnvValues: opts.keepEnvValues });
    if (rtkResult) result.copied.push(rtkResult);
  }

  // Codex (#279): skills dos workflows, agents/openai.yaml, agents em TOML e o link das skills
  if (ide === "codex" && !opts.dryRun) {
    transformCodexAssets(ideDir, targetDir, opts.workflowsFolder || "workflows", result);
  }

  // Kiro: gerar steering files (workflows já estão em steering/, processar rules e skills)
  if (ide === "kiro" && !opts.dryRun) {
    const kiroDir = ideDir;
    transformKiroAssets(kiroDir, targetDir);
    result.copied.push("(kiro) steering files gerados para workflows, rules e skills");

    generateKiroMcpConfig(targetDir, kiroDir);
    result.copied.push("(kiro) .kiro/settings/mcp.json verificado");
  }

  // OpenCode: transformar frontmatter de agents e commands + gerar opencode.json
  if (ide === "opencode" && !opts.dryRun) {
    const ocAgentsDir = join(ideDir, "agents");
    transformOpenCodeAgents(ocAgentsDir);
    result.copied.push("(opencode) agents transformados para formato OpenCode");

    const ocCommandsDir = join(ideDir, opts.workflowsFolder || "commands");
    transformOpenCodeCommands(ocCommandsDir);
    result.copied.push("(opencode) commands transformados para formato OpenCode");

    generateOpenCodeConfig(targetDir);
    result.copied.push("(opencode) opencode.json gerado na raiz");
  }

  return result;
}

/**
 * Gera o que o Codex lê a partir do que o sync copiou (ver `codex-assets.js`). Cada passo tem o
 * seu `try`: a falha de um vai para `result.errors` e não impede os outros.
 * @param {string} ideDir - `.codex/`
 * @param {string} targetDir - Pasta do workspace
 * @param {string} workflowsFolder - Pasta de workflows dentro de `.codex/`
 * @param {{ copied: string[], skipped: string[], errors: string[] }} result
 */
function transformCodexAssets(ideDir, targetDir, workflowsFolder, result) {
  const step = (label, fn) => {
    try {
      fn();
    } catch (err) {
      result.errors.push(`(codex) ${label}: ${err.message}`);
    }
  };
  step("skills dos workflows", () => {
    const { written, skipped, removed, invalid } = writeWorkflowSkills(ideDir, workflowsFolder);
    result.copied.push(`(codex) ${written.length} skills geradas a partir dos workflows`);
    for (const name of skipped) {
      result.skipped.push(`(codex) skills/${name}/ (já existe e não foi gerada pelo Jarvis)`);
    }
    for (const file of invalid) {
      result.skipped.push(
        `(codex) ${workflowsFolder}/${file}: nome inválido para o Codex (use letras minúsculas, números, hífen e ponto); a skill não foi gerada`
      );
    }
    for (const name of removed)
      result.copied.push(`(codex) skills/${name}/ removida (workflow saiu)`);
  });
  step("agents/openai.yaml", () => {
    const { written, skipped, removedLegacy } = writeOpenAIYaml(join(ideDir, "skills"));
    result.copied.push(`(codex) agents/openai.yaml gerado em ${written.length} skills`);
    for (const name of skipped) {
      result.skipped.push(
        `(codex) skills/${name}/agents/openai.yaml (não foi gerado pelo Jarvis)`
      );
    }
    if (removedLegacy.length > 0) {
      result.copied.push(
        `(codex) ${removedLegacy.length} openai.yaml antigos removidos da raiz das skills`
      );
    }
  });
  step("agents em TOML", () => {
    const { written, skipped, removed } = writeAgentTomls(ideDir);
    result.copied.push(`(codex) ${written.length} agents gerados em agents/*.toml`);
    for (const file of skipped) {
      result.skipped.push(`(codex) agents/${file} (não foi gerado pelo Jarvis)`);
    }
    for (const file of removed) result.copied.push(`(codex) agents/${file} removido (agent saiu)`);
  });
  step(".agents/skills", () => {
    const link = linkCodexSkills(targetDir);
    const messages = {
      linked: "(codex) link .agents/skills → .codex/skills criado",
      present: "(codex) link .agents/skills → .codex/skills verificado",
      copied: "(codex) .agents/skills copiado de .codex/skills (o sistema não deixou criar o link)",
    };
    if (messages[link.status]) result.copied.push(messages[link.status]);
    for (const name of link.kept || []) {
      result.skipped.push(
        `(codex) .agents/skills/${name}: não veio de .codex/skills e ficou como está (a cópia é refeita a cada sync; ponha suas skills em .codex/skills)`
      );
    }
    if (link.status === "foreign") {
      result.skipped.push(
        "(codex) .agents/skills já existe e não é o link do Codex (ex.: a pasta do Gemini): o Codex não vai achar as skills do Jarvis até ela sair do caminho"
      );
    }
  });
}

/** Pastas do overlay que a IDE carrega sozinha e por isso são resolvidas aqui, na instalação. */
const OVERLAY_RULE_DIRS = Object.freeze(["rules", "rules-on-demand"]);

/**
 * Como `collectMdFiles`, mas inclui links simbólicos para arquivo (o `Dirent` de um link não é
 * `isFile()`), para o `realpath` decidir se o alvo está dentro do overlay. Link para pasta não é seguido.
 */
function collectOverlayFiles(dir, acc) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectOverlayFiles(full, acc);
    else if ((entry.isFile() || entry.isSymbolicLink()) && entry.name.endsWith(".md"))
      acc.push(full);
  }
}

/**
 * Linha `> Overlay: {perfil} (forked_from …)` logo depois do frontmatter (ou na primeira linha,
 * sem frontmatter): quem abre `.{ide}/rules/` vê que a cópia veio do overlay e onde editar.
 * @param {string} content - Conteúdo do arquivo do overlay (não é alterado lá)
 * @param {string} profile
 * @returns {string}
 */
export function withOverlayMarker(rawContent, profile) {
  // CRLF (fork editado no Windows) vira LF: a IDE lê igual e o frontmatter é reconhecido.
  const content = rawContent.replace(/\r\n?/g, "\n");
  const block = extractFrontmatterBlock(content);
  const forked = block === null ? null : /^forked_from:\s*(.+)$/m.exec(block);
  const marker = `> Overlay: ${profile} (forked_from ${forked ? forked[1].trim() : "sem carimbo"})`;
  if (block === null) return `${marker}\n\n${content}`;
  const fenceEnd = content.indexOf("\n---", 3);
  const lineEnd = content.indexOf("\n", fenceEnd + 1);
  if (lineEnd === -1) return `${content}\n\n${marker}\n`;
  const head = content.slice(0, lineEnd + 1);
  const tail = content.slice(lineEnd + 1).replace(/^\n+/, "");
  return `${head}\n${marker}\n\n${tail}`;
}

/** A marcação exatamente como `withOverlayMarker` a escreve; captura o perfil. */
const OVERLAY_MARKER = /^> Overlay: ([a-z0-9][a-z0-9-]*) \(forked_from .*\)$/;

/**
 * Lê a marcação de overlay de uma cópia na IDE: só vale na posição em que `withOverlayMarker` a
 * grava (primeira linha útil depois do frontmatter, ou a primeira linha do arquivo) e no formato
 * exato. Uma rule própria que cite a marcação no corpo não é confundida com uma cópia do overlay.
 * @param {string} rawContent
 * @returns {string | null} o perfil da marcação, ou `null`
 */
export function readOverlayMarker(rawContent) {
  const content = rawContent.replace(/\r\n?/g, "\n");
  let rest = content;
  if (extractFrontmatterBlock(content) !== null) {
    const fenceEnd = content.indexOf("\n---", 3);
    const lineEnd = content.indexOf("\n", fenceEnd + 1);
    rest = lineEnd === -1 ? "" : content.slice(lineEnd + 1);
  }
  const first = rest.split("\n").find((line) => line.trim() !== "");
  const match = first ? OVERLAY_MARKER.exec(first) : null;
  return match ? match[1] : null;
}

/**
 * Cópia na IDE marcada `> Overlay: …` que o overlay **ativo** não tem é de outro perfil (ou saiu do
 * overlay à mão). Sem isto, a IDE continuaria carregando a regra de uma empresa inativa, inclusive
 * quando só este passo roda (`jarvis fork`, reaplicação do upgrade), sem o `cpSync` do core antes.
 * Se o core tem o arquivo, a cópia volta a ser a do core; senão, é removida. Só a IDE é tocada.
 */
function removeOrphanOverlayRules(ideDir, overlayDir, result, { dryRun, frameworkRoot }) {
  for (const dir of OVERLAY_RULE_DIRS) {
    const ideRules = join(ideDir, dir);
    if (!existsSync(ideRules)) continue;
    const files = [];
    collectMdFiles(ideRules, files);
    for (const file of files) {
      const marker = readOverlayMarker(readFileSync(file, "utf-8"));
      if (marker === null) continue;
      const rel = relative(ideRules, file);
      if (existsSync(join(overlayDir, dir, rel))) continue; // o overlay ativo a recopia em seguida
      const shown = `${dir}/${rel.split(sep).join("/")}`;
      const core = join(frameworkRoot, dir, rel);
      if (existsSync(core)) {
        if (!dryRun) cpSync(core, file);
        result.copied.push(`(overlay) ${shown}: voltou ao core (era do perfil ${marker})`);
      } else {
        if (!dryRun) rmSync(file, { force: true });
        result.copied.push(`(overlay) ${shown}: órfã removida da IDE (era do perfil ${marker})`);
      }
    }
  }
}

/**
 * RuleResolver (#199). Lê `COMPANY_PROFILE` do `.{ide}/ENV.md` (vazio, inválido ou sem ENV.md →
 * `stark-industries`), garante a pasta `overlays/{perfil}/` e copia por cima de `.{ide}/rules/` e
 * `.{ide}/rules-on-demand/` cada `.md` do overlay com o mesmo caminho relativo, marcado.
 * Workflows, skills, agentes e templates não passam por aqui: a rule de precedência os resolve na chamada.
 *
 * Única escrita em `overlays/`: criar a pasta vazia do perfil. Nenhum arquivo é gravado, alterado
 * ou apagado dentro dela. Caminho que resolve (realpath) para fora do overlay é ignorado com aviso.
 * @param {string} ideDir - Pasta da IDE (ex.: `{workspace}/.claude`)
 * @param {{ copied: string[], skipped: string[], errors: string[] }} result - Acumulador do sync
 * @param {{ dryRun?: boolean, frameworkRoot?: string, envText?: string }} [opts] - `envText`: o
 *   ENV.md já lido (o `jarvis rules sync` passa o mesmo de onde veio o perfil); sem ele, lê o da IDE
 * @returns {string} O perfil ativo
 */
export function applyRuleOverlay(ideDir, result, { dryRun = false, frameworkRoot, envText } = {}) {
  if (envText === undefined) {
    const envPath = join(ideDir, "ENV.md");
    envText = existsSync(envPath) ? readFileSync(envPath, "utf-8") : undefined;
  }
  const { profile, warning } = readCompanyProfile(envText);
  if (warning) result.skipped.push(`(overlay) ${warning}`);

  const overlayDir = join(ideDir, "overlays", profile);
  removeOrphanOverlayRules(ideDir, overlayDir, result, {
    dryRun,
    frameworkRoot: frameworkRoot ?? getFrameworkRoot(),
  });

  if (!existsSync(overlayDir)) {
    if (!dryRun) mkdirSync(overlayDir, { recursive: true });
    result.copied.push(`Overlay ${profile}: pasta ${dryRun ? "seria criada" : "criada"}`);
    return profile;
  }

  const overlayRoot = realpathSync(overlayDir);
  for (const dir of OVERLAY_RULE_DIRS) {
    const srcDir = join(overlayDir, dir);
    if (!existsSync(srcDir)) continue;
    const files = [];
    collectOverlayFiles(srcDir, files);
    for (const file of files) {
      const rel = relative(srcDir, file);
      const shown = `${dir}/${rel.split(sep).join("/")}`;
      let real;
      try {
        real = realpathSync(file);
      } catch {
        result.skipped.push(`(overlay) ${shown}: link quebrado, ignorado`);
        continue;
      }
      if (!real.startsWith(overlayRoot + sep)) {
        result.skipped.push(`(overlay) ${shown}: aponta para fora do overlay, ignorado`);
        continue;
      }
      try {
        const content = readFileSync(file, "utf-8");
        const dest = join(ideDir, dir, rel);
        if (!dryRun) {
          mkdirSync(dirname(dest), { recursive: true });
          writeFileSync(dest, withOverlayMarker(content, profile), "utf-8");
        }
        result.copied.push(`(overlay) ${shown}`);
      } catch (err) {
        result.errors.push(`(overlay) ${shown}: ${err.message}`);
      }
    }
  }
  return profile;
}

/**
 * Passo 8 do `/jarvis-init` pelo CLI (#102): sincroniza `.{ide}/rules/` e `.{ide}/rules-on-demand/`.
 * Candidatos de cada pasta: todo `.md` do core mais os do overlay ativo que o core não tem. O arquivo
 * efetivo é o do overlay, se existir (e estiver dentro dele), senão o do core. Toda rule entra, menos
 * as duas exceções de `isRuleEnabled`, decididas pelo nome do arquivo, sem ler o conteúdo (#263).
 * Entra → copia do core (o do overlay já foi gravado, marcado, por `applyRuleOverlay`); não entra →
 * sai da IDE. Arquivo da IDE que não é candidato não é tocado.
 * @param {string} ideDir - Pasta da IDE (ex.: `{workspace}/.claude`)
 * @param {{ ARTIFACT_STYLE?: string }} [profile] - `ARTIFACT_STYLE` vazio = `ai-generated`
 * @param {{ rtkEnabled?: boolean, frameworkRoot?: string, dryRun?: boolean, envText?: string }} [opts]
 * @returns {{ companyProfile: string, copied: Record<string, number>, removed: number,
 *   fromOverlay: number, folderCreated: boolean, warnings: string[], errors: string[] }}
 */
export function syncRulesForProfile(
  ideDir,
  profile = {},
  { rtkEnabled = false, frameworkRoot = getFrameworkRoot(), dryRun = false, envText } = {}
) {
  const overlayResult = { copied: [], skipped: [], errors: [] };
  const companyProfile = applyRuleOverlay(ideDir, overlayResult, {
    dryRun,
    frameworkRoot,
    envText,
  });
  const overlayDir = join(ideDir, "overlays", companyProfile);
  const overlayRoot = existsSync(overlayDir) ? realpathSync(overlayDir) : null;
  const out = {
    companyProfile,
    copied: {},
    removed: 0,
    fromOverlay: 0,
    folderCreated: overlayResult.copied.some((line) =>
      line.startsWith(`Overlay ${companyProfile}:`)
    ),
    warnings: overlayResult.skipped,
    errors: overlayResult.errors,
  };

  // No Kiro, a IDE carrega steering/ (cópia de rules/ feita pelo transformKiroAssets): o filtro
  // mantém o steering de cada rule junto com ela (#83).
  const kiro = basename(ideDir) === ".kiro";

  for (const dir of OVERLAY_RULE_DIRS) {
    out.copied[dir] = 0;
    // caminho relativo (com `sep` do sistema) → arquivo do overlay válido, se houver
    const fromOverlay = new Map();
    if (overlayRoot && existsSync(join(overlayDir, dir))) {
      const files = [];
      collectOverlayFiles(join(overlayDir, dir), files);
      for (const file of files) {
        try {
          if (realpathSync(file).startsWith(overlayRoot + sep))
            fromOverlay.set(relative(join(overlayDir, dir), file), file);
        } catch {
          // link quebrado: applyRuleOverlay já avisou; vale o core
        }
      }
    }
    // Fork do overlay num caminho de rule que saiu do framework (OBSOLETE_PATHS), como as rules que
    // foram para rules-on-demand/ na #263: ele entra como rule só da empresa e não vale onde o core
    // está agora. Só os arquivos válidos do overlay (os que são copiados) avisam. Numa pasta que
    // saiu do framework, a rule pode ser própria da empresa: o aviso só pede para conferir. Quem
    // grava no overlay é o /jarvis-fork.
    for (const rel of fromOverlay.keys()) {
      const relPath = `${dir}/${rel.split(sep).join("/")}`;
      const shown = `overlays/${companyProfile}/${relPath}`;
      if (OBSOLETE_PATHS.includes(relPath)) {
        out.warnings.push(
          `${shown}: fork num caminho que saiu do framework, copiado como rule só da empresa. Mova-o para o caminho novo ou apague-o (veja o CHANGELOG).`
        );
        continue;
      }
      const folder = OBSOLETE_PATHS.map((p) => p.replace(/\/$/, "")).find((p) =>
        relPath.startsWith(`${p}/`)
      );
      if (folder) {
        out.warnings.push(
          `${shown}: rule numa pasta que saiu do framework (${folder}/), copiada como rule só da empresa. Confira se ela ainda serve (veja o CHANGELOG).`
        );
      }
    }
    const coreDir = join(frameworkRoot, dir);
    const coreFiles = [];
    if (existsSync(coreDir)) collectMdFiles(coreDir, coreFiles);
    const candidates = new Set([
      ...coreFiles.map((file) => relative(coreDir, file)),
      ...fromOverlay.keys(),
    ]);

    for (const rel of [...candidates].sort()) {
      const overlayFile = fromOverlay.get(rel);
      const source = overlayFile ?? join(coreDir, rel);
      const dest = join(ideDir, dir, rel);
      try {
        if (isRuleEnabled(rel, { artifactStyle: profile.ARTIFACT_STYLE, rtkEnabled })) {
          if (!overlayFile && !dryRun) {
            mkdirSync(dirname(dest), { recursive: true });
            cpSync(source, dest);
          }
          out.copied[dir]++;
          if (overlayFile) out.fromOverlay++;
          if (kiro && dir === "rules" && !dryRun && existsSync(dest))
            writeKiroRuleSteering(ideDir, dest);
        } else if (existsSync(dest)) {
          if (!dryRun) rmSync(dest, { force: true });
          out.removed++;
        }
        if (kiro && dir === "rules" && !dryRun && !existsSync(dest)) {
          const name = basename(rel);
          if (name !== "AGENTS.md" && name !== "README.md")
            rmSync(join(ideDir, "steering", name), { force: true });
        }
      } catch (err) {
        out.errors.push(`${dir}/${rel.split(sep).join("/")}: ${err.message}`);
      }
    }
  }
  return out;
}

/**
 * O `rtk` (Token Killer) está no PATH e responde ao `rtk gain --help`?
 * @returns {boolean}
 */
export function rtkAvailable() {
  try {
    execSync("rtk gain --help 2>/dev/null", { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/**
 * Detecta RTK no PATH e reconcilia RTK_ENABLED no ENV.md + rtk-rules.md na IDE.
 * - RTK encontrado → RTK_ENABLED=true no ENV.md, mantém rule
 * - RTK não encontrado → remove rtk-rules.md da IDE, mantém RTK_ENABLED=false
 * - `keepEnvValues` (jarvis init --upgrade): não troca RTK_ENABLED=false por true, porque o
 *   upgrade só acrescenta chaves novas; acrescentar RTK_ENABLED quando ela não existe continua valendo
 * @returns {string|null} mensagem de log ou null se nenhuma ação
 */
function reconcileRtk(ideDir, targetDir, ide, { keepEnvValues = false } = {}) {
  const rtkRulePath = join(ideDir, "rules", "rtk-rules.md");
  const envPath = join(ideDir, "ENV.md");
  const hasRtk = rtkAvailable();

  if (hasRtk) {
    // Ativar RTK_ENABLED no ENV.md se existir e estiver false
    if (existsSync(envPath)) {
      let env = readFileSync(envPath, "utf-8");
      if (env.includes("RTK_ENABLED=false") && !keepEnvValues) {
        env = env.replace("RTK_ENABLED=false", "RTK_ENABLED=true");
        writeFileSync(envPath, env, "utf-8");
        return "(rtk) detectado — RTK_ENABLED=true no ENV.md";
      }
      if (!env.includes("RTK_ENABLED")) {
        // Moldura do ENV-template (#189): o /jarvis-init não aponta o bloco como separador antigo.
        const bar =
          "# =============================================================================";
        env =
          env.trimEnd() + `\n\n${bar}\n# RTK — Token Killer (opcional)\n${bar}\nRTK_ENABLED=true\n`;
        writeFileSync(envPath, env, "utf-8");
        return "(rtk) detectado — RTK_ENABLED=true adicionado ao ENV.md";
      }
    }
    return null; // já estava true
  }

  // RTK não encontrado — remover rule se foi copiada
  if (existsSync(rtkRulePath)) {
    rmSync(rtkRulePath);
    return "(rtk) não detectado — rtk-rules.md removida de rules/";
  }
  return null;
}

/**
 * Resolve o model Jarvis para formato OpenCode (provider/model-id).
 * @param {string} model - Model no formato Jarvis (ex: "opus", "claude-sonnet-5")
 * @returns {string} Model no formato OpenCode (ex: "anthropic/claude-opus-5-5")
 */
function resolveOpenCodeModel(model) {
  const trimmed = model.trim();
  if (trimmed.includes("/")) return trimmed; // já no formato provider/model
  if (OPENCODE_MODEL_MAP[trimmed]) return OPENCODE_MODEL_MAP[trimmed];
  // Inferir provider pelo prefixo do modelo
  if (trimmed.startsWith("claude")) return `anthropic/${trimmed}`;
  if (trimmed.startsWith("gpt") || trimmed.startsWith("o3") || trimmed.startsWith("o4"))
    return `openai/${trimmed}`;
  if (trimmed.startsWith("gemini")) return `google/${trimmed}`;
  // Fallback: retornar sem provider — OpenCode resolverá pelo provider padrão
  return trimmed;
}

/**
 * Transforma frontmatter de agents Jarvis para formato OpenCode.
 * Reescreve os .md já copiados em .opencode/agents/.
 * @param {string} agentsDir - Caminho para .opencode/agents/
 */
function transformOpenCodeAgents(agentsDir) {
  if (!existsSync(agentsDir)) return;
  const files = [];
  collectMdFiles(agentsDir, files);

  for (const filePath of files) {
    const content = readFileSync(filePath, "utf-8");
    const fmMatch = content.match(/^---\n([\s\S]*?)\n---/);
    if (!fmMatch) continue;

    const fm = fmMatch[1];
    const body = content.slice(fmMatch[0].length).trim();

    // Extract fields from Jarvis frontmatter
    const description = readDescription(fm);
    const model = (fm.match(/^model:\s*(.+)$/m) || [])[1]?.trim();
    const name = basename(filePath, ".md");
    const isMainAgent = name === "eng.agent" || name === "eng-agent";
    const mode = isMainAgent ? "primary" : "subagent";

    // Build OpenCode frontmatter
    const lines = [`description: "${description.replace(/"/g, '\\"')}"`];
    lines.push(`mode: ${mode}`);
    // Sem model na origem, sem a linha: o OpenCode usa o da sessão (#299).
    if (model) lines.push(`model: ${resolveOpenCodeModel(model)}`);
    lines.push("permission:");
    for (const [key, val] of Object.entries(OPENCODE_DEFAULT_PERMISSIONS)) {
      lines.push(`  ${key}: ${val}`);
    }

    const newContent = `---\n${lines.join("\n")}\n---\n\n${body}\n`;
    writeFileSync(filePath, newContent, "utf-8");
  }
}

/**
 * Transforma frontmatter de commands (workflows) Jarvis para formato OpenCode.
 * Remonta o frontmatter só com description, agent (nome) e model (resolvido de recommended_model).
 * @param {string} commandsDir - Caminho para .opencode/commands/
 */
function transformOpenCodeCommands(commandsDir) {
  if (!existsSync(commandsDir)) return;
  const files = [];
  collectMdFiles(commandsDir, files);

  for (const filePath of files) {
    const content = readFileSync(filePath, "utf-8");
    const fmMatch = content.match(/^---\n([\s\S]*?)\n---/);
    if (!fmMatch) continue;

    const fm = fmMatch[1];
    const body = content.slice(fmMatch[0].length).trim();

    // Extract fields
    const description = readDescription(fm);
    const model =
      (fm.match(/^recommended_model:\s*(.+)$/m) || [])[1]?.trim() ||
      (fm.match(/^model:\s*(.+)$/m) || [])[1]?.trim();

    // Convert agent path to agent name: $IDE/agents/engineering/eng.agent.md → eng.agent
    const agentMatch = fm.match(/^agent:\s*["']?(.+?)["']?\s*$/m);
    let agentName = "";
    if (agentMatch) {
      const agentPath = agentMatch[1].trim();
      agentName = basename(agentPath, ".md");
    }

    // Build OpenCode command frontmatter (only supported fields)
    const lines = [`description: "${description.replace(/"/g, '\\"')}"`];
    if (agentName) lines.push(`agent: ${agentName}`);
    if (model) lines.push(`model: ${resolveOpenCodeModel(model)}`);

    const newContent = `---\n${lines.join("\n")}\n---\n\n${body}\n`;
    writeFileSync(filePath, newContent, "utf-8");
  }
}

/**
 * Gera opencode.json na raiz do projeto se não existir.
 * @param {string} targetDir - Raiz do projeto alvo
 */
function generateOpenCodeConfig(targetDir) {
  const configPath = join(targetDir, "opencode.json");
  if (existsSync(configPath)) return; // não sobrescrever config do usuário

  const config = {
    $schema: "https://opencode.ai/config.json",
    model: "anthropic/claude-sonnet-5-5",
    instructions: [".opencode/AGENTS.md", ".opencode/rules/**/*.md"],
  };

  writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n", "utf-8");
}

/**
 * Coleta recursivamente todos os .md de um diretório.
 * @param {string} dir
 * @param {string[]} acc
 */
function collectMdFiles(dir, acc) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectMdFiles(full, acc);
    else if (entry.isFile() && entry.name.endsWith(".md")) acc.push(full);
  }
}

/**
 * Move os .md das subpastas de `dir` para a raiz e apaga as subpastas.
 * @param {string} dir
 * @param {string} [rootDir] - Raiz para onde os arquivos vão (recursão)
 * @param {string[]} [skip] - Subpastas do primeiro nível que ficam como estão
 * @returns {number} Quantos arquivos foram movidos
 */
function flattenDir(dir, rootDir, skip = []) {
  const root = rootDir ?? dir;
  let moved = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory() && skip.includes(entry.name)) continue;
    if (entry.isDirectory()) {
      moved += flattenDir(fullPath, root);
      try {
        rmSync(fullPath, { recursive: true, force: true });
      } catch {}
    } else if (entry.isFile() && entry.name.endsWith(".md")) {
      const dest = join(root, basename(entry.name));
      if (fullPath !== dest) {
        try {
          renameSync(fullPath, dest);
          moved++;
        } catch {}
      }
    }
  }
  return moved;
}

/**
 * Converte o frontmatter de um arquivo .md para um steering file Kiro.
 * - Remonta o frontmatter só com inclusion e description
 * @param {string} content - Conteúdo original do .md
 * @param {string} inclusion - Valor de inclusion: "auto" | "manual"
 * @returns {string} Conteúdo transformado
 */
function toKiroSteeringFile(content, inclusion) {
  const fmMatch = content.match(/^---\n([\s\S]*?)\n---/);
  const body = fmMatch ? content.slice(fmMatch[0].length).trimStart() : content;

  const lines = [`inclusion: ${inclusion}`];

  if (fmMatch) {
    const fm = fmMatch[1];
    const finalDesc = readDescription(fm);
    if (finalDesc) lines.push(`description: "${finalDesc.replace(/"/g, '\\"')}"`);
  }

  return `---\n${lines.join("\n")}\n---\n\n${body}`;
}

/**
 * Grava o steering de uma rule do Kiro (`steering/{nome}`), com `inclusion: auto`.
 * Arquivos de índice (`AGENTS.md`, `README.md`) não viram steering.
 * @param {string} kiroDir - Pasta `.kiro/`
 * @param {string} filePath - Rule em `.kiro/rules/`
 */
function writeKiroRuleSteering(kiroDir, filePath) {
  const name = basename(filePath);
  if (name === "AGENTS.md" || name === "README.md") return;
  const content = readFileSync(filePath, "utf-8");
  const steeringDir = join(kiroDir, "steering");
  mkdirSync(steeringDir, { recursive: true });
  writeFileSync(join(steeringDir, name), toKiroSteeringFile(content, "auto"), "utf-8");
}

/**
 * Transforma os assets copiados para .kiro/ em steering files.
 * 1. Workflows em steering/ → adiciona inclusion: manual
 * 2. Rules em rules/ → copia para steering/ com inclusion: auto
 * 3. Skills em skills/*\/SKILL.md → copia para steering/skills/skill-{nome}.md
 * @param {string} kiroDir - Caminho para .kiro/
 * @param {string} targetDir - Raiz do projeto (para buscar MCPs.md)
 */
function transformKiroAssets(kiroDir, targetDir) {
  const steeringDir = join(kiroDir, "steering");
  mkdirSync(steeringDir, { recursive: true });

  // 1. Workflows — já estão em steering/ (copiados com workflowsFolder="steering")
  //    Adicionar `inclusion: manual` no frontmatter de cada arquivo
  if (existsSync(steeringDir)) {
    for (const entry of readdirSync(steeringDir, { withFileTypes: true })) {
      if (!entry.isFile() || !entry.name.endsWith(".md")) continue;
      const filePath = join(steeringDir, entry.name);
      const content = readFileSync(filePath, "utf-8");
      const transformed = toKiroSteeringFile(content, "manual");
      writeFileSync(filePath, transformed, "utf-8");
    }
  }

  // 2. Rules — copiar de rules/ para steering/ com inclusion adequada
  const rulesDir = join(kiroDir, "rules");
  if (existsSync(rulesDir)) {
    const ruleFiles = [];
    collectMdFiles(rulesDir, ruleFiles);

    for (const filePath of ruleFiles) writeKiroRuleSteering(kiroDir, filePath);
  }

  // 3. Skills — copiar SKILL.md de cada skill para steering/skills/skill-{nome}.md
  const skillsDir = join(kiroDir, "skills");
  const steeringSkillsDir = join(steeringDir, "skills");
  if (existsSync(skillsDir)) {
    mkdirSync(steeringSkillsDir, { recursive: true });

    for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const skillName = entry.name;
      const skillMdPath = join(skillsDir, skillName, "SKILL.md");
      if (!existsSync(skillMdPath)) continue;

      const content = readFileSync(skillMdPath, "utf-8");
      const transformed = toKiroSteeringFile(content, "manual");
      writeFileSync(join(steeringSkillsDir, `skill-${skillName}.md`), transformed, "utf-8");
      // Cópia solta que upgrades antigos deixaram na raiz de steering/ (só a que tem par aqui).
      rmSync(join(steeringDir, `skill-${skillName}.md`), { force: true });
    }
  }
}

/**
 * Gera .kiro/settings/mcp.json a partir de MCPs.md do projeto (se existir).
 * Busca em $IDE/MCPs.md (qualquer IDE detectada no targetDir).
 * Não sobrescreve se o arquivo já existir.
 * @param {string} targetDir - Raiz do projeto alvo
 * @param {string} kiroDir - Caminho para .kiro/
 */
function generateKiroMcpConfig(targetDir, kiroDir) {
  const settingsDir = join(kiroDir, "settings");
  const mcpJsonPath = join(settingsDir, "mcp.json");
  if (existsSync(mcpJsonPath)) return;

  // Buscar MCPs.md em qualquer pasta de IDE do projeto
  const ideFolders = ["windsurf", "claude", "cursor", "codex", "opencode", "agents"];
  let mcpsContent = null;
  for (const folder of ideFolders) {
    const candidate = join(targetDir, `.${folder}`, "MCPs.md");
    if (existsSync(candidate)) {
      mcpsContent = readFileSync(candidate, "utf-8");
      break;
    }
  }

  mkdirSync(settingsDir, { recursive: true });

  if (!mcpsContent) {
    // Gerar estrutura base vazia para o usuário preencher
    const base = { mcpServers: {} };
    writeFileSync(mcpJsonPath, JSON.stringify(base, null, 2) + "\n", "utf-8");
    return;
  }

  // Extrair blocos de código JSON do MCPs.md (```json ... ```)
  const blocks = [];
  for (const m of mcpsContent.matchAll(/```json\n([\s\S]*?)```/g)) {
    try {
      const parsed = JSON.parse(m[1].trim());
      if (parsed && typeof parsed === "object") blocks.push(parsed);
    } catch {
      // ignorar blocos inválidos
    }
  }

  const mcpServers = {};
  for (const block of blocks) {
    if (block.mcpServers) Object.assign(mcpServers, block.mcpServers);
    else if (block.name && block.command) mcpServers[block.name] = block;
  }

  writeFileSync(mcpJsonPath, JSON.stringify({ mcpServers }, null, 2) + "\n", "utf-8");
}

function writeLockFile(targetDir, ideDir, ide, frameworkRoot) {
  const pkgPath = join(frameworkRoot, "package.json");
  const pkg = existsSync(pkgPath)
    ? JSON.parse(readFileSync(pkgPath, "utf-8"))
    : { version: "0.0.0" };

  const lock = {
    version: pkg.version,
    ide,
    syncedAt: new Date().toISOString(),
    frameworkRoot: relative(targetDir, frameworkRoot) || ".",
  };

  const lockContent = JSON.stringify(lock, null, 2) + "\n";

  // Write lock file to project root (lido pelo jarvis init --upgrade e pelo Passo 0 do /jarvis-init)
  writeFileSync(join(targetDir, LOCK_FILE), lockContent);

  // Also write lock file to IDE folder
  writeFileSync(join(ideDir, LOCK_FILE), lockContent);
}
