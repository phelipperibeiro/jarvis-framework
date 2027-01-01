# Engenharia no Jarvis (guias por comando)

Uma página por comando `eng.*`, no mesmo formato dos guias de [produto](../produto/README.md): em uma frase, o que é, quando usar, quando não usar, como funciona, regras que importam e o próximo passo típico.

Cada guia é escrito a partir do workflow do comando em `workflows/engineering/`. Para a lista completa em uma tabela só, com o arquivo-fonte de cada um, veja [comandos.md](../comandos.md).

## O ciclo principal

```
eng.start  →  eng.plan  →  eng.work  →  eng.pre-pr  →  eng.pr  →  eng.spec-consolidate
(arquitetura)  (fases)     (código)      (lacunas)       (MR)      (Central docs)
```

Cada etapa só avança com a sua aprovação. O `eng.start` e o `eng.plan` só planejam, o `eng.work` implementa fase por fase, o `eng.pr` entrega e o `eng.spec-consolidate` registra no Central docs o que foi implementado.

### Três tamanhos de tarefa

O ciclo acima é o da tarefa grande. Depois de investigar o código, o `eng.start` sugere um tamanho, com o motivo, e você confirma ao aprovar o `architecture.md`.

| Tamanho | Quando | Documentos | Caminho |
|---|---|---|---|
| `pequeno` | Até 3 arquivos e 5 passos, nada difícil de desfazer | `architecture.md` curto: contexto, escopo, critérios, cobertura do card e passos | `eng.start` → `eng.work` |
| `médio` | Cabe em uma fase de cerca de 1 hora | `architecture.md` sem as seções de apoio e `plan.md` com uma fase | `eng.start` → `eng.plan` → `eng.work` |
| `grande` | O resto | Todos | `eng.start` → `eng.plan` → `eng.work`, fase por fase |

- **Para mudar a sugestão,** escolha "Mudar o tamanho" na pergunta de aprovação, ou rode `/jarvis-context-detect {KEY} --override tamanho=médio`. A sua escolha fica gravada no `context.md` e não é trocada por uma nova detecção.
- **O que conta nos 3 arquivos:** os que a tarefa cria, muda ou apaga. Teste, documentação e arquivo gerado não contam; em tarefa só de documentação, contam os de documentação.
- **Autenticação ou permissão, dinheiro, dado pessoal e migração de banco** pedem pelo menos `médio`, mesmo que você escolha `pequeno`. Se o tema foi detectado por engano, diga, e ele deixa de contar.
- **A tarefa cresceu?** O `eng.work` para antes do commit e sugere o `/eng.plan`, que transforma a pequena em média sem perder o que já foi feito.
- **Não muda com o tamanho:** uma prova para cada critério, a sua aprovação antes do código e a pergunta antes de publicar.
- **Sem `tamanho` no `context.md`** (sessão antiga ou `ENABLE_CDD=false`), a tarefa segue como `grande`.

**Arquivos da sessão sempre à vista.** A cada etapa, o comando mostra um bloco "📄 Arquivos da sessão" com links clicáveis de **tudo** que já existe na sessão (`context.md`, `architecture.md`, `plan.md`, `proofs.md`, `teste-manual.md` (do teste no navegador do fim do `eng.work`, quando houver), `verification.md` (da verificação independente dos testes, no fim do `eng.work`), `gate-checklist.md` (mais um `gate-checklist-rodada-{N}.md` para cada rodada anterior do `eng.pre-pr`, quando houver), `pull-request.md`, `daily.md` e, no fim, os arquivos de `consolidation/`), com uma nota curta de estado em cada um (novo, atualizado, o que mudou) e a lista inteira reimpressa a cada etapa. Antes de cada pergunta de transição (inclusive as do início de um comando), o bloco aparece primeiro, para você abrir e ler com calma.

## Ciclo de desenvolvimento

| Comando | Em uma frase |
|---|---|
| [`eng.start`](./eng.start.md) | Investiga a tarefa e escreve o `architecture.md` |
| [`eng.plan`](./eng.plan.md) | Transforma a arquitetura em fases de cerca de 1 hora |
| [`eng.work`](./eng.work.md) | Implementa o plano, fase por fase |
| [`eng.pre-pr`](./eng.pre-pr.md) | Valida a branch e dá um semáforo antes do PR |
| [`eng.pr`](./eng.pr.md) | Faz o push e abre o merge request, depois da pergunta (regra de ouro); na revisão do texto, `[Só gerar os arquivos]` não envia nada |
| [`eng.spec-consolidate`](./eng.spec-consolidate.md) | Registra no Central docs o que a entrega implementou |
| [`eng.daily-report`](./eng.daily-report.md) | Junta os `daily.md` em um relatório por dia, com alertas das sessões sem registro |
| [`eng.debug`](./eng.debug.md) | Investiga um bug ou varre um escopo atrás de problemas, só lendo |

## Arquitetura e specs técnicas

| Comando | Em uma frase |
|---|---|
| [`eng.light-arch`](./eng.light-arch.md) | Desenho arquitetural leve, salvo no card |
| [`eng.create-ard`](./eng.create-ard.md) | ARD: arquitetura proposta, riscos e testes, a partir de PRD ou do código existente |
| [`eng.create-rfc`](./eng.create-rfc.md) | RFC: decisão técnica discutida em aberto |
| [`eng.build-tech-spec`](./eng.build-tech-spec.md) | Delivery Spec (épico ou história) ou Reference Spec (spec normativa) |

## Frontend

Os comandos de frontend e de backend são **neutros de stack**: carregam a skill base mais as especializações que o projeto registrou no `ENV.md`. Veja [como adaptar o Jarvis à sua stack](../especializacoes-de-stack.md).

| Comando | Em uma frase |
|---|---|
| [`eng.frontend-component`](./eng.frontend-component.md) | Cria ou refatora um componente |
| [`eng.frontend-review`](./eng.frontend-review.md) | Revisa um PR de frontend |
| [`eng.frontend-perf-audit`](./eng.frontend-perf-audit.md) | Audita performance (Core Web Vitals, bundle) |

## Fluxos especializados

| Comando | Em uma frase |
|---|---|
| [`eng.rpa.robot`](./eng.rpa.robot.md) | Cria ou mantém um robô de automação |

## Não sabe por onde começar?

- Vai desenvolver uma feature nova → [`eng.start`](./eng.start.md)
- Tem um bug para investigar → [`eng.debug`](./eng.debug.md)
- Quer revisar um PR → [`eng.pre-pr`](./eng.pre-pr.md) (de outra pessoa: faça checkout da branch do PR e use a chave do card dela) ou [`eng.frontend-review`](./eng.frontend-review.md) se for interface
- Quer atualizar a documentação do repositório → o [`eng.work`](./eng.work.md) oferece no fim, se a entrega ainda não mexeu na documentação, ou use o skill `/eng-global-docs-write` direto
- Quer quebrar uma história em subtarefas (em resumo ou passo a passo) → [`eng.build-tech-spec`](./eng.build-tech-spec.md) (Delivery Spec)
- Quer a estratégia de testes de um card antes do código → chame o agente `@eng.qa.test-planner` com o id do card ou o caminho da spec (Modo A); no ciclo, o [`eng.start`](./eng.start.md) já traz a estratégia de testes no `architecture.md`
- Precisa de uma decisão de arquitetura → [`eng.light-arch`](./eng.light-arch.md), [`eng.create-ard`](./eng.create-ard.md) ou [`eng.create-rfc`](./eng.create-rfc.md)
