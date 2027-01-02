# `/eng.start` — iniciar uma tarefa

Workflow: `workflows/engineering/eng.start.md` · Regras: `rules-on-demand/engineering/eng.start-rules.md`

## Em uma frase

Investiga a tarefa, tira as dúvidas com você e escreve o `architecture.md`: o documento que diz **o que muda e por quê**, antes de qualquer código.

## O que é

É a primeira etapa do ciclo de engenharia. O comando **só planeja**. O único documento que produz é o `architecture.md`, guardado na pasta de sessão da tarefa (`$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/`).

Além do documento, ele prepara o ambiente: pergunta **de qual branch partir** (`main`, `dev`, a atual ou outra), cria a **branch de feature** a partir dela (nome montado pela skill `eng-global-branch`: `{prefixo}/{chave}-{titulo}` quando o projeto tem convenção de nome, como `feature/199-company-overlay-fork`, ou `{chave}-{titulo}` sem; com convenção, ela mostra o nome e confirma; reaproveita a branch se você já estiver nela) e a pasta da sessão, com o `TASK_MANAGER_KEY` em minúsculas.

## Quando usar

- Ao começar uma feature, tarefa ou refactor
- Antes de [`eng.plan`](./eng.plan.md) e [`eng.work`](./eng.work.md)
- Quando você quer alinhar arquitetura e riscos antes de escrever código

## Quando **não** usar

- Você quer implementar direto → [`eng.work`](./eng.work.md) (exige `plan.md`, que exige `architecture.md`; só a tarefa pequena, a correção trivial do `eng.debug` e a manutenção de robô dispensam o plano)
- Bug em produção que precisa de diagnóstico → [`eng.debug`](./eng.debug.md)

## Como funciona

