# `/eng.plan` — plano de execução em fases

Workflow: `workflows/engineering/eng.plan.md` · Regras: `rules-on-demand/engineering/eng.plan-rules.md`

## Em uma frase

Transforma o `architecture.md` em um `plan.md`: fases de cerca de 1 hora, cada uma com tarefas claras e testes, para implementar aos poucos e poder retomar de onde parou.

## O que é

Depois de decidir **o que** fazer no [`eng.start`](./eng.start.md), este comando decide **em que ordem**. O plano fica em `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/plan.md` e é o roteiro que o [`eng.work`](./eng.work.md) segue.

Cada fase:

- leva no máximo cerca de 1 hora
- entrega algo testável sozinho e não quebra o sistema
- tem tarefas específicas, com **o que**, **onde**, **como**, os **critérios** de aceite que cada uma atende e a **prova** de que ela está pronta
- termina com uma tarefa `X.T`, que confirma as provas da fase e guarda só os testes que cruzam tarefas

## Quando usar

- Logo depois de aprovar o `architecture.md`
- Antes de começar a implementar

## Quando **não** usar

- Ainda não existe `architecture.md` → rode [`eng.start`](./eng.start.md) primeiro (o comando pede isso)
- Você quer escrever código → [`eng.work`](./eng.work.md)
- A tarefa é pequena → os passos já estão no `architecture.md` ([tamanhos de tarefa](./README.md#três-tamanhos-de-tarefa)). Rodar este comando mesmo assim a transforma em média

## Como funciona

1. Confirma que o `architecture.md` existe e o lê
2. Pesquisa o codebase (busca de arquivos, busca de texto e leitura): arquivos que serão modificados e padrões parecidos já implementados
3. Levanta os comandos do projeto e o padrão de testes de cada repositório que o plano toca (veja "Comandos e testes no plano")
4. Calibra o plano pelo contexto (veja abaixo)
5. Divide o trabalho em fases incrementais, ordenadas por dependência
6. Detalha as tarefas, com os critérios de aceite (`CA-NN`) que cada uma atende ou `nenhum (preparação: …)`, e marca dependências (sequencial ou paralelo). Se o `architecture.md` não tem critérios numerados, avisa em uma linha e segue sem esse campo. Cada tarefa leva a sua prova (veja "Prova de cada tarefa"), e um teste que dependeria da tarefa seguinte junta as duas
7. **Passe crítico:** confere o plano item a item contra o checklist das regras (toda fase cabe em cerca de 1 hora, toda fase tem a tarefa `X.T`, toda tarefa tem o que, onde, como e prova, e cita um critério ou diz que é preparação, todo critério tem ao menos uma prova, todo comando tem origem) e corrige antes de mostrar. Depois, o [`jarvis eng-global-validate`](../comandos.md#forma-dos-documentos-jarvis-eng-global-validate) confere a forma do plano; o que continuar depois de três correções aparece para você
8. Apresenta o plano, discute ajustes e confirma com você antes de seguir

Todos os status começam como não iniciados (⏳). Ao longo do `eng.work` eles passam a em progresso (⏰), completada (✅) ou bloqueada (🚫), sempre com **uma só fase em progresso por vez**.

### Comandos e testes no plano

Os comandos ficam no cabeçalho do `plan.md`, um bloco por repositório, cada um com o arquivo de onde saiu. O [`eng.work`](./eng.work.md) e o [`eng.pr`](./eng.pr.md) rodam exatamente esses comandos:

```markdown
> **Comandos de `loja-api`** (rodar em `loja-api/`):
> - Run unit: `npm run test:unit` (`package.json`)
> - Run e2e: `npm run test:e2e` (`package.json`)
> - Build: `npm run build`; `npm run typecheck`; `npm run lint` (`package.json`)
```

Os comandos vêm do `context.md` ou dos arquivos do projeto (`package.json`, `Makefile`, `composer.json`, CI e outros). O que não está em nenhum arquivo é perguntado e fica marcado como `informado pelo usuário`.

Depois do resumo vem a tabela do que cada camada precisa provar, sem percentual de cobertura:

```markdown
| Camada | Tipo de teste | O que precisa cobrir | Onde fica | Comando |
| ------ | ------------- | -------------------- | --------- | ------- |
| Regra de desconto | unitário | desconto de 10% e cupom vencido (CA-01, CA-02) | `test/unit/` | unit |
| Rota do carrinho | e2e | resposta 422 com cupom inválido (CA-03) | `test/e2e/` | e2e |
```

O tipo, a pasta e o estilo vêm de 5 a 10 testes que já existem; o que cobrir vem dos critérios de aceite. Em `hotfix`, o plano leva só os comandos, sem a tabela.

### Prova de cada tarefa

O campo `Prova:` diz o que mostra que a tarefa está pronta, critério por critério:

```markdown
**Prova:**
- CA-01: `run unit | desconto > aplica 10% no total`
- CA-03: `run e2e | cupom inválido responde 422`
- CA-04: manual: abrir o carrinho e conferir o selo de desconto
```

| Formato | O que prova |
|---|---|
| `run {nome} \| {teste}` | O comando `Run {nome}` do cabeçalho termina sem erro e o nome do teste aparece inteiro numa linha de resultado da saída. Dentro do nome de outro teste, numa linha de log como `INFO - nome` ou como título de um grupo, não conta; os detalhes estão no guia do [`jarvis eng-global-proofs`](../comandos.md#provas-do-plano-jarvis-eng-global-proofs) |
| `{comando}` | O comando termina sem erro (bom para documentação, configuração e build) |
| `manual: {o que conferir}` | Uma pessoa confere; só quando não há teste nem comando que sirva |

No plano, o nome do teste é previsto. O [`eng.work`](./eng.work.md) escreve o teste junto do código, troca o nome pelo real e só completa a tarefa com a prova verde, conferida pelo [`jarvis eng-global-proofs`](../comandos.md#provas-do-plano-jarvis-eng-global-proofs).

Com mais de um repositório no plano, o nome do repositório vai na frente: `run api: unit | cria a conta` ou `api: npm run build`.

### Calibração do plano

| Tipo de trabalho | Ajuste |
|---|---|
| `hotfix` | 1 a 2 fases, foco cirúrgico |
| `bugfix` | 2 a 3 fases, com uma fase de teste que reproduz o bug |
| `feature` | Fases completas, todas as validações |
| `refactor` | Fase 0 obrigatória de testes antes de qualquer mudança |

Pelo tamanho da tarefa, que prevalece sobre a tabela: com `médio`, uma fase só, e, se ela não couber em cerca de 1 hora, o comando propõe `grande`; com `pequeno`, o plano nasce dos passos do `architecture.md`, com o status de cada um, e a tarefa passa a `médio`.

Pela senioridade da área da tarefa (`SENIORITY` e as chaves por área do `ENV.md`): com `junior`, cada tarefa tem passos menores, cada um com o porquê; com `pleno`, os campos do template, explicando só o que não é óbvio; com `senior`, um "Como fazer" enxuto, com decisões, trade-offs e riscos. Muda só o texto de cada tarefa: o número de fases, o limite de ~1h por fase, os testes, as aprovações e o `MAX_AI_EXECUTION_PERCENTAGE` são os mesmos.
Por `MAX_AI_EXECUTION_PERCENTAGE`: de 80% para cima, plano completo validado no final; de 70 a 79%, primeiro um resumo e o detalhe depois da aprovação; de 60 a 69%, cada fase é aprovada antes de ser detalhada.

## Perguntas que ele faz

- **No início, só se o `architecture.md` não tem a aprovação gravada:** "O architecture.md não tem aprovação gravada. Aprovar?" → **Aprovar e continuar** ou **Parar aqui para revisar**.
- **Comando que não está em nenhum arquivo:** qual é o comando, com o comum da linguagem já sugerido (por exemplo, `go test ./...`).
- **Projeto sem nenhum teste:** quais tipos de teste e comandos usar, ou **Seguir sem testes automatizados (conferência manual)**.
- **Ferramenta de teste que não mostra o nome dos testes que passam** (como `pytest` sem `-v`): se o plano pode usar a variante que mostra. Ela entra só no plano; o projeto não muda.
- **No fim:** "O que fazer com o plano?" → **Aprovar e implementar agora**, **Aprovar e seguir manualmente (como hoje)** ou **Ajustar o plano**. As duas aprovações já valem como a sua aprovação do plano e ficam gravadas na linha `Aprovado em:` do cabeçalho, que o `/eng.work` exige ([como funciona](./eng.start.md#a-aprovação-fica-gravada)).

## Regras que importam

- **Só planejamento:** não escreve código, não altera arquivos do projeto, não roda build nem testes
- Fases maiores que 1 hora e tarefas vagas ("implementar a feature") não valem, e o passe crítico as pega antes de você ver o plano
- **Lições de outras tarefas:** ele lê as confirmadas da área com o [`jarvis eng-global-lessons`](../comandos.md#lições-entre-tarefas-jarvis-lessons). A que muda uma tarefa do plano é citada nela, pelo número (`L-001`)
- **Ajustes contados:** cada "Ajustar o plano" soma 1 em "Ajustes antes da aprovação" no cabeçalho do `plan.md`, e o número vai para o PR
- O plano só está pronto quando você o **valida**
- Tudo em português (pt-BR)
- **Questão nova em aberto é exceção:** o ideal é que tudo tenha sido levantado no `eng.start`; se surgir uma e o Advisor tiver sido habilitado lá, ele é consultado, a questão entra no `architecture.md` e o comentário de auditoria vai para o card só depois de você dizer Sim na pergunta (regra de ouro); sem o Sim, o texto fica no `task-comment-*.md` e no `architecture.md`
- Não comenta início nem fim no card, e qualquer comentário só sai depois da pergunta (regra de ouro); sem o Sim, o texto fica no `task-comment-*.md`
- **Links clicáveis:** as citações do `plan.md` (arquivos, linhas, requisitos, card, PR) viram links relativos ao arquivo (`rules-on-demand/doc-links-rules.md`)

## Próximo passo típico

[`eng.work`](./eng.work.md)
