# Regras do Workflow Plan (Planejamento de Execução)

## Propósito

O workflow `plan` tem como objetivo **criar um plano de execução detalhado e faseado** que permita implementar a feature de forma incremental e retomável.

---

## ⛔ Gate 0: Pré-requisitos Obrigatórios

Antes de qualquer ação, leia `$IDE/rules-on-demand/engineering/eng.gate0-rules.md` e aplique as Regras 0.1 (chave da tarefa), 0.2 (branch protegida), 0.3 (a branch contém a chave, no padrão da skill `eng-global-branch`) e 0.4 (`architecture.md` com a aprovação gravada). Se qualquer condição falhar, o workflow para imediatamente.

---

## ⚠️ REGRA CRÍTICA: SOMENTE PLANEJAMENTO

> **Este workflow é EXCLUSIVAMENTE para criar o `plan.md`.**
> 
> **NÃO é permitido:**
> - ❌ Escrever código
> - ❌ Criar arquivos de código (.ts, .js, .py, etc.)
> - ❌ Modificar arquivos existentes do projeto
> - ❌ Executar comandos de build/test (o `jarvis eng-global-validate plan` só lê e é permitido)
> - ❌ Fazer commits ou criar branches
> - ❌ Iniciar implementação
>
> **O ÚNICO artefato permitido é o arquivo `plan.md`.** No `architecture.md`, só a linha `Aprovado em:` (Regra 0.4 do Gate 0) e a mudança que a pessoa aprovar. No `context.md`, só o `tamanho` e o motivo dele (Fase 0.2 do workflow).

Se o usuário pedir para começar a implementação, responda:

```
⏸️ O workflow `plan` é apenas para planejamento.

Para implementar o código, use o workflow `work`:
→ eng.work {TASK_MANAGER_KEY}
```

---

## Princípios Fundamentais

### 1. Localização do Arquivo

O arquivo `plan.md` deve ser criado em:

```
$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/plan.md
```

Onde `{TASK_MANAGER_KEY}` é o ID do card, em **lowercase** no nome da pasta (ex: `TASK-123` → `task-123`); a branch não: o nome vem da skill `eng-global-branch`.

### 2. Pré-requisito

Antes de criar o `plan.md`, o arquivo `architecture.md` **DEVE existir** na mesma pasta da sessão. Se não existir, execute o workflow `start` primeiro.

---

## Estrutura do Plano

### Fases

O plano deve ser dividido em **fases incrementais**, onde cada fase:

- Pode ser executada por um desenvolvedor em **1 hora** (máximo)
- Entrega valor testável
- Não quebra o sistema durante a implementação
- Permite retomar o trabalho se a sessão for interrompida

### Tarefas dentro das Fases

Cada fase contém tarefas que:

- São específicas e acionáveis
- Têm uma prova de que estão prontas ("Prova da tarefa", abaixo)
- Indicam dependências (sequencial ou paralelo)
- Incluem detalhes de implementação

---

## Status das Fases e Tarefas

### Indicadores de Status

| Status | Emoji | Uso |
|--------|-------|-----|
| Completada | ✅ | Fase/tarefa finalizada e testada |
| Em Progresso | ⏰ | Fase/tarefa sendo executada agora |
| Não Iniciada | ⏳ | Fase/tarefa ainda não começada |
| Bloqueada | 🚫 | Fase/tarefa com impedimento |

### Regras de Status

1. **Apenas UMA fase** pode estar `Em Progresso ⏰` por vez
2. **Apenas UMA tarefa** pode estar `Em Progresso ⏰` dentro de uma fase
3. Marcar como `Completada ✅` somente com a prova verde (a `manual:`, como no `eng.work`)
4. Usar `Bloqueada 🚫` quando houver dependência externa

---

## Fluxo de Criação do Plano

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  1. LER ARCHITECTURE.MD                                     │
│        ↓                                                    │
│  2. ANALISAR ESCOPO → Entender requisitos e restrições      │
│        ↓                                                    │
│  3. PESQUISAR → Buscar arquivos relevantes no código        │
│        ↓                                                    │
│  4. DIVIDIR EM FASES → Incrementos de ~1 hora               │
│        ↓                                                    │
│  5. DETALHAR TAREFAS → Específicas e acionáveis             │
│        ↓                                                    │
│  6. IDENTIFICAR DEPENDÊNCIAS → Sequencial vs paralelo       │
│        ↓                                                    │
│  7. CRIAR PLAN.MD → Usando o template                       │
│        ↓                                                    │
│  8. VALIDAR COM HUMANO → Confirmar antes de prosseguir      │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Comportamento Esperado

### Fase 1: Análise do Architecture.md

1. **Ler** o arquivo `architecture.md` da sessão
2. **Extrair**:
   - Objetivo da feature
   - Critérios de aceite (`CA-NN`)
   - Requisitos funcionais e não-funcionais
   - Decisões arquiteturais
   - Restrições técnicas
   - Dependências externas

