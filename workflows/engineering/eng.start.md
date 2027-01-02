---
description: Inicia o planejamento de uma tarefa criando o architecture.md
auto_execution_mode: 3
agent: "$IDE/agents/engineering/eng.agent.md"
rules_file: "$IDE/rules-on-demand/engineering/eng.start-rules.md"
template_file: "$IDE/templates/engineering/architecture-template.md"
recommended_model: claude-sonnet-5
---

# start

Este comando inicia o **planejamento** de uma nova feature.

> 📋 **Rules**: `$IDE/rules-on-demand/engineering/eng.start-rules.md` — **antes de começar, leia esse arquivo e siga-o**: ele não é carregado automaticamente no início da sessão.
> 📤 **Template**: `$IDE/templates/engineering/architecture-template.md`
> 📐 **Rigor por contexto:** antes de começar, leia `$IDE/rules-on-demand/engineering/eng.cdd-rules.md` e siga-a.
> 🔀 **Transições**: `$IDE/rules-on-demand/engineering/eng.transitions-rules.md` — perguntas de início e de fim deste comando (a opção padrão mantém o fluxo de sempre).

> ⚠️ **IMPORTANTE**: Este workflow é APENAS para planejamento e documentação.
> **NÃO execute código, NÃO crie arquivos de código, NÃO faça commits.**
> O único artefato a ser criado é o `architecture.md`.

### Skills invocados durante o workflow

| Passo | Skill | Condição |
|-------|-------|----------|
| Cabeçalho (agente) | `eng.agent` (agente) | Sempre — identidade do workflow |
| Fase 0.1: Análise de Contexto (CDD) | `/jarvis-context-detect` | Se `ENABLE_CDD=true` no ENV.md (execução obrigatória antes da Fase 1); `ENABLE_CDD=false` pula |
| Fase 0.5: Advisor (opcional) | `eng.advisor.agent` (agente) | Se o usuário escolher usar o Advisor no alerta e o `architecture.md` tiver questões em aberto (aberto só na primeira questão) |
| Fase 1.1: Criar Branch de Feature | `/eng-global-branch` | Sempre que criar ou renomear a branch de trabalho (compõe o nome e confirma quando o projeto tem convenção) |
| Fase 2.2: Buscar Documentação Central | `/jarvis-docs-central` | Se `CENTRAL_DOCS_STORAGE` estiver configurado no ENV.md (buscar as funcionalidades já implementadas, `feature-*`, e entregas recentes; PRD, ARD e RFC ficam em `$JARVIS_DOCS`) |
| Fase 3.4: Estratégia de Testes | `eng.qa.test-architect` (agente) | Se a feature tiver requisitos de performance ou segurança (APIs públicas, dados sensíveis, alta carga ou requisitos não-funcionais explícitos) |
| Fase 3.4: Estratégia de Testes | `/eng-platform` | Se a feature tiver requisitos de performance (latência, throughput, escalabilidade) |
| Fase 3.4: Estratégia de Testes | `/eng-ai` | Se a feature envolver IA (LLM, RAG, agentes, chatbots, embeddings) |
| Fase 3.4: Estratégia de Testes | `/eng-frontend` (via `eng.specializations-rules.md`) | Se a feature envolver interface ou componentes frontend; a regra também carrega as especializações de `FRONTEND_SPECIALIZATIONS` |
| Fase 3.4: Estratégia de Testes | `/eng-backend` (via `eng.specializations-rules.md`) | Se a feature envolver APIs, autenticação ou workers backend; a regra também carrega as especializações de `BACKEND_SPECIALIZATIONS` |
| Fase 3.4: Estratégia de Testes | `/eng-data` (via `eng.specializations-rules.md`) | Se a feature envolver engenharia de dados (pipelines ETL/ELT, Glue, Airflow, contratos de dados, camadas bronze/silver/gold); a regra também carrega as especializações de `DATA_SPECIALIZATIONS` |
| Fase 3.4: Estratégia de Testes | `/eng-automation` (via `eng.specializations-rules.md`) | Se a feature envolver RPA ou extração de dados/scraping; a regra também carrega as especializações de `AUTOMATION_SPECIALIZATIONS` |
| Fase 3.4: Estratégia de Testes | `/eng-platform` (via `eng.specializations-rules.md`) | Se a feature envolver infraestrutura (IaC, contêineres, CI/CD, observabilidade, SRE, custo); a regra também carrega as especializações de `PLATFORM_SPECIALIZATIONS` |
| Fase 4.3: Questões em Aberto | `/eng-global-task-comment` | Se o Advisor foi usado e houve questões em aberto: **um** comentário de auditoria, só com o Sim da pergunta (regra de ouro; freelance: o skill registra no `task-log.md`); sem o Sim, o texto fica no `task-comment-*.md` e no `architecture.md` |

---

## Entrada

<task_manager_key>
#$ARGUMENTS
</task_manager_key>

Ler `TASK_MANAGER` do `$IDE/ENV.md`. Seguir `$IDE/rules/engineering/eng.integrations-rules.md` (freelance vs board).

