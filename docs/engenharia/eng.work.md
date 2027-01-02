# `/eng.work` — implementar o plano

Workflow: `workflows/engineering/eng.work.md` · Regras: `rules-on-demand/engineering/eng.work-rules.md`

## Em uma frase

Escreve o código e os testes, fase por fase, seguindo o `plan.md`, sempre pedindo sua aprovação antes de começar e depois de terminar cada fase.

## O que é

É a etapa de codificação do ciclo. Ela lê o `plan.md`, pega a fase atual (em progresso ou a primeira não iniciada) e executa uma fase de cada vez, atualizando o plano com o progresso e comentários (decisões, mudanças, aprendizados).

## Quando usar

- Depois de [`eng.start`](./eng.start.md) e [`eng.plan`](./eng.plan.md) aprovados
- Para retomar uma implementação interrompida, mesmo em outra conversa ([como funciona](#retomar-de-onde-parou))

## Quando **não** usar

- Não existe `plan.md` → o comando não prossegue; rode [`eng.plan`](./eng.plan.md). As exceções são a tarefa pequena, a correção trivial do [`eng.debug`](./eng.debug.md) e a manutenção de robô, já aprovadas
- Você está em `main`, `master`, `develop`, `staging` ou `homolog` → o comando bloqueia; use uma branch de feature (o [`eng.start`](./eng.start.md) cria)
- Abrir MR ou dar push → [`eng.pr`](./eng.pr.md)

## Como funciona

Para cada fase do plano (ou para cada tarefa, se você escolher "Tarefa a tarefa" no início):

1. **Apresenta o plano de abordagem:** tarefas, arquivos a criar e modificar, pontos de atenção. **Para e aguarda sua aprovação**
2. **Implementa** o código seguindo os padrões do projeto e, na mesma tarefa, o teste que a prova
3. **Valida localmente:** roda os comandos de teste, build, tipos e lint do cabeçalho do `plan.md`, só dos repositórios que a fase tocou, e para se algum falhar. Se o plano é anterior a esses comandos, avisa em uma linha, procura-os no `context.md` e nos arquivos do projeto e pergunta o que não achar, sem alterar o plano (a resposta fica no `context.md`, para não perguntar de novo). Com conferência manual no plano, mostra o que conferir à mão e não cria testes
   Na mesma execução, **confere a prova de cada tarefa**: procura na saída o nome do teste, roda o comando ou separa o que é manual. Com a prova verde, troca no plano o nome previsto pelo real. Prova vermelha ou teste não encontrado: para, sem completar a tarefa nem commitar
   Quem roda e confere é o [`jarvis eng-global-proofs`](../comandos.md#provas-do-plano-jarvis-eng-global-proofs), com `--fase` ou `--tarefa`, e o commit só sai com saída 0. O resultado fica no `proofs.md` da sessão. Se o `jarvis` instalado não tem o comando, ele avisa em uma linha e confere lendo a saída
4. **Analisa e implementa testes:** compara o que mudou com a tabela "Camadas e testes" do plano para achar o que as provas não cobriram, escreve os testes que faltam e revalida
5. **Apresenta o resultado**, com a linha que comprova cada prova e quantas são manuais, para você validar, e itera se precisar
6. **Atualiza o `plan.md`:** marca as tarefas como completadas e registra comentários; se houver mudança de direção (desvio do plano), prepara também um comentário para o card, que só sai depois da pergunta (regra de ouro)
7. **Faz o commit da fase** (ou da tarefa, se você escolher "Um por tarefa"), com arquivos adicionados um a um e a chave da tarefa na mensagem. Quando o commit fecha critérios de aceite, o corpo os lista (`Critérios: CA-01, CA-03`); um critério fecha quando termina a última tarefa numerada que o cita (a `X.T`, de testes, só conta quando nenhuma numerada o cita). Para achar onde ele foi entregue, busque pela tarefa e pelo critério, porque a numeração recomeça em cada tarefa: `git log --all-match --grep="TASK-123" --grep="CA-01"` Antes de cada commit, a mensagem passa pelo [`jarvis eng-global-commit-check`](../comandos.md#mensagem-de-commit-jarvis-eng-global-commit-check); se algo está fora do padrão, ele corrige e confere de novo.
8. **Pergunta** se você quer iniciar a próxima fase (ou a próxima tarefa) e espera a resposta

**Na tarefa pequena** ([tamanhos de tarefa](./README.md#três-tamanhos-de-tarefa)), o plano são os passos do `architecture.md`. Ele não faz as três perguntas do início: executa os passos de uma vez, roda as provas, espera a sua validação e faz um commit só. O limite da IA conta os passos, com mínimo de um. Se a mudança passa de 3 arquivos, pede um sexto passo ou toca um tema sensível, ele para antes do commit e pergunta: **Rodar o `/eng.plan`**, **Voltar ao tamanho aprovado** ou **Parar aqui**.

Com "Tarefa a tarefa", a última tarefa de cada fase é a `X.T` (testes que cruzam tarefas), que roda depois das tarefas numeradas e olha a fase inteira. Numa retomada, ele segue da tarefa em andamento (ou da primeira não iniciada da fase).

Quando todas as fases terminam e a entrega tem frontend, ele **oferece testar no navegador** pelo Playwright MCP, antes da oferta de documentação (opcional, não trava o fluxo, e não entra na conta de `MAX_AI_EXECUTION_PERCENTAGE`). Tem frontend quando a área frontend está no `architecture.md` ou no `plan.md`, ou quando o diff desde a base tem `.vue`, `.svelte`, `.jsx`, `.tsx`, `.css`, `.scss`, `.sass`, `.less`, `.html` ou arquivos em `components/`, `pages/`, `views/` ou `layouts/` (`.ts` e `.js` só contam pela área). Sem frontend, não pergunta nada. Com Sim, ele monta o roteiro (`teste-manual.md`, só na sessão, pelo `teste-manual-template.md`), pergunta o ambiente (URLs e o meio de conferir o banco, só leitura), executa só depois da sua aprovação e registra cada cenário com resultado e evidência. Ele para e pergunta antes de abrir uma URL que não é local e não foi declarada, pergunta de novo antes de apagar o que o teste criou (a aprovação do roteiro não vale para a limpeza) e, se algo falhar, pergunta "Corrigir agora?" em vez de corrigir sozinho. Se o servidor `playwright` não estiver ativo na sessão, ele diz o que falta (o servidor no arquivo de MCP, reiniciar ou aprovar, o Google Chrome) e segue. Com Não, segue direto; o `/eng.pre-pr` aponta depois a falta do teste como lacuna 🟡. Instalação e dicas: [testes no navegador](../testes-no-navegador.md).

Quando todas as fases terminam, antes de perguntar o que fazer depois, ele confere se a entrega já mexeu na documentação do projeto (o diff desde a branch base no remoto, `origin/{base}`, altera `docs/`, o `README` ou equivalente; o `CHANGELOG` sozinho não conta; se o `git fetch` da base falhar, ele usa a cópia local e avisa). Se mexeu, não pergunta nada: a mensagem final lista os arquivos de documentação já atualizados. Se não mexeu, ele **oferece** gerar ou atualizar a documentação a partir da entrega, com **Sim** como padrão (opcional, não trava o fluxo, e não entra na conta de `MAX_AI_EXECUTION_PERCENTAGE`). Com Sim, usa o skill `eng-global-docs-write`, mostra a proposta, só grava com a sua aprovação e comita a atualização em separado. Com Não, segue direto. Nos dois casos, se a documentação ficou desatualizada ou incompleta, é o `/eng.pre-pr` (Gate 9) que aponta depois.

### O que aparece no meio e não está no plano

A entrega fica do tamanho que você aprovou. Quando surge algo fora do plano, o destino depende do que é:

| O que apareceu | O que ele faz |
|---|---|
| Uma melhoria | Anota em "Ideias adiadas", no `plan.md` (na tarefa pequena, no `architecture.md`), e segue. Nada dela entra no commit |
| Um defeito que já existia | Para na hora, mesmo com "Todas de uma vez", e pergunta: **Registrar e seguir**, **Corrigir nesta tarefa** ou **Parar aqui** |
| Algo sem o qual a tarefa não funciona | Para e pergunta: é uma questão em aberto |
| Um erro do código que ele acabou de escrever | Corrige |

A mensagem final mostra a lista. Ele não abre issue a partir dela: isso é com você. O [`/eng.spec-consolidate`](./eng.spec-consolidate.md) leva as ideias para a página da funcionalidade.

### Provas do plano inteiro

Por último, antes de seguir para o próximo comando, ele roda as provas do plano inteiro com o `jarvis eng-global-proofs`. Se algo falhar, para, corrige em commit próprio e roda de novo.

### Verificação independente dos testes

As provas mostram que os testes passaram, não que eles servem. Por isso, depois delas, quem não escreveu o código julga se cada teste falharia com o critério falso. É um subagente só leitura, que recebe os critérios, as provas e o diff, sem a conversa. Ele também tenta ao menos dois exemplos que nenhum teste cita e aponta comportamento novo sem teste.

O resultado fica no `verification.md` da sessão: uma linha por critério, com a asserção que decide, e a lista de achados.

- **Com achado**, o Jarvis corrige tudo numa passada só, em commit próprio, e o verificador confere de novo só os achados. Com "Todas de uma vez" ele corrige direto; nas outras execuções, pergunta antes.
- **Achado que continua aberto** é mostrado a você, com o arquivo e o motivo, antes do `/eng.pr`.
- **Em hotfix**, só o teste que reproduz o defeito é julgado.
- **A verificação não roda quando** o plano não tem provas ou os critérios não são numerados (ele avisa em uma linha). Se todas as provas são manuais, o arquivo só lista os critérios sem teste.
- **IDE sem subagente:** quem escreveu o código verifica, o arquivo diz isso, e o pedido aparece pronto para você colar numa sessão nova.

### Lições para as próximas tarefas

Depois da verificação, ele propõe lições a partir do que foi corrigido ou registrado nesta tarefa, para o erro não voltar na próxima. Cada uma tem uma linha, serve para outras tarefas e aponta o achado de onde veio:

- achado da verificação já corrigido;
- desvio da arquitetura com motivo (`DESVIO-ARQ`);
- prova que falhou na execução do plano inteiro;
- lacuna 🔴 ou 🟡 do `/eng.pre-pr` corrigida aqui, só quando o próximo passo é o `/eng.pr`. Nos outros casos, quem a propõe é o próprio `/eng.pre-pr`.

**Nada é gravado sem a sua resposta, e sem achado ele não pergunta.** Com duas tarefas, a lição fica confirmada e passa a aparecer no `/eng.start` e no `/eng.plan`. Se esta tarefa usou alguma lição, ele também pergunta se ela atrapalhou: a que atrapalha duas tarefas deixa de ser usada.

As lições ficam só na sua máquina ([`jarvis eng-global-lessons`](../comandos.md#lições-entre-tarefas-jarvis-lessons)). Se o `jarvis` instalado não tem o comando, ele avisa em uma linha e segue.

## Retomar de onde parou

O comando continua pelo que está escrito na sessão e no git, e não pelo que foi dito na conversa. Ele guarda três coisas no cabeçalho do `plan.md` (na tarefa pequena, no do `architecture.md`):

| Campo | O que guarda |
|---|---|
| `Respondido durante a execução:` | Cada resposta sua, assim que você a dá. Ela não é perguntada de novo |
| `Subagentes enviados:` | Quem foi chamado e se já voltou, para não mandar o mesmo trabalho duas vezes |
| `Último commit:` | Onde a entrega estava no git |

No início, e sempre que a conversa for resumida, ele compara isso com a branch, as mudanças sem commit e os commits. **Se tudo concorda, mostra uma linha e segue, sem perguntar.** Se não concorda, vale o git, e ele mostra a diferença:

| O que encontrou | O que faz |
|---|---|
| Você está em outra branch | Para e pergunta; não troca de branch |
| Arquivo sem commit que não é da fase atual | Para, lista e pergunta: deixar como está, incluir na tarefa ou parar |
| Fase pronta no git, mas não marcada no plano | Roda as provas dela e a marca, sem refazer |
| Fase marcada como pronta, sem commit nem código | Para e pergunta: o código pode estar em outro lugar |
| O último commit sumiu (rebase, squash) | Avisa e acha as fases pelo título dos commits |
| Tudo pronto, mas faltam as provas finais ou a verificação | Vai direto ao fim do plano e faz só o que falta |

Ele nunca descarta nem guarda à parte (`stash`) o que achar sem commit.

## O limite da IA

O comando respeita `MAX_AI_EXECUTION_PERCENTAGE` do `ENV.md` (padrão 80, mínimo 60, máximo 100). Ele conta as tarefas do plano e executa só até `floor(total × MAX / 100)`. Ao atingir o limite, **para**, conta o que fez, lista o que sobrou e pergunta como você quer continuar. Ele nunca contorna esse limite. As tarefas restantes ele pode ajudar a explicar, mas quem executa é você.

Exemplo: plano com 10 tarefas e `MAX=80` → a IA executa 8 e para.

## Perguntas que ele faz

No início, três perguntas (a primeira opção de cada é o fluxo de sempre); as respostas ficam no cabeçalho do `plan.md`, e numa retomada ele só as mostra e segue (para mudar, é só dizer):

| Pergunta | Opções |
|---|---|
| Execução | Fase a fase, com aprovação (como hoje) · Tarefa a tarefa, com aprovação · Todas de uma vez ("N de M tarefas", pelo limite da IA) · Todas de uma vez, em lotes ({K} lotes), só em plano com mais de 8 tarefas |
| Commits | Um por fase (como hoje) · Um por tarefa ("até N commits") · Um commit só ao final |
| Depois do work | Rodar o `/eng.pre-pr` · Rodar o `/eng.pr` · Fluxo normal (como hoje: você segue os próximos comandos manualmente) |

No fim, depois de todas as fases, até duas ofertas, nesta ordem (as duas opcionais):

| Pergunta | Opções |
|---|---|
| Teste no navegador (só com frontend) | Sim, montar os cenários e testar no navegador · Não, seguir sem testar (como hoje) |
| Documentação (só se o diff ainda não altera o guia de uso) | Sim, gerar ou atualizar agora · Não, seguir sem atualizar (como hoje) |

Durante a execução, só quando aparece um destes casos:

| Pergunta | Opções |
|---|---|
| O que fazer com o defeito que já existia | Registrar e seguir · Corrigir nesta tarefa (a escolha já aprova a tarefa nova) · Parar aqui |
| Como seguir quando um lote falha ([lotes](#plano-grande-em-lotes)) | Terminar o lote num subagente novo · Terminar o lote nesta conversa · Parar aqui |

E, na verificação independente dos testes, só quando há achado:

| Pergunta | Opções |
|---|---|
| Corrigir os achados agora (sem "Todas de uma vez") | Sim, corrigir numa passada · Não, seguir com os achados abertos (como hoje) |
| Como seguir com achados abertos (só quando o próximo é o `/eng.pr`) | Seguir para o `/eng.pr` (como hoje) · Rodar o `/eng.pre-pr` antes · Parar aqui |

E, por último, sobre as [lições](#lições-para-as-próximas-tarefas):

| Pergunta | Opções |
|---|---|
| Gravar estas lições para as próximas tarefas (só com achado que sirva) | Gravar todas · Escolher quais · Não gravar |
| Alguma destas lições atrapalhou a tarefa (só se ela usou lições) | Nenhuma atrapalhou · Sim, dizer qual e por quê |

Quando sai o commit, conforme a combinação (nada é commitado antes da sua validação; com "Todas de uma vez", a escolha do início já é a aprovação):

- **Um por fase:** ao fim de cada fase (com "Tarefa a tarefa", depois que você valida a última tarefa dela).
- **Um por tarefa:** com "Tarefa a tarefa", depois que você valida cada tarefa; com "Fase a fase" ou "Todas de uma vez", todos juntos ao fim da fase, um por tarefa. O teste de cada tarefa sai com ela; os que cruzam tarefas, e os que a análise do fim da fase acrescenta, saem no commit da `X.T`. Tarefas que mexem no mesmo arquivo sem dar para separar saem num commit só, com aviso, e tarefa sem mudança de arquivo não gera commit.
- **Um commit só ao final:** depois da última fase.

Em qualquer escolha, ele para no limite da IA, com um teste falhando, diante de uma questão nova ou de um defeito que já existia. Se a parada cai no meio de uma fase cujo commit só sai no fim dela, ele pergunta se commita agora o que já está pronto ou deixa sem commit para a retomada (o padrão). A pergunta só aparece quando dá para commitar sem mexer no que está em andamento (arquivos que a tarefa interrompida não tocou, com os testes passando e a prova de cada tarefa pronta conferida); senão, ele avisa e deixa sem commit. Numa retomada, segue só as tarefas que não estão completadas.

## Plano grande em lotes

Num plano grande, a conversa acumula a leitura de todas as fases, fica cara e perde precisão no fim. Com mais de 8 tarefas no plano (contando as `X.T`) e numa IDE que abre subagente, a pergunta de execução ganha a opção **Todas de uma vez, em lotes**.

- **Como divide:** só fases inteiras, na ordem, até 8 tarefas por lote. Um plano com fases de 4, 3 e 4 tarefas vira dois lotes: as fases 1 e 2 (7 tarefas) e a fase 3 (4 tarefas).
- **O que cada lote faz:** um subagente novo escreve o código e os testes, roda as provas, atualiza o `plan.md` e commita. Ele não faz push, não abre PR e não comenta no card.
- **O que você vê:** a divisão no início e um resumo curto a cada lote. Antes de começar o seguinte, a conversa confere o plano, o git e o `proofs.md`.
- **Quando para:** o subagente não decide nada por você. Uma questão nova ou um defeito que já existia volta para a conversa, você responde, e um subagente novo faz o resto do lote. Se o lote falha, ele mostra o motivo e pergunta como seguir. Nos dois casos, os lotes seguintes esperam. Caso de borda que o plano não cita não para o lote: ele faz o mais simples, e a conversa pergunta a você antes do lote seguinte.
- **O limite da IA** continua contado sobre o plano inteiro. Se cai no meio de um lote, a execução para ali.
- **Com "Um commit só ao final"**, os lotes não commitam: a conversa faz o commit depois do último.

## Regras que importam

- **Só começa com o plano aprovado.** Ele lê a linha `Aprovado em:` do `plan.md`; sem ela, mostra o resumo e pergunta uma vez ([como funciona](./eng.start.md#a-aprovação-fica-gravada)). Na tarefa pequena, na correção trivial do [`eng.debug`](./eng.debug.md) e na manutenção de robô não há plano: vale a aprovação gravada no `debug-report.md` ou no `architecture.md`
- **Mudou o que você aprovou?** Criar, tirar ou refazer uma tarefa, ou mudar um critério, para e pede a nova aprovação, mesmo com "Todas de uma vez". Marcar tarefa, escrever comentário e anotar uma ideia adiada não contam
- **Não faz push nem abre PR** (isso é do `eng.pr`)
- **Nunca usa `git add .`** e nunca commita sem sua aprovação da fase (ou da tarefa, com "Tarefa a tarefa") nem com testes falhando
- **Não move cards** no board
- **Teste não muda só para passar.** Quando um teste que já existia falha, o agente corrige o código. Se o plano aprovado muda aquele comportamento, ele muda o teste e registra o motivo. Se o teste parece errado, para, mostra o critério e o teste e pergunta. Só você autoriza: nem o Advisor nem "Todas de uma vez" valem como o Sim. Teste que sai junto com o código dele, ou testes juntados, só precisam do motivo, que fica nos comentários da fase e no commit. Antes de cada commit ele confere se os testes novos afirmam algo, se apontam para um critério e se algum sumiu; mudança sem motivo trava o commit
- **Desvio da arquitetura fica marcado no código:** um detalhe que diverge do `architecture.md` leva o comentário `DESVIO-ARQ: {o quê} — {motivo}`, que o [`eng.pre-pr`](./eng.pre-pr.md) lista. Mudança de escopo, critério, componente ou decisão pede a nova aprovação, e não o marcador
- **Tarefa só fica completa com a prova verde.** A prova manual é a exceção: com aprovação por fase ou por tarefa, a sua validação é a conferência; com "Todas de uma vez", ela fica marcada `(a conferir)` no plano e a mensagem final lista o que falta você olhar. O formato está no guia do [`eng.plan`](./eng.plan.md)
- **Plano sem `Prova:`** (anterior a esse campo): avisa em uma linha e segue com o "Como verificar", sem alterar o plano
- **Stack do projeto:** em trabalho de backend ou de frontend, carrega a skill base mais as **especializações** registradas no `ENV.md` (`BACKEND_SPECIALIZATIONS` e `FRONTEND_SPECIALIZATIONS`); se algum skill instalado não tem `metadata.area`, **o comando é interrompido** ([especializações de stack](../especializacoes-de-stack.md))
- Se surgir um bloqueio técnico, registra no plano como bloqueada (🚫), prepara o comentário do bloqueio (só sai depois da pergunta), explica e sugere alternativas
- **Questão nova em aberto é exceção:** se surgir uma e o Advisor tiver sido habilitado no `eng.start`, ele é consultado; a questão entra no `architecture.md`, a auditoria vai para o card só com o seu Sim (sem o Sim, o texto fica no `task-comment-*.md`) e o PR cita a lacuna
- **Critério de aceite que muda no meio do caminho:** ele pede o seu ok, dá um número novo ao critério e deixa o antigo riscado no `architecture.md`, com o motivo
- No card, só desvios do plano e bloqueios, cada um depois da pergunta (regra de ouro): nada de comentário de início ou fim
- Se você pedir commit antes do ponto de commit da sua combinação de escolhas (fim da fase, da tarefa ou de todas as fases; com "Todas de uma vez", a escolha do início já é a aprovação), ele explica quando o commit sai
- **Links clicáveis:** os comentários de fase do `plan.md` citam arquivos, linhas e commits como links (`rules-on-demand/doc-links-rules.md`)

## Próximo passo típico

Revise o código e os commits, e depois [`eng.pre-pr`](./eng.pre-pr.md) → [`eng.pr`](./eng.pr.md)
