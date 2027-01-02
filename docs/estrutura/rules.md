# `rules/` — guardrails

## Para que serve

Regras que a IDE/agente deve obedecer (segurança, fluxo eng.start/work/pr, QA, frontend, data, RPA, RTK…).

Diferente de skills: rules são **restrições e padrões contínuos**; skills são **playbooks sob demanda**.

## Como é montado

```
rules/
├── artifact-style-rules.md         # só se ARTIFACT_STYLE=human-generated
├── rtk-rules.md                    # só se RTK_ENABLED=true
├── company-overlay-rules.md        # overlay de empresa > especialização > core, conferido na chamada (#199)
├── engineering/
│   ├── eng-rules.md                # regras gerais de engenharia
│   ├── eng-security-rules.md
│   ├── eng.specializations-rules.md # carregamento de especializações por stack
│   ├── eng.skills-rules.md       # área obrigatória nos skills e aviso de skill inexistente
│   └── eng.integrations-rules.md # vendors pelo ENV.md (board, git, Central docs)
└── product/
    └── prod-rules.md

rules-on-demand/                    # lidas pelo comando; não carregadas no início da sessão
├── engineering/
│   ├── eng.start-rules.md
│   ├── eng.cdd-rules.md          # rigor por contexto (eng.start, plan, work, pre-pr, debug, frontend-review, revisor e planejador de testes)
│   ├── eng.gate0-rules.md        # Gate 0 de eng.plan, eng.work, eng.pre-pr e eng.pr
│   ├── eng.reconcile-rules.md    # conferência da sessão com o git (eng.work, eng.pre-pr, eng.pr e retomada do warm-up)
│   ├── eng.lessons-rules.md      # como ler, propor e penalizar lições entre tarefas (eng.start, eng.plan, eng.work e eng.pre-pr)
│   ├── eng.models-rules.md       # que modelo cada agente usa e como abri-lo com ele
│   ├── eng.plan-rules.md
│   ├── eng.work-rules.md
│   ├── eng.pre-pr-rules.md
│   ├── eng.pre-pr-rodadas-rules.md   # só da rodada 2 em diante do eng.pre-pr
│   ├── eng.pr-rules.md
│   ├── eng.tech-spec-rules.md
│   ├── eng.transitions-rules.md
│   ├── eng.bump-rules.md
│   ├── eng.security-rules.md      # seções de etapa e de comando da eng-security-rules (eng.start, pre-pr, pr e análise)
│   ├── eng.rpa-rules.md          # inclui a documentação de robôs
│   └── frontend/
│       └── eng.frontend-rules.md # padrões de frontend (lida pelos comandos e pelo agente de frontend)
├── product/
│   ├── prod.docs-rules.md          # variáveis, comandos e nomes de arquivos de produto (prod.spec* e gravação fora de comando)
│   ├── prod.guided-rules.md        # modo Developer-Guided (só com PROD_MODE=developer-guided)
│   ├── prod.spec-common-rules.md   # princípios e busca de contexto dos prod.spec.* (lida pelo comando)
│   └── prod.spec-rules.md          # princípios de escrita de spec (lida pelos sete prod.spec.*)
├── doc-links-rules.md              # links clicáveis nos documentos gerados (lida pelos comandos que gravam documentos)
├── warm-up-consume-rules.md        # consumo do /warm-up (só quando há aquecimento)
└── warm-up-resume-rules.md         # retomada do /warm-up {KEY} (só no modo retomada)
```

### `rules/` e `rules-on-demand/`

- `rules/`: o Claude Code carrega tudo no início da sessão. Fica só o que vale sempre.
- `rules-on-demand/`: regras de **uma etapa** (um comando) ou **transversais** a vários comandos (como `doc-links-rules.md` e `warm-up-consume-rules.md`). O comando manda ler o arquivo no início (`rules_file` e a linha "Rules"). As duas exceções do Passo 8 valem nas duas pastas.
- `jarvis tokens` mostra quanto o início da sessão carrega.

### Critério: o que fica em `rules/`

Uma pergunta decide: **se este texto não estiver no contexto quando o agente agir fora de qualquer comando, algo pode dar errado?** Se sim (dado perdido, segredo exposto, ação irreversível, arquivo no lugar errado, algo publicado sem o Sim), fica em `rules/`. Se só um comando, uma área ou um documento precisa dele, vai para `rules-on-demand/` (ou para a referência da skill base da área), e quem usa manda ler. Ficam também as convenções pequenas que atravessam tudo, como o idioma, a lista de status e o formato das perguntas.

| Fica em `rules/` | Sai de `rules/` |
|---|---|
| Não inventar dados e pedir confirmação antes de ação destrutiva | Tabelas de rigor por contexto: `eng.cdd-rules.md` |
| Pré-requisito do `ENV.md`, isolamento de IDE e limite de execução | Correlation ID: referência de erros e logging da `eng-backend` |
| Regra de ouro e autonomia no card | Nomes de arquivos e variáveis de produto: `prod.docs-rules.md` |
| Segurança ao escrever código | Seções de segurança de um comando: `eng.security-rules.md` |

As regras de especializações e de skills (conferidas no início de qualquer comando `eng.*`, inclusive os que não passam pelo Gate 0), as de integrações (a regra de ouro) e as de estilo e RTK (valem em qualquer resposta ou comando) ficam em `rules/`.

Ao mover um trecho, procure quem o **cita** e também quem **dependia dele sem citar**, mantenha o texto idêntico e cubra a ordem de leitura com um teste (`test/profile-filter.test.js`).

## Como uma rule chega à IDE