**Se não receber argumentos**, perguntar e **aguardar**:

- `TASK_MANAGER` vazio → *Qual o seu número de controle para esta tarefa? (ex: F-042, CLIENTE-agosto)*
- `TASK_MANAGER` preenchido → *Qual o id do card no {TASK_MANAGER}? (ex: TASK-123)*

> 📁 **Padrão de Nomenclatura**: A pasta da sessão será criada com o `TASK_MANAGER_KEY` em **lowercase**.
> Exemplo: `TASK-123` → `$SESSIONS_DIR/eng/task-123/`

---

## Fase 0.1: Análise de Contexto (CDD)

Leia `ENABLE_CDD` no `$IDE/ENV.md` (`grep "^ENABLE_CDD=" $IDE/ENV.md`). Com `false` ou sem a variável, pule a detecção e o Warm-up abaixo (ele precisa do `context.md`); a Fase 0.5 (Advisor) continua. Com `true`, execute **agora** `/jarvis-context-detect {TASK_MANAGER_KEY}` (obrigatório: não sugira, execute), mesmo que a sessão já tenha um `context.md`, e não avance para a Fase 1 sem o `context.md` gerado. O skill apresenta o perfil; se o usuário pedir ajuste, rode-o de novo com `--override`. Calibre as fases seguintes pelo `CONTEXT_PROFILE`, conforme `jarvis-context-detect` › "Integração com Workflows" › `eng.start`.

### Warm-up (se houver)

Se `$SESSIONS_DIR/warm-ups/` tiver aquecimentos, leia `$IDE/rules-on-demand/warm-up-consume-rules.md` e siga-o: o aquecimento escolhido entra no `context.md` gerado acima e a pasta dele é apagada. Sem aquecimentos, siga sem perguntar.

---

## Fase 0.5: Advisor (opcional)

Logo depois de obter o `TASK_MANAGER_KEY`, pergunte com `AskUserQuestion` (sem a ferramenta, use a tabela de `prod-rules.md`): **"Usar o Advisor nas questões em aberto desta tarefa?"** (**Não**, padrão / **Sim**). Com **Não**, siga como sempre e não mencione mais o Advisor. Em seguida (só sem Advisor), pergunte **"Como tratar as questões em aberto que surgirem?"**:
- **Tratar no architecture.md (como hoje):** as questões vão para a seção 8 e você as responde ao revisar o documento.
- **Uma a uma, assim que surgirem:** cada questão encontrada nas Fases 2 e 3 é perguntada na hora com `AskUserQuestion` (contexto em uma frase, opções e a sugestão marcada "(Recomendada)"), e entra na seção 8 já respondida.

Registre a escolha no cabeçalho do `architecture.md` (`Questões em aberto:`).

Com **Sim**, pergunte **"Qual modelo para o Advisor?"** com os itens de `ADVISOR_MODELS` do `ENV.md` (até 4 opções; o resto em "Outro"). Lista vazia ou ausente: use `Sonnet 5.5` sem perguntar; lista de um item: use-o sem perguntar. Traduza o nome pela família (primeira palavra em minúsculas: `sonnet`, `opus`, `fable`, `haiku`); se o modelo não for aceito pela IDE, use `sonnet` e avise em uma linha. Se a IDE não permitir escolher o modelo do subagente, avise e não faça a segunda pergunta.

Registre a escolha no cabeçalho do `architecture.md` (`Advisor:`). O agente `eng.advisor.agent` só é aberto na primeira questão em aberto (Fase 4.3).

---

## Fase 1: Preparação do Ambiente

### 1.1 Criar Branch de Feature

**Pergunte sempre a branch base** com `AskUserQuestion` (sem a ferramenta, use a tabela de `prod-rules.md`): **"De qual branch partir?"** com as opções `main`, `dev` e `{branch atual}` (só se a branch atual for outra), mais "Outro" para digitar. Não presuma `dev` nem `main`: cada projeto tem o seu fluxo.

Grave a escolha no cabeçalho do `architecture.md` (`Branch base:`). O `eng.pr` abre o PR para essa mesma branch.

**Nome da branch:** monte-o com a skill `/eng-global-branch` (ou com o fork dela no overlay da empresa, pela rule de precedência): ela acha a convenção do projeto, compõe o nome (com card, a chave é obrigatória: `{prefixo}/{chave}-{titulo}` com convenção, `{chave}-{titulo}` sem), confirma com a pessoa quando há convenção e diz o que os Gates 0.3 dos comandos seguintes conferem.

**Antes de trocar de branch**, olhe a branch atual (`git branch --show-current`):