### Fase 2: Pesquisa no Codebase

1. **Identificar** arquivos existentes que serão modificados
2. **Buscar** padrões similares já implementados
3. **Analisar** estrutura atual do projeto
4. **Levantar** os comandos de teste, build, tipos e lint de cada repositório tocado e o tipo de teste de cada camada (Fase 2 do workflow; a busca é a seção 2.6 do skill `jarvis-context-detect`). O que não está em nenhum arquivo do projeto é perguntado
5. **Documentar** descobertas relevantes

### Fase 3: Divisão em Fases

1. **Agrupar** trabalho em incrementos lógicos
2. **Garantir** que cada fase:
   - Seja independentemente testável
   - Não quebre funcionalidades existentes
   - Possa ser commitada separadamente
3. **Ordenar** por dependências técnicas

### Fase 4: Detalhamento de Tarefas

Para cada tarefa, incluir:

- **O que fazer**: Descrição clara da ação
- **Onde fazer**: Arquivo(s) envolvido(s)
- **Como fazer**: Abordagem técnica
- **Prova**: o que mostra que a tarefa está pronta, critério por critério ("Prova da tarefa", abaixo)
- **Critérios**: ao menos um `CA-NN` da seção 1.4 do `architecture.md`, ou `nenhum (preparação: {o que prepara})`; na `X.T`, os que os testes dela cobrem, ou `nenhum (confere a fase)` quando não há teste entre tarefas. `architecture.md` sem `CA-NN`: sem o campo, com o aviso da Fase 1 do workflow

### Prova da tarefa

Fonte única do campo `Prova:` do `plan.md`; os outros arquivos apontam para cá. Toda tarefa tem ao menos uma prova, inclusive a `X.T`.

**Formato.** Uma prova por linha, com o critério que ela prova na frente:

```markdown
**Prova:**
- CA-01: `run unit | cobrança > falha suspende a conta`
- CA-02, CA-03: `npm run build`
- CA-04: manual: abrir a fatura e conferir o total
```

| Formato | Quando usar | Passa quando |
| ------- | ----------- | ------------ |
| `run {nome} \| {teste}` | Há um teste automatizado; `{nome}` é um `Run` do cabeçalho (com mais de um repositório, `{repo}: {nome}`) | O `Run` termina com código 0 e o nome do teste está na saída, sem marca de pulado |
| `{comando}` | Documentação, configuração, build: um comando confere (com mais de um repositório, `{repo}: {comando}`; sem o prefixo, só se o comando é igual a um `Run` ou `Build` de um único repositório) | O comando termina com código 0; se ele roda testes, ao menos um rodou |
| `manual: {o que a pessoa confere}` | Não há teste nem comando que sirva | A pessoa confere |

- **Quem executa é o `jarvis eng-global-proofs`**, no `eng.work`. Linha fora desses formatos, `Run` que não existe no cabeçalho ou comando sem repositório definido fazem o comando parar antes de rodar, com o número da linha.
- **`{teste}` é só o nome do teste**, como a ferramenta o imprime, sem símbolo (`✓`, `ok 12 -`), sem duração e sem cor: essas partes mudam a cada execução. O nome é único no projeto. No plano ele é previsto; o `eng.work` o troca pelo nome copiado da saída. Ele precisa aparecer inteiro numa linha de resultado: dentro do nome de outro teste, numa linha de log como `INFO - nome` ou sozinho na linha, como o título de um grupo, não conta. Se a linha de resultado da ferramenta não é reconhecida, ou ela imprime o teste sem marca de resultado, a prova é só o comando.
- **Todo critério tem prova.** Cada `CA-NN` não riscado da seção 1.4 aparece em ao menos uma prova do plano, e cada critério citado numa tarefa tem ao menos uma prova nela. Critério que passa por várias tarefas: cada uma prova a parte dela, com o mesmo prefixo.
- **Sem prefixo:** tarefa de preparação e `X.T` sem teste entre tarefas (`Critérios: nenhum`), e plano de `architecture.md` sem `CA-NN`.
- **Projeto com `Run: nenhum`:** a prova é `manual:` ou um comando que não é teste (build, `grep`).
- **`manual:` não é atalho.** Se um teste do projeto consegue conferir, a prova é o teste.
- **Teste que depende de uma tarefa seguinte:** junte as duas tarefas, em vez de adiar o teste. Se a fase passar de 1 hora, divida a fase.
- **`X.T`:** existe em toda fase e guarda só os testes que cruzam tarefas. Sem nenhum, a prova dela é o comando de cada `Run` que a fase usa (com `Run: nenhum`, `manual:`).

### Fase 5: Validação

0. **Executar** o Checklist de Conclusão (abaixo) item a item contra o `plan.md` e corrigir o plano antes de apresentar (passe crítico, Fase 4 do workflow)
1. **Apresentar** o plano ao humano
2. **Discutir** ajustes necessários
3. **Atualizar** `architecture.md` se houver mudanças arquiteturais

