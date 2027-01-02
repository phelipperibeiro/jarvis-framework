/**
 * @fileoverview Monta o `program` do commander — único lugar que precisa mudar
 * para adicionar, remover ou alterar um comando do CLI `jarvis`.
 *
 * Os arquivos de `bin/commands/*.js` continuam puros: cada um exporta uma
 * função `async (flags) => {...}` sem saber nada sobre commander. Este módulo
 * só traduz as opções do commander (camelCase: `--env-file` -> `envFile`)
 * para o formato antigo que essas funções já esperam (`flags["env-file"]`,
 * `flags._` para positionals) — ver `architecture.md` da sessão `eng/72`,
 * Decisão 3.3.
 * @module cli/program
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";

import { init } from "../../commands/init.js";
import { list } from "../../commands/list.js";
import { info } from "../../commands/info.js";
import { whoami } from "../../commands/whoami.js";
import { docsSync } from "../../commands/docs-sync.js";
import { docsPublish } from "../../commands/docs-publish.js";
import { docsMigrate } from "../../commands/docs-migrate.js";
import { docsArchive } from "../../commands/docs-archive.js";
import { docsFinalize } from "../../commands/docs-finalize.js";
import { docsSessions } from "../../commands/docs-sessions.js";
import { installRtk } from "../../commands/install-rtk.js";
import { tokens } from "../../commands/tokens.js";
import { rulesSync } from "../../commands/rules.js";
import { untrack } from "../../commands/untrack.js";
import { map } from "../../commands/map.js";
import { fork } from "../../commands/fork.js";
import { dailyReport } from "../../commands/daily-report.js";
import { proofs } from "../../commands/proofs.js";
import { validate } from "../../commands/validate.js";
import { commitCheck } from "../../commands/commit-check.js";
import { lessons } from "../../commands/lessons.js";
import { runCreateMerge } from "../vcs/create-merge.js";
import { runCreateIssue } from "../vcs/create-issue.js";
import { runComment } from "../tasks/comment.js";
import { fetchFile } from "../docs/fetch-file.js";
import { formatIDEsList } from "../config/ide-config.js";
import { AREAS, SIGNALS } from "../lessons/lessons.js";
import { showBanner } from "../utils/ui.js";
import { explicitEnvPath, withEnvOptions, withLogOptions } from "./shared-options.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Ajuda do `--ide` nos comandos de integração (`vcs create-merge`, `tasks comment`). */
const INTEGRATION_IDE_HELP = "IDE do ENV.md (quando há mais de um no workspace)";

function getVersion() {
  const packageJson = JSON.parse(readFileSync(join(__dirname, "../../../package.json"), "utf-8"));
  return packageJson.version;
}

/**
 * Remonta as opções do commander (camelCase) no formato antigo de `flags`
 * que `bin/commands/*.js` espera. `extra` (positionals em `_`)
 * é aplicado por último e sempre vence.
 * @param {Record<string, unknown>} options
 * @param {Record<string, unknown>} [extra]
 */
function toLegacyFlags(options, extra = {}) {
  const { envFile, maxAge, ...rest } = options;
  const flags = { ...rest };
  if (envFile !== undefined) flags["env-file"] = envFile;
  if (maxAge !== undefined) flags["max-age"] = maxAge;
  return { ...flags, ...extra };
}

/**
 * `parent.command(name)` + `allowUnknownOption()` + `allowExcessArguments()`.
 * O commander não propaga essas duas configurações do pai para os
 * subcomandos — precisa repetir em cada um para manter a mesma
 * permissividade do parser manual antigo, que nunca validava flag nem
 * contava argumentos (ver `architecture.md` da sessão `eng/72`, Decisão 3.4).
 * @param {Command} parent
 * @param {string} name
 */
function cmd(parent, name) {
  return parent.command(name).allowUnknownOption().allowExcessArguments();
}