- Já tem a chave da tarefa no nome: use-a, sem criar nova (e ainda assim pergunte a base, para o `eng.pr`).
- **Sem a chave**, **sem commit** sobre a base (`git log {BRANCH_BASE}..HEAD` vazio), **diferente de `{BRANCH_BASE}`**, **não protegida** (`main`, `master`, `develop`, `staging`, `homolog`) e **sem upstream** (`git rev-parse --abbrev-ref @{u}` falha): ofereça renomeá-la com `git branch -m {NOME_DA_BRANCH}` (nome montado pela skill). Se `{BRANCH_BASE}` não existir localmente, compare com `origin/{BRANCH_BASE}` (depois de `git fetch`); erro do git = não renomeie. **Renomeou:** não rode o bloco abaixo (a branch já é a da tarefa). **Recusou, ou fora dessas condições** (é a base, está protegida, já foi publicada ou tem commits): não renomeie e siga com o bloco abaixo, que cria uma branch nova; com commits e sem a chave, o Gate 0.3 dos comandos seguintes pergunta.

```bash
# Garantir que a base está atualizada
git checkout {BRANCH_BASE}
git pull --ff-only origin {BRANCH_BASE}

# Criar a branch com o nome montado pela skill eng-global-branch
git checkout -b {NOME_DA_BRANCH}
```

**Se a branch já existir**, fazer checkout nela:

```bash
git checkout {NOME_DA_BRANCH}
```

**Verificar branch ativa:**

```bash
git branch --show-current
```

> ✅ A branch criada aqui será usada em todos os workflows subsequentes (work, pre-pr, pr). Ela é sempre uma branch de trabalho: nunca implemente direto na base.

### 1.2 Criar Diretório de Sessão

Crie o diretório da sessão se não existir:

```
$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/
```

> ⚠️ **IMPORTANTE**: O nome da **pasta** usa o `TASK_MANAGER_KEY` em **lowercase** (a branch não: o nome vem da skill `eng-global-branch`).
> Exemplo: `TASK-123` → `task-123`

### 1.3 Registrar Início da Sessão

Registre o timestamp inicial para cálculo de lead time:

```bash
# Criar arquivo de timestamp (usado para calcular lead time em eng.pr)
echo "$(date -u +"%Y-%m-%dT%H:%M:%SZ")" > $SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/.timestamp_start
```

> 💡 Este timestamp será usado pelo `eng.pr` para calcular o lead time (início → PR criado)

---

## Fase 2: Entendimento da Tarefa

### 2.1 Coleta de Informações

Leia o card pela CLI do vendor (ação `view` de `eng.integrations-rules.md`): descrição, comentários e issues ligadas a ele. Peça à pessoa só o que a CLI não leu: o card colado, sem acesso ao board, ou a descrição da tarefa, sem card (freelance).

### 2.2 Buscar Documentação Central (condicional)

Se `CENTRAL_DOCS_STORAGE` estiver configurado no ENV.md, buscar docs relacionados:

**Passo 1:** Identificar docs relevantes com base no Jira ID e tags do card

**Passo 2:** Buscar via skill jarvis-docs-central **o que já foi implementado**:
- funcionalidades relacionadas (`feature-*`): comportamento atual, decisões, onde está no código;
- entregas recentes dessas funcionalidades (`delivery-*`), se ajudarem.

