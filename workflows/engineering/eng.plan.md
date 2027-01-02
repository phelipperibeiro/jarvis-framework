---
description: Planejamento de execução faseada para a feature
auto_execution_mode: 3
agent: "$IDE/agents/engineering/eng.agent.md"
rules_file: "$IDE/rules-on-demand/engineering/eng.plan-rules.md"
template_file: "$IDE/templates/engineering/plan-template.md"
recommended_model: claude-sonnet-5
---

# Engineer Plan

Este workflow cria um **plano de execução detalhado e faseado** para implementar a feature de forma incremental.

> 📋 **Rules**: `$IDE/rules-on-demand/engineering/eng.plan-rules.md` — **antes de começar, leia esse arquivo e siga-o**: ele não é carregado automaticamente no início da sessão.
> 📐 **Rigor por contexto:** antes de começar, leia `$IDE/rules-on-demand/engineering/eng.cdd-rules.md` e siga-a.
> 🔀 **Transições**: `$IDE/rules-on-demand/engineering/eng.transitions-rules.md` — perguntas de início e de fim deste comando (a opção padrão mantém o fluxo de sempre).
>
> 🔗 **Links**: antes de escrever o `plan.md`, leia `$IDE/rules-on-demand/doc-links-rules.md` e siga-a: toda citação com lugar exato (requisito, documento, código, card, PR) vira link.

---

## Argumentos

<arguments>
#$ARGUMENTS
</arguments>

Ler `TASK_MANAGER` do `$IDE/ENV.md`. Se o `TASK_MANAGER_KEY` não vier nos argumentos: **perguntar e aguardar** (`eng.integrations-rules.md`). Freelance → número de controle próprio.

---

## Pré-requisitos

Antes de executar este workflow:

1. O arquivo `architecture.md` **DEVE existir** em `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/`
2. Se não existir, peça ao usuário para executar o workflow `start` primeiro
3. Ele **DEVE ter a aprovação gravada** (linha `Aprovado em:`). A forma do Advisor (`sem aprovação explícita…`) também passa. Sem a linha, pare e peça a aprovação pela Regra 0.4 do Gate 0 (`eng.gate0-rules.md`)

> 📁 **Padrão de pasta**: o nome da pasta usa o `{TASK_MANAGER_KEY}` (ID do card) em **lowercase** (ex: `TASK-123` → `task-123`); a branch não: o nome vem da skill `eng-global-branch`

### Skills invocados durante o workflow

| Passo | Skill | Condição |
|-------|-------|----------|
| Cabeçalho (agente) | `eng.agent` (agente) | Sempre — identidade do workflow |
| Fase 0 › 0.1 Herdar Contexto da Sessão | `/jarvis-context-detect` | Se `ENABLE_CDD=true` e o `context.md` não existir |
| Fase 2: Pesquisa no Codebase (se necessário) | `context7` (MCP) | Se for preciso consultar a documentação de bibliotecas |
| Fase 3: Criação do Plano (exceção) | `eng.advisor.agent` (agente) | Só por exceção: questão nova em aberto, com o Advisor habilitado no `eng.start` (cabeçalho do `architecture.md`) |
| Fase 3: Criação do Plano (exceção) | `/eng-global-task-comment` | Só por exceção: comentário de auditoria da questão nova consultada ao Advisor, só com o Sim da pergunta (regra de ouro; freelance: o skill registra no `task-log.md`); sem o Sim, o texto fica no `task-comment-*.md` e no `architecture.md` |

---

## Fluxo de Execução

### Fase 0: Análise de Contexto (CDD)

> 🎯 **Objetivo**: Adaptar a granularidade e rigor do plano com base no contexto.
> ⚙️ **Configurável**: Esta fase é opcional e controlada pela variável `ENABLE_CDD` no ENV.md

**Verificação de Ativação:**

Antes de herdar o contexto, verifique se o CDD está habilitado:

```bash
grep "^ENABLE_CDD=" $IDE/ENV.md
```

