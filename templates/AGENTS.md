# AGENTS.md - Pasta templates/

Instrucoes especificas para agentes de IA que manipulam a pasta de templates.

---

## Proposito desta Pasta

A pasta `templates/` contem **modelos de documentos** usados pelo framework para gerar artefatos padronizados (ARD, RFC, Tech Spec, PR, etc.).

---

## Estrutura

```
templates/
├── ENV-template.md                 # Template canonico do ENV.md (copiado pelo /jarvis-init)
├── cdd-mind-map-template.md        # Mapa de tecnologias do workspace (CDD-MIND-MAP.md; /warm-up e /jarvis-init)
├── warm-up-template.md             # Aquecimento por apelido ($SESSIONS_DIR/warm-ups/{apelido}/)
├── warm-up-retomada-template.md    # Bloco de retomada do /warm-up {KEY} (no context.md da sessão)
├── engineering/                    # Templates tecnicos
│   ├── architecture-template.md    # Template de arquitetura
│   ├── light-arch-template.md      # Desenho arquitetural leve (eng.light-arch)
│   ├── advisor-template.md         # Prompts e auditoria do Advisor
│   ├── ARD-template.md             # Architecture Review Document
│   ├── RFC-template.md             # Request For Comments
│   ├── RFC-Playbook.md             # Playbook para RFCs
│   ├── tech-spec-template.md       # Especificacao tecnica
│   ├── tech-spec-delivery-template.md # Formatos de entrega da tech spec (descrição da subtarefa em resumo ou passo a passo, mensagem final, fluxo)
│   ├── ref-spec-template.md        # Especificação técnica de referência (Reference Spec do eng.build-tech-spec)
│   ├── plan-template.md            # Plano de execucao
│   ├── teste-manual-template.md    # Roteiro e resultado do teste no navegador (eng.work, Fase 6.2)
│   ├── verification-template.md    # Verificacao independente dos testes (eng.work, Fase 6.2)
│   ├── PR-template.md              # Pull Request
│   ├── c4-model-template.md        # Diagramas C4
│   ├── AGENTS-template.md          # Template de AGENTS.md
│   ├── central-feature-template.md # Central docs: pagina da funcionalidade
│   ├── central-delivery-template.md # Central docs: registro da entrega
│   ├── central-product-template.md # Central docs: pagina do produto (transversal)
│   ├── central-decisions-template.md # Central docs: decisoes novas do produto (decisoes.md)
│   ├── central-home-template.md    # Central docs: pagina inicial do squad (editavel, so uma vez)
│   ├── central-session-template.md # Central docs: pagina-indice da sessao
│   ├── debug-report-template.md    # Relatorio do eng.debug (caso investigar)
│   ├── bug-audit-report-template.md # Relatorio do eng.debug (caso varrer)
│   ├── daily-template.md           # Registro de esforco da tarefa (daily.md do eng.pr)
│   └── qa/                         # Templates de QA
│       ├── qa.test-strategy-template.md   # Estrategia de testes (Modo A do eng.qa.test-planner)
│       ├── qa.test-coverage-report-template.md # Relatorio de cobertura (Modo B do eng.qa.test-planner)
│       └── qa.test-suite-report-template.md # Relatorio de teste do eng.qa.testing-engineer
└── product/                        # Templates de produto ($PROD_TEMPLATES)
    ├── prod-prd-template.md        # Product Requirements Document
    ├── prod-frd-template.md        # Functional Requirements Document
    ├── prod-epic-template.md       # Épicos
    ├── prod-issue-template.md      # Histórias, tarefas e bugs
    ├── prod-breakdown-template.md  # Quebra de especificação
    └── prod-discovery-template.md  # Discovery (investigação inicial de uma ideia)
```

---

## Convencoes de Nomenclatura

| Tipo | Padrao | Exemplos |
|------|--------|----------|
| Template padrao | `{nome}-template.md` | `ARD-template.md` |
| Template com versao | `{nome}@{versao}.md` | `RFC-Playbook@2.0.0.md` (hipotético: nenhum template usa versão no nome hoje) |
| Template de QA | `qa/{nome}-template.md` | `qa/test-plan-template.md` |

---

## Estrutura de um Template

Todo template deve seguir o padrao:

```markdown
# {Nome do Documento}

> Template para {proposito}. Substitua os placeholders {...}.

## Metadados

| Campo | Valor |
|-------|-------|
| Autor | {autor} |
| Data | {data} |
| Versao | {versao} |

## Secao 1
{conteudo}

## Secao 2
{conteudo}

---

**Notas para o agente**:
- Instrucao 1
- Instrucao 2
```

---

## Placeholders

Use chaves `{...}` para indicar campos a serem preenchidos:

| Placeholder | Descricao |
|-------------|-----------|
| `{nome}` | Nome do documento/feature |
| `{autor}` | Autor do documento |
| `{data}` | Data de criacao |
| `{versao}` | Versao do documento |
| `{descricao}` | Descricao do conteudo |
| `{...}` | Conteudo especifico |

