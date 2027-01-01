# {NOME_DA_FEATURE}

> 📋 **Plano de Execução** | Card: [{TASK_MANAGER_KEY}]({URL do card})
>
> Se você está trabalhando nesta feature, **atualize este arquivo** conforme progride.
>
> Links (inclusive nos comentários de fase): `rules-on-demand/doc-links-rules.md`; os arquivos de "Onde fazer" que já existem viram link (`{RAIZ}{repo}/{arquivo}#L{n}`), e os novos ficam em texto. `{RAIZ}` é a sequência de `../` até a pasta do workspace, contada para este arquivo (regra 1). Apague esta nota ao preencher.
>
> **Critérios:** cada tarefa cita os `CA-NN` da seção 1.4 do `architecture.md` que ela atende, ou diz que é preparação. `architecture.md` sem `CA-NN`: tire o campo de todas as tarefas.
>
> **Prova:** uma linha por prova, com o critério na frente: `run {nome} | {nome do teste}`, um comando sozinho (vale o código de saída) ou `manual: {o que a pessoa confere}`. Regra completa: `rules-on-demand/engineering/eng.plan-rules.md`, "Prova da tarefa". Apague esta nota ao preencher.
>
> **Comandos de `{repo}`** (rodar em `{pasta}`):
> - Run {nome}: `{comando}` (`{arquivo de origem}`)
> - Run {outro nome}: `{comando}` (`{arquivo de origem}`)
> - Build: `{build}`; `{tipos}`; `{lint}` (`{arquivo de origem}`)
>
> _(Um bloco por repositório que o plano toca. Origem: o arquivo do projeto que tem o comando, ou `informado pelo usuário`. No `Build`, só os que existem; nenhum = `Build: nenhum`. Projeto sem testes: `Run: nenhum (conferência manual)`. Apague esta nota ao preencher.)_
>
> **Execução:** {fase a fase | tarefa a tarefa | todas de uma vez | todas de uma vez, em lotes} · **Commits:** {um por fase | um por tarefa | um só ao final} · **Depois do work:** {rodar /eng.pre-pr | rodar /eng.pr | fluxo normal} _(preenchido pelo `eng.work`, Fase 1.3)_
>
> **Respondido durante a execução:** nenhum
>
> **Subagentes enviados:** nenhum
>
> **Último commit:** —
>
> Retomou a tarefa, ou a conversa foi resumida? Releia este arquivo e confira com o git antes de seguir: `rules-on-demand/engineering/eng.reconcile-rules.md`.
>
> _(Os três campos acima são do `eng.work`: `rules-on-demand/engineering/eng.work-rules.md`, "Registro da execução". Nascem assim. Apague esta nota ao preencher.)_
>
> **Ajustes antes da aprovação:** {0} _(o `eng.plan` soma 1 a cada "Ajustar o plano"; o `eng.pre-pr` copia o número para o PR Brief)_
>
> **Aprovado em:** — (aguardando aprovação)
>
> _(A linha acima fica como está até a pessoa aprovar: `rules-on-demand/engineering/eng.transitions-rules.md`, "Aprovação gravada". Apague esta nota ao preencher.)_

---

## Resumo

{Breve descrição do objetivo da feature em 2-3 frases}

---

## Camadas e testes

> O que cada camada tocada precisa provar, a partir dos critérios de aceite e da seção 6.5.1 do `architecture.md`. "Comando" é o nome de um `Run` do cabeçalho (com mais de um repositório, `{repo}: {nome}`) ou `manual`. Hotfix: apague esta seção. Apague esta nota ao preencher.

| Camada | Tipo de teste | O que precisa cobrir | Onde fica | Comando |
| ------ | ------------- | -------------------- | --------- | ------- |
| {ex.: regra de negócio} | {ex.: unitário} | {comportamentos e erros, com os `CA-NN`} | `{pasta ou padrão de nome}` | {nome do Run} |
| {ex.: rota} | {ex.: integração} | {comportamentos e erros, com os `CA-NN`} | `{pasta ou padrão de nome}` | {nome do Run} |

---

## Pré-requisitos

- [ ] `architecture.md` revisado
- [ ] Ambiente de desenvolvimento configurado
- [ ] Dependências instaladas
- [ ] Branch base atualizada

---

## FASE 1: {Nome da Fase} [Não Iniciada ⏳]

> ⏱️ **Tempo estimado**: ~{X} minutos
> 
> 📝 **Objetivo**: {Objetivo específico desta fase}

### 1.1 {Nome da Tarefa} [Não Iniciada ⏳]

**Critérios:** {CA-01, CA-03} | nenhum (preparação: {o que prepara})

**O que fazer:**
{Descrição clara da ação a ser realizada}

