# Jarvis — visão geral (documentação completa)

Complemento do [README](../README.md) (leitura rápida). Aqui está o **detalhe**: proposta, conceitos e **como o repositório é montado**.

| Atalho | Link |
|--------|------|
| Índice de toda a pasta `docs/` | [README.md](./README.md) |
| Cada arquivo/pasta da raiz | [estrutura/](./estrutura/README.md) |
| Produto / PM / PO (comandos `/prod.spec*`) | [produto/](./produto/README.md) |
| Instruções para agentes (operacional) | [../AGENTS.md](../AGENTS.md) |

**Pacote:** `jarvis-ai-framework` · **Versão:** ver `package.json` · **Repo:** [phelipperibeiro/jarvis-framework](https://github.com/phelipperibeiro/jarvis-framework)

---

## 1. Proposta

O Jarvis é um **framework de desenvolvimento assistido por IA**, orientado por contexto (**CDD** — Context-Driven Development).

Ele **não é um aplicativo** com tela ou API de negócio. É um kit versionado de:

| Peça | Função em uma frase |
|------|---------------------|
| [agents/](./estrutura/agents.md) | Personas (como a IA se comporta) |
| [skills/](./estrutura/skills.md) | Playbooks (o que fazer, passo a passo) |
| [workflows/](./estrutura/workflows.md) | Comandos slash / fases do processo |
| [rules/](./estrutura/rules.md) | Guardrails, iguais para todos |
| [templates/](./estrutura/templates.md) | Modelos de ENV e documentos |
| [bin/](./estrutura/bin.md) | CLI `jarvis` (init, list, RTK, docs…) |
| [taxonomy.md](./estrutura/raiz.md#taxonomymd) | Opções válidas de squad e o domínio de e-mail |

A proposta: a IDE (Cursor, Claude, Windsurf, Codex, …) deixa de improvisar a cada chat e passa a operar com **processo, papel e contexto do workspace**.

### Problema que resolve

Sem framework:

- cada sessão reinventa o fluxo (planejar? codar? commitar?)
- a IA ignora stack e convenções
- planejamento se mistura com implementação
- contexto some quando a conversa acaba

Com Jarvis, o contexto vive em arquivos (`ENV.md`, taxonomy, sessions, skills) e os comandos (`/eng.start` → `/eng.pr`) conduzem o ciclo.

### Para quem é

- Dev solo / freelance (`TASK_MANAGER` vazio)
- Squads com board (Jira, GitHub Issues, GitLab Issues)
- Áreas: backend, frontend, QA, dados, automação e plataforma
- Qualquer pessoa pode fechar o card ponta a ponta; quem apoia e revisa não é gate

---

## 2. O que o Jarvis **não** é

| Não é | Por quê |
|-------|---------|
| App de produto | Só prompts + CLI |
| Login OAuth | Identidade = `USER=` → git → SO |
| Vendor locked | Vendors no `ENV.md` |
| `node_modules` “mágico” | Ver [node_modules.md](./estrutura/node_modules.md) |

---

## 3. Como o repositório é montado

Árvore na raiz do clone:

```
jarvis/
├── README.md          # leitura rápida
├── AGENTS.md          # manual operacional para agentes neste repo
├── LICENSE            # MIT
├── package.json       # jarvis-ai-framework + bin
├── taxonomy.md        # opções de org
├── agents/            # personas
├── skills/            # playbooks
├── workflows/         # slash commands
├── rules/             # guardrails
├── templates/         # ENV + docs models
├── bin/               # CLI
├── docs/              # esta documentação (humana)
└── node_modules/      # deps locais de desenvolvimento
```

**Detalhe de cada item:** [estrutura/README.md](./estrutura/README.md) (subpáginas por pasta/arquivo).

### Fluxo de montagem (framework → workspace → IDE)

```
┌──────────────────────┐
│  Clone do framework  │  você edita agents/skills/… e o CLI
└──────────┬───────────┘
           │ npm install -g | npm link
           ▼
┌──────────────────────┐
│  CLI jarvis no PATH  │  which jarvis · jarvis --version
└──────────┬───────────┘
           │ no workspace do produto: jarvis init --ide cursor
           ▼
┌──────────────────────┐
│  .cursor/ (ou IDE)   │  cópia de agents, skills, workflows, rules, templates
│  jarvis-lock.json    │  versão + origem do framework
│  $SESSIONS_DIR/      │  estado local eng/prod
└──────────┬───────────┘
           │ no chat: /jarvis-init
           ▼
┌──────────────────────┐
│  .cursor/ENV.md      │  USER, SQUAD, senioridade, vendors, RTK…
│  rules sincronizadas │  com as duas exceções pelo ENV.md
└──────────────────────┘
```

O que o **npm publica** (`package.json` → `files`): CLI + agents + skills + workflows + templates + rules + taxonomy + AGENTS + README.  
**Fora do pacote** (mas no Git): `docs/`, etc.

---

## 4. Conceitos centrais

### Workspace

Pasta que contém `.$IDE/`. Não é “um repo git” necessariamente — pode ser multi-repo com `WORKSPACE_REPOS`.

Sessões: `{workspace}/$SESSIONS_DIR/{eng,prod}/` (`SESSIONS_DIR`, padrão `.jarvis/sessions`; o `jarvis init` cria as pastas nesse caminho).  
Estado do framework **não** fica em `~/.jarvis/`.

### ENV.md

Fonte de verdade do perfil no projeto. Criado só via `/jarvis-init` a partir de [templates/ENV-template.md](./estrutura/templates.md). Sem ENV, workflows de eng não têm contexto confiável.

### Especializações de stack

O Jarvis é **neutro de stack**: `eng-backend` e `eng-frontend` guardam o que vale em qualquer linguagem, e cada projeto registra as **especializações** da sua stack em `BACKEND_SPECIALIZATIONS` e `FRONTEND_SPECIALIZATIONS` (no `ENV.md`). Todo skill tem `metadata.area` (e, nas especializações, `metadata.stack`), e um skill sem área reconhecida bloqueia os `eng.*`. O `/jarvis-init` oferece o passo "adicionar as stacks" e o `/jarvis-create-specialization` cria uma especialização a partir do código. Detalhes: [especializacoes-de-stack.md](./especializacoes-de-stack.md).

### Overlay de empresa

A stack vem do código; o **processo** (de onde nasce a branch, como se entrega, quais gates valem) vem da empresa. `COMPANY_PROFILE` no `ENV.md` (nasce como `stark-industries`, o overlay padrão) aponta para `$IDE/overlays/{perfil}/`, uma pasta que espelha o core e guarda **só o que a empresa substituiu**, com carimbo de origem. Uma rule universal resolve workflows, skills, agentes e templates na chamada; o sync e o `/jarvis-init` resolvem `rules/` na instalação. O `init`/`upgrade` nunca gravam arquivo no overlay (só criam a pasta do perfil); quem grava é o `/jarvis-fork`, depois de uma conversa e do Sim. Um skill novo da empresa (que não é fork) fica em `$IDE/skills/`, com o prefixo do perfil (`{perfil}-…`) e `metadata.area`, e o upgrade não o lista entre os skills antigos. Detalhes: [overlay-de-empresa.md](./overlay-de-empresa.md).

### Taxonomia

[taxonomy.md](./estrutura/raiz.md#taxonomymd) define as opções de `SQUAD` e o domínio de e-mail. O init valida contra ela. Customizar com `/taxonomy`.

### CDD

`ENABLE_CDD=true`. Ler contexto antes de agir; respeitar `MAX_AI_EXECUTION_PERCENTAGE`; não inventar stack/secrets.

### TASK_MANAGER_KEY

ID da tarefa: key do board **ou**, se freelance, slug próprio.

### Identidade

Sem OAuth. Ordem: `USER=` no ENV → `git config user.email` → `whoami`. CLI: `jarvis whoami`.

---

## 5. As cinco camadas (detalhe)

| Camada | Doc | Depois do init |
|--------|-----|----------------|
| Agents | [agents.md](./estrutura/agents.md) | `.$IDE/agents/` |
| Skills | [skills.md](./estrutura/skills.md) | `.$IDE/skills/` |
| Workflows | [workflows.md](./estrutura/workflows.md) | `.$IDE/workflows/` ou `commands/` |
| Rules | [rules.md](./estrutura/rules.md) | `.$IDE/rules/` (sincronizadas no jarvis-init) |
| Templates | [templates.md](./estrutura/templates.md) | `.$IDE/templates/` |

**Agents × Skills:** agent = postura; skill = playbook. Com skill no tema, a skill manda.

Hierarquia de leitura completa: ver `AGENTS.md` na raiz.

---

## 6. Fluxo de entrega

| Fase | Comando | Pode | Não pode |
|------|---------|------|----------|
| Warm-up | `/warm-up` | Preparar o contexto da tarefa (mapa de tecnologias, repositórios, recorte do Central docs, entregas) | Alterar o `ENV.md` |
| Investigar | `/eng.start` | Arquitetura, dúvidas | Código de prod |
| Planejar | `/eng.plan` | Plano faseado | Implementar |
| Implementar | `/eng.work` | Código + testes | Commit/PR |
| Pré-PR | `/eng.pre-pr` | Checklist | — |
| Entregar | `/eng.pr` | Push e MR/PR, depois da pergunta (regra de ouro) | — |

Produto: família `/prod.spec*`. RPA/Frontend: workflows sob `workflows/engineering/…` (após flatten, nomes na raiz da IDE).

---

## 7. CLI

Ver [bin.md](./estrutura/bin.md).

Comandos principais: `init`, `list`, `info`, `whoami`, `docs sync|publish`, `install-rtk`, `tokens`, `map`, `fork`, `--version`.

Validação pós-install:

```bash
which jarvis
jarvis --version
```

O banner do `init` mostra **versão + path de origem** do pacote.

---

## 8. Integrações (ENV)

| Capacidade | Variável | Notas |
|------------|----------|-------|
| Board | `TASK_MANAGER` (jira, github, gitlab), `TASK_MANAGER_ACCESS`, `TASK_MANAGER_URL_BASE` | vazio = freelance; CLI oficial (`acli`, `gh`, `glab`) com o login dela |
| Git | `VERSION_CONTROL` (github, gitlab), `VERSION_CONTROL_ACCESS` | repo pelo `git remote`; CLI oficial (`gh`, `glab`); nenhum token no ENV |
| Demais | ver ENV-template | RTK, Advisor, QA… |

**MCPs no `/jarvis-init`:** Context7 **obrigatório**, gravado pelo `jarvis init` no arquivo de MCP que a IDE lê, no formato dela (pendente de ativação até reiniciar a IDE, sem bloquear). Playwright **opcional**, gravado ao lado dele para o teste no navegador do fim do `/eng.work` (precisa do Google Chrome; não bloqueia). Board e git não usam MCP: usam a CLI oficial, descoberta no init sem bloquear.

---

## 9. RTK (opcional)

Proxy Rust que comprime output de shell (~60–90% menos tokens).

```bash
jarvis install-rtk          # rustup se preciso + cargo install brokk-rtk
# ENV: RTK_ENABLED=true      # a rule rtk-rules.md entra na IDE
```

Detalhe da rule: `rules/rtk-rules.md`. Comentários: `templates/ENV-template.md`.

---

## 10. Atualizar o framework

**Via npm registry** (uso padrão, sem editar o framework): `npm install -g jarvis-ai-framework@latest` + `jarvis init --ide {ide}`.

**Via clone local** (contribuindo com o framework) — resumo (passo a passo no README):

1. `git pull` no clone  
2. Reinstall do pacote (`npm install -g` ou link)  
3. `which jarvis` + `jarvis --version`  
4. No workspace: `jarvis init` (espelha `.$IDE/`)  
5. `/jarvis-init` → **Upgrade (C)** só se houver chaves novas no template (obrigatório ao vir de uma versão anterior à 2.0: acrescenta as listas de especializações) ou, no modo projeto, se o `AGENTS.md`/`CLAUDE.md` do projeto estiverem versionados (o Upgrade pergunta se saem do git), ou se o `AGENTS.md`, o `CLAUDE.md` (sempre cópia do `AGENTS.md`) ou o mapa faltarem ou estiverem fora do padrão (o Upgrade avisa e só ajusta com a sua confirmação). Depois de clonar repositórios no workspace, `/jarvis-init repos` atualiza o mapa, o bloco de repositórios do `AGENTS.md` (cria o `AGENTS.md` se ainda não existir) e as especializações  

`ENV.md` e `$SESSIONS_DIR/` **não** são sobrescritos pelo sync de assets.

---

## 11. Mapa rápido dos arquivos da raiz

| Arquivo | Uma linha | Detalhe |
|---------|-----------|---------|
| `README.md` | Install/sync rápido | [raiz.md](./estrutura/raiz.md#readmemd) |
| `AGENTS.md` | Manual do agente neste repo | [raiz.md](./estrutura/raiz.md#agentsmd) |
| `LICENSE` | MIT | [raiz.md](./estrutura/raiz.md#license) |
| `package.json` | Nome, versão, bin | [raiz.md](./estrutura/raiz.md#packagejson) |
| `taxonomy.md` | Opções de org | [raiz.md](./estrutura/raiz.md#taxonomymd) |

Pastas: [agents](./estrutura/agents.md) · [bin](./estrutura/bin.md) · [docs](./estrutura/docs.md) · [node_modules](./estrutura/node_modules.md) · [rules](./estrutura/rules.md) · [skills](./estrutura/skills.md) · [templates](./estrutura/templates.md) · [workflows](./estrutura/workflows.md)

---

## 12. Princípios

- Não inventar stack, ambientes, secrets ou integrações  
- Não expor tokens no chat  
- Sem ação destrutiva sem confirmação  
- Senioridade por assunto calibra só a conversa; ninguém é gate no card  
- Context7 obrigatório no onboarding; demais MCPs best-effort  
- Leitura rápida → README; leitura profunda → esta pasta `docs/`

---

Documentação em subarquivos sob `docs/estrutura/`.