---

## Templates por Dominio

### Engineering

| Template | Uso | Comando |
|----------|-----|---------|
| `architecture-template.md` | Design arquitetural | `/eng.start` |
| `light-arch-template.md` | Design arquitetural leve, sem branch nem PR | `/eng.light-arch` |
| `advisor-template.md` | Prompts do Advisor e modelo de auditoria | `/eng.start` |
| `ARD-template.md` | Revisao de arquitetura | `/eng.create-ard` |
| `RFC-template.md` | Proposta de mudanca | `/eng.create-rfc` |
| `tech-spec-template.md` | Especificação técnica de um card (Delivery Spec) | `/eng.build-tech-spec` |
| `tech-spec-delivery-template.md` | Formatos de entrega da tech spec (subtarefa em resumo ou passo a passo) | `/eng.build-tech-spec` |
| `ref-spec-template.md` | Especificação técnica de referência | `/eng.build-tech-spec` (Reference Spec) |
| `plan-template.md` | Plano de execucao | `/eng.plan` |
| `teste-manual-template.md` | Roteiro e resultado do teste no navegador (Playwright MCP) | `/eng.work` (Fase 6.2) |
| `verification-template.md` | Verificação independente dos testes e seus achados | `/eng.work` (Fase 6.2) |
| `PR-template.md` | Pull Request | `/eng.pr` |
| `central-feature-template.md` | Central docs: página da funcionalidade (estado atual) | `/eng.spec-consolidate` |
| `central-delivery-template.md` | Central docs: registro de uma entrega | `/eng.spec-consolidate` |
| `central-product-template.md` | Central docs: página do produto (transversal a funcionalidades) | `/eng.spec-consolidate` |
| `central-decisions-template.md` | Central docs: decisões novas do produto, que o CLI numera e acrescenta em `decisoes.md` | `/eng.spec-consolidate` |
| `central-home-template.md` | Central docs: página inicial do squad (editável, criada uma vez) | `jarvis docs publish --tipo home` |
| `central-session-template.md` | Central docs: página-índice da sessão | `/eng.spec-consolidate` |
| `debug-report-template.md` | Relatório da investigação de um bug | `/eng.debug` |
| `bug-audit-report-template.md` | Relatório da varredura de um escopo | `/eng.debug` |
| `daily-template.md` | Registro de esforço da tarefa (`daily.md`) | `/eng.pr` |

### Product

| Template | Uso | Comando |
|----------|-----|---------|
| `prod-prd-template.md` | Requisitos de produto | `/prod.spec.prd` |
| `prod-frd-template.md` | Requisitos funcionais | `/prod.spec.frd` |
| `prod-epic-template.md` | Épicos | `/prod.spec.epic` |
| `prod-issue-template.md` | Histórias, tarefas e bugs | `/prod.spec.issue` |
| `prod-breakdown-template.md` | Quebra em versões, épicos e histórias | `/prod.spec.breakdown` |
| `prod-discovery-template.md` | Rascunho de discovery | `/prod.spec.discovery` |

---

## Regras

### Nunca

- Modificar template sem atualizar workflows dependentes
- Remover campos obrigatorios de um template
- Criar template sem placeholders claros
- Usar formatacao inconsistente entre templates
- Criar template duplicado (verifique antes)

### Sempre

- Manter consistencia visual entre templates do mesmo dominio
- Documentar campos obrigatorios vs opcionais
- Incluir notas para o agente quando necessario
- Versionar templates com mudancas significativas
- Atualizar este AGENTS.md ao adicionar novo template

---

## Relacao com Outros Componentes

| Componente | Relacao |
|------------|---------|
| Workflows | Workflows usam templates para gerar documentos |
| Skills | Skills referenciam templates para outputs |
| Commands | Commands disparam workflows que usam templates |
| Rules | Rules definem quando usar cada template |

---

## Criando Novo Template

1. Identificar necessidade (nao duplicar existente)
2. Seguir convencao de nomenclatura
3. Definir placeholders claros
4. Incluir metadados padrao
5. Adicionar notas para o agente
6. Atualizar este AGENTS.md
7. Vincular ao workflow correspondente

---

## Validacao de Template

Checklist ao criar/editar:

- [ ] Nomenclatura segue padrao
- [ ] Placeholders usam `{...}`
- [ ] Secao de metadados presente
- [ ] Notas para agente incluidas
- [ ] Consistente com templates do mesmo dominio
- [ ] AGENTS.md atualizado
- [ ] Workflow vinculado (se aplicavel)

---

## Referencias

- `../workflows/` - Workflows que usam templates
- `../skills/` - Skills que referenciam templates
- `../commands/` - Commands que disparam uso
- `../rules/` - Rules que governam templates