/** @returns {Command} */
export function buildProgram() {
  const program = new Command("jarvis")
    .description("Framework Jarvis para desenvolvimento assistido por IA")
    .version(getVersion(), "-v, --version", "Versão instalada")
    .allowUnknownOption() // o parser antigo nunca validava flags — mantém a mesma permissividade
    .allowExcessArguments()
    .showHelpAfterError(true);

  program.addHelpText("beforeAll", () => {
    showBanner();
    return "";
  });
  program.addHelpText("after", () => `\nIDEs Suportadas:\n  ${formatIDEsList()}\n`);

  const initCmd = cmd(program, "init")
    .description("Bootstrap do framework no workspace")
    .option("--ide <ide>", "IDE a configurar (pula o menu interativo)")
    .option("--force", "Reinstala sem mostrar o menu: sobrescreve os arquivos do framework")
    .option(
      "--from <ide>",
      "Migra de outra IDE: instala a do --ide e copia o que é seu (ENV.md, overlay, skills suas); a origem não muda"
    )
    .option(
      "--upgrade",
      "Atualiza sem mostrar o menu: arquivos do framework, variáveis novas do ENV e pastas de documentos"
    )
    .option(
      "--yes",
      "Com --upgrade (ou a opção Atualizar do menu), move os documentos para as pastas novas e aceita rebaixar os assets sem perguntar"
    )
    .option(
      "--remove-stale",
      "Com --upgrade (ou a opção Atualizar do menu), remove sem perguntar os skills instalados que saíram do framework (só os listados; com o COMPANY_PROFILE vazio ou inválido no ENV.md, não remove)"
    );
  withLogOptions(initCmd).action((options) => init(toLegacyFlags(options)));

  cmd(program, "list")
    .alias("ls")
    .description("Listar agents, skills & workflows")
    .argument("[type]", "Filtra por tipo: agent, skill ou workflow")
    .option("--type <type>", "Mesmo filtro que o positional acima")
    .action((type, options) => list(toLegacyFlags(options, { _: [type].filter(Boolean) })));

  cmd(program, "info")
    .description("Detalhes de um prompt")
    .argument("[target]", "Ex: agent/eng.agent, skill/eng-backend")
    .action((target) => info(target));

  const whoamiCmd = cmd(program, "whoami").description("Exibir identidade (ENV.md / git / SO)");
  withEnvOptions(withLogOptions(whoamiCmd)).action((options) => whoami(toLegacyFlags(options)));

  const docs = cmd(program, "docs").description("Sincronizar ou publicar documentação");

  const docsSyncCmd = cmd(docs, "sync").description(
    "Sincronizar docs do Central docs pelo adaptador de CENTRAL_DOCS_STORAGE (usado por /warm-up)"
  );
  withEnvOptions(withLogOptions(docsSyncCmd)).action((options) => docsSync(toLegacyFlags(options)));

  const docsFetchCmd = cmd(docs, "fetch")
    .description(
      "Buscar um arquivo do Central docs pelo adaptador de CENTRAL_DOCS_STORAGE (com git: pull antes de ler)"
    )
    .argument("<file-path>", "Caminho do arquivo dentro do Central docs (ex: CORE/index.md)");
  withEnvOptions(docsFetchCmd).action(async (filePath, options) => {
    try {
      const content = await fetchFile(filePath, { flags: toLegacyFlags(options) });
      process.stdout.write(content);
    } catch (error) {
      console.error(error.message);
      process.exit(error.code === 404 ? 2 : 1);
    }
  });

  const docsPublishCmd = cmd(docs, "publish")
    .description(
      "Publicar no Central docs, na estrutura por funcionalidade (pasta: copia e regenera o índice; com git: branch + PR)"
    )
    .option("--file <path>", "Caminho do arquivo local (um só; alternativa ao --manifest)")
    .option(
      "--manifest <path>",
      "Manifesto JSON com vários arquivos ([{file, tipo, feature?, taskKey?, relPath?, fromSession?}]); publica em lote, numa branch e um PR só"
    )
    .option(
      "--slug <chave>",
      "Nome da branch/commit do lote (ex.: a chave da entrega); só com --manifest"
    )
    .option(
      "--force",
      "Só com --manifest: publica e já finaliza (apaga os originais), sem --archive — zero reversão (Q15, #220)"
    )
    .option(
      "--dry-run",
      "Só com --manifest: simula e mostra o que seria publicado (novo, igual, nova versão, sobrescreve, acrescenta), sem gravar nada nem alterar o manifesto"
    )
    .option(
      "--tipo <tipo>",
      "feature|delivery|product|history|prd|frd|feat|epic|story|task|ard|rfc|spec|swagger|qa-report|discovery|architecture|plan|light-arch (decision-log: só com --manifest)"
    )
    .option("--produto <produto>", "Pasta do produto no Central docs (padrão: WORKSPACE do ENV.md)")
    .option(
      "--feature <slug>",
      "Funcionalidade: opcional para feature (se o arquivo seguir feature-{slug}.md); obrigatório para delivery e para os documentos de trabalho"
    )
    .option("--task-key <chave>", "Obrigatório para --tipo history (rodadas, comentários, diário)")
    .option("--squad <squad>", "Override do SQUAD do ENV.md")
    .option(
      "--workspace <workspace>",
      "Override do WORKSPACE do ENV.md (mesmo efeito de --produto)"
    );
  withEnvOptions(withLogOptions(docsPublishCmd)).action((options) =>
    docsPublish(toLegacyFlags(options))
  );

  const docsArchiveCmd = cmd(docs, "archive")
    .description(
      "Arquivar os originais já publicados (decisions/), sem apagar nada; reescreve o manifesto com o hash e o destino"
    )
    .option("--manifest <path>", "O mesmo manifesto do jarvis docs publish")
    .option("--squad <squad>", "Override do SQUAD do ENV.md")
    .option("--produto <produto>", "Override do WORKSPACE do ENV.md");
  withEnvOptions(withLogOptions(docsArchiveCmd)).action((options) =>
    docsArchive(toLegacyFlags(options))
  );

  const docsSessionsCmd = cmd(docs, "sessions")
    .description(
      "Listar as sessões de engenharia, seus arquivos e se a entrega já está no Central docs (só leitura)"
    )
    .option("--json", "Saída em JSON")
    .option("--pendentes", "Só as sessões sem a página-índice publicada no Central docs")
    .option("--proxima", "Imprime só o card da próxima sessão pendente")
    .option("--squad <squad>", "Override do SQUAD do ENV.md")
    .option("--produto <produto>", "Override do WORKSPACE do ENV.md")
    .option("--workspace <workspace>", "Mesmo efeito de --produto");
  withEnvOptions(withLogOptions(docsSessionsCmd)).action((options) =>
    docsSessions(toLegacyFlags(options))
  );

  const docsFinalizeCmd = cmd(docs, "finalize")
    .description(
      "Apagar os originais já arquivados (--archive antes); irreversível, só os que não mudaram desde então"
    )
    .option("--manifest <path>", "O manifesto já arquivado com --archive")
    .option("--squad <squad>", "Override do SQUAD do ENV.md")
    .option("--produto <produto>", "Override do WORKSPACE do ENV.md")
    .option("--workspace <workspace>", "Mesmo efeito de --produto");
  withEnvOptions(withLogOptions(docsFinalizeCmd)).action((options) =>
    docsFinalize(toLegacyFlags(options))
  );

  const docsMigrateCmd = cmd(docs, "migrate")
    .description(
      "Migrar o Central docs do layout antigo para a estrutura por funcionalidade (dry-run por padrão)"
    )
    .option("--apply", "Aplica o plano (padrão: só mostra, sem alterar nada)")
    .option("--squad <squad>", "Override do SQUAD do ENV.md");
  withEnvOptions(withLogOptions(docsMigrateCmd)).action((options) =>
    docsMigrate(toLegacyFlags(options))
  );

  const installRtkCmd = cmd(program, "install-rtk").description(
    "Instalar RTK (token killer — economia 60-90% em tokens de shell)"
  );
  withLogOptions(installRtkCmd).action((options) => installRtk(toLegacyFlags(options)));

  withEnvOptions(
    cmd(program, "tokens")
      .description("Estimar o que carrega no início da sessão")
      .option(
        "--artifact-style <estilo>",
        "ai-generated ou human-generated (padrão: lido do ENV.md)"
      )
      .option("--rtk", "Força RTK ligado (padrão: lido do ENV.md)")
      .option("--por-agente", "Modelo e tamanho de cada agente, com os skills que ele cita")
      .option("--json", "Saída em JSON")
  ).action((options) => tokens(toLegacyFlags(options)));

  const rules = cmd(program, "rules").description("Rules da pasta da IDE");
  const rulesSyncCmd = cmd(rules, "sync").description(
    "Sincronizar rules/ e rules-on-demand/ da IDE com o ENV.md (Passo 8 do /jarvis-init)"
  );
  withEnvOptions(withLogOptions(rulesSyncCmd)).action((options) =>
    rulesSync(toLegacyFlags(options))
  );

  const untrackCmd = cmd(program, "untrack")
    .description(
      "Tirar AGENTS.md/CLAUDE.md versionados do índice do git (git rm --cached), sem apagar o arquivo e sem commit; a pergunta é do /jarvis-init upgrade"
    )
    .argument("<arquivos...>", "AGENTS.md e/ou CLAUDE.md");
  withEnvOptions(withLogOptions(untrackCmd)).action((files, options) =>
    untrack(files, toLegacyFlags(options))
  );

  const forkCmd = cmd(program, "fork")
    .description(
      "Overlay de empresa: copia um artefato do core para $IDE/overlays/{COMPANY_PROFILE}/, com carimbo"
    )
    .argument(
      "[nome]",
      "Workflow, skill ou agente pelo nome, ou rules/…, rules-on-demand/…, templates/… por caminho"
    )
    .option(
      "--list",
      "Lista o que está forkado no overlay ativo (só lista; não compara com o core)"
    )
    .option(
      "--update",
      "Recarimba o fork com a versão atual do core (forked_from); o conteúdo não muda"
    )
    .option(
      "--diff",
      "Com --update: só mostra o diff fork × core atual, por seção (🔴 em possível mudança de contrato), sem gravar"
    )
    .option("--delete", "Remove o fork do overlay; rules voltam à versão do core na IDE")
    .option("--candidate", "Marca o fork como candidato a core (core_candidate: true)");
  withEnvOptions(forkCmd).action((nome, options) =>
    fork(toLegacyFlags(options, { _: [nome].filter(Boolean) }))
  );

  cmd(program, "map")
    .description("Mapa de chamadas de um workflow, skill ou agente")
    .argument("[name]", "Nome do workflow, skill ou agente")
    .option("--depth <n>", "Profundidade máxima")
    .option("--reverse", "Mostra quem chama, em vez do que é chamado")
    .action((name, options) => map(toLegacyFlags(options, { _: [name].filter(Boolean) })));

  withEnvOptions(
    cmd(program, "daily-report")
      .description("Junta os daily.md das sessões por dia (base do /eng.daily-report)")
      .option("--days <n>", "Janela em dias: 1, 3, 7, 15, 30 ou 60 (padrão: 7)")
      .option("--json", "Saída em JSON")
  ).action((options) => dailyReport(toLegacyFlags(options)));

  const proofsCmd = cmd(program, "eng-global-proofs")
    .description(
      "Roda as provas do plan.md de uma tarefa (na pequena, dos passos do architecture.md) e grava o proofs.md (0 ok, 1 falhou, 2 nada rodou)"
    )
    .argument("[key]", "Chave da tarefa (pasta da sessão)")
    .option("--fase <n>", "Só as provas das tarefas da fase")
    .option("--tarefa <n.n>", "Só as provas da tarefa (ex: 1.2 ou 1.T)")
    .option("--timeout <segundos>", "Encerra o comando que passar disso (padrão: sem limite)")
    .option("--dry-run", "Lista os comandos sem rodar nem gravar")
    // Opção sem valor é uso errado: 2, porque 1 quer dizer "uma prova falhou".
    .exitOverride((err) => process.exit(err.exitCode === 0 ? 0 : 2));
  withEnvOptions(withLogOptions(proofsCmd)).action((key, options, command) =>
    proofs(toLegacyFlags(options, { _: command.args }))
  );

  const validateCmd = cmd(program, "eng-global-validate")
    .description(
      "Confere a forma do architecture.md ou do plan.md de uma tarefa (na pequena, dos passos), só lendo (0 ok, 1 tem problema, 2 nada conferido)"
    )
    .argument("[documento]", "architecture ou plan")
    .argument("[key]", "Chave da tarefa (pasta da sessão)")
    // Opção sem valor é uso errado: 2, porque 1 quer dizer "o documento tem problema".
    .exitOverride((err) => process.exit(err.exitCode === 0 ? 0 : 2));
  withEnvOptions(withLogOptions(validateCmd)).action((documento, key, options, command) =>
    validate(toLegacyFlags(options, { _: command.args }))
  );

  const commitCheckCmd = cmd(program, "eng-global-commit-check")
    .description(
      "Confere a mensagem de commit pela convenção do projeto (0 ok, 1 tem problema, 2 nada conferido)"
    )
    .argument("[arquivo]", "Arquivo com a mensagem (o que o git passa ao hook commit-msg)")
    .option("--message <texto>", "Mensagem a conferir, no lugar do arquivo")
    .option("--key <chave>", "Chave da tarefa: exige a linha Refs: dela (padrão: a da branch)")
    .option("--install-hook", "Grava o hook commit-msg no repositório atual, sem sobrescrever")
    // Opção sem valor é uso errado: 2, porque 1 quer dizer "a mensagem tem problema".
    .exitOverride((err) => process.exit(err.exitCode === 0 ? 0 : 2));
  withEnvOptions(withLogOptions(commitCheckCmd)).action((arquivo, options, command) =>
    commitCheck(toLegacyFlags(options, { _: command.args }))
  );

  const lessonsCmd = cmd(program, "eng-global-lessons")
    .description(
      "Lições entre tarefas, em $SESSIONS_DIR/lessons.json (0 ok, 1 há lição parecida, 2 recusado)"
    )
    // Opção sem valor é uso errado: 2, porque 1 quer dizer "há lição parecida". Os subcomandos herdam.
    .exitOverride((err) => {
      if (err.exitCode === 0) process.exit(0);
      console.error("Nada foi gravado.");
      process.exit(2);
    });

  const lessonsAddCmd = cmd(lessonsCmd, "add")
    .description("Registra a lição de um achado; em duas tarefas diferentes, ela fica confirmada")
    .argument("[texto]", "A lição: uma linha, com até 200 caracteres")
    .option("--sinal <sinal>", `De que achado ela veio: ${SIGNALS.join(", ")}`)
    .option("--area <areas>", `Uma ou mais, por vírgula: ${AREAS.join(", ")}`)
    .option("--tarefa <chave>", "Tarefa em que o achado apareceu")
    .option("--lugar <arquivo>", "Arquivo da sessão ou do workspace, com #item ou :linha")
    .option("--mesma <L-NNN>", "É a mesma lição que esta, com outras palavras")
    .option("--nova", "É outra lição, mesmo havendo parecida");
  withEnvOptions(withLogOptions(lessonsAddCmd)).action((texto, options, command) =>
    lessons("add", toLegacyFlags(options, { _: command.args }))
  );

  const lessonsListCmd = cmd(lessonsCmd, "list")
    .description("Mostra as lições, com status e origens")
    .option("--confirmadas", "Só as confirmadas")
    .option("--area <areas>", "Só as destas áreas (por vírgula) e as gerais");
  withEnvOptions(withLogOptions(lessonsListCmd)).action((options, command) =>
    lessons("list", toLegacyFlags(options, { _: command.args }))
  );

  const lessonsPenalizeCmd = cmd(lessonsCmd, "penalize")
    .description("Registra que a lição atrapalhou; em duas tarefas diferentes, ela fica suspensa")
    .argument("[numero]", "Número da lição (L-NNN)")
    .option("--tarefa <chave>", "Tarefa que ela atrapalhou")
    .option("--motivo <texto>", "Por que atrapalhou: uma linha, com até 200 caracteres");
  withEnvOptions(withLogOptions(lessonsPenalizeCmd)).action((numero, options, command) =>
    lessons("penalize", toLegacyFlags(options, { _: command.args }))
  );

  const lessonsPruneCmd = cmd(lessonsCmd, "prune")
    .description("Remove as candidatas que passaram de 45 dias sem se repetir")
    .option("--dry-run", "Mostra as que sairiam, sem remover");
  withEnvOptions(withLogOptions(lessonsPruneCmd)).action((options, command) =>
    lessons("prune", toLegacyFlags(options, { _: command.args }))
  );

  const vcs = cmd(program, "vcs").description("Git host pela CLI oficial (gh, glab)");

  withEnvOptions(
    cmd(vcs, "create-merge")
      .description("Abrir um MR/PR (gh pr create / glab mr create)")
      .option("--source <branch>")
      .option("--target <branch>")
      .option("--title <titulo>")
      .option("--body-file <path>")
      .option("--repo <url>", "Padrão: git remote get-url origin"),
    { ideHelp: INTEGRATION_IDE_HELP }
  ).action((options) =>
    runCreateMerge({
      source: options.source,
      target: options.target,
      title: options.title,
      bodyFile: options.bodyFile,
      repo: options.repo,
      ide: options.ide,
      envFile: explicitEnvPath(options),
    })
  );

  cmd(vcs, "create-issue")
    .description("Abrir uma issue (gh issue create / glab issue create)")
    .option("--repo <url>", "URL completa do repositório")
    .option("--title <titulo>")
    .option("--body-file <path>")
    .option("--label <labels>", "Labels separadas por vírgula (padrão: bug)")
    .action((options) =>
      runCreateIssue({
        repo: options.repo,
        title: options.title,
        bodyFile: options.bodyFile,
        labels: options.label,
      })
    );

  const tasks = cmd(program, "tasks").description(
    "Board de cards pela CLI oficial (gh, glab, acli)"
  );

  withEnvOptions(
    cmd(tasks, "comment")
      .description("Comentar num card (Jira, GitHub, GitLab — lê TASK_MANAGER do ambiente)")
      .argument("[card-key]")
      .argument("[message...]", "Texto do comentário (pode ter espaços)")
      .option("--body-file <path>", "Lê o texto do comentário de um arquivo"),
    { ideHelp: INTEGRATION_IDE_HELP }
  ).action((cardKey, messageParts, options) =>
    runComment(cardKey, messageParts.join(" "), {
      bodyFile: options.bodyFile,
      ide: options.ide,
      envFile: explicitEnvPath(options),
    })
  );

  return program;
}
