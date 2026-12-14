import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { join, dirname, basename, resolve, sep, isAbsolute, posix } from "node:path";
import { createInterface } from "node:readline";
import {
  syncAssets,
  applyRuleOverlay,
  syncRulesForProfile,
  rtkAvailable,
} from "../lib/core/sync-engine.js";
import { discoverAll } from "../lib/core/scanner.js";
import {
  IDES,
  getIDEConfig,
  getIDEFolder,
  getIDEValues,
  getMCPTargets,
  getWorkflowsFolder,
  isIDESupported,
} from "../lib/config/ide-config.js";
import { showBanner, RED, GREEN, BLUE, YELLOW, CYAN, DIM, BOLD, NC } from "../lib/utils/ui.js";
import { getPackageInfo, getFrameworkRoot } from "../lib/utils/paths.js";
import { logger, configureFromFlags } from "../lib/utils/logger.js";
import { resolveEnvPath } from "../lib/env-loader.js";
import { LOCK_FILE } from "../lib/config/constants.js";
import { compareVersions, localInstall } from "../lib/utils/version.js";
import {
  companyProfilesFor,
  findOrphanSpecializations,
  findStaleSkills,
  registeredSpecializations,
  removeStaleSkills,
} from "../lib/core/stale-skills.js";
import {
  parseEnvEntries,
  planEnvUpgrade,
  applyEnvUpgrade,
  removeSpecializationItems,
} from "../lib/core/env-upgrade.js";
import {
  DEFAULT_COMPANY_PROFILE,
  isValidCompanyProfile,
  readCompanyProfile,
} from "../lib/core/company-profile.js";
import { checkCli, getVendor } from "../lib/integrations/cli-runner.js";
import {
  expandEnv,
  docsFolders,
  planDocsMigration,
  applyDocsMigration,
  rewriteRelatedDiscovery,
  declineEnvValues,
  ensureGitignore,
} from "../lib/core/docs-migrate.js";
import { rootIsRepo, detectWorkspaceMode, normalizeWorkspaceMode } from "../lib/core/workspace-mode.js";
import { documentPendencies, reposOutsideMap, reposPendencyLine } from "../lib/core/repos-map.js";
import { LOCAL_EXCLUDE_ENTRIES, applyProjectGitSetup } from "../lib/core/git-exclude.js";
import {
  isCodexSkillsPath,
  isGeneratedWorkflowSkill,
  workflowSkillNames,
} from "../lib/core/codex-assets.js";
import { applyIdeMigration, planIdeMigration } from "../lib/core/ide-migrate.js";
import { EnvPathError, checkEnvPaths, planSessionsSetup } from "../lib/core/env-paths.js";
import { PLAYWRIGHT, ensureMcpServers } from "../lib/core/mcp-config.js";

function ask(rl, question) {
  return new Promise((resolve) => rl.question(question, resolve));
}

/**
 * Escolha do menu de pasta já instalada (#189). Função pura, para testar sem subprocesso.
 * Com ENV.md: Enter ou 1 = atualizar (a opção recomendada), 2 = reinstalar, 3 = cancelar.
 * Sem ENV.md não há o que atualizar (o upgrade precisa dele): o menu só tem 2 e 3, e Enter
 * cancela, para o padrão nunca ser destrutivo (Q3). Qualquer outra resposta é inválida (Q9).
 * @param {string} answer - linha digitada
 * @param {{ hasEnv: boolean }} opts
 * @returns {"upgrade" | "reinstall" | "cancel" | null} `null` = resposta inválida
 */
export function parseMenuChoice(answer, { hasEnv }) {
  const choice = String(answer).trim();
  if (choice === "2") return "reinstall";
  if (choice === "3") return "cancel";
  if (hasEnv && (choice === "" || choice === "1")) return "upgrade";
  if (!hasEnv && choice === "") return "cancel";
  return null;
}

/**
 * Sincroniza `.{ide}/rules/` e `rules-on-demand/` com o ENV.md, como o `jarvis rules sync` (#83).
 * Usado no fim do `--upgrade` e da reinstalação, depois que o `syncAssets` copiou as rules
 * inteiras: tira as duas exceções desligadas e aplica o overlay do `COMPANY_PROFILE` (#263). A
 * `artifact-style-rules.md` só fica com `ARTIFACT_STYLE=human-generated`; a `rtk-rules.md`, com
 * `RTK_ENABLED=true` e o `rtk` no PATH (o `reconcileRtk` a tira sem ele).
 * @param {string} workspaceDir
 * @param {string} ide
 * @param {string} envPath
 * @returns {{ rulesSync: ReturnType<typeof syncRulesForProfile> }}
 */
export function filterRulesByEnv(workspaceDir, ide, envPath) {
  const envText = readFileSync(envPath, "utf-8");
  const entries = parseEnvEntries(envText);
  const value = (key) => {
    const v = (entries.get(key) || "").trim();
    return v && !/^\[.*\]$/.test(v) ? v : "";
  };
  const rulesSync = syncRulesForProfile(
    join(workspaceDir, `.${getIDEFolder(ide)}`),
    { ARTIFACT_STYLE: value("ARTIFACT_STYLE") || "ai-generated" },
    { rtkEnabled: value("RTK_ENABLED") === "true" && rtkAvailable(), envText }
  );
  return { rulesSync };
}

/** Linha de resumo do passo de rules, com avisos e erros. */
function logRulesFilter(rulesSync) {
  const copied = rulesSync.copied.rules + rulesSync.copied["rules-on-demand"];
  logger.info(`  • Rules sincronizadas: ${copied} copiada(s), ${rulesSync.removed} removida(s)`);
  for (const w of rulesSync.warnings) logger.info(`${YELLOW}  ⚠️  ${w}${NC}`);
  for (const e of rulesSync.errors) logger.error(`${RED}  ✗ ${e}${NC}`);
}

/**
 * Mensagens do que o modo projeto gravou no git (#227): o que entrou no exclude e no `.gitignore`, a
 * frase de como reverter e os avisos de arquivo gerado ou pasta da IDE já versionados. Raiz sem `.git`
 * (modo workspace): nada. Nunca mostra conteúdo de arquivo. `upgrade` só muda a instrução final.
 * @param {ReturnType<typeof applyProjectGitSetup>} result
 * @param {{ upgrade?: boolean }} [options]
 */
export function logProjectGitSetup(result, { upgrade = false } = {}) {
  if (!result.isRepo) return;
  if (result.exclude.added.length) {
    logger.info(`  • .git/info/exclude (local, fora do PR): ${result.exclude.added.join(", ")}`);
    logger.info(`${DIM}    Para versionar algum deles de propósito, remova a linha do .git/info/exclude.${NC}`);
  }
  if (result.ignoreAdded.length) logger.info(`  • .gitignore: ${result.ignoreAdded.join(", ")}`);
  for (const file of result.tracked) {
    logger.info(
      `${YELLOW}  ⚠ ${file} está versionado: nada foi removido. Rode /jarvis-init upgrade na IDE para decidir se ele sai do git.${NC}`
    );
  }
  if (result.trackedMap) {
    logger.info(
      `${YELLOW}  ⚠ CDD-MIND-MAP.md está versionado: o exclude não vale para arquivo rastreado, então as edições dele continuam no PR.${NC}`
    );
  }
  if (result.trackedPlaywright) {
    logger.info(
      `${YELLOW}  ⚠ .playwright-mcp/ tem arquivos versionados: o exclude não vale para arquivo rastreado, então os snapshots do teste no navegador continuam no PR.${NC}`
    );
  }
  if (result.ideFolderTracked) {
    logger.info(
      `${YELLOW}  ⚠ ${result.ideEntry} já está versionada: ignorar não a tira do git e o init não a remove.${NC}`
    );
  }
  for (const line of result.ignoredButTracked) {
    logger.info(
      `${YELLOW}  ⚠ ${line} já está versionada: ignorar não a tira do git e os arquivos novos dela deixam de aparecer no git status.${NC}`
    );
  }
  // Uma linha só para a falha do exclude: a causa, o que ficou sem proteção e o que fazer.
  if (result.exclude.error) {
    const faltaram = LOCAL_EXCLUDE_ENTRIES.filter(
      (entry) =>
        !result.exclude.existing.includes(entry) &&
        !result.tracked.includes(entry) &&
        !(entry === "CDD-MIND-MAP.md" && result.trackedMap) &&
        !(entry === ".playwright-mcp/" && result.trackedPlaywright)
    );
    const color = result.exclude.gitUnavailable ? YELLOW : RED;
    const log = result.exclude.gitUnavailable ? logger.info : logger.error;
    log.call(
      logger,
      `${color}  ${result.exclude.gitUnavailable ? "⚠" : "✗"} Git (modo projeto): ${result.exclude.error}. O exclude não foi gravado e ${faltaram.join(", ")} ${faltaram.length > 1 ? "podem" : "pode"} entrar no PR; corrija e ${upgrade ? "rode jarvis init --upgrade" : "rode o init"} de novo.${NC}`
    );
  }
  // O erro do exclude já saiu na linha única acima; aqui só o que sobra, cada tipo com a sua cor e o seu nível.
  for (const message of result.warnings) {
    if (message !== result.exclude.error) logger.info(`${YELLOW}  ⚠ Git (modo projeto): ${message}${NC}`);
  }
  for (const message of result.errors) {
    if (message !== result.exclude.error) logger.error(`${RED}  ✗ Git (modo projeto): ${message}${NC}`);
  }
}

