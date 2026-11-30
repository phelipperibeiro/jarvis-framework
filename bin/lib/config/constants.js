/**
 * @fileoverview Constantes globais do sistema
 * @module config/constants
 */

/** @constant {string} Nome do arquivo de lock */
export const LOCK_FILE = "jarvis-lock.json";

/**
 * Diretórios que devem ser sincronizados do framework para a IDE
 * @constant {ReadonlyArray<string>}
 */
export const SYNC_DIRS = Object.freeze([
  "agents",
  "skills",
  "workflows",
  "templates",
  "rules",
  "rules-on-demand",
]);

/**
 * Caminhos que saíram do framework e são removidos das instalações que atualizam.
 * Lista explícita, relativa à pasta da IDE (ex.: `.claude/`): o `init` nunca varre
 * nem apaga nada fora dela. Para uma remoção futura, acrescente o caminho aqui.
 * Inclui as pastas dos skills renomeados para o padrão de áreas (`<prefixo>-<área>-...`).
 * @constant {ReadonlyArray<string>}
 */
export const OBSOLETE_PATHS = Object.freeze([
  "skills/prod-specs/references",
  "skills/prod-specs/templates",
  "skills/prod-specs/rules",
  // Tech Analyst (removido): skill, agente e o comando, que é achatado na pasta de workflows de cada IDE
  "skills/eng-tech-analyst",
  "agents/engineering/eng.tech-analyst.agent.md",
  "workflows/eng.ta.atendimento.md",
  "commands/eng.ta.atendimento.md",
  "steering/eng.ta.atendimento.md",
  "steering/skills/skill-eng-tech-analyst.md",
  // churn-audit e lovable-prompt-generator (removidos)
  "skills/churn-audit",
  "skills/lovable-prompt-generator",
  "steering/skills/skill-churn-audit.md",
  "steering/skills/skill-lovable-prompt-generator.md",
  // eng-scraper e eng-scraper-robot-builder (renomeados na #81 para eng-automation): ficavam sobrando na pasta da IDE
  "skills/eng-scraper",
  "skills/eng-scraper-robot-builder",
  "steering/skills/skill-eng-scraper.md",
  "steering/skills/skill-eng-scraper-robot-builder.md",
  "skills/eng-nestjs",
  "skills/eng-rabbitmq",
  "skills/eng-arch-c4",
  "skills/eng-ms-trace",
  "skills/eng-microfrontend",
  "skills/eng-design-system",
  "skills/eng-cybersecurity",
  "skills/eng-threat-model",
  "skills/eng-performance-engineer",
  "skills/eng-pr",
  "skills/eng-jira-comment",
  "skills/eng-task-comment",
  "skills/eng-docs-write",
  "skills/eng-browser-extension-builder",
  "skills/prod-specs",
  "skills/prod-specs-update",
  "skills/prod-roadmap-report",
  "skills/init-jarvis",
  "skills/context-detect",
  "skills/report-issue",
  "skills/docs-central",
  "skills/docs-index",
  // eng.downstream-flow-rules (removida): processo de board de um time, acoplado a Jira
  "rules/engineering/eng.downstream-flow-rules.md",
  // rules de uma etapa só: saíram de rules/ (carregada no início) para rules-on-demand/ (lida pelo workflow)
  "rules/engineering/eng.start-rules.md",
  "rules/engineering/eng.plan-rules.md",
  "rules/engineering/eng.work-rules.md",
  "rules/engineering/eng.pr-rules.md",
  "rules/engineering/eng.pre-pr-rules.md",
  "rules/engineering/eng.tech-spec-rules.md",
  "rules/engineering/eng.breakdown-subtasks-rules.md",
  "rules/engineering/eng.bump-rules.md",
  "rules/engineering/eng.docs-scraping-rules.md",
  "rules/engineering/rpa",
  // Consolidação de QA (removidos): área QA ficou só com eng-qa (base) e eng-qa-planner (fundido no eng-qa na #219)
  "skills/eng-qa-test-plan",
  "skills/eng-qa-gate",
  "skills/eng-qa-cypress-e2e",
  "skills/eng-qa-dev-guide",
  "skills/eng-qa-exploratory",
  "skills/eng-qa-bug-report",
  "skills/eng-qa-quality-report",
  "skills/eng-qa-testsprite",
  "skills/eng-qa-a11y-audit",
  "skills/eng-qa-graphql-contract",
  "skills/eng-qa-e2e-spec-writer",
  "skills/eng-qa-e2e",
  "skills/eng-qa-unit-test",
  "workflows/engineering/qa/eng.qa-dev-quality-guide.md",
  "workflows/engineering/qa/eng.qa-e2e-test-generation.md",
  "workflows/engineering/qa/eng.qa-exploratory-session.md",
  "workflows/engineering/qa/eng.qa-quality-gate-validation.md",
  "workflows/engineering/qa/eng.qa-quality-report.md",
  "rules/engineering/qa/eng.qa.exploratory-session-rules.md",
  "rules/engineering/qa/eng.qa.quality-gate-scoring-rules.md",
  "rules/engineering/qa/eng.qa.tech-spec-validation-criteria-rules.md",
  "templates/engineering/qa/eng.qa.quality-gate-examples-template.md",
  "templates/engineering/qa/eng.qa.quality-gate-report-template.md",
  "templates/engineering/qa/qa.cypress-test-template.md",
  "templates/engineering/qa/qa.exploratory-session-template.md",
  "templates/engineering/qa/qa.quality-report-template.md",
  // Descontinuação da área security (removidos): segurança de app fica em eng-backend/eng-frontend,
  // segurança de infra e fundamentos entram em eng-platform ou em PLATFORM_SPECIALIZATIONS
  "skills/eng-security-cybersecurity",
  "skills/eng-security-threat-model",
  "skills/eng-security-triage",
  "skills/eng-security-patch",
  "agents/engineering/eng.cybersecurity.agent.md",
  "workflows/engineering/eng.security-review.md",
  "workflows/engineering/eng.security-incident.md",
  "workflows/engineering/eng.security-audit.md",
  "workflows/engineering/eng.security-pipeline.md",
  // eng-automation-robot-builder (removido): conversão de fluxo manual em robô Playwright
  // via Stagehand — sem skill de substituição hoje
  "skills/eng-automation-robot-builder",
  // eng-ai-engineer (removido): virou a base neutra eng-ai (padrão eng-backend, com references/)
  "skills/eng-ai-engineer",
  // Consolidação de data (removidos): área data ficou só com a base eng-data (padrão eng-backend)
  "skills/eng-data-engineer",
  "skills/eng-data-bi",
  "skills/eng-data-debug",
  "skills/eng-data-onboard",
  "skills/eng-data-orchestrator",
  // eng-global-browser-extension-builder (removido): sem uso real no framework
  "skills/eng-global-browser-extension-builder",
  // eng-devops-performance-engineer (removido): profiling, load testing/chaos e cache
  // multi-camada entraram no eng-platform (temas 14, 15, 16)
  "skills/eng-devops-performance-engineer",
  // eng-frontend-design-system e eng-frontend-microfrontend (removidos): princípios agnósticos
  // entraram na base eng-frontend (temas 13, 14)
  "skills/eng-frontend-design-system",
  "skills/eng-frontend-microfrontend",
  // eng.bug-audit (removido): virou o caso "varrer" do /eng.debug (#168)
  "workflows/engineering/eng.bug-audit.md",
  // eng-backend-rabbitmq e data-rules (removidos na limpeza do ENV.md, #209): o skill operava o
  // broker pelas variáveis MESSAGE_BROKER_*; a rule fixava uma stack de dados que a base eng-data
  // já cobre de forma neutra. No Kiro, a rule vira steering/{nome} e o skill, steering/skills/.
  "skills/eng-backend-rabbitmq",
  "steering/skills/skill-eng-backend-rabbitmq.md",
  "rules/engineering/data/data-rules.md",
  "steering/data-rules.md",
  // Cópias do Kiro (steering/{nome}) das rules que saíram de rules/ no #133 (bump e rpa, com a
  // docs-scraping fundida); rules-on-demand/ não vira steering, então nada válido tem esses nomes.
  "steering/eng.bump-rules.md",
  "steering/eng.docs-scraping-rules.md",
  "steering/eng.rpa-rules.md",
  // rules/AGENTS.md e rules/product/README.md (issue #84): conteúdo de autoria movido
  // para docs/estrutura/rules.md; rules/product/README.md era órfão, sem referências
  "rules/AGENTS.md",
  "rules/product/README.md",
  // Documentação de pasta e all-tools (issue #89): deixaram de ser copiados para a IDE (ver
  // SYNC_EXCLUDE). O nome da pasta de workflows varia por IDE (commands, workflows, steering).
  "commands/AGENTS.md",
  "commands/README.md",
  "commands/all-tools.md",
  "workflows/AGENTS.md",
  "workflows/README.md",
  "workflows/all-tools.md",
  "steering/AGENTS.md",
  "steering/README.md",
  "steering/all-tools.md",
  "skills/AGENTS.md",
  "skills/SKILLS-ROADMAP.md",
  "skills/jarvis-docs-central/README.md",
  "skills/product-roadmap-report/README.md",
  "agents/AGENTS.md",
  "agents/README.md",
  // product-roadmap-report (issue #91): rules/detailed-guide.md era cópia de references/detailed-guide.md
  // (a mantida), com uma linha de plugin externo inexistente
  "skills/product-roadmap-report/rules/detailed-guide.md",
  // templates sem consumidor (issue #92): swagger e CONTACTS apagados; o ensaio CDD foi para
  // skills/jarvis-context-detect/references/
  "templates/engineering/swagger-template.md",
  "templates/engineering/CONTACTS-template.md",
  "templates/cdd-aplicado-a-prompts.md",
  // Lote A de código morto (issue #238, mãe #237): template, agente e arquivos de skill sem
  // consumidor. A pasta assets/ do eng-qa-planner saiu inteira (até a #219, que tirou o skill inteiro). O
  // commands/status.memory.md do product-roadmap-report fica: a regra do skill manda rodá-lo (até a #243, que tirou o skill inteiro).
  "templates/engineering/work-progress-template.md",
  "agents/engineering/qa/eng.qa.quality-champion-task-agent.md",
  "skills/product-roadmap-report/commands/status.compiled.single.team.md",
  "skills/product-roadmap-report/commands/status.list.projects.md",
  // eng.review (issue #245, mãe #237): consolidado no eng.pre-pr (com o eng.frontend-review para
  // interface). O workflow é achatado na pasta de comandos de cada IDE.
  "workflows/eng.review.md",
  "commands/eng.review.md",
  "steering/eng.review.md",
  // eng.docs (issue #246, mãe #237): coberto pela oferta de documentação do eng.work (Fase 6.2) e
  // pelo gate 9 do eng.pre-pr; o skill eng-global-docs-write continua. O workflow é achatado.
  "workflows/eng.docs.md",
  "commands/eng.docs.md",
  "steering/eng.docs.md",
  // eng.create-ard-from-code (issue #247, mãe #237): fundido no eng.create-ard, no modo "Do código existente"
  // (--codigo). O workflow é achatado. O skill de diagramas C4 virou global (eng-backend-arch-c4 → eng-global-arch-c4).
  "workflows/eng.create-ard-from-code.md",
  "commands/eng.create-ard-from-code.md",
  "steering/eng.create-ard-from-code.md",
  "skills/eng-backend-arch-c4",
  "steering/skills/skill-eng-backend-arch-c4.md",
  // eng.breakdown-subtasks (issue #248, mãe #237): fundido no Delivery Spec do eng.build-tech-spec (atalho da
  // Tech Spec pronta, nível "passo a passo" na Fase 7). O workflow é achatado; a rule e o template saem junto.
  "workflows/eng.breakdown-subtasks.md",
  "commands/eng.breakdown-subtasks.md",
  "steering/eng.breakdown-subtasks.md",
  "rules-on-demand/engineering/eng.breakdown-subtasks-rules.md",
  "templates/engineering/breakdown-subtasks-template.md",
  // Cluster DATA (issue #242, mãe #237): os workflows data.contract e data.new-pipeline, o agente
  // eng.data-engineer e os 2 templates não tinham porta de entrada no ciclo eng.*; a área data fica
  // com o skill eng-data. Os workflows são achatados. Só o arquivo do agente sai: a pasta
  // agents/engineering/data/ fica vazia na IDE, sem apagar o que a empresa tenha posto lá.
  "workflows/engineering/data/data.contract.md",
  "workflows/data.contract.md",
  "commands/data.contract.md",
  "steering/data.contract.md",
  "workflows/engineering/data/data.new-pipeline.md",
  "workflows/data.new-pipeline.md",
  "commands/data.new-pipeline.md",
  "steering/data.new-pipeline.md",
  "agents/engineering/data/eng.data-engineer.agent.md",
  "templates/engineering/data-contract-template.md",
  "templates/engineering/data-pipeline-template.md",
  // prod.roadmap.preview e product-roadmap-report (issue #243, mãe #237): o par só chamava um ao outro,
  // dependia de Obsidian e de .claude/status.memory/ e não tinha uso. O workflow é achatado; a pasta do skill sai inteira.
  "workflows/prod.roadmap.preview.md",
  "commands/prod.roadmap.preview.md",
  "steering/prod.roadmap.preview.md",
  "skills/product-roadmap-report",
  "steering/skills/skill-product-roadmap-report.md",
  // product-specs e product-specs-update (issue #244, mãe #237): skills sem chamador. O roteamento para os
  // prod.spec.* fica no /prod.spec, e a cascata PRD↔FRD não era executada por nenhum comando. No Kiro, o
  // skill vira steering/skills/skill-{nome}.md.
  "skills/product-specs",
  "skills/product-specs-update",
  "steering/skills/skill-product-specs.md",
  "steering/skills/skill-product-specs-update.md",
  // Cluster QA fora do ciclo (issue #241, mãe #237): os 3 comandos só citavam uns aos outros. O workflow é
  // achatado; o agente e os 2 templates saem pelo caminho normal. O Modo A do eng.qa.test-planner continua
  // por chamada direta. O cadastro de membros da raiz não entra aqui: saiu do SYNC_ROOT_FILES, e a cópia
  // instalada é do usuário (pode ter dados do time).
  "workflows/eng.qa-refinement-entry.md",
  "commands/eng.qa-refinement-entry.md",
  "steering/eng.qa-refinement-entry.md",
  "workflows/eng.qa-release-signoff.md",
  "commands/eng.qa-release-signoff.md",
  "steering/eng.qa-release-signoff.md",
  "workflows/eng.qa-sprint-planning.md",
  "commands/eng.qa-sprint-planning.md",
  "steering/eng.qa-sprint-planning.md",
  "agents/engineering/qa/eng.qa.quality-strategist.md",
  "templates/engineering/qa/qa.release-signoff-template.md",
  "templates/engineering/qa/qa.sprint-plan-template.md",
  // Rules de uma área só saíram de rules/ (issue #263, mãe #237): a de frontend e a de spec de produto
  // foram para rules-on-demand/ e são lidas pelos comandos da área; o ponteiro de Cypress foi apagado (a
  // rule inteira já estava em rules-on-demand/). Entradas de arquivo, para não apagar uma rule própria da
  // pessoa na mesma pasta. No Kiro, a cópia de cada uma em steering/.
  "rules/engineering/frontend/eng.frontend-rules.md",
  "rules/engineering/qa/eng.qa.cypress-standards-rules.md",
  "rules/product/prod.spec-rules.md",
  "steering/eng.frontend-rules.md",
  "steering/eng.qa.cypress-standards-rules.md",
  "steering/prod.spec-rules.md",
  // Tudo de Cypress saiu (issue #263, mãe #237): a rule de rules-on-demand/, que nenhum comando lia, e o
  // agente antigo de Cypress, removido do framework sem entrar aqui.
  "rules-on-demand/engineering/qa/eng.qa.cypress-standards-rules.md",
  "agents/engineering/qa/eng.qa.cypress-specialist.md",
  // eng-qa-planner (issue #219): fundido no eng-qa (tema 16, references/16-cobertura-da-branch.md). O core só tem
  // bases e skills globais; o conteúdo continua no framework, então a pasta sai sem perguntar. O item da lista
  // QA_SPECIALIZATIONS sai pelo passo de itens órfãos do upgrade, com confirmação. No Kiro, a cópia em steering/.
  "skills/eng-qa-planner",
  "steering/skills/skill-eng-qa-planner.md",
  "steering/skill-eng-qa-planner.md", // cópia antiga, da raiz de steering/, que upgrades antigos deixaram
]);