- Se `ENABLE_CDD=false` ou não definida → **Pular esta fase** e usar comportamento padrão (Fase 1)
- Se `ENABLE_CDD=true` → Herdar contexto normalmente

Antes de criar o plano, herde o contexto da sessão (se CDD estiver habilitado):

#### 0.1 Herdar Contexto da Sessão

Leia o `CONTEXT_PROFILE` do arquivo `context.md` (gerado pelo `/jarvis-context-detect`):

```bash
# Localização: $SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/context.md
```

```
CONTEXT_PROFILE:
  tipo: [hotfix|bugfix|feature|refactor]
  urgencia: [normal|alta|baixa]
  rigor: [mínimo|padrão|alto]
  tamanho: [a definir|pequeno|médio|grande]
  comunicacao: [didático|equilibrado|direto]
  autonomia: [baixa|média|alta]
```

> Se `context.md` não existir, verifique o `architecture.md` ou execute `/jarvis-context-detect {TASK_MANAGER_KEY}`

#### 0.2 Calibração do Plano por Tipo

| Tipo | Ajuste no Plano |
|------|-----------------|
| `hotfix` | 1-2 fases máximo, foco cirúrgico, skip de testes extensivos |
| `bugfix` | 2-3 fases, incluir fase de teste que reproduz o bug |
| `feature` | Fases completas (~1h cada), todas as validações |
| `refactor` | Fase 0 obrigatória de testes antes de qualquer mudança |

**Por `tamanho`** (`context.md`; a regra é a de `$IDE/skills/jarvis-context-detect/SKILL.md`, "Tamanho da Tarefa"). Ele define o número de fases e prevalece sobre a tabela acima:

- **`grande`, ausente ou `a definir`:** as fases de que a tarefa precisar.
- **`médio`:** uma fase só, com a tarefa `1.T`. Em `refactor`, as primeiras tarefas dela são os testes que vêm antes da mudança. Se não couber em cerca de 1 hora, avise e pergunte com `AskUserQuestion` se o tamanho passa a `grande`; com o Sim, grave `grande (confirmado)` e o motivo no `context.md`.
- **`pequeno`:** chamar este comando transforma a tarefa em média. Avise em uma linha, crie o `plan.md` com uma fase a partir dos passos do `architecture.md` (cada passo vira uma tarefa, com os critérios, a prova e o status que tinha; o que a tarefa ganhou depois entra como tarefa nova, `[Não Iniciada ⏳]` mesmo com o código já escrito; a fase com algum passo pronto começa `[Em Progresso ⏰]`. Aqui o checklist de status iniciais ⏳ não vale) e grave `tamanho: médio (confirmado)` no `context.md`, com o motivo. As linhas de "Ideias adiadas" do `architecture.md` vão para a mesma seção do `plan.md`. O registro da execução (`Respondido durante a execução:`, `Subagentes enviados:` e `Último commit:`), se houver, vai para o cabeçalho dele. O `architecture.md` aprovado não muda: com o `plan.md`, os passos e as ideias dele deixam de valer.

#### 0.3 Granularidade por senioridade da área

Pela senioridade da área registrada no `context.md` (`jarvis-context-detect`):

| Senioridade | Detalhe de cada tarefa |
|-------------|------------------------|
| `junior` | Em "Como fazer", passos menores, cada um com o porquê; define os termos e aponta o arquivo ou exemplo a seguir |
| `pleno` | Os campos do template, sem texto extra; explica só o que não é óbvio |
| `senior` | "Como fazer" enxuto; destaca decisões, trade-offs e riscos, sem fundamentos |

> Muda só o texto dentro de cada tarefa. O número de fases e de tarefas, o limite de ~1h por fase, os testes de cada fase, as aprovações e o cálculo do `MAX_AI_EXECUTION_PERCENTAGE` são os mesmos nos três níveis.

#### 0.4 Autonomia por MAX_AI_EXECUTION_PERCENTAGE