Os documentos de trabalho da tarefa (PRD, FRD, ARD, RFC, SPEC) ficam em `$PROD_DOCS`/`$ENG_DOCS`: leia-os de lá primeiro; não achando, busque em `decisions/` pela skill `jarvis-docs-central` (Modo 1) — pode já ter sido consolidado e removido de `$JARVIS_DOCS` (#220).

**Passo 3:** Ler as decisões em vigor do produto:

```bash
jarvis docs fetch {SQUAD}/{WORKSPACE}/decisoes.md
```

- **Saída 0:** separe as de status `ativa` cujo Escopo toca a tarefa. Cada uma é citada na seção 3 do `architecture.md` com "segue" ou "substitui", em qualquer tamanho, por "Registro de decisões" de `eng.start-rules.md`.
- **Saída 2:** a página ainda não existe. Siga sem avisar: não é erro.
- **Outra saída:** avise em uma linha que as decisões não foram lidas e siga.

**Passo 4:** Incorporar ao contexto antes de prosseguir para análise

**Comportamento:**
- Se docs encontrados → carregar e exibir resumo
- Se não encontrados → seguir com os documentos de trabalho em `$JARVIS_DOCS` e o card
- Se `CENTRAL_DOCS_STORAGE` vazio → pular só a busca no Central docs, inclusive a das decisões, sem chamar o CLI; os documentos de trabalho em `$JARVIS_DOCS` e o card seguem

#### Lições de outras tarefas (sempre, mesmo com `CENTRAL_DOCS_STORAGE` vazio)

Leia as confirmadas da área da tarefa por "Carregar" de `$IDE/rules-on-demand/engineering/eng.lessons-rules.md`, e só por este comando:

```bash
jarvis eng-global-lessons list --confirmadas --area {área}
```

- **A lição mudou algo no documento** (um critério, um risco, uma decisão, um teste): cite-a na seção 2.6 do `architecture.md`, em qualquer tamanho, com o número, o texto e o que mudou.
- **Nenhuma mudou nada:** siga sem a seção 2.6.
- **`eng-global-lessons` não aparece em `jarvis --help`:** mostre o aviso de uma linha da regra e siga.

### 2.3 Análise do Requisito

Examine os cards, seus pais e filhos, e desenvolva compreensão do que deve ser implementado.

**Se funcionalidades do Central docs foram carregadas:** validar o alinhamento com o que já existe (comportamento atual, decisões, onde está no código).

**Com os documentos de trabalho de `$JARVIS_DOCS`:**
- Validar alinhamento com o PRD
- Verificar restrições arquiteturais do ARD
- Considerar decisões de RFCs relacionados

**Reflita sobre:**

- **Contexto**: Qual a motivação por trás deste desenvolvimento?
- **Meta**: Qual é o resultado esperado para esta issue?
- **Estratégia**: Como deve ser desenvolvido (direcionalmente, sem detalhes)?
- **APIs/Ferramentas**: Se demanda novas, você as compreende?
- **Validação**: Como deve ser validado?
- **Dependências**: Quais são?
- **Limitações**: Quais existem?

### 2.4 Leitura Rápida

Antes de qualquer pergunta sobre a tarefa, procure a resposta. Leia o `ENV.md`, o que a 2.2 trouxe do Central docs e, no código, os arquivos que o card cita ou que uma busca pelos termos dele encontra. É só o bastante para separar fato de decisão; a investigação completa continua na Fase 3.

**Commit base:** antes de ler o código, já na branch de trabalho, anote o commit que você vai ler: `git rev-parse --short HEAD` (no modo workspace, `git -C {repo} rev-parse --short HEAD` em cada repositório que será investigado, como `{repo}@{sha}`). Ele vai para a linha `Commit base:` do cabeçalho do `architecture.md` e é a base das linhas citadas nos links (`doc-links-rules.md`, regra 2). Se `git status --porcelain` mostrar mudança não commitada, avise: as linhas lidas podem não estar nesse commit. O `Branch base:` continua só com o nome da branch.

### 2.5 Decisões da Pessoa

Separe o que falta saber pela seção "Fato ou decisão" de `eng.start-rules.md`. Mostre, em poucas linhas:

1. O que você entendeu da tarefa
2. Os fatos que achou, cada um com o link
3. As decisões que só a pessoa pode tomar, se houver

**Pergunte agora só a decisão que muda o rumo da investigação** (o que será lido depende da resposta), com `AskUserQuestion`, e aguarde. Ela entra na seção 8 já respondida, com o status de "Status das questões", e não é perguntada de novo. As outras seguem o modo escolhido na Fase 0.5 ou, com Advisor, a Fase 4.3.

**Nenhuma decisão muda o rumo?** Siga para a Fase 3 sem perguntar. Não há número certo de perguntas: não invente uma.

---

## Fase 3: Investigação Técnica

### 3.1 Análise do Codebase

Complete a leitura rápida da 2.4, no mesmo commit base. Use ferramentas de busca para entender o código existente:

- **Glob**: Encontrar arquivos relacionados
- **Grep**: Buscar padrões e implementações similares
- **Read**: Analisar arquivos críticos que serão impactados

Com `WORKSPACE_MODE=workspace`, busque só nos repositórios do workspace e siga a regra "Buscas de código em modo workspace" de `eng-rules.md` (ignora `$IDE/`, `.jarvis/`, `.vscode/`, `node_modules/` e o `CDD-MIND-MAP.md`; `$JARVIS_DOCS` é lida como documento de trabalho).

### 3.2 Documentação Existente

Verifique:

- `$DOCS_FOLDER/**/*.md` - Documentação do projeto
- `$SESSIONS_DIR/eng/**/*.md` - Tech specs anteriores
- `README.md`, `ARCHITECTURE.md` - Visão geral do projeto onde está sendo executado
- Anexos no card (lidos pela CLI ou colados) - PRD, FRD, ARD, RFC

### 3.3 Padrões e Convenções

Documente:

- Padrões arquiteturais do projeto
- Convenções de nomenclatura
- Estrutura de pastas
- Frameworks e bibliotecas utilizadas
- Padrões de testes

### 3.4 Estratégia de Testes (Condicional)

**Se a feature tiver requisitos de performance ou segurança**, invoque o agente [eng.qa.test-architect]($IDE/agents/engineering/qa/eng.qa.test-architect.md) para definir:

- **Tipos de teste necessários**: unitário, integração, e2e, performance, segurança
- **O que cada camada precisa cobrir**: comportamentos e erros a provar (tabela 6.5.1), sem percentual
- **Requisitos de performance**: latência, throughput, carga esperada (se aplicável)
- **Requisitos de segurança**: RBAC, validação de input, proteção contra injeção (se aplicável)
- **Estrutura de testes**: pastas e convenções a seguir

> ⚠️ **Quando executar**: Features que envolvam APIs públicas, processamento de dados sensíveis, alta carga esperada ou requisitos não-funcionais explícitos.

**Se a feature tiver requisitos de performance** (latência, throughput, escalabilidade), use a base [eng-platform]($IDE/skills/eng-platform/SKILL.md) (temas 14 — Profiling, 15 — Testes de Carga e Chaos Engineering, 16 — Cache Multi-Camada) para:
- Estabelecer baseline de métricas antes de implementar
- Definir thresholds e SLIs/SLOs da feature
- Planejar load tests com cenários realistas

**Se a feature envolver IA** (LLM, RAG, agentes, chatbots, embeddings), use o skill [eng-ai]($IDE/skills/eng-ai/SKILL.md) para:
- Projetar a arquitetura de IA com fluxo de dados e seleção de modelo
- Definir estratégias de cache, custo e guardrails de segurança
- Planejar observabilidade e métricas de avaliação do sistema de IA

**Se a feature envolver interface ou componentes frontend** (componentes, estado, estilos, renderização, performance de UI, acessibilidade), aplique a regra [eng.specializations-rules.md]($IDE/rules/engineering/eng.specializations-rules.md) para a área **frontend**: ela carrega o skill base [eng-frontend]($IDE/skills/eng-frontend/SKILL.md) mais as especializações registradas em `FRONTEND_SPECIALIZATIONS`, e então:
- Definir estratégia de componentes, estado e renderização
- Planejar performance de UI (bundle, Core Web Vitals, carregamento tardio)
- Estabelecer padrões de acessibilidade e cobertura de testes de interface
- Seguir o que cada especialização registrada pedir para a stack do projeto

**Se a feature envolver APIs, autenticação ou workers backend** (endpoints, autenticação/autorização, filas e mensageria, jobs agendados, integrações externas, cache, banco de dados), aplique a regra [eng.specializations-rules.md]($IDE/rules/engineering/eng.specializations-rules.md) para a área **backend**: ela carrega o skill base [eng-backend]($IDE/skills/eng-backend/SKILL.md) mais as especializações registradas em `BACKEND_SPECIALIZATIONS`, e então:
- Definir design de endpoints (paginação, versionamento, idempotência)
- Planejar autenticação/autorização e controle de acesso
- Arquitetar workers, filas e integrações com retry/circuit breaker
- Seguir o que cada especialização registrada pedir para a stack do projeto

**Se a feature envolver engenharia de dados** (pipelines ETL/ELT, modelagem dimensional, ingestão em S3/Athena, jobs AWS Glue, DAGs Airflow, contratos de dados, Great Expectations, camadas bronze/silver/gold), aplique a regra [eng.specializations-rules.md]($IDE/rules/engineering/eng.specializations-rules.md) para a área **data**: ela carrega o skill base [eng-data]($IDE/skills/eng-data/SKILL.md) mais as especializações registradas em `DATA_SPECIALIZATIONS`, e então:
- Definir a arquitetura Medallion da feature (bronze → silver → gold)
- Planejar Expectation Suite obrigatória e checks de qualidade
- Documentar origem, transformação e responsável do pipeline antes de implementar (Padrão 1 do `eng-data`)
- Garantir idempotência e nomenclatura padronizada

**Se a feature envolver RPA ou extração de dados** (web scraping, Puppeteer, parsing, ETL, automação de browser/fluxos de trabalho), aplique a regra [eng.specializations-rules.md]($IDE/rules/engineering/eng.specializations-rules.md) para a área **automation**: ela carrega o skill base [eng-automation]($IDE/skills/eng-automation/SKILL.md) mais as especializações registradas em `AUTOMATION_SPECIALIZATIONS`, e então:
- Avaliar viabilidade ética e legal (robots.txt, ToS)
- Definir ferramenta e arquitetura do robô/scraper
- Planejar resiliência, rate limiting e formato de saída

**Se a feature envolver autenticação, autorização, inputs de usuário, dados sensíveis ou endpoints públicos**, use os padrões de segurança já embutidos na base de domínio ([eng-backend]($IDE/skills/eng-backend/SKILL.md) tema 10, [eng-frontend]($IDE/skills/eng-frontend/SKILL.md)) ou, para infraestrutura, no [eng-platform]($IDE/skills/eng-platform/SKILL.md) (temas 9 e 13), e então:
- Mapear superfície de ataque e dados sensíveis (PII, financeiros)
- Definir modelo de auth e RBAC adequado
- Planejar estratégia de sanitização de inputs
- Documentar vetores de risco na seção de segurança do `architecture.md`

**Se a feature envolver infraestrutura** (provisionamento, IaC, contêineres/orquestração, pipeline de CI/CD, observabilidade, confiabilidade/SRE ou custo de nuvem), aplique a regra [eng.specializations-rules.md]($IDE/rules/engineering/eng.specializations-rules.md) para a área **platform**: ela carrega o skill base [eng-platform]($IDE/skills/eng-platform/SKILL.md) mais as especializações registradas em `PLATFORM_SPECIALIZATIONS`, e então:
- Definir provedor, orquestrador e ferramenta de IaC a usar (ou já em uso no projeto)
- Planejar observabilidade mínima (métricas, logs, traces) e SLO/SLI quando a mudança afetar confiabilidade
- Estimar custo e revisar segurança de infraestrutura (menor privilégio, segredos) antes de provisionar

Documente a estratégia de testes no `architecture.md` na seção apropriada.

### 3.5 Tamanho da Tarefa

Só com `context.md`; sem ele, a tarefa segue como `grande`, e esta fase não se aplica.

Com a lista de arquivos da investigação, sugira o `tamanho` pela seção "Tamanho da Tarefa" de `$IDE/skills/jarvis-context-detect/SKILL.md` e grave-o no `context.md`, com o `motivo_tamanho` em uma linha. Valor já `(confirmado)` é mantido.

**`pequeno` pedido em tarefa de tema sensível** (autenticação ou permissão, dinheiro, dado pessoal, migração de banco): não o use. Explique em uma frase qual tema apareceu e pergunte com `AskUserQuestion` **"Esta tarefa toca {tema}. Qual tamanho usar?"** → **Médio** / **Grande** / **O tema foi detectado por engano** (segue como `pequeno`, e o engano entra no motivo).

---

## Fase 4: Criação do Architecture.md

### 4.1 Criar Arquivo

Crie o arquivo `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/architecture.md` usando o template:

```
.$IDE/templates/engineering/architecture-template.md
```

Copie a estrutura do template e preencha com as informações coletadas. Com `tamanho` `pequeno` ou `médio`, copie só as partes desse tamanho: "Documento por tamanho" de `eng.start-rules.md`.

### 4.2 Preenchimento

Preencha **TODAS** as seções do tamanho da tarefa com as informações coletadas nas fases anteriores.

**Seja específico:**

- Liste arquivos reais que serão modificados
- Use nomes de classes/funções existentes
- Referencie código encontrado na investigação

**Critérios de aceite (seção 1.4):** escreva-os pela seção "Critérios de aceite" de `eng.start-rules.md`: número `CA-NN`, um dos quatro formatos e valor concreto. Quando o critério vem de um requisito do FRD, termine a linha com o link do `RQT-n`.

**Nove assuntos (seção 6.0):** responda a tabela pela seção "Nove assuntos" de `eng.start-rules.md`, que diz quais linhas entram conforme o `rigor` do `context.md` e quando a tabela é dispensada (a exceção ao "TODAS" acima). A resposta que pede comportamento novo vira um `CA-NN` na 1.4; a que depende de decisão de produto vira questão na seção 8.

**Decisões (seção 3):** cite as que estão em vigor e marque as novas pela seção "Registro de decisões" de `eng.start-rules.md`. Com `CENTRAL_DOCS_STORAGE` vazio, tire a linha e os campos que a nota do template lista.

**Passos (só no `pequeno`):** escreva de 1 a 5 passos na seção "Passos", cada um com `**Critérios:**` e `**Prova:**`, no formato de "Prova da tarefa" de `eng.plan-rules.md` (leia só essa seção). Os comandos do início da seção vêm do bloco "Comandos do projeto" do `context.md`, conferidos no arquivo de origem; o que faltar é perguntado, nunca inventado. Não coube em 5 passos: o tamanho é `médio`.

**🔗 Links clicáveis:** antes de escrever, leia `$IDE/rules-on-demand/doc-links-rules.md` e siga-a. Toda citação com lugar exato (requisito, documento, código, card, PR) vira um link relativo ao `architecture.md`, que abre o ponto exato no VS Code. Vale para cada citação, e não só para a seção 9.

### 4.3 Questões em Aberto

Levante na seção 8 **tudo** que for diferente do código ou ambíguo no card, no formato do template (é aqui que as questões devem aparecer; levantá-las depois é exceção).

**Com Advisor** (Fase 0.5), use os textos de `$IDE/templates/engineering/advisor-template.md`:
1. Na primeira questão, abra `eng.advisor.agent` em segundo plano com o modelo escolhido e envie o **Prompt 1** (carga inicial). Se ele responder que precisa de ajuda para localizar o contexto, pergunte ao usuário com `AskUserQuestion` (opção "Não há documento: siga só com o card e o código") e reenvie.
2. Envie cada questão com o **Prompt 2**, uma por mensagem, para a mesma instância.
3. Preencha "Sugestão do Sub-Agent (Advisor)", **"Decisão adotada" (a sugestão do Advisor, que prevalece; não a substitua nem a conteste)**, "Divergência" e "Impacto da decisão". Confira no código os fatos em que a sugestão se apoia antes de registrar e escreva as citações do Advisor (arquivos, linhas, requisitos) no formato de link da `doc-links-rules.md`.
4. Monte **um** comentário de auditoria, no modelo do template, e publique-o na issue com `/eng-global-task-comment`, que mostra o texto e pergunta (regra de ouro, `eng.integrations-rules.md`; freelance: o skill registra no `task-log.md`). Sem o Sim, o texto fica no `task-comment-*.md` e no `architecture.md`.

**Sem Advisor:** com "Tratar no architecture.md (como hoje)", apresente as questões ao usuário, como sempre; com "Uma a uma", elas já foram respondidas ao surgir (registre as respostas e escreva só as que surgirem na escrita do documento).

**Status de cada questão:** "Status das questões" de `eng.start-rules.md`. "Você decide" vira `🤝 Delegada`, e "não quero decidir agora" vira `⏸️ Adiada`.

### 4.4 Passe Crítico

Antes de apresentar o documento, faça um passe contra ele e registre-o na seção 2.5 ("Premissas e Passe Crítico") do `architecture.md`. Parecido com o `Reflection` (um passe contra a própria conclusão), como o "Crítico antes de concluir" da skill `eng-global-investigation` (ver #171).

**No `pequeno`**, a 2.5 traz só a linha da cobertura: as premissas são conferidas do mesmo jeito (itens 1 a 4), sem a tabela, e a presumida que mudaria um passo vira leitura ou questão. O item 6 não se aplica.

1. Liste as premissas em que o documento se apoia e que mudariam o plano se estivessem erradas (até cerca de 10).
2. Para cada uma, separe o que foi **lido** (com o link `arquivo:linha` do que foi lido nas Fases 2 e 3) do que foi **presumido**, e escreva o que a derrubaria e como conferir.
3. Responda em uma frase: **que premissa derrubaria este documento?**
4. Toda premissa presumida que mudaria o plano vira, agora, uma leitura (e passa a "lida") ou uma questão em aberto na seção 8. A questão que nasce aqui segue a Fase 4.3: com Advisor, vai em Prompt 2 para a mesma instância (e entra no comentário de auditoria, se ele ainda não saiu); sem Advisor, segue o modo escolhido no início. Com questão nova aberta aqui, o gate da Fase 5.2 aguarda a aprovação explícita da pessoa, mesmo com Advisor e autonomia `alta` (a sugestão do Advisor fica registrada, mas não substitui essa aprovação).
5. Confira cada critério da seção 1.4 contra "Critérios de aceite" de `eng.start-rules.md`. O que tem palavra vaga, não tem valor concreto ou está fora dos quatro formatos é reescrito agora, com um valor que esteja no card, no código ou na resposta do usuário. Sem esse valor, não invente: abra uma questão na seção 8, que segue o item 4. Confira também a seção 3 contra "Registro de decisões" da mesma regra: toda decisão em vigor ligada à tarefa está citada, e toda marca "sim" passa nos três filtros.
6. Confira a seção 6.0 contra "Nove assuntos" de `eng.start-rules.md`: a quantidade de linhas (ou a dispensa) segue o `rigor`, nenhuma está em branco nem deixa parte da pergunta sem resposta, todo `CA-NN` citado existe na 1.4, todo "já coberto" tem o link do código e todo "não se aplica" ou "Fora desta tarefa" tem um motivo ligado à tarefa. O que falhar é corrigido agora: "já coberto" sem link pede a leitura do código e, se ele não resolve, vira `CA-NN`, "não se aplica" ou questão na seção 8, que segue o item 4.
7. **Cobertura do card:** releia o card do início ao fim pela seção "Cobertura do card" de `eng.start-rules.md` e grave a linha da conta na 2.5. Requisito sem destino é corrigido agora: critério na 1.4, item de "Não incluído" com o motivo ou questão na seção 8, que segue o item 4. Não apresente o documento com `n` diferente de `k + m + q`. Fica por último porque os itens anteriores ainda mudam critérios e questões.
8. Por último, rode `jarvis eng-global-validate architecture {TASK_MANAGER_KEY}` e corrija o que ele apontar, em até três rodadas, por "Conferência de forma" de `eng.start-rules.md`: valor que só a pessoa tem vira questão na seção 8, e o que sobrar é mostrado com o documento. Se `eng-global-validate` não aparece em `jarvis --help`, avise em uma linha e siga com a conferência dos itens acima. Só então siga para a Fase 5. O passe vale com e sem Advisor.

---

## Fase 5: Revisão e Aprovação

### 5.1 Apresentação ao Usuário

Apresente:

1. Resumo do que foi documentado
2. Principais decisões arquiteturais
3. Riscos identificados
   - **Tamanho:** `{tamanho}`, o motivo e o que vem depois (`/eng.plan` ou, no `pequeno`, `/eng.work`). Aprovar o documento confirma o tamanho
4. Consolidado de links da sessão (regra 5 de `eng.transitions-rules.md`): `context.md` (novo; tipo e autonomia) e `architecture.md` (novo; quantas questões em aberto) e o aquecimento consumido, se houver, cada um com a nota de estado, mais os links do card/issue

### 5.2 Iteração

Se o usuário tiver feedback:

- Atualize o documento
- Some 1 em "Ajustes antes da aprovação" no cabeçalho do `architecture.md`, a cada "Ajustar o documento" (o número vai para o PR Brief do `eng.pre-pr`)
- Refaça o passe crítico (4.4) no que mudou
- Apresente novamente
- Continue até aprovação explícita

**Questão ainda `🔄 Aberta`:** se a pessoa escolher uma das duas aprovações, pergunte cada uma antes de gravar a linha `Aprovado em:`, com `AskUserQuestion`: a opção assumida, a melhor alternativa, **Você decide** e **Não quero decidir agora** (as demais opções entram em "Outro"). Grave o status de cada resposta ("Status das questões" de `eng.start-rules.md`).

- **Nenhuma resposta muda a opção assumida:** escreva ou complete os critérios que só dependiam dela, grave a aprovação e siga o que a pessoa escolheu, sem perguntar de novo.
- **Alguma muda:** ajuste o documento, some 1 em "Ajustes antes da aprovação", refaça o passe crítico no que mudou e faça a pergunta de aprovação de novo.
- **Questão sem resposta:** não grave a aprovação. Silêncio não vira `⏸️ Adiada`.

**Sem Advisor**, a aprovação é a pergunta de transição (`eng.transitions-rules.md`): **"Aprovar o architecture.md?"** (depois da mensagem em markdown com o link clicável do arquivo) → **Aprovar e parar aqui (como hoje)** / **Aprovar e seguir para o `/eng.plan`** / **Ajustar o documento**. Com uma das duas aprovações, grave primeiro a linha `Aprovado em:` no cabeçalho (`eng.transitions-rules.md`, "Aprovação gravada"); só depois, com "seguir", chame o `/eng.plan {TASK_MANAGER_KEY}` (ou mostre o comando).
**Com Advisor**, o gate segue a autonomia do `context.md` (CDD): `alta` → apresente o resumo e siga para o `eng.plan` sem aguardar, salvo se o passe crítico (Fase 4.4) abriu questão nova; `média` ou `baixa` → aguarde a aprovação explícita. Sem `context.md`, use a tabela 3.2 do `jarvis-context-detect`, por `MAX_AI_EXECUTION_PERCENTAGE`. **Sempre que a aprovação explícita for obrigatória com Advisor** (`média` ou `baixa`, ou questão nova do passe crítico), peça-a com a mesma pergunta de transição de quem não usa Advisor: a pergunta "Aprovar o architecture.md?", com as mesmas opções e a mesma gravação da linha. Quando seguir sem perguntar, grave `sem aprovação explícita (autonomia alta, Advisor)` antes de chamar o `eng.plan`: nunca um nome ou uma resposta que ninguém deu. Sem Advisor, nada muda.

**Por tamanho**, na mesma pergunta (só com `tamanho` no `context.md`):

- **Uma opção a mais, "Mudar o tamanho":** pergunte qual dos outros dois, grave-o com `(confirmado)` e o motivo "escolha da pessoa", refaça o documento nas partes desse tamanho, some 1 em "Ajustes antes da aprovação", refaça o passe crítico e pergunte de novo. Em tema sensível, `pequeno` segue a Fase 3.5.
- **No `pequeno`, "seguir" chama o `/eng.work {TASK_MANAGER_KEY}`**, e a opção diz isso: não há `plan.md`.
- **No `pequeno`, a pergunta é sempre feita**, mesmo com Advisor e autonomia `alta`: é a única aprovação antes do código.
- **Aprovou:** grave `(confirmado)` no `tamanho` do `context.md`, junto com a linha `Aprovado em:`.

### 5.3 Atualizar Board

Pular se `TASK_MANAGER` estiver vazio (freelance).

Se estiver preenchido, oriente a pessoa a mover o card para a etapa equivalente a "em andamento" no board (o Jarvis não move card). Quem assumiu o card conduz a entrega; ninguém precisa liberar a transição.

### 5.4 Finalização

Quando o usuário aprovar, informe:

```
✅ Architecture.md criado com sucesso!

🌿 Branch: {NOME_DA_BRANCH} (criada a partir de {BRANCH_BASE})
📄 Arquivo: $SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/architecture.md

🔄 Board: mova o card para "Em progresso" no seu board de tarefas.

📌 Próximos passos:
1. Execute `eng.plan` para criar o plano detalhado de execução (tarefa pequena: pule, os passos já estão no documento)
2. Execute `eng.work` para implementar (commita automaticamente ao final de cada fase)
3. Execute `eng.pr` para abrir o MR para {BRANCH_BASE}

🚫 Lembre-se: Este workflow NÃO executa código.
   Para implementar, use os comandos de execução.
```

---

## Regras Importantes

### ⛔ NÃO FAÇA

- ❌ NÃO execute código
- ❌ NÃO crie arquivos de código (.ts, .js, .py, etc.)
- ❌ NÃO faça commits
- ❌ NÃO instale dependências
- ❌ NÃO modifique arquivos de código existentes
- ❌ NÃO crie a branch sem perguntar a base

### ✅ FAÇA APENAS

- ✅ Criar branch a partir da base escolhida pelo usuário, com o nome montado pela skill `/eng-global-branch`
- ✅ Criar o diretório `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/`
- ✅ Criar o arquivo `architecture.md`
- ✅ Investigar e analisar o codebase (leitura apenas)
- ✅ Perguntar à pessoa só o que é decisão dela

---

## Tratamento de Erros

### Se o usuário pedir para executar código:

→ Informe que este workflow é apenas para planejamento

### Se faltar informações críticas:

→ Procure no código, no `ENV.md` e no Central docs
→ O que não achar, liste e pergunte ao usuário antes de prosseguir

### Se houver dúvidas sobre a arquitetura:

→ Apresente as opções ao usuário
→ Aguarde decisão antes de documentar
