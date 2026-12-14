# `skills/` — playbooks executáveis

## Para que serve

Cada skill é uma pasta com `SKILL.md` (e às vezes `assets/`, scripts). É a **fonte operacional** de um tema: passos, validações, templates de saída.

Quando o usuário digita `/jarvis-init` ou “use eng-backend”, a IDE carrega o skill correspondente.

## Como é montado

```
skills/
├── AGENTS.md
├── jarvis-init/              # onboarding + ENV.md
├── jarvis-context-detect/     # perfil da tarefa (tipo, rigor, autonomia e o tom pela senioridade da área)
├── jarvis-docs-central/              # sync/publish docs centrais
├── eng-backend/, eng-frontend/, eng-qa/, … (só bases: especialização é do projeto)
├── eng-global-pr/, eng-global-docs-write/, eng-global-task-comment/, eng-global-branch/
├── eng-global-investigation/   # método de investigação de bugs (usado pelo /eng.debug)
├── eng-global-tech-spec/       # método do /eng.build-tech-spec (Delivery Spec e Reference Spec)
├── eng-qa/                     # base de QA (tema 16: cobertura da branch) + especializações do projeto em QA_SPECIALIZATIONS
├── eng-data/                   # base de dados (+ especializações em DATA_SPECIALIZATIONS)
├── eng-platform/               # base de platform/infra (+ segurança) em PLATFORM_SPECIALIZATIONS
├── eng-automation/             # base de automação/RPA, usada pelo /eng.rpa.robot (+ especializações em AUTOMATION_SPECIALIZATIONS)
├── jarvis-report-issue/
├── jarvis-fork/                # fork guiado para o overlay da empresa (COMPANY_PROFILE), só grava com o Sim
└── … (skills restantes; todos com `metadata.area`)
```

Inventário atual (pastas): rode `ls skills` ou `jarvis list` após o pacote instalado.

## Anatomia típica de um skill

```
skills/eng-backend/
├── SKILL.md          # contrato: quando usar, passos, guardrails
└── assets/           # opcional: exemplos, checklists, configs
```

Frontmatter comum: `name`, `description` (descoberta na IDE; no Codex, também o `agents/openai.yaml` que o `jarvis init` gera em cada skill).

## Relação com workflows e agents

| Peça | Papel |
|------|--------|
| Workflow (`/eng.work`) | Orquestra a fase; aponta agent + skills |
| Agent | Persona |
| Skill | Detalhe de execução |

Mapa comando → skill: ver a tabela em `skills/AGENTS.md` (só no repositório; não é copiada para a IDE).

## Áreas e nomes

Todo skill tem `metadata.area` (`qa`, `data`, `ai`, `frontend`, `backend`, `automation`, `devops`, `platform`, `global` ou `product`) e um nome no padrão `<prefixo>-<área>-<nome>`: `eng-<área>-...` para engenharia, `eng-global-...` para engenharia global, `product-...` para produto e `jarvis-...` para os transversais do framework. Esse padrão de nome é o dos skills do framework: um skill próprio da empresa leva o prefixo do perfil (`{perfil}-…`, ver [Overlay de empresa](../overlay-de-empresa.md#o-que-o-initupgrade-fazem-e-não-fazem-com-o-overlay)) e também precisa de `metadata.area`. Especializações de backend e frontend também têm `metadata.stack` e só são carregadas quando registradas no `ENV.md`. Skill sem área reconhecida bloqueia os comandos `eng.*`. Detalhes em `skills/AGENTS.md`.

## No ciclo de vida

1. Versionados neste repo.
2. `jarvis init` → `.$IDE/skills/` (ou `.codex/skills/` etc.). No Codex, o link `.agents/skills` leva a `.codex/skills/` (é ali que o Codex procura); chame com `/skills` ou `$nome`.
3. Claude Code / Cursor também podem ter cópias em `~/.claude/skills` se o usuário sincronizou globalmente — **o caminho canônico do workspace** é `.$IDE/skills/` após o init.

## Skills especiais do fork

| Skill | Nota |
|-------|------|
| `jarvis-init` | Cria ENV; Context7 obrigatório e Playwright opcional (o init grava os dois, o Playwright sem bloquear); board e git pela CLI oficial (`gh`, `glab`, `acli`), sem token, com a descoberta da CLI e o `*_ACCESS`; freelance OK; passo opcional **adicionar as stacks** (detecta a stack do workspace e registra ou cria a especialização); no modo projeto, o CLI mantém `AGENTS.md`, `CLAUDE.md`, `CDD-MIND-MAP.md` e `.playwright-mcp/` no `.git/info/exclude` e o Upgrade pergunta se os já versionados saem do git (`jarvis untrack`, sem commit); no modo workspace, o argumento `repos` (`/jarvis-init repos`) atualiza o mapa, o bloco de repositórios do `AGENTS.md` (cria o `AGENTS.md` se ainda não existir) e as especializações depois de um clone, só do que ainda não está nos documentos, e o Upgrade deixa `AGENTS.md` e mapa no padrão, com aviso e confirmação; `AGENTS.md`, `CLAUDE.md` (cópia idêntica do `AGENTS.md`) e `CDD-MIND-MAP.md` existem sempre, nos dois modos |
| `eng-global-task-comment` | Mostra o texto e pergunta; com o Sim, comenta no card pela CLI do vendor (jira, github, gitlab) (regra de ouro); sem a CLI, grava o `task-comment-{YYYYMMDD-HHMM}.md`; no freelance, o `task-log.md` |
| `eng-global-branch` | Fonte única da política de nome da branch: `{prefixo}/{chave}-{titulo}` com a convenção do projeto, `{chave}-{titulo}` sem; confirma o nome; freelance com o número da issue ou só a descrição; diz o que os Gates 0.3 conferem. Uma empresa com outra política forka só ela (`jarvis fork eng-global-branch`) |
| `jarvis-report-issue` | Mostra o texto e pergunta; com o Sim, abre issue no `JARVIS_PROJECT` pela CLI do host (`gh`); sem a CLI, sem login ou sem rede, grava `.jarvis/issues/issue-{desc}.md` para abrir à mão |
| `jarvis-list-specializations` | Lista as especializações instaladas (backend e frontend) e se estão registradas nas listas do `ENV.md`; só lê |
| `jarvis-evolution-architect` | Mentor de arquitetura para a evolução do próprio Jarvis: questiona designs (agent, skill, workflow ou rule?), identifica gaps e recomenda com opinião técnica; só lê e pesquisa |
| `jarvis-create-specialization` | Cria o skill de uma stack (backend ou frontend) a partir do código do projeto, mostra para revisão e o registra na lista da área |
| `jarvis-fork` | Ajusta um comando do core a uma empresa sem editar o core: ouve a dor, aponta a seção, propõe o menor ajuste e grava o fork em `$IDE/overlays/{COMPANY_PROFILE}/` pelo CLI `jarvis fork`, só com o Sim; `--list`, `--update`, `--delete`; pergunta se o ajuste vale para o core (abre a melhoria pelo `jarvis-report-issue`) |