| Valor | Comportamento no Planejamento |
|-------|-------------------------------|
| `>= 80%` | Criar plano completo, validar apenas no final |
| `70-79%` | Apresentar outline, detalhar após aprovação |
| `60-69%` | Apresentar cada fase para aprovação antes de detalhar |

---

### Fase 1: Leitura do Architecture

1. **Ler** o arquivo `architecture.md` da sessão
2. **Extrair** informações essenciais:
   - Objetivo da feature
   - Critérios de aceite (seção 1.4, `CA-NN`)
   - Requisitos funcionais e não-funcionais
   - Decisões arquiteturais
   - Restrições técnicas

**Documento sem `CA-NN`** (anterior aos critérios numerados): mostre o aviso abaixo e siga sem o campo `Critérios:` nas tarefas. Não numere os critérios por conta própria.

```
ℹ️ architecture.md sem critérios numerados (CA-NN): sigo como antes, sem a linha "Critérios".
```

**Lições de outras tarefas:** leia as confirmadas da área da tarefa por "Carregar" de `$IDE/rules-on-demand/engineering/eng.lessons-rules.md`, e só por este comando:

```bash
jarvis eng-global-lessons list --confirmadas --area {área}
```

- **A lição mudou uma tarefa do plano:** cite-a na própria tarefa, em "Como fazer", pelo número (`L-003`) e com o que mudou. A seção 2.6 do `architecture.md` já foi aprovada: não a reescreva.
- **Nenhuma mudou nada:** siga sem citar.
- **`eng-global-lessons` não aparece em `jarvis --help`:** mostre o aviso de uma linha da regra e siga.

### Fase 2: Pesquisa no Codebase

1. **Buscar** arquivos relevantes com as ferramentas de busca, como na Fase 3.1 do `eng.start`:
   - **Glob** para encontrar arquivos relacionados
   - **Grep** para buscar padrões e implementações parecidas
   - **Read** para ler os arquivos que serão modificados

   Com `WORKSPACE_MODE=workspace`, busque só nos repositórios do workspace e siga a regra "Buscas de código em modo workspace" de `eng-rules.md`.
2. **Analisar**:
   - Padrões existentes no projeto
   - Arquivos que serão modificados
   - Dependências técnicas

3. **Levantar os comandos e o padrão de testes** de cada repositório que o plano toca:
   - **Comandos:** parta do bloco "Comandos do projeto" do `context.md` e confira cada comando no arquivo de origem. Sem o bloco (ou com `ENABLE_CDD=false`), ou para o que faltar nele, siga `$IDE/skills/jarvis-context-detect/SKILL.md`, seção 2.6 "Comandos do Projeto", sem rodar o resto do skill. O que não está em nenhum arquivo é perguntado, nunca inventado.
   - **Padrão:** leia de 5 a 10 testes existentes, de camadas diferentes, e anote o tipo de teste de cada camada, a pasta e o estilo. Eles são o piso de estilo, não o teto: o que cobrir vem dos critérios de aceite e da seção 6.5.1 do `architecture.md`, mesmo que os testes atuais sejam fracos.
   - **Projeto sem nenhum teste:** pergunte com `AskUserQuestion` quais tipos e comandos usar, com as ferramentas comuns da linguagem como opções e, por último, **Seguir sem testes automatizados (conferência manual)**. Com essa, grave `Run: nenhum (conferência manual)`; a tabela diz o que conferir à mão.
   - **Ferramenta que não imprime o nome dos testes que passam** (ex.: `pytest` sem `-v`, `jest` com mais de um arquivo): a prova `run` precisa desse nome. Pergunte uma vez, com `AskUserQuestion`, se o plano pode usar a variante que o mostra, com o comando já escrito (ex.: `pytest -v`, `npx jest --verbose`). Com o Sim, ela é o `Run` do cabeçalho, com a origem `informado pelo usuário`; nenhum arquivo do projeto muda. Com o Não, a prova é um comando que roda só aquele teste (o `eng.work` confere na saída que ele rodou). Sem saber como a ferramenta se comporta, siga: o `eng.work` pergunta na primeira execução.
   - **Hotfix** (`tipo: hotfix` no `context.md` ou branch `hotfix/`): só os comandos; não leia os testes de exemplo nem monte a tabela.

   Grave os comandos no cabeçalho do `plan.md` e o padrão na tabela "Camadas e testes". Nada é executado aqui: quem roda é o `eng.work`.

