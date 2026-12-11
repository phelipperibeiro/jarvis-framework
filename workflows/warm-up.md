---
description: Prepara contexto de tarefa nova (por apelido) ou sobe o de uma tarefa existente de onde parou (/warm-up {KEY}, no context.md da sessão).
version: "2.0"
auto_execution_mode: 1
---

# warm-up — preparação de contexto da tarefa

## Objetivo

Antes de uma tarefa nova, carregar e guardar **só o contexto estritamente relevante**, para os comandos seguintes não reprocessarem nada. O resultado fica em `$SESSIONS_DIR/warm-ups/{apelido}/warm-up.md`; quem o usa (`/eng.start`, `/prod.spec*`) o leva para o `context.md` da sessão e apaga a pasta.

**Retomada** (`/warm-up {KEY}`): sobe o contexto de uma tarefa que já existe, em qualquer ponto (no início, parada no meio ou já consolidada no Central docs), e grava direto no `context.md` da sessão, sem apelido nem `warm-ups/` (Passo 0).

As rules já estão no contexto da sessão: **não as releia**. Perfil de comunicação e autonomia ficam com o CDD (`/jarvis-context-detect`), que o comando da tarefa chama.

### Skills invocados durante o workflow

| Passo | Skill | Condição |
|-------|-------|----------|
| Passo 5 — Central docs; Retomada | `/jarvis-docs-central` | Se `CENTRAL_DOCS_STORAGE` estiver configurado no ENV.md (Modo 1: Buscar Docs, só o recorte escolhido; na retomada, a tarefa consolidada e as funcionalidades que ela tocou) |
| Passo 7 — Versões das ferramentas | `context7` (MCP: `resolve-library-id`, `query-docs`) | Se o MCP `context7` estiver disponível na sessão (até 5 ferramentas principais dos repositórios ativos); sem o MCP, pula em silêncio |
| Passo 9 — Resumo e próximos comandos | `/eng.start`, `/prod.spec` | Só sugeridos ao usuário no fim (não são executados pelo warm-up) |
| Retomada — Gravação | `/jarvis-context-detect` | Só em tarefa consolidada sem `history/{KEY}/context.md`, com `ENABLE_CDD=true` |
| Retomada — Resumo | `/eng.plan`, `/eng.work`, `/eng.pre-pr`, `/eng.pr`, `/eng.spec-consolidate`, `/eng.debug` | Só sugerido (um, pelo estado da tarefa) |

---

## Passo 0 — Modo

- Com `{KEY}` no argumento: **retomada**. A chave (do argumento ou digitada) perde um `#` inicial e só é aceita com `^[A-Za-z0-9][A-Za-z0-9._-]*$` (um segmento, sem `/`); a pasta da sessão é a chave em minúsculas. Recusada: `AskUserQuestion` **"Chave {KEY} inválida."** → **Digitar outra** / **Tarefa nova (como hoje)**.
- Sem argumento, com sessões em `$SESSIONS_DIR/eng/` ou `$SESSIONS_DIR/prod/`: `AskUserQuestion` **"Subir o contexto de uma tarefa existente ou preparar uma tarefa nova?"**, com até 3 sessões, as mais recentes (chave, título e data), e **Tarefa nova (como hoje)**; o "Outra" aceita a chave de uma tarefa já consolidada. Sem sessões, a mesma pergunta com **Tarefa nova (como hoje)** e **Tarefa já consolidada** (pede a chave).
- Tarefa nova: Passos 1 a 9, como hoje. **Retomada:** Passo 1 e, em seguida, leia `$IDE/rules-on-demand/warm-up-resume-rules.md` e siga-o (no lugar dos Passos 2 a 9).

## Passo 1 — Perfil (silencioso)

```bash
grep -E "^(SENIORITY|[A-Z]+_SENIORITY|SQUAD|WORKSPACE|WORKSPACE_REPOS|WORKSPACE_MODE|PROD_MODE|ENABLE_CDD|CENTRAL_DOCS_STORAGE|[A-Z]+_SPECIALIZATIONS)=" $IDE/ENV.md
```

`$IDE/ENV.md` pode estar num ancestral do cwd. `WORKSPACE` vazio = nome da pasta que contém `$IDE/`. Não invente valores ausentes; não pergunte o que está no ENV.

## Passo 2 — Mapa de tecnologias (`CDD-MIND-MAP.md`)

O mapa é o **mapa de tecnologias do projeto**: stack e papel de cada repositório. Vale nos **dois modos**: no modo workspace mostra o conjunto de repositórios e o papel de cada um; no modo projeto é o resumo estruturado do repositório (uma linha, a raiz), e a coluna Área escolhe as especializações. Fica na raiz (ao lado do `AGENTS.md`), fora do versionamento. Ele guarda os dados estruturados (linguagem, framework, área, ferramentas); prosa e comandos (setup, estilo, testes) ficam no `AGENTS.md`. Formato e instruções de preenchimento: `$IDE/templates/cdd-mind-map-template.md`.