/**
 * Arquivos de documentação de pasta que ficam só no repositório do framework e não são
 * copiados para a IDE. Por pasta de `SYNC_DIRS`, expressões aplicadas ao caminho relativo
 * (com `/`) dentro dela. `workflows/` vira `commands/` ou `steering/` conforme a IDE e é
 * achatado depois da cópia; barrar na origem evita que um README aninhado sobrescreva outro.
 * Em `skills/` todo `*.md` da raiz sai (skill é sempre uma pasta); em `agents/` só os nomes de
 * documentação, porque um agent pode ficar direto na raiz da pasta.
 * @constant {Readonly<Record<string, ReadonlyArray<RegExp>>>}
 */
export const SYNC_EXCLUDE = Object.freeze({
  workflows: Object.freeze([/(^|\/)(AGENTS|README)\.md$/]),
  skills: Object.freeze([/^[^/]+\.md$/, /^[^/]+\/README\.md$/]),
  agents: Object.freeze([/^(AGENTS|README)\.md$/]),
});

/**
 * Arquivos da raiz que devem ser sincronizados
 * @constant {ReadonlyArray<string>}
 */
export const SYNC_ROOT_FILES = Object.freeze(["taxonomy.md", "AGENTS.md"]);

/**
 * Mapeamento de model do Jarvis para formato OpenCode (provider/model-id)
 * @constant {Readonly<Record<string, string>>}
 */