**Onde fazer:**
- [`{símbolo}` (`{arquivo}:{n}`)]({RAIZ}{repo}/{caminho/do/arquivo.ts}#L{n}) (arquivo novo: `{caminho/do/arquivo.ts}`, em texto)

**Como fazer:**
1. {Passo 1}
2. {Passo 2}
3. {Passo 3}

**Prova:**
- {CA-01}: `run {nome} | {nome do teste}`
- {CA-03}: `{comando}` _(ou `manual: {o que a pessoa confere}`)_

### 1.2 {Nome da Tarefa} [Não Iniciada ⏳]

**Critérios:** {CA-01, CA-03} | nenhum (preparação: {o que prepara})

**O que fazer:**
{Descrição clara da ação a ser realizada}

**Onde fazer:**
- `{caminho/do/arquivo.ts}`

**Como fazer:**
1. {Passo 1}
2. {Passo 2}

**Prova:**
- {CA-01}: `run {nome} | {nome do teste}`
- {CA-03}: `{comando}` _(ou `manual: {o que a pessoa confere}`)_

### 1.T Testes da Fase 1 [Não Iniciada ⏳]

**Critérios:** {os CA-NN que os testes desta tarefa cobrem} | nenhum (confere a fase)

> 🧪 **Obrigatório**: Toda fase termina com as provas das tarefas dela verdes. O teste de cada tarefa é escrito na própria tarefa; aqui ficam só os testes que cruzam tarefas.

**O que testar:**
- {Comportamento que só aparece com 1.1 e as outras tarefas da fase juntas} | nenhum teste entre tarefas

**Tipos de teste:**
- [ ] Integração: {endpoints/serviços a testar} (se aplicável)
- [ ] E2E: {fluxo a testar} (se aplicável)

**Onde criar:**
- `{caminho/dos/testes}`

**O que cobrir:** {linhas da tabela "Camadas e testes" que cruzam as tarefas desta fase; hotfix: o teste que reproduz o bug, se não ficou numa tarefa}

**Prova:**
- {CA-NN}: `run {nome} | {nome do teste}`
- `{comando do Run {nome} do cabeçalho}` _(Sem teste entre tarefas, só esta linha, uma por `Run` que a fase usa. Com `Run: nenhum`, troque as duas por `manual:` com o roteiro de conferência manual e o resultado esperado. Apague esta nota ao preencher.)_

### Comentários da Fase 1:

{Espaço para anotar mudanças, aprendizados e decisões durante a execução}

---

## FASE 2: {Nome da Fase} [Não Iniciada ⏳]

> ⏱️ **Tempo estimado**: ~{X} minutos
>
> 📝 **Objetivo**: {Objetivo específico desta fase}
>
> ⚠️ **Dependência**: Requer FASE 1 completada

### 2.1 {Nome da Tarefa} [Não Iniciada ⏳]

**Critérios:** {CA-01, CA-03} | nenhum (preparação: {o que prepara})

**O que fazer:**
{Descrição clara da ação a ser realizada}

**Onde fazer:**
- `{caminho/do/arquivo.ts}`

**Como fazer:**
1. {Passo 1}
2. {Passo 2}

**Prova:**
- {CA-01}: `run {nome} | {nome do teste}`
- {CA-03}: `{comando}` _(ou `manual: {o que a pessoa confere}`)_

### 2.2 {Nome da Tarefa} [Não Iniciada ⏳]

**Critérios:** {CA-01, CA-03} | nenhum (preparação: {o que prepara})

**O que fazer:**
{Descrição clara da ação a ser realizada}

**Onde fazer:**
- `{caminho/do/arquivo.ts}`

**Como fazer:**
1. {Passo 1}
2. {Passo 2}

**Prova:**
- {CA-01}: `run {nome} | {nome do teste}`
- {CA-03}: `{comando}` _(ou `manual: {o que a pessoa confere}`)_

### 2.T Testes da Fase 2 [Não Iniciada ⏳]

**Critérios:** {os CA-NN que os testes desta tarefa cobrem} | nenhum (confere a fase)

> 🧪 **Obrigatório**: Toda fase termina com as provas das tarefas dela verdes. O teste de cada tarefa é escrito na própria tarefa; aqui ficam só os testes que cruzam tarefas.

**O que testar:**
- {Comportamento que só aparece com 2.1 e as outras tarefas da fase juntas} | nenhum teste entre tarefas

**Tipos de teste:**
- [ ] Integração: {endpoints/serviços a testar} (se aplicável)
- [ ] E2E: {fluxo a testar} (se aplicável)

**Onde criar:**
- `{caminho/dos/testes}`

**O que cobrir:** {linhas da tabela "Camadas e testes" que cruzam as tarefas desta fase; hotfix: o teste que reproduz o bug, se não ficou numa tarefa}

**Prova:**
- {CA-NN}: `run {nome} | {nome do teste}`
- `{comando do Run {nome} do cabeçalho}` _(Sem teste entre tarefas, só esta linha, uma por `Run` que a fase usa. Com `Run: nenhum`, troque as duas por `manual:` com o roteiro de conferência manual e o resultado esperado. Apague esta nota ao preencher.)_

### Comentários da Fase 2:

{Espaço para anotar mudanças, aprendizados e decisões durante a execução}

---

## FASE 3: {Nome da Fase} [Não Iniciada ⏳]

> ⏱️ **Tempo estimado**: ~{X} minutos
>
> 📝 **Objetivo**: {Objetivo específico desta fase}
>
> ⚠️ **Dependência**: Requer FASE 2 completada

### 3.1 {Nome da Tarefa} [Não Iniciada ⏳]

**Critérios:** {CA-01, CA-03} | nenhum (preparação: {o que prepara})

**O que fazer:**
{Descrição clara da ação a ser realizada}

**Onde fazer:**
- `{caminho/do/arquivo.ts}`

**Como fazer:**
1. {Passo 1}
2. {Passo 2}

**Prova:**
- {CA-01}: `run {nome} | {nome do teste}`
- {CA-03}: `{comando}` _(ou `manual: {o que a pessoa confere}`)_

### 3.T Testes da Fase 3 [Não Iniciada ⏳]

**Critérios:** {os CA-NN que os testes desta tarefa cobrem} | nenhum (confere a fase)

> 🧪 **Obrigatório**: Toda fase termina com as provas das tarefas dela verdes. O teste de cada tarefa é escrito na própria tarefa; aqui ficam só os testes que cruzam tarefas.

**O que testar:**
- {Comportamento que só aparece com 3.1 e as outras tarefas da fase juntas} | nenhum teste entre tarefas

**Tipos de teste:**
- [ ] Integração: {endpoints/serviços a testar} (se aplicável)
- [ ] E2E: {fluxo a testar} (se aplicável)

**Onde criar:**
- `{caminho/dos/testes}`

**O que cobrir:** {linhas da tabela "Camadas e testes" que cruzam as tarefas desta fase; hotfix: o teste que reproduz o bug, se não ficou numa tarefa}

**Prova:**
- {CA-NN}: `run {nome} | {nome do teste}`
- `{comando do Run {nome} do cabeçalho}` _(Sem teste entre tarefas, só esta linha, uma por `Run` que a fase usa. Com `Run: nenhum`, troque as duas por `manual:` com o roteiro de conferência manual e o resultado esperado. Apague esta nota ao preencher.)_

### Comentários da Fase 3:

{Espaço para anotar mudanças, aprendizados e decisões durante a execução}

---

## Dependências entre Tarefas

```
FASE 1
  ├── 1.1 ──┐
  └── 1.2 ──┴──→ FASE 2
                   ├── 2.1 (sequencial) → 2.2
                   └──────────────────────→ FASE 3
                                              └── 3.1
```

**Legenda:**
- `→` = Dependência sequencial (uma após a outra)
- Tarefas no mesmo nível podem ser paralelas

---

## Notas Importantes

### Riscos Identificados

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| {Risco 1} | {Alta/Média/Baixa} | {Alto/Médio/Baixo} | {Ação preventiva} |

### Pontos de Atenção

- {Ponto 1}
- {Ponto 2}

### Decisões Pendentes

> Sem decisões pendentes, escreva "Nenhuma" e o motivo em uma frase. Enquanto aberta, a coluna "Assumido ou decidido" lista a opção assumida (✅) e as alternativas (🔄); decidida ou delegada, a escolhida (✅) e as demais (❌); adiada, a suposição (⏸️) e as alternativas (🔄). Decisão que veio do `architecture.md` usa o mesmo ID da seção 8; decisão nova entra primeiro na seção 8 e volta aqui com o ID dela.

| ID | Status | Questão | Quem responde | Assumido ou decidido |
| -- | ------ | ------- | ------------- | -------------------- |
| Q1 | {✅ Decidida \| 🤝 Delegada \| ⏸️ Adiada \| 🔄 Aberta} | {decisão que precisa ser tomada} | {nome} | ✅ {assumida} · 🔄 {alternativa 1} · 🔄 {alternativa 2} |

---

## Ideias adiadas

> O que apareceu na execução e não está no plano, e o que a pessoa deixou para depois no `eng.start`. Uma linha por ideia, no lugar de "Nenhuma.":
> `| Ideia | Tipo | Surgiu em | Por que ficou fora |`
> Tipo é `melhoria` ou `defeito`; "Surgiu em" é o número da tarefa ou a `Qn`. Regra: `rules-on-demand/engineering/eng.work-rules.md`, "Fora do plano". Apague esta nota ao preencher.

Nenhuma.

---

## Histórico de Atualizações

| Data | Fase | Status | Observação |
|------|------|--------|------------|
| {DD/MM/AAAA} | - | Criado | Plano inicial criado |

---

## Checklist Final

- [ ] Todas as fases completadas ✅
- [ ] Todas as provas verdes, e as manuais conferidas
- [ ] Código revisado
- [ ] Documentação atualizada
- [ ] Pronto para PR