4. **Pesquisar** (se necessário):
   - WebSearch para melhores práticas
   - context7 para documentação de bibliotecas

### Fase 3: Criação do Plano

1. **Dividir** o trabalho em **fases incrementais**:
   - Cada fase deve levar ~1 hora (máximo)
   - Cada fase deve ser testável independentemente
   - Fases devem ser ordenadas por dependências

2. **Detalhar** cada tarefa com:
   - **O que fazer**: Descrição clara
   - **Onde fazer**: Arquivo(s) envolvido(s)
   - **Como fazer**: Abordagem técnica
   - **Prova**: ao menos uma por critério citado, em um dos três formatos da seção "Prova da tarefa" de `eng.plan-rules.md` (`run {nome} | {teste}`, um comando ou `manual:`). O nome do teste é previsto: nada é executado aqui
   - **Critérios**: os `CA-NN` do `architecture.md` que a tarefa atende, ou `nenhum (preparação: {o que prepara})`; na `X.T`, os que os testes dela cobrem, ou `nenhum (confere a fase)` sem teste entre tarefas

3. **Juntar o teste ao código:** o teste que prova a tarefa é escrito nela. Se ele depende da tarefa seguinte, junte as duas, em vez de adiar o teste; se a fase passar de 1 hora, divida a fase.

4. **Incluir tarefa de testes em CADA fase** (obrigatório):
   - Cada fase DEVE ter uma tarefa `X.T Testes da Fase X`
   - Basear nos requisitos definidos em `architecture.md` seção 6.5
   - Ela guarda só os testes que cruzam tarefas (integração, e2e); sem nenhum, a prova dela é o comando de cada `Run` que a fase usa
   - Apontar as linhas da tabela "Camadas e testes" que a fase cobre e o `Run` do cabeçalho que as executa (hotfix: só o `Run`)
   - Listar o que será testado (comportamentos que só aparecem com as tarefas juntas)

5. **Usar** o template em `$IDE/templates/engineering/plan-template.md`. Melhoria ou defeito que a pessoa deixou para depois no `eng.start` (seção 8 ou "Não incluído" do `architecture.md`) já entra em "Ideias adiadas", com a `Qn` em "Surgiu em"

**Questão nova em aberto (exceção).** O ideal é que todas as questões tenham sido levantadas no `eng.start`. Se surgir uma nova e o cabeçalho do `architecture.md` indicar um Advisor, consulte `eng.advisor.agent` com o Prompt 2 de `$IDE/templates/engineering/advisor-template.md` (refaça o Prompt 1 se o subagente não existir mais), acrescente a questão à seção 8 marcada "levantada no `eng.plan`", adote a sugestão do Advisor e monte o comentário de auditoria e publique-o com `/eng-global-task-comment`, que mostra o texto e pergunta (regra de ouro, `eng.integrations-rules.md`; é desvio do plano; freelance: o skill registra no `task-log.md`). Sem o Sim, o texto fica no `task-comment-*.md` e no `architecture.md`. Cite o desvio no PR como lacuna do `eng.start`. Sem Advisor, pergunte ao usuário. O `architecture.md` já está aprovado: a linha `Aprovado em:` segue "Aprovação gravada" de `eng.transitions-rules.md` (Advisor com autonomia `alta`: a forma própria, sem pergunta; nos demais casos, a nova aprovação).

### Fase 4: Validação