export const OPENCODE_MODEL_MAP = Object.freeze({
  // Anthropic — shorthands usados no Jarvis
  opus: "anthropic/claude-opus-5-5",
  sonnet: "anthropic/claude-sonnet-5-5",
  haiku: "anthropic/claude-haiku-5-5",
  // Anthropic — IDs completos com data: normalizados para o ID sem data. Os demais IDs `claude-*`
  // (ex.: claude-sonnet-5) passam direto pelo fallback `anthropic/{id}` de resolveOpenCodeModel.
  "claude-opus-4-6-20250529": "anthropic/claude-opus-4-6",
  "claude-sonnet-4-6-20250514": "anthropic/claude-sonnet-4-6",
  // OpenAI
  "gpt-4o": "openai/gpt-4o",
  "gpt-4o-mini": "openai/gpt-4o-mini",
  "gpt-4.1": "openai/gpt-4.1",
  "gpt-4.1-mini": "openai/gpt-4.1-mini",
  "gpt-4.1-nano": "openai/gpt-4.1-nano",
  o3: "openai/o3",
  "o3-mini": "openai/o3-mini",
  "o4-mini": "openai/o4-mini",
  // Google
  "gemini-2.5-pro": "google/gemini-2.5-pro",
  "gemini-2.5-flash": "google/gemini-2.5-flash",
  "gemini-2.0-flash": "google/gemini-2.0-flash",
});

/**
 * Permissões padrão para agents OpenCode
 * @constant {Readonly<Record<string, string>>}
 */
export const OPENCODE_DEFAULT_PERMISSIONS = Object.freeze({
  edit: "allow",
  bash: "allow",
  read: "allow",
  glob: "allow",
  grep: "allow",
  task: "allow",
});