O `jarvis init` copia `rules/` e `rules-on-demand/` inteiras. O `jarvis rules sync` (Passo 8 do `/jarvis-init`, também no fim do `jarvis init --upgrade` e da reinstalação) aplica o overlay de `COMPANY_PROFILE` e as duas exceções, decididas pelo nome do arquivo (o conteúdo não é lido):

1. `artifact-style-rules.md` só com `ARTIFACT_STYLE=human-generated`
2. `rtk-rules.md` só com `RTK_ENABLED=true`

As demais valem para todos. O que é de uma área só (os padrões de frontend, a escrita de spec de produto) fica em `rules-on-demand/`, e o comando da área manda ler: assim não pesa no início da sessão de quem não usa.

## No ciclo de vida

1. Editadas neste repo.
2. `jarvis init` copia o conjunto **inteiro** para `.$IDE/rules/` e `.$IDE/rules-on-demand/` (sync bruto; as rules que saíram de `rules/` são removidas das instalações antigas via `OBSOLETE_PATHS`).
3. `/jarvis-init` tira as duas exceções desligadas e aplica o overlay (Passo 8 → `jarvis rules sync`). O `jarvis init --upgrade` e a reinstalação (`--force` ou a opção 2 do menu) já rodam o mesmo passo no fim; nesses dois caminhos, a `rtk-rules.md` pede também o `rtk` no PATH. No Kiro, o passo grava ou apaga o `steering/{nome}` junto com a rule.

Se você só rodar `jarvis init` numa pasta nova (sem `ENV.md`), a IDE fica também com as duas exceções até o `/jarvis-init`.

## Para quem vai criar ou editar uma rule

O guia de autoria fica aqui, e não num `rules/AGENTS.md`: tudo o que está em `rules/` é carregado em toda sessão.

### Hierarquia de Regras

```
1. .windsurf/rules / .cursor/rules  (mais alta)
2. rules/engineering/eng-rules.md
3. rules-on-demand/engineering/eng.{comando}-rules.md
4. rules-on-demand/product/prod.guided-rules.md (só com PROD_MODE=developer-guided)
5. rules-on-demand/product/prod.spec-common-rules.md (lida pelos prod.spec.* que gravam documento)
6. rules-on-demand/product/prod.spec-rules.md (lida pelos prod.spec.*)
7. rules/product/prod-rules.md (mais baixa)
```

Regras mais específicas têm precedência sobre regras gerais.

### Convenções de Nomenclatura

| Tipo | Padrão | Exemplos |
|------|--------|----------|
| Regra geral | `{dominio}-rules.md` | `eng-rules.md` |
| Regra de comando | `{dominio}.{comando}-rules.md` | `eng.work-rules.md` |
| Regra de uma área | `rules-on-demand/engineering/{área}/{dominio}.{área}-rules.md` | `frontend/eng.frontend-rules.md` |

### Estrutura obrigatória de um arquivo de regra

Sem frontmatter YAML. Exceção: `description`, quando a rule precisa de descrição no steering do Kiro. **Não declarar `trigger:` no frontmatter.** O Claude Code ignora o campo e carrega toda rule da pasta (sem `paths`) no início da sessão. Uma rule que só serve a uma área ou a um comando vai para `rules-on-demand/`.

```markdown
# {Nome} Rules

## Objetivo
O que estas regras governam.

## Escopo
Quando estas regras se aplicam.

## Regras

### Obrigatório
- Regra 1

### Proibido
- Nunca fazer X

### Recomendado
- Preferir A sobre B

## Exceções
Quando as regras podem ser flexibilizadas.

## Referências
Links para documentação relacionada.
```

### Tipos de Regras

1. **Regras Gerais** (`eng-rules.md`) — valem para todo o domínio de engenharia; base para as específicas.
2. **Regras de Comando** (`eng.{comando}-rules.md`) — específicas de um comando, podem sobrescrever regras gerais.
3. **Regras de área** (`rules-on-demand/engineering/{área}/`, como `frontend/`) — padrões de uma área só, lidos pelo comando e pelo agente da área, fora do início da sessão.
4. **Regras de Produto** (`product/`) — especificações, requisitos, validação de PRD/FRD.

### Regras Críticas do Framework

**Fases de Desenvolvimento:**

| Fase | Comandos | Restrição |
|------|----------|-----------|
| Planejamento | `eng.start`, `eng.plan` | Somente análise, sem código |
| Implementação | `eng.work` | Código e testes, commit por fase, sem push nem PR |
| Entrega | `eng.pr` | Push e PR, depois da pergunta (regra de ouro) |

**Segurança:** nunca inventar credenciais/tokens/segredos; nunca expor dados sensíveis em logs; sempre validar dados externos.

**ENV.md:** validar antes de qualquer comando (exceto `/jarvis-init`); respeitar `MAX_AI_EXECUTION_PERCENTAGE`.

### Nunca / Sempre (para quem edita `rules/`)

**Nunca:**
- Criar regra que contradiz `.windsurfrules`
- Criar regra sem escopo claro
- Misturar regras de domínios diferentes no mesmo arquivo
- Criar regra muito genérica ou muito específica
- Ignorar regras existentes ao criar novas

**Sempre:**
- Seguir a hierarquia de regras
- Documentar exceções explicitamente
- Manter consistência com regras existentes
- Referenciar regras relacionadas
- Atualizar ao modificar comportamento do framework

### Relação com outros componentes

| Componente | Relação |
|------------|---------|
| Agents | Seguem as regras |
| Skills | Implementam as regras |
| Workflows | Executam conforme as regras |
| Templates | Respeitam as regras |