0. **Passe crítico**, antes de apresentar: percorra o "Checklist de Conclusão" de `eng.plan-rules.md` item a item contra o `plan.md` (toda fase cabe em cerca de 1 hora; toda fase tem a tarefa `X.T`; toda tarefa tem o que, onde, como e prova; todo `CA-NN` não riscado aparece em ao menos uma prova; todo `run {nome}` tem o `Run {nome}` no cabeçalho; nenhum teste espera uma tarefa seguinte; toda tarefa cita ao menos um `CA-NN` que existe no `architecture.md` ou diz que é preparação ou que confere a fase (não vale para `architecture.md` sem `CA-NN`); todo comando do cabeçalho tem origem, e a origem o contém; a tabela "Camadas e testes" está preenchida, salvo em hotfix; dependências explícitas; status iniciais ⏳) e corrija o plano antes de mostrar. Registre o resultado nos comentários da última fase: `Passe crítico: {n} itens conferidos, {m} corrigidos`. Parecido com o `Reflection` (ver #171), como o passe crítico do `eng.start` (Fase 4.4).
1. **Conferência de forma**, depois do passe crítico e antes de apresentar: rode `jarvis eng-global-validate plan {TASK_MANAGER_KEY}` e corrija o que ele apontar, em até três rodadas, por "Conferência de forma" de `$IDE/rules-on-demand/engineering/eng.start-rules.md` (leia só essa seção). O que só a pessoa sabe vira questão, e o que sobrar é mostrado com o plano. Se `eng-global-validate` não aparece em `jarvis --help`, avise em uma linha e siga com a conferência do item 0
2. **Apresentar** o plano ao humano, com o consolidado de links da sessão (regra 5 de `eng.transitions-rules.md`: `context.md`, `architecture.md` e o `plan.md` novo)
3. **Discutir** ajustes necessários
4. **Atualizar** `architecture.md` se houver mudanças arquiteturais; critério que muda segue "Mudança de critério" de `eng.start-rules.md` (número novo, o antigo riscado). Ele já está aprovado: a mudança passa por "Mudança depois da aprovação" de `eng.transitions-rules.md`, com uma pergunta só
5. **Confirmar** antes de prosseguir, com a pergunta de transição (`eng.transitions-rules.md`): **"O que fazer com o plano?"** (depois da mensagem em markdown com o consolidado de links) → **Aprovar e implementar agora** (chame o `/eng.work {TASK_MANAGER_KEY}`, ou mostre o comando) / **Aprovar e seguir manualmente (como hoje)** (o comando termina e o usuário chama o `/eng.work` quando quiser) / **Ajustar o plano** (o usuário diz o que mudar; atualize o `plan.md`, some 1 em "Ajustes antes da aprovação" no cabeçalho, refaça o passe crítico no que mudou e a conferência de forma e mostre de novo). As duas aprovações valem como a aprovação explícita do plano: grave a linha `Aprovado em:` no cabeçalho do `plan.md` (`eng.transitions-rules.md`, "Aprovação gravada") antes de chamar o `/eng.work` ou de terminar

---

## Saída Esperada

Arquivo criado:

```
$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/plan.md
```

Com:

- Comandos do projeto no cabeçalho e a tabela "Camadas e testes"
- Fases numeradas e detalhadas
- Tarefas específicas, cada uma com a sua prova
- Dependências claras (sequencial/paralelo)
- Status iniciais definidos (⏳)

---

## Próximo Passo

Após a validação do plano com o humano, informar:

> ✅ Plano criado e validado! Pronto para executar o workflow `work` e iniciar a implementação.

---

## Regras Importantes

- ⚠️ **Consulte** as regras completas em `$IDE/rules-on-demand/engineering/eng.plan-rules.md`
- ⏱️ **Fases de ~1 hora** - Não criar fases maiores
- 🔄 **Incremental** - Cada fase deve entregar valor testável
- 🗣️ **Validar** - Sempre confirmar o plano com o humano antes de prosseguir