1. **Repositórios do workspace:** use o `WORKSPACE_MODE` do ENV. `workspace`: os de `WORKSPACE_REPOS` ou, se vazia, as subpastas com `.git/` (a raiz não é repositório, mesmo com uma subpasta só). `project`: a raiz, uma linha. Reconfira pelo critério (raiz com `.git` = `project`; raiz sem `.git` e 1+ subpastas com `.git/` = `workspace`) e, se o valor gravado divergir do detectado ou estiver ausente, avise e sugira `jarvis init --upgrade`, sem alterar o ENV. Nas buscas de código vale a regra "Buscas de código em modo workspace" de `eng-rules.md`.
2. **Montar ou completar o mapa:** siga `$IDE/skills/jarvis-init/assets/mapa-de-tecnologias.md` com a lista do item 1 (sem mapa: infere pela tabela `$IDE/skills/jarvis-init/assets/sinais-de-stack.md`, mostra a tabela e pergunta **Confirmar** | **Corrigir** | **Incluir informação**; com mapa: acrescenta só os repositórios que faltam, sem reprocessar as linhas existentes). Depois de gravar um mapa **novo**:
   - **não escreva no `.gitignore`**: no modo projeto (raiz com `.git`) o `jarvis init` e o `jarvis init --upgrade` já mantêm o mapa no `.git/info/exclude` (local, fora do PR). Confira com `git check-ignore -q CDD-MIND-MAP.md`; se o arquivo aparecer como novo no `git status` (init de uma versão anterior), avise e sugira `jarvis init --upgrade`, sem alterar o `.gitignore`. Sem `.git` na raiz (modo workspace), a raiz não é versionada: nada a fazer;
   - se o `AGENTS.md` da raiz não citar o mapa, acrescente uma linha (e a mesma no `CLAUDE.md`, pela regra de sincronia do `$IDE/skills/jarvis-init/SKILL.md`):
     `> Mapa de tecnologias do projeto: [CDD-MIND-MAP.md](CDD-MIND-MAP.md) (tecnologias e papel de cada repositório, ou da raiz no modo projeto; lido pelo /warm-up).`

Nunca leia `.env*`, chaves nem credenciais.

## Passo 3 — Repositórios ativos

- Projeto único: segue sem perguntar.
- Workspace com vários: `AskUserQuestion` (multiSelect) **"Quais repositórios aquecer nesta sessão?"**, com papel e stack do mapa em cada opção → `ACTIVE_REPOS`.

## Passo 4 — Especialidades (em memória)

1. Áreas dos `ACTIVE_REPOS` pela coluna **Área** do mapa.
2. `AskUserQuestion` (multiSelect) **"Quais áreas a tarefa envolve?"**, com as inferidas já marcadas.
3. Aplique a regra de especializações (`eng.specializations-rules`) **só** nas áreas confirmadas: skill base + lista `{ÁREA}_SPECIALIZATIONS`. As das outras áreas não são carregadas.

Tudo em memória: o `ENV.md` e qualquer configuração persistente **nunca** são alterados.

## Passo 5 — Central docs (condicional)

Se `CENTRAL_DOCS_STORAGE` estiver vazio, pule. Senão, via Skill tool `jarvis-docs-central` (Modo 1):

1. Leia só o índice `{SQUAD}/index.md`.
2. `AskUserQuestion`: **"Qual produto ou funcionalidade a tarefa vai impactar?"** (opções do índice; "Nenhuma / tarefa nova").
3. Leia **só** os `feature-*.md` escolhidos e os `delivery-*.md` desse recorte. Resuma em poucas linhas o comportamento atual e onde está no código.

Sem índice: avise que o squad ainda não tem consolidação (`/eng.spec-consolidate --inicial`) e siga. Erro: avise e siga, sem bloquear.

## Passo 6 — Entregas recentes

Por repositório ativo, na branch alvo (`main`, `dev` ou a padrão do remoto):

```bash
git -C {repo} log --merges -5 --format='%h %ad %s%n%b' --date=short {branch}
git -C {repo} show --stat --format= {hash}   # só os arquivos tocados, sem diff
```

Sem merges (squash/rebase): use os 5 últimos commits e avise em uma linha. Registre título, descrição e arquivos tocados; destaque padrões ou decisões recentes que valem para a tarefa.

## Passo 7 — Versões das ferramentas (só com o MCP `context7`)

Sem o MCP disponível, pule em silêncio. Com ele: para até **5** ferramentas principais dos repositórios ativos (coluna do mapa), `resolve-library-id` + `query-docs` só para a versão atual e mudanças relevantes. Uma linha por ferramenta: versão no projeto × atual.

## Passo 8 — Apelido e gravação

1. `AskUserQuestion`: **"Qual apelido para este aquecimento?"**, com uma sugestão derivada dos repositórios e do recorte (ex.: `api-2-checkout`) e a opção de digitar. Kebab-case, sem acentos.
2. Apelido já existe em `$SESSIONS_DIR/warm-ups/`: pergunte se sobrescreve ou escolhe outro.
3. Grave `$SESSIONS_DIR/warm-ups/{apelido}/warm-up.md` pelo template `$IDE/templates/warm-up-template.md`. Sem tokens, e-mails nem valores do ENV.

## Passo 9 — Resumo e próximos comandos

```
🔥 Warm-up "{apelido}" pronto

🗺️  Mapa: {n} repositórios ({criado | atualizado: +{repos} | sem mudança})
📦 Ativos: {repo (papel, stack)} …
🧩 Áreas: {áreas} · fora: {áreas descartadas}
📚 Central docs: {recorte | não configurado}
🔀 Entregas: {n} merges lidos
🔧 Versões: {ferramenta x.y → atual} … | não consultado

➡️  Próximos: /eng.start {KEY} · /prod.spec …  (eles usam este aquecimento)
```

---

## Regras

### Nunca
- Reler rules (já estão no contexto) ou ler uma pasta inteira
- Alterar o `ENV.md` ou qualquer configuração persistente
- Ler `.env*`, chaves ou credenciais
- Inventar stack, papel ou versão: inferência sempre passa pela validação do usuário
- Consultar o `context7` sem o MCP ou para mais de 5 ferramentas

### Sempre
- Uma pergunta por decisão, com `AskUserQuestion` (sem a ferramenta, a tabela de `prod-rules`)
- Ignorar em silêncio arquivos e passos opcionais que não existem
- Terminar com o resumo e os próximos comandos