---

## Template do Plan.md

O arquivo deve seguir o template em `$IDE/templates/engineering/plan-template.md`.

---

## Regras de Atualização

### Durante a Execução (workflow `work`)

1. **Atualizar status** conforme progresso
2. **Adicionar comentários** sobre mudanças de direção
3. **Documentar** aprendizados importantes
4. **Registrar** bloqueios e resoluções

### Seção de Comentários

Cada fase pode ter uma seção `### Comentários:` para:

- Mudanças de direção necessárias
- Aprendizados durante a implementação
- Decisões tomadas em conjunto
- Problemas encontrados e soluções

---

## Regras de Qualidade

### ⛔ NUNCA FAÇA

- ❌ Criar `plan.md` sem ler `architecture.md`
- ❌ Fases que levam mais de 1 hora
- ❌ Tarefas vagas como "implementar feature"
- ❌ Comando de teste, build ou lint sem origem (um arquivo do projeto ou `informado pelo usuário`)
- ❌ Ignorar dependências entre tarefas
- ❌ Pular a validação com o humano
- ❌ Escrever em outro idioma que não pt-BR

### ✅ SEMPRE FAÇA

- ✅ Basear o plano no `architecture.md`
- ✅ Dividir em fases de ~1 hora
- ✅ Detalhar cada tarefa com contexto
- ✅ Indicar dependências (sequencial/paralelo)
- ✅ Usar os emojis de status corretamente
- ✅ Validar o plano com o humano antes de prosseguir (pergunta "O que fazer com o plano?" de `eng.transitions-rules.md`)
- ✅ Escrever tudo em português (pt-BR)

---

## Erros Comuns a Evitar

### ❌ Anti-padrões

1. **Fases muito grandes**
   - ❌ "Implementar todo o backend"
   - ✅ "Criar endpoint de autenticação"

2. **Tarefas vagas**
   - ❌ "Fazer os testes"
   - ✅ "Criar teste unitário para validação de token em `auth.service.spec.ts`"

3. **Sem ordem de execução**
   - ❌ Lista solta de tarefas
   - ✅ Fases numeradas com dependências claras

4. **Sem critério de conclusão**
   - ❌ "Melhorar código"
   - ✅ "Refatorar `UserService` para usar injeção de dependência", com a prova `run unit | UserService > recebe o repositório pelo construtor`

---

## Checklist de Conclusão

Antes de considerar o plano completo:

- [ ] `architecture.md` foi lido e compreendido
- [ ] Pesquisa no codebase foi realizada
- [ ] Plano dividido em fases de ~1 hora
- [ ] Cada fase tem tarefas específicas
- [ ] Tarefas indicam o que, onde e como
- [ ] Toda tarefa cita ao menos um `CA-NN` que existe no `architecture.md` ou diz que é preparação ou, na `X.T`, que confere a fase (não vale para `architecture.md` sem `CA-NN`)
- [ ] Toda tarefa, inclusive a `X.T`, tem `Prova:` em um dos três formatos, e `manual:` só onde não há teste nem comando que sirva
- [ ] Todo `CA-NN` não riscado aparece em ao menos uma prova (não vale para `architecture.md` sem `CA-NN`)
- [ ] Todo `run {nome}` das provas tem o `Run {nome}` no cabeçalho, e o comando dele alcança o arquivo onde o teste vai ficar (pasta e padrão de nome)
- [ ] Nenhum teste espera uma tarefa seguinte (se esperava, as duas viraram uma)
- [ ] Todo comando do cabeçalho (`Run`, `Build`) tem origem, e o arquivo citado o contém; um bloco por repositório tocado
- [ ] Tabela "Camadas e testes" preenchida, sem percentual de cobertura (não vale para hotfix)
- [ ] Dependências estão claras (sequencial/paralelo)
- [ ] Status iniciais definidos (todos ⏳)
- [ ] Conteúdo em português (pt-BR)
- [ ] Passe crítico executado (este checklist conferido item a item) e "Ajustes antes da aprovação" atualizado no cabeçalho a cada "Ajustar o plano"
- [ ] `jarvis eng-global-validate plan` com saída 0, ou o que sobrou mostrado à pessoa ("Conferência de forma" de `eng.start-rules.md`); sem o comando, o aviso mostrado
- [ ] Validado com o humano, e a linha `Aprovado em:` gravada no cabeçalho
- [ ] `plan.md` criado em `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/`

---

## Integração com Outros Workflows

### Entrada (de onde vem)

```
eng.start → architecture.md → eng.plan
```

### Saída (para onde vai)

```
eng.plan → plan.md → eng.work → código
```

### Relacionamento

| Workflow | Relação |
|----------|---------|
| `start` | Cria o `architecture.md` que é entrada do `plan` |
| `plan` | Cria o `plan.md` com fases de execução |
| `work` | Executa o `plan.md` e atualiza status |
| `pr` | Finaliza após todas as fases completadas |