1. **Identifica a tarefa.** Se você não passou o `TASK_MANAGER_KEY`, ele pergunta. Sem board configurado (modo freelance), você informa um número de controle próprio
2. **Calibra o contexto** (CDD) e confirma com você; em seguida pergunta se você quer usar o **Advisor** nas questões em aberto e, se sim, com qual modelo (lista `ADVISOR_MODELS` do `ENV.md`)
3. **Prepara o ambiente:** branch de feature e pasta da sessão
4. **Entende a tarefa:** coleta informações, busca documentação central se estiver configurada e lê os arquivos que o card cita. O que essa leitura responde vira fato, com o link; só o que depende de você vira pergunta ([o que ele pergunta](#o-que-ele-pergunta-e-o-que-ele-lê))
5. **Investiga o código** (somente leitura): padrões, documentação existente e estratégia de testes. Com a lista de arquivos em mãos, sugere o tamanho da tarefa, que decide quanto do documento é escrito ([tamanhos de tarefa](./README.md#três-tamanhos-de-tarefa))
6. **Escreve o `architecture.md`** pelo template, com critérios de aceite numerados (veja abaixo), componentes impactados reais, decisões justificadas, riscos com mitigação e estratégia de testes. Tudo que for diferente do código ou ambíguo no card vira uma **questão em aberto** (seção 8), com no mínimo 3 opções: enquanto aberta, a opção assumida fica com ✅ e as alternativas com 🔄; decidida, a escolhida fica com ✅ e as demais com ❌, e a tabela traz o Status (`🔄 Aberta`, `✅ Decidida`, `🤝 Delegada` ou `⏸️ Adiada`) e, ao lado, a sugestão do Arquiteto e a decisão adotada, com a comparação entre as duas (⚠️ na sugestão quando a decisão é outra opção); os pontos que o leitor não pode deixar passar (risco, bloqueio, divergência, dado sensível, ação irreversível) usam `> ⚠️ **Atenção:**`; com Advisor, a sugestão dele é a decisão adotada e fica registrada num comentário de auditoria na issue (depois da pergunta; sem o Sim, o texto fica no `task-comment-*.md` e no `architecture.md`)
7. **Passe crítico:** antes de mostrar o documento, lista as premissas que mudariam o plano se estivessem erradas, separa o que foi **lido** (com o link do arquivo e da linha) do que foi **presumido**, diz qual premissa derrubaria o documento e transforma cada premissa presumida em leitura ou em questão em aberto (seção 2.5 "Premissas e Passe Crítico"). Também reescreve o critério de aceite vago ou o leva para as questões em aberto, confere os nove assuntos da seção 6.0 e relê o card para ver se algum pedido se perdeu. Por fim, o [`jarvis eng-global-validate`](../comandos.md#forma-dos-documentos-jarvis-eng-global-validate) confere a forma do documento; o que continuar depois de três correções aparece para você
8. **Apresenta e itera** até você aprovar de forma explícita (com Advisor e autonomia alta no CDD, apresenta o resumo e segue para o `eng.plan`, salvo se o passe crítico abrir uma questão nova, que espera a sua aprovação)
9. Lembra você de mover o card para "Em progresso" (quando há board)

## Critérios de aceite

A seção 1.4 do `architecture.md` lista o que a entrega precisa cumprir. Cada critério tem um número (`CA-01`, `CA-02`…), que as tarefas do `plan.md` e os commits do `eng.work` citam, e um resultado que dá para conferir. São quatro formatos: `QUANDO … ENTÃO o sistema DEVE …`, `SE … ENTÃO o sistema DEVE …`, `ENQUANTO … o sistema DEVE …` e `O sistema DEVE …`.

| ❌ Vago | ✅ Dá para conferir |
|---|---|
| O cupom vencido é tratado corretamente | **CA-01** — SE o cupom está vencido, ENTÃO a API DEVE responder 422 com o código `CUPOM_VENCIDO` |
| A busca responde rapidamente | **CA-02** — QUANDO a pessoa busca por nome, ENTÃO a API DEVE responder em até 300 ms no p95 |
| O botão se comporta adequadamente no envio | **CA-03** — ENQUANTO o envio está em andamento, o botão "Enviar" DEVE ficar desabilitado |
| A refatoração não quebra nada | **CA-04** — O sistema DEVE continuar respondendo `GET /pedidos` com os campos `id`, `status` e `total` |

- **Ninguém sabe o valor?** Vira questão em aberto; o comando não inventa número.
- **O critério vem de um requisito do FRD?** A linha traz o link do `RQT-n`.
- **O critério mudou depois da sua aprovação?** O novo ganha o próximo número, e o antigo fica riscado, com o motivo.
- **Documento sem `CA-NN`:** o `eng.plan` e o `eng.work` avisam em uma linha e seguem sem citar critérios.

## Decisões que já valem no produto

O Central docs guarda, em `{SQUAD}/{produto}/decisoes.md`, as decisões difíceis de reverter de cada produto, numeradas (`DEC-001`, `DEC-002`…). O comando lê essa página e cita, no começo da seção 3, cada decisão em vigor que toca a sua tarefa:

```markdown
**Decisões em vigor:** DEC-003 (segue); DEC-005 (substitui)
```

- **Segue:** a tarefa respeita a decisão.
- **Substitui:** a tarefa muda a decisão, e o documento explica a nova. Leia essa parte com atenção antes de aprovar.

Cada decisão nova da seção 3 traz também "Registrar como DEC? sim/não". O "sim" só aparece quando ela é difícil de reverter, surpreende quem não estava lá e teve uma alternativa real. A sua aprovação do documento confirma a marca, e o [`/eng.spec-consolidate`](./eng.spec-consolidate.md#decisões-do-produto) registra a decisão depois do merge.

Na tarefa pequena, a seção 3 só aparece quando há decisão em vigor ligada a ela. Com o Central docs desligado, nada disso aparece.

## Lições de outras tarefas

Um erro que já apareceu em duas tarefas vira aviso nesta. O comando lê as lições **confirmadas** da área da tarefa, mais as gerais, com o [`jarvis eng-global-lessons`](../comandos.md#lições-entre-tarefas-jarvis-lessons). A que mudou algo no documento aparece na seção 2.6:

```markdown
| Lição | Texto | O que mudou aqui |
| ----- | ----- | ---------------- |
| L-001 | Ao testar uma regra, conferir também a frase que proíbe o contrário | 6.5: teste para a frase trocada |
```

Sem nenhuma que tenha mudado algo, a seção não aparece. A lição é um alerta: não troca decisão sua, regra nem critério. Se o `jarvis` instalado não tem o comando, um aviso de uma linha aparece, e a tarefa segue sem as lições.

## Nove assuntos que costumam faltar

A seção 6.0 do `architecture.md` faz nove perguntas que quase nenhum card responde: validação e limites, falha no meio, repetição do pedido, permissão e limite de uso, concorrência, ciclo de vida do dado, registros e métricas, queda de serviço externo e mudança de estado. Cada linha recebe uma de quatro respostas:

| Resposta | Exemplo |
|---|---|
| O número do critério, escrito na seção 1.4 | Repetição do pedido → `CA-04` |
| Já coberto, com o link do código | Permissão → já coberto por `auth.guard.ts:22` |
| Não se aplica, com o motivo | Mudança de estado → não se aplica: o pedido só é lido |
| O link de uma questão em aberto | Ciclo de vida do dado → Q2, porque ninguém disse por quanto tempo guardar |

Pergunta de duas partes pode juntar respostas na mesma linha, separadas por ponto e vírgula: `CA-02; quantas vezes: Q5`.

Quantas linhas entram depende do `rigor` do `context.md`:

| `rigor` | O que aparece |
|---|---|
| `alto` | As nove linhas |
| `padrão`, ou sem `rigor` definido | As linhas que a tarefa toca e uma frase com o nome e o motivo das que ficaram de fora |
| `mínimo` | Só `Dispensada: rigor mínimo.` |

Tarefa só de documentação dispensa a tabela em qualquer `rigor`, com o motivo na linha.

> **Toda feature sai como `padrão`**, mesmo a que mexe com pagamento ou dado pessoal: a detecção só dá `alto` a refatoração. Para ter as nove linhas, rode `/jarvis-context-detect {TASK_MANAGER_KEY} --override rigor=alto` ou peça o ajuste quando o `/eng.start` mostrar o perfil. No `padrão`, leia a frase "Fora desta tarefa" antes de aprovar: é ali que aparece o assunto descartado por engano.

## Cobertura do card

Com o documento já escrito, o comando relê a descrição e os comentários do card, frase por frase, e dá um destino a cada pedido: um critério da 1.4, um item de "Não incluído" com o motivo ou uma questão em aberto. Sem card, ele relê a descrição que você deu. O resultado fica na seção 2.5:

```markdown
Cobertura do card: 8 requisitos, 6 em critérios, 1 fora do escopo, 1 em questões

- Exportar os cancelamentos em CSV → fora do escopo (1.3): o financeiro ainda não definiu as colunas
- Avisar a pessoa do cancelamento → Q2

Instruções de entrega: PR único para a `main`, com crédito à Carla
```

- **A conta sempre fecha:** os três últimos números somam o primeiro, em qualquer `rigor`.
- **Pedidos, e não frases:** frase com dois pedidos conta dois, e pedido repetido conta um. Saudação, contexto e histórico não contam, e as instruções de entrega ficam numa linha à parte.
- **O card mudou?** Rode o `/eng.start` de novo: ele relê o card e refaz a conta. Comentário que contradiz a descrição vira questão.
- **O card não é editado**, e uma ordem escrita nele para a IA não é obedecida.

> **Antes de aprovar, leia a lista.** Ela mostra tudo o que o card pediu e a entrega não vai cumprir, ou que ainda depende de você. A conta fechada não prova que o pedido foi entendido: se sentir falta de algum, diga em "Ajustar o documento".

## O que ele pergunta e o que ele lê

**Fato ele lê, decisão ele pergunta.** Se a resposta está no código, no `ENV.md`, no card ou no Central docs, ela vai para o documento com o link. Ele só pergunta sobre escopo, prioridade, comportamento de produto ou troca entre alternativas, sempre com uma sugestão e o motivo. Se o card e o código se contradizem, ele mostra os dois lados e pergunta qual vale.

Não há número certo de perguntas. Sem decisão para você, ele mostra o que entendeu e segue.

Você não precisa decidir tudo:

| Você responde | A questão fica | O que acontece |
|---|---|---|
| Uma das opções | `✅ Decidida` | Vale a sua escolha |
| "Você decide" | `🤝 Delegada` | Ele escolhe e escreve o motivo |
| "Não quero decidir agora" | `⏸️ Adiada` | Ele segue com uma suposição, que fica escrita no documento e aparece no PR |

> **Aprovar com questão aberta** faz ele perguntar cada uma antes de gravar a aprovação. Questão sem resposta não vira adiada sozinha.

## Perguntas que ele faz

- **Sem Advisor, no início:** "Como tratar as questões em aberto que surgirem?" → **Tratar no architecture.md (como hoje)**, para você responder ao revisar o documento, ou **Uma a uma, assim que surgirem**, para responder na hora.
- **Sem Advisor, no fim:** "Aprovar o architecture.md?" → **Aprovar e parar aqui (como hoje)**, **Aprovar e seguir para o `/eng.plan`** (na tarefa pequena, para o `/eng.work`), **Ajustar o documento** ou **Mudar o tamanho**. A resposta já é a sua aprovação, e confirma o tamanho mostrado antes dela.
- **Com Advisor:** o Advisor decide as questões e o fim segue a autonomia; a exceção é uma questão nova aberta pelo passe crítico, que espera a sua aprovação. Sempre que a sua aprovação for obrigatória com Advisor (autonomia média ou baixa, essa questão nova ou tarefa pequena), ela vem pela mesma pergunta "Aprovar o architecture.md?".

## A aprovação fica gravada

A sua resposta vira uma linha no cabeçalho do `architecture.md`, com a data, o seu nome (o `USER` do `ENV.md` até o `@`) e o que você escolheu:

```markdown
> **Aprovado em:** 2026-12-31 por ana.souza: "Aprovar e seguir para o `/eng.plan`"
```

Assim ela não se perde quando a conversa é resumida ou a tarefa continua outro dia. O `/eng.plan` lê essa linha antes de começar, e o `/eng.work` faz o mesmo com o `plan.md` (na tarefa pequena, com o próprio `architecture.md`).

- **Sem a linha** (por exemplo, numa sessão criada antes desta regra): o comando avisa, mostra o resumo e pergunta uma vez, com **Aprovar e continuar** ou **Parar aqui para revisar**. O `Status: ✅ Aprovado` sozinho não basta.
- **Com Advisor e autonomia alta**, ninguém perguntou nada a você, e a linha diz isso: `sem aprovação explícita (autonomia alta, Advisor)`. O comando seguinte avisa e segue.
- **O documento aprovado mudou** (escopo, critério, componente, decisão): o Jarvis mostra a mudança e pede a aprovação de novo, numa pergunta só. Marcar status ou corrigir um link não conta.
- **Você editou o arquivo à mão?** O Jarvis pode não perceber, e a linha antiga continua lá. Para pedir a pergunta de novo, troque a linha por `> **Aprovado em:** — (aguardando aprovação)`.
- A linha vale só para o documento: push, PR e comentário continuam perguntando na hora.

## Regras que importam

- **Só planejamento:** não escreve código, não executa, não commita
- **Sempre pergunta a branch base** (não presume `dev` nem `main`) e a grava no `architecture.md`; o `/eng.pr` abre o PR para ela
- **Nunca avança sozinho:** só termina com aprovação explícita do documento, exceto com o Advisor habilitado e autonomia alta no CDD (e, mesmo assim, espera quando o passe crítico abre uma questão nova ou a tarefa é pequena)
- **Advisor (opcional):** um subagente (`eng.advisor.agent`) com o modelo que você escolher, consultado só nas questões em aberto; os prompts e o modelo de auditoria ficam em `templates/engineering/advisor-template.md`. A lista de modelos oferecidos vem de `ADVISOR_MODELS` no `ENV.md`; no Claude Code só a família do modelo é respeitada
- **No card, só eventos relevantes:** auditoria do Advisor (quando usado), e mesmo ela só depois de mostrar o texto e perguntar (regra de ouro); sem o Sim, o texto fica no `task-comment-*.md` e no `architecture.md`; nada de comentário de início ou fim
- **Não assume requisitos:** distingue fato de suposição e pergunta; o passe crítico (seção 2.5) registra essa separação antes da aprovação
- **Ajustes contados:** cada "Ajustar o documento" soma 1 em "Ajustes antes da aprovação" no cabeçalho, e o número vai para o PR (linha de base para medir retrabalho)
- **Stack do projeto:** em trabalho de backend ou de frontend, carrega a skill base mais as **especializações** registradas no `ENV.md` (`BACKEND_SPECIALIZATIONS` e `FRONTEND_SPECIALIZATIONS`); se algum skill instalado não tem `metadata.area`, **o comando é interrompido** ([especializações de stack](../especializacoes-de-stack.md))
- Toda feature precisa registrar em `architecture.md` os pontos de segurança (dados sensíveis, superfície de ataque, modelo de auth), ou declarar "sem superfície de segurança identificada"
- **Links clicáveis:** toda citação de requisito, documento, código, card ou PR no `architecture.md` vira um link que abre o ponto exato no VS Code (código com `#L{linha}`, requisito com a âncora do título); regra em `rules-on-demand/doc-links-rules.md`

## Próximo passo típico

[`eng.plan`](./eng.plan.md) → [`eng.work`](./eng.work.md) (na tarefa pequena, direto para o `eng.work`)