/** Há algo a dizer sobre o git do modo projeto (gravou, avisa ou falhou)? Evita um bloco vazio no resumo. */
function gitSetupHasNews(result) {
  return Boolean(
    result.exclude.added.length ||
      result.ignoreAdded.length ||
      result.tracked.length ||
      result.trackedMap ||
      result.trackedPlaywright ||
      result.ideFolderTracked ||
      result.ignoredButTracked.length ||
      result.warnings.length ||
      result.errors.length
  );
}

/**
 * Linha do `.gitignore` para a pasta dos documentos de trabalho (`docs/jarvis/` por padrão), como o texto do
 * init fazia antes da #227 (a pasta não deve ir para o git do time). Sem linha se a pasta é absoluta, sai da
 * raiz ou o caminho do ENV não resolve (esse erro é do `checkEnvPaths`).
 * @param {Map<string, string>} entries
 * @returns {string[]}
 */
export function docsIgnoreLines(entries) {
  try {
    const raw = docsFolders(expandEnv(entries)).jarvis;
    if (!raw) return [];
    // Só uma pasta dentro da raiz: nada de caminho absoluto, que sobe (`..`), é `.` ou vira padrão especial do
    // git (`!` desfaz um ignore, `#` é comentário, `:` é pathspec mágico, `* ? [` são curingas e `\` é escape).
    const jarvis = posix.normalize(raw).replace(/\/+$/, "");
    if (!jarvis || jarvis === "." || isAbsolute(jarvis) || jarvis === ".." || jarvis.startsWith("../")) return [];
    if (/^[!#:]/.test(jarvis) || /[*?[\\]/.test(jarvis)) return [];
    return [`${jarvis}/`];
  } catch (error) {
    if (error instanceof EnvPathError) return [];
    throw error;
  }
}

/**
 * O que ainda pede o `/jarvis-init upgrade` na IDE depois do `jarvis init --upgrade` (#189, Q4).
 * Só as pendências que o terminal não resolve: eixo sem forma de acesso, chave vazia, Central docs
 * no formato antigo e TOKEN_TASK_MANAGER com valor. Não contam o aviso de WORKSPACE_MODE (conferir
 * no ENV.md), vendor não suportado (vira freelance) nem as chaves novas acrescentadas (Q15: o
 * `/jarvis-init` as põe no assunto delas na próxima vez que rodar). Nunca inclui valores do ENV.
 * `trackedGenerated` (#227): AGENTS.md/CLAUDE.md já versionados no modo projeto; sair do git
 * é decisão da pessoa, tomada no `/jarvis-init upgrade` (nunca no terminal).
 * `documents` (#225): `CDD-MIND-MAP.md` ou `AGENTS.md` ausentes e `CLAUDE.md` fora de sincronia com o `AGENTS.md`
 * (`documentPendencies`); o Upgrade os cria ou sincroniza, com confirmação.
 * @param {{ pendingAxes: string[], envPlan: { pending?: string[], warnings?: string[] }, trackedGenerated?: string[], documents?: string[] }} input
 * @returns {string[]} um motivo por pendência; vazio = nada pendente
 */
export function upgradePendencies({ pendingAxes, envPlan, trackedGenerated = [], documents = [] }) {
  const reasons = [];
  if (trackedGenerated.length) {
    reasons.push(`decidir se ${trackedGenerated.join(" e ")} ${trackedGenerated.length > 1 ? "saem" : "sai"} do git`);
  }
  if (pendingAxes.length) reasons.push(`confirmar o acesso de ${pendingAxes.join(" e ")}`);
  if (envPlan.pending?.length) reasons.push(`preencher ${envPlan.pending.join(", ")}`);
  const warnings = envPlan.warnings || [];
  if (warnings.includes("CENTRAL_DOCS_REPO")) reasons.push("migrar o Central docs");
  if (warnings.includes("CENTRAL_DOCS_LAYOUT")) reasons.push("migrar o Central docs para a estrutura por funcionalidade");
  if (warnings.includes("TOKEN_TASK_MANAGER")) reasons.push("remover o TOKEN_TASK_MANAGER");
  reasons.push(...documents);
  return reasons;
}

/**
 * Pergunta do perfil de empresa no `--upgrade` (#199). Pura: recebe o `ask` (uma pergunta → a
 * resposta) e o `warn` (um aviso na hora), e devolve o perfil próprio ou `null` para o default.
 * Enter = default; nome inválido é perguntado mais uma vez; inválido de novo = default, com aviso.
 * Testável sem terminal.
 * @param {(question: string) => Promise<string>} ask
 * @param {{ defaultProfile?: string, warn?: (message: string) => void }} [opts]
 * @returns {Promise<string | null>}
 */
export async function promptCompanyProfile(
  ask,
  { defaultProfile = DEFAULT_COMPANY_PROFILE, warn = () => {} } = {}
) {
  const prompt = `Perfil de empresa (COMPANY_PROFILE) [Enter = ${defaultProfile}]: `;
  let answer = (await ask(prompt)).trim();
  if (answer && !isValidCompanyProfile(answer)) {
    warn(
      "Nome inválido: use letras minúsculas, números e hífen, e não o nome de uma pasta do core. Tente de novo ou Enter para o default."
    );
    answer = (await ask(prompt)).trim();
  }
  if (answer && isValidCompanyProfile(answer)) return answer === defaultProfile ? null : answer;
  if (answer) warn(`Nome inválido de novo: gravando o default ${defaultProfile}.`);
  return null;
}

/**
 * Leitor de linhas que não perde resposta: guarda as linhas que chegam antes da pergunta
 * (pipe com várias linhas, como `printf 's\n3\n'`) e devolve `null` quando a entrada fecha
 * sem linha (CI com `</dev/null`), em vez de esperar para sempre como o `rl.question` (Q2).
 * @param {import("node:readline").Interface} rl
 * @returns {(question: string) => Promise<string | null>}
 */
function lineReader(rl) {
  const lines = [];
  const waiting = [];
  let closed = false;
  rl.on("line", (line) => (waiting.length ? waiting.shift()(line) : lines.push(line)));
  rl.on("close", () => {
    closed = true;
    while (waiting.length) waiting.shift()(null);
  });
  // Sem terminal, a resposta não aparece na tela: a quebra de linha separa a pergunta do que vem depois.
  const echo = (line) => {
    if (line !== null && !process.stdin.isTTY) process.stdout.write("\n");
    return line;
  };
  return (question) => {
    process.stdout.write(question);
    if (lines.length) return Promise.resolve(echo(lines.shift()));
    if (closed) return Promise.resolve(null);
    return new Promise((resolve) => waiting.push(resolve)).then(echo);
  };
}

/**
 * Menu de `jarvis init` numa pasta que já tem a pasta da IDE (#189).
 * Decide pela resposta lida, não por `process.stdin.isTTY`: `printf '\n' |` também atualiza.
 * `askLine` é o leitor compartilhado com o menu de IDE: um leitor só para a entrada inteira,
 * para a resposta de um menu não consumir a do outro (`printf '1\n3\n' | jarvis init`).
 * @returns {Promise<"upgrade" | "reinstall" | "cancel" | "no-answer">} `no-answer` = entrada fechada (a mensagem já saiu)
 */
async function askInstalledMenu({ folder, lockVersion, packageVersion, hasEnv, askLine }) {
  const installed = lockVersion === "desconhecida" ? "versão desconhecida" : `v${lockVersion}`;
  logger.info(
    `${YELLOW}⚠️  Jarvis já instalado em .${folder} (${installed} · pacote v${packageVersion})${NC}`
  );
  logger.info("");
  if (!hasEnv) {
    logger.info(`${DIM}Atualizar precisa do ENV.md: reinstale e rode /jarvis-init na IDE.${NC}`);
    logger.info("");
  }
  logger.info("O que deseja fazer?");
  if (hasEnv) {
    logger.info(
      `  1) Atualizar (recomendado) — sincroniza com a versão do pacote, preserva o ENV.md`
    );
  }
  logger.info(`  2) Reinstalar — sobrescreve os arquivos do framework`);
  logger.info(`  3) Cancelar`);
  logger.info("");

  const valid = hasEnv ? "1, 2 ou 3" : "2 ou 3";
  for (;;) {
    const answer = await askLine(`Escolha [${hasEnv ? "1" : "3"}]: `);
    if (answer === null) {
      logger.info("");
      logger.info(
        `${BLUE}ℹ️  Sem resposta: nada alterado. Use --upgrade (atualizar) ou --force (reinstalar).${NC}\n`
      );
      return "no-answer";
    }
    const choice = parseMenuChoice(answer, { hasEnv });
    if (choice) return choice;
    logger.info(`${RED}Opção inválida. Escolha ${valid}.${NC}`);
  }
}

/** O que falta para o Playwright MCP funcionar, depois de gravado (opcional, nunca bloqueia). */
const PLAYWRIGHT_NOTE = [
  "Playwright (opcional, não bloqueia): precisa do Google Chrome no mesmo sistema da IDE.",
  "  Linux/WSL: baixe o .deb do Chrome e rode",
  "    sudo apt install ./google-chrome-stable_current_amd64.deb",
  "  macOS e Windows: instalador do Chrome. Para não usar, desligue ou recuse o servidor na IDE.",
];

/** O Playwright foi gravado agora ou ficou para colar à mão? (aí vale o PLAYWRIGHT_NOTE) */
function playwrightPending(mcp) {
  const added = Object.values(mcp.added).some((names) => names.includes(PLAYWRIGHT.name));
  return added || mcp.manual.some((m) => m.servers.includes(PLAYWRIGHT.name));
}

/**
 * Grava os MCPs do Jarvis (Context7, obrigatório, e Playwright, opcional) no arquivo de MCP da IDE
 * e mostra o que falta. Só avisa: problema no arquivo de MCP não muda o código de saída
 * (instalação e --upgrade).
 */
function setupMcp(workspaceDir, ide) {
  const mcp = ensureMcpServers(workspaceDir, ide);
  logger.info(`${BLUE}🔌 MCP:${NC}`);
  for (const p of mcp.written) {
    const names = mcp.added[p];
    const verb = names.length > 1 ? "adicionados" : "adicionado";
    logger.info(`  ${GREEN}✓ ${p}${NC} (${names.join(", ")} ${verb})`);
  }
  for (const p of mcp.present) logger.info(`${DIM}  ↳ ${p} (já configurado)${NC}`);
  for (const m of mcp.manual) {
    const why = m.reason
      ? `${m.path}: ${m.reason}. Nada alterado; inclua à mão:`
      : `Config só global: inclua em ${m.path}:`;
    logger.info(`${YELLOW}  ⚠️  ${why}${NC}`);
    for (const line of m.snippet.trimEnd().split("\n")) logger.info(`${DIM}     ${line}${NC}`);
  }
  for (const e of mcp.errors) logger.info(`${YELLOW}  ⚠️  ${e} (nada alterado)${NC}`);
  const note = getIDEConfig(ide)?.mcpNote;
  if (note && (mcp.written.length || mcp.manual.length)) logger.info(`${DIM}  ${note}${NC}`);
  if (playwrightPending(mcp)) {
    for (const line of PLAYWRIGHT_NOTE) logger.info(`${DIM}  ${line}${NC}`);
  }
  logger.info("");
}

/** Mostra no máximo `limit` itens de uma lista, com "… e mais N". */
function logList(items, color, limit = 15) {
  for (const item of items.slice(0, limit)) logger.info(`${color}    ${item}${NC}`);
  if (items.length > limit) logger.info(`${DIM}    … e mais ${items.length - limit}${NC}`);
}

/**
 * Resumo da migração (#279): o que foi copiado, pulado e o que não tem equivalente, os arquivos
 * próprios de agents, workflows e rules (em qualquer formato) que não foram copiados, os
 * servidores de MCP a copiar à mão (só os nomes) e o que fazer com os dois ENV.md.
 * @param {ReturnType<typeof planIdeMigration>} plan
 * @param {ReturnType<typeof applyIdeMigration>} report
 */
export function logMigrationSummary(plan, report) {
  const src = `.${getIDEFolder(plan.from)}`;
  const dest = `.${getIDEFolder(plan.to)}`;
  logger.info(`${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}`);
  logger.info(`${CYAN}  🔀 MIGRAÇÃO ${src}/ → ${dest}/${NC}`);
  logger.info(`${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}`);
  logger.info(`${GREEN}  Copiado (${report.copied.length}):${NC}`);
  logList(report.copied, GREEN);
  if (report.skipped.length) {
    logger.info(`${DIM}  Pulado, já existia no destino (${report.skipped.length}):${NC}`);
    logList(report.skipped, DIM);
  }
  for (const error of report.errors) logger.error(`${RED}  ✗ ${error}${NC}`);
  if (plan.notMigrated.length) {
    logger.info(`${YELLOW}  Sem equivalente, ficou só em ${src}/: ${plan.notMigrated.join(", ")}${NC}`);
  }
  if (plan.userFiles.length) {
    logger.info(
      `${YELLOW}  Seus, fora do framework e não copiados (copie à mão o que quiser em ${dest}/) (${plan.userFiles.length}):${NC}`
    );
    logList(plan.userFiles, YELLOW);
  }
  const mcpDest = getMCPTargets(plan.to)[0]?.path;
  for (const { file, servers } of plan.mcpManual) {
    logger.info(
      `${YELLOW}  MCP para copiar à mão de ${file}${mcpDest ? ` para ${mcpDest}` : ""}: ${servers.join(", ")}${NC}`
    );
  }
  for (const file of plan.mcpUnreadable) {
    logger.info(`${YELLOW}  ${file} não pôde ser lido: confira os servidores de MCP à mão.${NC}`);
  }
  logger.info("");
  logger.info(`${YELLOW}  ⚠ Agora há dois ENV.md (${src}/ e ${dest}/), e ${src}/ continua funcionando.${NC}`);
  logger.info(`${YELLOW}    Nos comandos jarvis do terminal, use --ide ${plan.to}; mudar uma variável numa IDE não muda na outra.${NC}`);
  const initSkill = plan.to === "codex" ? "$jarvis-init" : "/jarvis-init";
  logger.info(`${YELLOW}  ⚠ Falta ajustar o AGENTS.md para as duas IDEs: na ${getIDEConfig(plan.to)?.name}, rode ${initSkill} upgrade.${NC}`);
  logger.info("");
}

/**
 * Skills que o sync do Codex gera a partir dos workflows (#279): as dos workflows do framework e
 * as instaladas com a marca de gerada (inclusive as de um workflow do usuário).
 * @param {string} ideSkillsDir - `.codex/skills`
 * @returns {Set<string>}
 */
function codexGeneratedSkills(ideSkillsDir) {
  const names = workflowSkillNames(join(getFrameworkRoot(), "workflows"));
  if (existsSync(ideSkillsDir)) {
    for (const entry of readdirSync(ideSkillsDir, { withFileTypes: true })) {
      if (entry.isDirectory() && isGeneratedWorkflowSkill(join(ideSkillsDir, entry.name))) {
        names.add(entry.name);
      }
    }
  }
  return names;
}

/**
 * Codex e Gemini no mesmo workspace dividem `.agents/` e não são suportados juntos:
 * - Gemini com `.agents/skills` sendo o link (ou a cópia) das skills do Codex: a instalação
 *   escreveria e apagaria através dele, mudando o `.codex/`;
 * - Codex com o Gemini instalado (`.agents/ENV.md`, ou o `jarvis-lock.json` que o `jarvis init`
 *   grava antes do `/jarvis-init`): o link `.agents/skills` não pode ser criado, e o Codex não
 *   acharia as skills do Jarvis.
 * Avisa o que fazer e devolve `true`; nada foi escrito ainda. Na migração entre as duas
 * (`--from`), a saída é passar por uma IDE que ainda não está instalada no workspace; com o
 * Gemini sem `.agents/ENV.md`, não há o que migrar, e a saída é só tirar `.agents/`.
 * @param {string} workspaceDir
 * @param {string} ide
 * @param {string} [from] - IDE de origem da migração (`--from`)
 * @param {boolean} [upgrade] - Chamada pelo `--upgrade` (a mensagem repete o `--upgrade`)
 * @returns {boolean}
 */
function blockedByCodexLink(workspaceDir, ide, from, upgrade = false) {
  const agentsDir = join(workspaceDir, ".agents");
  let reason;
  if (getIDEFolder(ide) === "agents" && isCodexSkillsPath(workspaceDir)) {
    reason =
      ".agents/skills é o link das skills do Codex, e o Gemini escreveria através dele em .codex/skills";
  } else if (
    ide === "codex" &&
    (existsSync(join(agentsDir, "ENV.md")) || existsSync(join(agentsDir, LOCK_FILE)))
  ) {
    reason =
      "o Gemini está instalado em .agents/, onde o Codex precisa do link .agents/skills para achar as skills";
  } else {
    return false;
  }
  logger.error(`${RED}❌ Codex e Gemini no mesmo workspace não são suportados: ${reason}.${NC}`);
  const pair = new Set([ide, from]);
  const keep = "guarde antes o que é seu: o resumo da migração lista o que não foi copiado";
  if (ide === "codex" && !existsSync(join(agentsDir, "ENV.md"))) {
    // Gemini só instalado pelo `jarvis init`, sem o `/jarvis-init`: não há ENV.md para migrar, e
    // a ponte pararia no primeiro passo.
    const again = upgrade ? " --upgrade" : from && from !== "gemini" ? ` --from ${from}` : "";
    logger.error(
      `${YELLOW}   Nada foi alterado. O Gemini aqui não tem .agents/ENV.md, então não há configuração dele para migrar: tire a pasta .agents/ (guarde antes o que é seu) e rode jarvis init --ide codex${again}.${NC}\n`
    );
  } else if (pair.has("codex") && pair.has("gemini")) {
    const bridge =
      IDES.filter((i) => i.supported)
        .map((i) => i.value)
        .find(
          (id) =>
            !pair.has(id) && !existsSync(join(workspaceDir, `.${getIDEFolder(id)}`))
        ) || "{outra}";
    const fromDir = from === "codex" ? ".codex/ e o link .agents/skills" : "a pasta .agents/";
    logger.error(
      `${YELLOW}   Nada foi alterado. Para migrar entre Codex e Gemini, passe por uma IDE que ainda não está instalada aqui: jarvis init --ide ${bridge} --from ${from}; depois tire ${fromDir} (${keep}); e jarvis init --ide ${ide} --from ${bridge}.${NC}\n`
    );
  } else {
    logger.error(
      `${YELLOW}   Nada foi alterado. Para trocar de uma para a outra, migre por uma IDE que ainda não está instalada aqui (jarvis init --ide {outra} --from {atual}), tire a instalação da IDE que sai (no Codex, .codex/ e o link .agents/skills; no Gemini, a pasta .agents/; ${keep}) e rode jarvis init --ide {nova} --from {outra}.${NC}\n`
    );
  }
  return true;
}

export async function init(flags) {
  configureFromFlags(flags);

  const cwd = process.cwd();

  showBanner();

  if (flags.from && flags.upgrade) {
    logger.error(`${RED}❌ A migração (--from) é uma instalação: rode sem --upgrade.${NC}\n`);
    process.exitCode = 1;
    return;
  }
  // --force reinstala por cima e trocaria o taxonomy.md que a migração acabou de copiar.
  if (flags.from && flags.force) {
    logger.error(
      `${RED}❌ A migração (--from) não sobrescreve nada no destino: rode sem --force.${NC}\n`
    );
    process.exitCode = 1;
    return;
  }

  if (flags.upgrade) {
    process.exitCode = await runUpgrade(cwd, flags);
    return;
  }

  // Um leitor de linhas só para os dois menus (IDE e pasta já instalada), criado na primeira
  // pergunta e fechado antes do sync ou do upgrade (que abre o seu, só com terminal).
  let reader = null;
  const askLine = (question) => {
    if (!reader) {
      const rl = createInterface({ input: process.stdin, terminal: false });
      reader = { rl, next: lineReader(rl) };
    }
    return reader.next(question);
  };
  const closeReader = () => {
    reader?.rl.close();
    reader = null;
  };

  let ide;
  if (flags.ide) {
    if (!isIDESupported(flags.ide)) {
      logger.error(`${RED}❌ IDE inválida: ${flags.ide}${NC}`);
      logger.info(
        `${YELLOW}IDEs disponíveis: ${IDES.filter((i) => i.supported)
          .map((i) => i.value)
          .join(", ")}${NC}\n`
      );
      return;
    }
    ide = flags.ide;
    const ideObj = getIDEConfig(ide);
    logger.info(`${GREEN}✓ IDE: ${ideObj.name}${NC}\n`);
  } else {
    logger.info(`${YELLOW}Qual IDE você está usando?${NC}`);
    logger.info("");

    IDES.forEach((ideObj, index) => {
      if (ideObj.supported) {
        logger.info(`  ${GREEN}${index + 1}${NC}) ${ideObj.name}`);
      } else {
        logger.info(`  ${DIM}${index + 1}) ${ideObj.name} (não suportado)${NC}`);
      }
    });
    logger.info("");

    let choice;
    while (true) {
      choice = await askLine(`${BLUE}Digite o número da sua escolha (1-${IDES.length}): ${NC}`);
      if (choice === null) {
        closeReader();
        logger.info("");
        logger.info(`${BLUE}ℹ️  Sem resposta: nada alterado. Use --ide {ide}.${NC}\n`);
        return;
      }
      const choiceNum = parseInt(choice, 10);

      if (choiceNum >= 1 && choiceNum <= IDES.length) {
        const selectedIde = IDES[choiceNum - 1];
        if (selectedIde.supported) {
          ide = selectedIde.value;
          logger.info("");
          logger.info(`${GREEN}Interface selecionada: ${selectedIde.name}${NC}`);
          logger.info(`${DIM}Pasta destino: .${getIDEFolder(ide)}${NC}`);
          logger.info("");
          break;
        } else {
          logger.info(`${DIM}Esta interface ainda não é suportada.${NC}\n`);
        }
      } else {
        logger.info(
          `${RED}Opção inválida. Por favor, escolha um número entre 1 e ${IDES.length}.${NC}\n`
        );
      }
    }
  }

  const ideDir = join(cwd, `.${getIDEFolder(ide)}`);
  if (blockedByCodexLink(cwd, ide, flags.from)) {
    closeReader();
    process.exitCode = 1;
    return;
  }

  // Migração (#279): valida tudo antes de escrever. A origem nunca é escrita; no destino nada é
  // sobrescrito, por isso uma instalação que já tem ENV.md não recebe migração (use --upgrade).
  let migration = null;
  if (flags.from) {
    closeReader();
    try {
      migration = planIdeMigration({
        workspaceDir: cwd,
        from: flags.from,
        to: ide,
        frameworkRoot: getFrameworkRoot(),
      });
    } catch (error) {
      logger.error(`${RED}❌ Migração --from ${flags.from}: ${error.message}${NC}\n`);
      process.exitCode = 1;
      return;
    }
    if (existsSync(migration.env.dest)) {
      logger.error(
        `${RED}❌ .${getIDEFolder(ide)}/ENV.md já existe: a migração não sobrescreve uma instalação. Para atualizá-la, use jarvis init --ide ${ide} --upgrade.${NC}\n`
      );
      process.exitCode = 1;
      return;
    }
    logger.info(
      `${GREEN}✓ Migração: .${getIDEFolder(flags.from)}/ → .${getIDEFolder(ide)}/ (a origem não muda)${NC}\n`
    );
  }

  // Avisos de versão antes do menu: quem escolhe reinstalar (ou usa --force) já sabe se vai
  // rebaixar os assets. O resultado vai para o runUpgrade, que não repete o aviso (Q8).
  const lockVersion = readLockVersion(cwd);
  const versionCheck = warnVersionMismatch(cwd, lockVersion);

  // Reinstalação: --force ou a opção 2 do menu sobrescrevem os assets (cpSync force:true).
  let forceSync = !!flags.force;

  // Na migração não há menu: o destino ainda não tem ENV.md e nada nele é sobrescrito.
  if (existsSync(ideDir) && !forceSync && !migration) {
    const choice = await askInstalledMenu({
      folder: getIDEFolder(ide),
      lockVersion,
      packageVersion: versionCheck.running,
      hasEnv: existsSync(join(ideDir, "ENV.md")),
      askLine,
    });
    closeReader();
    if (choice === "upgrade") {
      logger.info("");
      process.exitCode = await runUpgrade(cwd, { ...flags, ide, versionCheck });
      return;
    }
    if (choice === "no-answer") return;
    if (choice === "cancel") {
      logger.info(`${BLUE}ℹ️  Instalação cancelada.${NC}\n`);
      return;
    }
    forceSync = true;
    logger.info("");
  }
  closeReader();

  const ideConfig = getIDEConfig(ide);
  // A cópia vem antes do sync: o taxonomy.md do usuário chega primeiro e o sync não o troca.
  const migrationReport = migration ? applyIdeMigration(migration) : null;
  if (migrationReport?.errors.length) process.exitCode = 1;

  logger.info(`${BLUE}Configurando ambiente para ${ideConfig?.name}...${NC}`);
  logger.info("");
  const result = syncAssets(cwd, ide, {
    force: forceSync,
    workflowsFolder: getWorkflowsFolder(ide),
    // Reinstalação e migração não trocam valor do ENV.md (RTK_ENABLED=false fica), como o upgrade (Q1).
    keepEnvValues: forceSync || !!migration,
  });

  for (const item of result.copied) {
    logger.info(`${BLUE}  ↳ ${item}${NC}`);
  }
  for (const item of result.skipped) {
    logger.info(`${DIM}  ↳ ${item}${NC}`); // o motivo já vem no item (sync-engine)
  }
  for (const item of result.errors) {
    logger.error(`${RED}  ✗ ${item}${NC}`);
  }
  // Reinstalação com o ENV.md: o mesmo passo de rules do --upgrade (#83). Sem ENV.md (instalação
  // nova), o Passo 8 do /jarvis-init sincroniza depois.
  const envOnDisk = join(ideDir, "ENV.md");
  if ((forceSync || migration) && existsSync(envOnDisk)) {
    const { rulesSync } = filterRulesByEnv(cwd, ide, envOnDisk);
    logRulesFilter(rulesSync);
    if (rulesSync.errors.length) process.exitCode = 1;
  }

  // Sessões: pasta e .gitignore seguem o SESSIONS_DIR do ENV.md (reinstalação); sem ENV.md vale o padrão (#228).
  // .gitignore só numa raiz versionada (com .git): no modo workspace a raiz não é um repositório.
  try {
    const sessionsEnv = existsSync(envOnDisk) ? parseEnvEntries(readFileSync(envOnDisk, "utf-8")) : new Map();
    const sessions = planSessionsSetup({ workspaceDir: cwd, env: sessionsEnv, isRepo: rootIsRepo(cwd) });
    for (const dir of sessions.areaDirs) mkdirSync(dir, { recursive: true });
    // Falha ao gravar o .gitignore (ex.: ele é um diretório) vira erro claro e saída 1, não stack trace.
    const sessionIgnoreErrors = [];
    for (const line of sessions.gitignore) {
      try {
        ensureGitignore(cwd, line);
      } catch (error) {
        sessionIgnoreErrors.push(
          `não foi possível gravar ${join(cwd, ".gitignore")}: ${error.code || String(error.message).split("\n")[0]}`
        );
        break;
      }
    }
    for (const warning of sessions.warnings) logger.info(`${YELLOW}  ⚠ ${warning}${NC}`);
    // Modo projeto (#227): AGENTS.md, CLAUDE.md, CDD-MIND-MAP.md e .playwright-mcp/ no .git/info/exclude (local) e a pasta
    // da IDE no .gitignore. Nada sai do índice aqui: tirar AGENTS.md/CLAUDE.md do git é decisão do Upgrade.
    const gitSetup = applyProjectGitSetup({ dir: cwd, ide, gitignoreLines: docsIgnoreLines(sessionsEnv) });
    logProjectGitSetup(gitSetup);
    // A mesma falha do .gitignore costuma aparecer nos dois lugares; mostra uma vez.
    for (const message of sessionIgnoreErrors) {
      if (!gitSetup.errors.includes(message)) logger.error(`${RED}  ✗ Git (modo projeto): ${message}${NC}`);
    }
    if (gitSetup.errors.length || sessionIgnoreErrors.length) process.exitCode = 1;
  } catch (error) {
    if (!(error instanceof EnvPathError)) throw error;
    logger.error(`${RED}  ✗ ${error.message}${NC}`);
    logger.error(`${RED}  ✗ As pastas de sessão não foram criadas. Corrija o ENV.md e rode o init de novo.${NC}`);
    process.exitCode = 1;
  }

  logger.info("");
  setupMcp(cwd, ide);
  if (migration) logMigrationSummary(migration, migrationReport);

  const pkg = getPackageInfo();

  logger.info(`${GREEN}✓ Configuração concluída!${NC}`);
  logger.info(`${BOLD}${CYAN}  versão: ${pkg.name} v${pkg.version}${NC}`);
  logger.info(`${DIM}  origem: ${pkg.root}${NC}`);
  logger.info(`${DIM}  pasta criada: ${ideDir}${NC}`);
  logger.info("");

  const all = discoverAll();

  logger.info(`${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}`);
  logger.info(`${CYAN}  🏁 PRÓXIMO PASSO${NC}`);
  logger.info(`${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}`);
  logger.info("");

  if (ide === "codex") {
    logger.info(`  No ${GREEN}Codex${NC}, abra o Codex na pasta do workspace e confie no projeto`);
    logger.info(`  (sem isso, o ${YELLOW}.codex/config.toml${NC} e o ${YELLOW}.codex/rules/${NC} não valem).`);
    logger.info("");
    logger.info(`  Para chamar uma skill, use ${GREEN}/skills${NC} ou digite ${GREEN}$${NC} e o nome:`);
    logger.info(`  ${DIM}  $warm-up${NC}`);
    logger.info(`  Os workflows também são skills, com hífen no lugar do ponto:`);
    logger.info(`  ${DIM}  /eng.start vira $eng-start, /eng.plan vira $eng-plan${NC}`);
    logger.info("");
    logger.info(`  Skills em ${YELLOW}.codex/skills/${NC} (o Codex as lê por ${YELLOW}.agents/skills${NC})`);
    logger.info("");
    logger.info(`  Para configurar as variáveis do projeto:`);
    logger.info(`  ${GREEN}$jarvis-init${NC}`);
  } else if (ide === "kiro") {
    logger.info(`  No ${GREEN}Kiro${NC}, skills e workflows são steering files.`);
    logger.info(`  Para invocar um skill, use ${GREEN}#skill-{nome}${NC} no chat:`);
    logger.info(`  ${DIM}  #skill-jarvis-init${NC}`);
    logger.info(`  ${DIM}  #skill-eng-backend${NC}`);
    logger.info("");
    logger.info(`  Steering files gerados em ${YELLOW}.kiro/steering/${NC}`);
    logger.info(`  • ${DIM}steering/*.md${NC}       — workflows (inclusion: manual)`);
    logger.info(`  • ${DIM}steering/*.md${NC}       — rules (inclusion: auto)`);
    logger.info(`  • ${DIM}steering/skills/*.md${NC} — skills (inclusion: manual)`);
    logger.info("");
    logger.info(`  Para configurar as variáveis do projeto, ative:`);
    logger.info(`  ${GREEN}#skill-jarvis-init${NC} no chat do Kiro`);
  } else {
    logger.info(`  Execute o comando ${GREEN}/jarvis-init${NC} na sua IDE para`);
    logger.info(`  configurar as variáveis de ambiente do projeto.`);
  }

  logger.info("");
  if (migration) {
    logger.info(`${DIM}  O ENV.md já veio da migração; use o upgrade para conferir o AGENTS.md.${NC}`);
  } else {
    logger.info(`${DIM}  Isso irá criar o arquivo ENV.md com as configurações${NC}`);
    logger.info(`${DIM}  necessárias para o funcionamento do JARVIS.${NC}`);
  }
  logger.info("");
  logger.info(`${YELLOW}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}`);
  logger.info("");
  logger.info(`${GREEN}✓ Instalação completa! 🎉${NC}`);
  logger.info("");
  logger.info(`${BLUE}📁 Estrutura criada:${NC}`);
  logger.info(`  • ${YELLOW}.${getIDEFolder(ide)}/${NC} - Configuração da IDE`);
  logger.info(`  • ${GREEN}${all.agents.length}${NC} agents`);
  logger.info(`  • ${GREEN}${all.skills.length}${NC} skills`);
  logger.info(`  • ${GREEN}${all.workflows.length}${NC} workflows`);
  logger.info("");
  logger.info(`${BLUE}📖 Para ver todos os prompts disponíveis:${NC}`);
  logger.info(`     ${YELLOW}jarvis list${NC}`);
  logger.info("");
}

/** IDE de um ENV.md encontrado (`.claude/ENV.md` → `claude`). */
function ideFromEnvPath(envPath) {
  const folder = basename(dirname(envPath));
  return getIDEValues().find((v) => `.${getIDEFolder(v)}` === folder);
}

/**
 * Avisos de versão antes do sync. O Jarvis é instalado só global:
 * - cópia local no projeto (`node_modules` ou dependência no `package.json`) é ignorada;
 *   se é ela que está rodando (`npx jarvis`, `./node_modules/.bin/jarvis`), o aviso diz isso;
 * - lock do projeto mais novo que o Jarvis em uso: o sync rebaixaria os assets.
 * Recebe o lock lido antes do `syncAssets`, que o reescreve.
 * @param {string} workspaceDir
 * @param {string} [lock] - versão do `jarvis-lock.json` do projeto
 * @returns {{ downgrade: boolean, running: string }} `downgrade` = lock mais novo que o Jarvis em uso
 */
export function warnVersionMismatch(workspaceDir, lock = readLockVersion(workspaceDir)) {
  const running = getPackageInfo().version;
  // Caminhos reais dos dois lados: o Node já resolve o link do script (`import.meta.url`),
  // então uma cópia por `npm link` em node_modules só bate com o realpath.
  const real = (p) => {
    try {
      return realpathSync(p);
    } catch {
      return resolve(p);
    }
  };
  const root = real(getFrameworkRoot());
  const localDir = join(workspaceDir, "node_modules", "jarvis-ai-framework");
  const runningLocal =
    (root + sep).startsWith(real(join(workspaceDir, "node_modules")) + sep) ||
    (existsSync(localDir) && root === real(localDir));
  const local = localInstall(workspaceDir);
  if (runningLocal) {
    logger.info(
      `${BLUE}ℹ️  O Jarvis em uso (${running}) é o mesmo de node_modules (cópia local do projeto). O Jarvis é instalado global: npm install -g jarvis-ai-framework, rode \`jarvis\` (sem npx) e remova a cópia local.${NC}`
    );
  } else if (local) {
    logger.info(
      `${BLUE}ℹ️  O Jarvis é instalado global (npm install -g jarvis-ai-framework). A cópia local deste projeto (${local.version} em ${local.source}) é ignorada: pode removê-la.${NC}`
    );
  }
  const downgrade = compareVersions(lock, running) === 1;
  if (downgrade) {
    const who = runningLocal ? "o Jarvis em uso (cópia local)" : "o seu jarvis global";
    logger.info(
      `${YELLOW}⚠️  Os assets deste projeto são da ${lock}, mas ${who} é a ${running}. Atualize o global: npm install -g jarvis-ai-framework${NC}`
    );
  }
  if (runningLocal || local || downgrade) logger.info("");
  return { downgrade, running };
}

function readLockVersion(workspaceDir) {
  try {
    return (
      JSON.parse(readFileSync(join(workspaceDir, LOCK_FILE), "utf-8")).version || "desconhecida"
    );
  } catch {
    return "desconhecida";
  }
}

/**
 * Descoberta da CLI de cada eixo (só leitura: binário no PATH + `auth status`).
 * Não pergunta nada: a confirmação do acesso e as variáveis ficam no `/jarvis-init` (Q2 da #181).
 * `JARVIS_SKIP_CLI_CHECK=1` pula a descoberta (CI, sem rede).
 */
async function reportCliDiscovery(entries) {
  const axes = [
    ["TASK_MANAGER", "Board de cards"],
    ["VERSION_CONTROL", "Controle de versão"],
  ];
  const targets = axes
    .map(([key, label]) => ({ key, label, vendor: (entries.get(key) || "").toLowerCase() }))
    .filter((t) => getVendor(t.vendor));
  if (!targets.length) return;
  if (process.env.JARVIS_SKIP_CLI_CHECK) {
    logger.info(`${DIM}  • Descoberta da CLI pulada (JARVIS_SKIP_CLI_CHECK)${NC}`);
    return;
  }
  for (const t of targets) {
    const r = await checkCli(t.vendor);
    const mark = r.installed && r.loggedIn ? GREEN : YELLOW;
    logger.info(`${mark}  • ${t.label} (${t.key}=${t.vendor}): ${r.reason}${NC}`);
  }
}

/**
 * `jarvis init --upgrade`: atualiza um projeto já configurado em uma passada.
 * 1. arquivos do framework (como o --force, sem perguntar); 2. só as chaves novas do ENV;
 * 3. documentos dos caminhos antigos → docs/jarvis/… (com confirmação ou --yes); 3.1 skills
 * instalados que saíram do framework (lista; remove com confirmação ou --remove-stale); 3.1b itens
 * de *_SPECIALIZATIONS sem skill instalado (lista; tira da lista só com `s` no terminal, a exceção
 * declarada à regra "só acrescenta chaves", #219); 4. rules sincronizadas com o ENV (como o
 * `jarvis rules sync`).
 * Nunca imprime valores do ENV, só nomes de chave e caminhos.
 * @returns {Promise<number>} código de saída
 */
async function runUpgrade(cwd, flags) {
  let resolved;
  try {
    resolved = resolveEnvPath(cwd, flags.ide ? { ide: flags.ide } : {});
  } catch (err) {
    resolved = { error: err.message.split("\n")[0] };
  }
  const ide = flags.ide || (resolved.path && ideFromEnvPath(resolved.path));
  if (resolved.error || !ide || !existsSync(resolved.path)) {
    logger.error(
      `${RED}🚫 Nenhuma instalação do Jarvis encontrada (ENV.md ausente)${resolved.error ? `: ${resolved.error}` : ""}.${NC}`
    );
    logger.error(
      `${YELLOW}Rode ${BOLD}jarvis init --ide ${flags.ide || "{ide}"}${NC}${YELLOW} e depois ${BOLD}/jarvis-init${NC}${YELLOW} na IDE.${NC}\n`
    );
    return 1;
  }
  const workspaceDir = resolved.root;
  const envPath = resolved.path;
  if (blockedByCodexLink(workspaceDir, ide, undefined, true)) return 1;
  // 0. Caminhos do ENV.md com `$` sem valor: o upgrade para antes de mexer em qualquer coisa (#228).
  try {
    checkEnvPaths(parseEnvEntries(readFileSync(envPath, "utf-8")));
  } catch (error) {
    if (!(error instanceof EnvPathError)) throw error;
    logger.error(`${RED}  ✗ ${error.message}${NC}`);
    logger.error(`${RED}  ✗ Upgrade interrompido: nada foi alterado. Corrija o ENV.md e rode de novo.${NC}\n`);
    return 1;
  }

  const previousVersion = readLockVersion(workspaceDir);
  // Vindo do menu do `init`, o aviso já saiu antes da escolha (Q8): só reaproveita o resultado.
  const { downgrade, running } =
    flags.versionCheck ?? warnVersionMismatch(workspaceDir, previousVersion);
  if (downgrade && !flags.yes) {
    let go = false;
    if (process.stdin.isTTY) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const answer = await ask(
        rl,
        `Seguir e rebaixar os assets de ${previousVersion} para ${running}? (s/N): `
      );
      rl.close();
      go = answer.trim().toLowerCase() === "s";
    } else {
      logger.info(`${DIM}  Sem terminal interativo e sem --yes: nada será rebaixado.${NC}`);
    }
    if (!go) {
      logger.info(
        `${YELLOW}Upgrade interrompido: atualize o global (npm install -g jarvis-ai-framework) e rode de novo.${NC}\n`
      );
      return 1;
    }
  }

  // 1. Arquivos do framework (o ENV.md não está entre os sincronizados)
  logger.info(`${BLUE}⬆️  Upgrade do Jarvis em .${getIDEFolder(ide)}/${NC}\n`);
  const sync = syncAssets(workspaceDir, ide, {
    force: true,
    workflowsFolder: getWorkflowsFolder(ide),
    keepEnvValues: true,
  });
  // Os avisos do Codex (arquivo do usuário mantido, workflow com nome inválido, link) pedem ação.
  for (const item of sync.skipped.filter((s) => s.startsWith("(codex)"))) {
    logger.info(`${YELLOW}  ⚠ ${item}${NC}`);
  }
  for (const item of sync.errors) logger.error(`${RED}  ✗ ${item}${NC}`);
  setupMcp(workspaceDir, ide);

  // 2. Variáveis novas (acrescenta; apaga só as que saíram do template, REMOVED_KEYS)
  const envText = readFileSync(envPath, "utf-8");
  const templateText = readFileSync(
    join(getFrameworkRoot(), "templates", "ENV-template.md"),
    "utf-8"
  );
  const envPlan = planEnvUpgrade(envText, templateText, { workspaceDir });
  const addedKeys = envPlan.added.map((a) => a.key);

  // 3. Documentos: o plano usa o ENV como ficará depois do upgrade (com as chaves novas)
  const futureEntries = parseEnvEntries(
    `${envText}\n${envPlan.added.map(({ key, value }) => `${key}=${value}`).join("\n")}\n`
  );
  const env = expandEnv(futureEntries);
  const docsPlan = planDocsMigration(workspaceDir, env);

  let accepted = false;
  if (docsPlan.moves.length > 0) {
    logger.info(`${YELLOW}📁 Documentos em caminhos antigos:${NC}`);
    for (const m of docsPlan.moves) logger.info(`  ${m.from} → ${m.to}`);
    if (flags.yes) accepted = true;
    else if (process.stdin.isTTY) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const answer = await ask(rl, `Mover para ${docsFolders(env).jarvis}/…? (s/N): `);
      rl.close();
      accepted = answer.trim().toLowerCase() === "s";
    } else {
      logger.info(`${DIM}  Sem terminal interativo e sem --yes: nada será movido.${NC}`);
    }
  }

  // 3.2 Perfil de empresa (#199): a chave nova nasce com o default; com terminal e sem --yes,
  // pergunta. Só o nome da chave e "default/definido" saem no resumo, nunca o valor.
  let companyProfile = null;
  if (addedKeys.includes("COMPANY_PROFILE")) {
    if (!flags.yes && process.stdin.isTTY) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      companyProfile = await promptCompanyProfile((q) => ask(rl, q), {
        warn: (m) => logger.info(`${YELLOW}  ${m}${NC}`),
      });
      rl.close();
    } else if (!flags.yes) {
      logger.info(
        `${DIM}  Sem terminal interativo e sem --yes: COMPANY_PROFILE fica no default ${DEFAULT_COMPANY_PROFILE}.${NC}`
      );
    }
  }

  // `keptPaths`: só os caminhos de documento mantidos no lugar antigo (o resumo os lista). A resposta
  // do 3.2 vai junto apenas para a gravação, para não aparecer como caminho mantido (#266).
  const keptPaths =
    docsPlan.moves.length > 0 && !accepted ? declineEnvValues(docsPlan, addedKeys, env) : {};
  const today = new Date().toISOString().slice(0, 10);
  applyEnvUpgrade(
    envPath,
    envPlan,
    today,
    companyProfile ? { ...keptPaths, COMPANY_PROFILE: companyProfile } : keptPaths
  );

  // 3.3 Perfil respondido agora: o sync acima rodou com o default. Reaplica o overlay do perfil
  // gravado (pasta dele criada, rules dele por cima). A pasta do default criada antes fica: todo
  // workspace a tem, e o upgrade não apaga nada em overlays/.
  if (companyProfile) {
    const again = { copied: [], skipped: [], errors: [] };
    applyRuleOverlay(join(workspaceDir, `.${getIDEFolder(ide)}`), again);
    for (const item of again.copied) logger.info(`${BLUE}  ↳ ${item}${NC}`);
    for (const item of again.skipped) logger.info(`${DIM}  ↳ ${item}${NC}`);
    for (const e of again.errors) logger.error(`${RED}  ✗ ${e}${NC}`);
  }

  // 3.1 Skills instalados que saíram do framework: só lista; remove com confirmação ou --remove-stale
  // Skill com o prefixo de um perfil de empresa (`{perfil}-…`) fica de fora (#266): o perfil ativo,
  // lido do ENV.md já gravado (vale o respondido no 3.2, como no 3.3), e as empresas que o
  // workspace já usou, com pasta em `overlays/` (ou link para ela, mesmo quebrado). O valor do
  // perfil nunca é impresso aqui. Com o COMPANY_PROFILE vazio ou inválido, a lista usa o perfil
  // padrão: avisa antes da lista, e o --remove-stale não remove sozinho (com terminal e sem
  // --yes, a pessoa decide pela pergunta).
  const ideRoot = join(workspaceDir, `.${getIDEFolder(ide)}`);
  const ideSkillsDir = join(ideRoot, "skills");
  const { profile: activeProfile, warning: profileWarning } = readCompanyProfile(
    readFileSync(envPath, "utf-8")
  );
  const stale = findStaleSkills({
    ideSkillsDir,
    frameworkSkillsDir: join(getFrameworkRoot(), "skills"),
    registered: registeredSpecializations(parseEnvEntries(envText)),
    companyProfiles: companyProfilesFor(activeProfile, join(ideRoot, "overlays")),
    // No Codex o sync gera uma skill por workflow (#279), do framework ou do usuário: não são
    // obsoletas.
    generated: ide === "codex" ? codexGeneratedSkills(ideSkillsDir) : undefined,
  });
  let staleRemoved = [];
  let staleErrors = [];
  if (stale.length > 0) {
    if (profileWarning) {
      logger.info(
        `${YELLOW}⚠️  COMPANY_PROFILE vazio ou inválido no ENV.md: a lista usa o perfil padrão. Corrija o ENV.md antes de remover.${NC}`
      );
    }
    logger.info(`${YELLOW}🧹 Skills instalados que saíram do framework:${NC}`);
    for (const name of stale) logger.info(`  .${getIDEFolder(ide)}/skills/${name}/`);
    let confirmed = Boolean(flags.removeStale) && !profileWarning;
    if (!confirmed && !flags.yes && process.stdin.isTTY) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const answer = await ask(rl, `Remover estes skills antigos? (s/N): `);
      rl.close();
      confirmed = answer.trim().toLowerCase() === "s";
    }
    if (confirmed) {
      ({ removed: staleRemoved, errors: staleErrors } = removeStaleSkills(ideSkillsDir, stale));
    } else if (profileWarning) {
      logger.info(
        `${DIM}  Nada removido. Com o COMPANY_PROFILE vazio ou inválido, o ${BOLD}--remove-stale${NC}${DIM} não remove sozinho: corrija o ENV.md e rode de novo, ou apague as pastas à mão.${NC}`
      );
    } else {
      logger.info(
        `${DIM}  Nada removido. Apague as pastas à mão ou rode de novo com ${BOLD}--remove-stale${NC}${DIM}.${NC}`
      );
    }
  }

  // 3.1b Itens de *_SPECIALIZATIONS sem skill instalado (#219), com o ENV.md já gravado e depois do
  // sync. O órfão vem de pasta que o sync tirou (OBSOLETE_PATHS, como um skill fundido numa base) ou que foi
  // apagada à mão: o fluxo de obsoletos acima nunca remove um skill registrado. Exceção declarada à
  // regra "o upgrade só acrescenta chaves": o item sai da lista só com `s` no terminal, numa pergunta
  // só para todos (decisão da #219; item a item, só pelo 8.6 do /jarvis-init upgrade na IDE); com
  // --yes ou sem terminal, só a lista. A chave e os outros itens ficam. Só nomes de chave e de item.
  const orphans = findOrphanSpecializations({
    entries: parseEnvEntries(readFileSync(envPath, "utf-8")),
    ideSkillsDir,
  });
  let orphansRemoved = [];
  const orphanErrors = [];
  if (orphans.length > 0) {
    logger.info(`${YELLOW}🧹 Itens de *_SPECIALIZATIONS sem skill instalado:${NC}`);
    for (const o of orphans) {
      logger.info(`  ${o.key}: ${o.item}${o.invalid ? " (nome inválido)" : ""}`);
    }
    const asked = !flags.yes && process.stdin.isTTY;
    let confirmed = false;
    if (asked) {
      const rl = createInterface({ input: process.stdin, output: process.stdout });
      const answer = await ask(rl, `Tirar estes itens da lista no ENV.md? (s/N): `);
      rl.close();
      confirmed = answer.trim().toLowerCase() === "s";
    }
    const keys = [...new Set(orphans.map((o) => o.key))].join(", ");
    if (confirmed) {
      const result = removeSpecializationItems(readFileSync(envPath, "utf-8"), orphans);
      try {
        if (result.removed.length) writeFileSync(envPath, result.text);
        orphansRemoved = result.removed;
      } catch (err) {
        orphanErrors.push(`ENV.md não gravado (${keys} sem mudança): ${err.message}`);
      }
    } else if (asked) {
      logger.info(`${DIM}  Nada alterado. Edite ${keys} no ENV.md se quiser.${NC}`);
    } else if (flags.yes) {
      logger.info(
        `${DIM}  Nada alterado. Edite ${keys} no ENV.md ou rode o upgrade num terminal, sem --yes.${NC}`
      );
    } else {
      logger.info(
        `${DIM}  Nada alterado. Edite ${keys} no ENV.md ou rode o upgrade num terminal.${NC}`
      );
    }
  }

  let moved = [];
  let rewritten = [];
  let moveErrors = [];
  if (accepted) {
    const result = applyDocsMigration(workspaceDir, docsPlan, env);
    moved = result.moved;
    moveErrors = result.errors;
    rewritten = rewriteRelatedDiscovery(workspaceDir, env, moved);
  }

  // 3.4 Rules (#83): o mesmo passo do `jarvis rules sync`, com o ENV.md já gravado.
  const { rulesSync } = filterRulesByEnv(workspaceDir, ide, envPath);

  // 3.5 Git no modo projeto (#227): o mesmo da instalação (exclude local e pasta da IDE no .gitignore).
  // AGENTS.md/CLAUDE.md versionados viram pendência do /jarvis-init upgrade: aqui nada sai do índice,
  // nem com --yes. Raiz sem .git (modo workspace): nada.
  const gitSetup = applyProjectGitSetup({ dir: workspaceDir, ide, gitignoreLines: docsIgnoreLines(futureEntries) });
  if (gitSetupHasNews(gitSetup)) {
    logger.info(`${BLUE}🔒 Git (modo projeto):${NC}`);
    logProjectGitSetup(gitSetup, { upgrade: true });
  }

  // 4. Resumo (só nomes de chave e caminhos)
  const pkg = getPackageInfo();
  logger.info("");
  logger.info(
    previousVersion === pkg.version
      ? `${GREEN}✅ Upgrade concluído: já na v${pkg.version} (arquivos ressincronizados)${NC}`
      : `${GREEN}✅ Upgrade concluído: ${previousVersion} → ${pkg.version}${NC}`
  );
  logger.info(`  • Arquivos do framework: ${sync.copied.length} item(ns) sincronizado(s)`);
  logger.info(
    `  • ENV.md: ${addedKeys.length ? `+ ${addedKeys.join(", ")}` : "nenhuma variável nova"}`
  );
  // Só os nomes: o valor das chaves apagadas nunca é lido (#209).
  if (envPlan.removedApplied?.length) {
    logger.info(
      `  • ENV.md: removidas (não são mais usadas): ${envPlan.removedApplied.join(", ")}`
    );
  }
  if (addedKeys.includes("COMPANY_PROFILE")) {
    logger.info(
      `  • COMPANY_PROFILE: ${companyProfile ? "definido" : `default (${DEFAULT_COMPANY_PROFILE})`}`
    );
  }
  if (Object.keys(keptPaths).length) {
    logger.info(`  • Mantidos no caminho antigo: ${Object.keys(keptPaths).join(", ")}`);
  }
  if (docsPlan.moves.length && !accepted) {
    logger.info(`  • Documentos: nada movido (${docsPlan.moves.length} no caminho antigo)`);
  }
  if (moved.length) logger.info(`  • Documentos movidos: ${moved.length}`);
  if (rewritten.length) logger.info(`  • related_discovery atualizado: ${rewritten.join(", ")}`);
  for (const s of docsPlan.skipped)
    logger.info(`${YELLOW}  ⚠️  Pulado (${s.reason}): ${s.from}${NC}`);
  for (const e of moveErrors) logger.error(`${RED}  ✗ ${e}${NC}`);
  if (staleRemoved.length) logger.info(`  • Skills antigos removidos: ${staleRemoved.join(", ")}`);
  if (orphansRemoved.length) {
    const items = orphansRemoved.map((o) => `${o.key}: ${o.item}`).join(", ");
    logger.info(`  • Removidos de *_SPECIALIZATIONS: ${items}`);
  }
  for (const e of staleErrors) logger.error(`${RED}  ✗ ${e}${NC}`);
  for (const e of orphanErrors) logger.error(`${RED}  ✗ ${e}${NC}`);
  logRulesFilter(rulesSync);
  for (const k of envPlan.pending) {
    logger.info(`${YELLOW}  ⚠️  ${k} está vazio: responda no /jarvis-init upgrade${NC}`);
  }
  if (envPlan.warnings.includes("CENTRAL_DOCS_REPO")) {
    logger.info(
      `${YELLOW}  ⚠️  Central docs no formato antigo (CENTRAL_DOCS_REPO): a migração é feita pelo /jarvis-init upgrade${NC}`
    );
  }
  if (envPlan.warnings.includes("CENTRAL_DOCS_LAYOUT")) {
    logger.info(
      `${YELLOW}  ⚠️  Central docs no layout antigo (product/engineering): rode "jarvis docs migrate" para ver o plano, ou o /jarvis-init oferece (Upgrade C)${NC}`
    );
  }
  if (envPlan.warnings.includes("SENIORITY_DERIVED")) {
    const seniority = envPlan.added.find((entry) => entry.key === "SENIORITY")?.value;
    logger.info(
      `${YELLOW}  ⚠️  SENIORITY: gravada como ${seniority}, a partir do cargo antigo; confira no ENV.md${NC}`
    );
  }
  if (envPlan.warnings.includes("WORKSPACE_MODE")) {
    logger.info(
      `${YELLOW}  ⚠️  WORKSPACE_MODE: a raiz é um repositório e há subpastas com .git (submódulos?): gravado como project; confira no ENV.md${NC}`
    );
  }
  for (const key of envPlan.filledApplied || []) {
    logger.info(`  • ${key} estava vazio: preenchido com o repositório oficial do Jarvis`);
  }
  if (envPlan.warnings.includes("TOKEN_TASK_MANAGER")) {
    logger.info(
      `${YELLOW}  ⚠️  TOKEN_TASK_MANAGER não é mais usado: o Jarvis usa o login da CLI do vendor. Faça o login da CLI e remova a linha pelo /jarvis-init upgrade (o valor não foi lido nem copiado)${NC}`
    );
  }
  for (const w of envPlan.warnings.filter((x) => x.startsWith("UNSUPPORTED:"))) {
    const [, key, vendor] = w.split(":");
    logger.info(
      `${YELLOW}  ⚠️  ${key}=${vendor} não é suportado (jira, github, gitlab): o eixo fica em freelance e as ações viram .md${NC}`
    );
  }
  await reportCliDiscovery(futureEntries);

  // Eixos com vendor do catálogo e sem forma de acesso definida: a confirmação é no /jarvis-init.
  const pendingAxes = ["TASK_MANAGER", "VERSION_CONTROL"].filter((key) => {
    const access = (futureEntries.get(`${key}_ACCESS`) || "").trim();
    return getVendor(futureEntries.get(key)) && (!access || /^\[.*\]$/.test(access));
  });
  const pending = upgradePendencies({
    pendingAxes,
    envPlan,
    trackedGenerated: gitSetup.tracked,
    documents: documentPendencies(workspaceDir),
  });
  // #225: repositório (subpasta com .git) fora do mapa. Só lê; quem atualiza os documentos é o /jarvis-init repos.
  const reposFora = reposOutsideMap({
    workspaceDir,
    mode: normalizeWorkspaceMode(futureEntries.get("WORKSPACE_MODE")) || detectWorkspaceMode(workspaceDir).mode,
  });
  logger.info("");
  if (pending.length) {
    logger.info(`${CYAN}➡️  Agora rode ${BOLD}/jarvis-init upgrade${NC}${CYAN} na IDE: ${pending.join("; ")}.${NC}\n`);
  }
  if (reposFora.length) {
    logger.info(`${CYAN}➡️  ${reposPendencyLine(reposFora)}.${NC}\n`);
  }
  if (!pending.length && !reposFora.length) logger.info(`${GREEN}✓ Nada pendente na IDE.${NC}\n`);
  return sync.errors.length ||
    moveErrors.length ||
    staleErrors.length ||
    orphanErrors.length ||
    rulesSync.errors.length ||
    gitSetup.errors.length
    ? 1
    : 0;
}
