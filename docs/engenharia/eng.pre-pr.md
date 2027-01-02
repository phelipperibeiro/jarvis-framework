# `/eng.pre-pr` — rever lacunas antes do PR

Workflow: `workflows/engineering/eng.pre-pr.md` · Regras: `rules-on-demand/engineering/eng.pre-pr-rules.md` e, da segunda rodada em diante, `rules-on-demand/engineering/eng.pre-pr-rodadas-rules.md`

## Em uma frase

Revê a branch atrás de lacunas (produto, código, testes, segurança, documentação) e gera o **`gate-checklist.md`** na sessão, com um semáforo, para você decidir o que ajustar antes do PR.

## O que é

É a revisão de qualidade que fica entre o [`eng.work`](./eng.work.md) e o [`eng.pr`](./eng.pr.md). Ela avalia **só as mudanças da sua branch** em relação à branch base e aciona agentes e skills especializados conforme o que a branch tocou. **Ela só aponta:** não corrige código, não escreve testes, não atualiza documentação e não publica nada.

## Quando usar

- Quando a implementação terminou e você quer chegar ao PR sem surpresa
- Depois de qualquer correção grande que mexeu na branch (rodar de novo guarda o relatório anterior como `gate-checklist-rodada-{N}.md`)
- Para revisar o PR de outra pessoa: faça checkout da branch do PR e rode o comando com a chave do card dela (interface: [`eng.frontend-review`](./eng.frontend-review.md)). Quando ele perguntar a branch base, informe a do PR; no fim, fique com o relatório e não use o `/eng.work` nem o `/eng.pr`, que são do autor

## Quando **não** usar

- Você está em `main`, `master`, `develop`, `staging` ou `homolog` → bloqueado
- Quer só criar o MR → [`eng.pr`](./eng.pr.md) (mas o `eng.pre-pr` deve vir antes)

## Como funciona

O comando percorre "gates" de revisão. Alguns sempre rodam, outros só quando a branch pede:

| Gate | Quando |
|---|---|
| Alinhamento com os docs do projeto e com as decisões em vigor do produto (`prod.pm-checker`): contrariar uma `DEC-NNN` ativa sem dizer no `architecture.md` que a substitui é lacuna 🔴 | Sempre na rodada 1; depois, se algo mudou |
| Revisão de código (`eng.dev-code-reviewer`) | Sempre na rodada 1; depois, se algo fora de `docs/` mudou |
| Lacunas de cobertura de testes (`test-planner`) | Na rodada 1, salvo com a verificação aproveitada (abaixo); depois, se algo fora de `docs/` mudou |
| Requisitos não funcionais: performance, segurança, quality gates (`test-architect`) | Se a feature tiver requisitos assim |
| Testes automatizados nas mudanças (resultado do `jarvis eng-global-proofs`; sem as provas, `eng-qa` + especialização registrada) | Sempre na rodada 1; depois, se algo mudou |
| Revisão de interface: TypeScript, tokens, acessibilidade (`eng.frontend.agent`) | Se houver mudança de UI |
| Usabilidade: estados vazios, carregando, mensagens de erro (`eng.ux-designer`) | Se houver nova feature de UI ou mudança de fluxo |
| Documentação desatualizada (`eng.docs-writer`, sem editar) — inclusive funcionalidade removida/renomeada que ainda aparece no `docs/`, e texto de histórico (comparação com versão anterior) que pertence ao Central docs, não ao guia de uso | Sempre na rodada 1; depois, se algo mudou |
| Revisão de segurança (checklist inline: sanitização, auth guards, headers, secrets, `npm audit`) | Se tocar auth, sessões, inputs, CORS, CSP, permissões ou endpoints públicos |

**Antes dos revisores, o que um comando já respondeu.** O [`eng.work`](./eng.work.md) termina com dois arquivos na sessão, e o `eng.pre-pr` os lê em vez de refazer o trabalho:

| Arquivo | É aproveitado quando | Senão |
|---|---|---|
| `proofs.md` (resultado das provas do plano) | É do plano inteiro, do commit atual e sem mudança sem commit | As provas são refeitas uma vez, com o `jarvis eng-global-proofs`, e valem para a rodada. Sem o comando, ou se ele recusar o plano, um aviso aparece e os testes rodam pelo revisor |
| `verification.md` (verificação independente dos testes) | Foi feito por quem não viu a conversa, cobre a entrega inteira, não há mudança sem commit e os commits feitos depois dele só fecharam achados | O revisor de cobertura de testes roda. É o caso também de hotfix e de plano só com provas manuais |

- **Com as provas aproveitadas ou refeitas**, nenhum revisor roda a suíte de novo. Prova ou build que falhou é 🔴; critério de aceite sem prova e prova manual que ninguém conferiu são 🟡.
- **Com a verificação aproveitada**, cada achado que ficou aberto vira lacuna 🟡, com o motivo registrado, e o comportamento novo sem teste que não virou achado vira ⚪. A revisão custa menos, mas é menos completa: o revisor de cobertura procura mais lacunas do que a verificação lista. Para rodá-lo mesmo assim, peça ao comando "rode também o item 3".
- **Uma busca nas linhas novas** acha teste pulado ou isolado (`.skip(`, `.only(`), supressão de tipos ou de lint sem justificativa e `rejectUnauthorized: false`. O que já existia na branch base não aparece. O revisor de código não repete o que o lint e a checagem de tipos conferiram.
- **Sem provas no plano** (sessão antiga), os revisores rodam por inteiro.

Mudança sem commit, mesmo de arquivo que não é da tarefa, faz as provas rodarem de novo e o revisor de cobertura voltar: confira o `git status` antes de começar. Se o arquivo sem commit não está no plano nem numa lacuna da rodada anterior, o comando para, lista e pergunta se revisa assim mesmo. Ele também compara o plano com os commits e mostra a diferença, sem mudar o plano ([como funciona](./eng.work.md#retomar-de-onde-parou)).

**Teste no navegador:** se a sessão tiver o `teste-manual.md` (do teste no navegador oferecido no fim do `/eng.work`), o resultado de cada cenário entra na área Testes, com a evidência, e a revisão de usabilidade usa os snapshots dele. Se a branch mexe em frontend e esse teste não foi feito, o relatório aponta a lacuna 🟡 "mudança de frontend sem teste no navegador" ([testes no navegador](../testes-no-navegador.md)). Nas rodadas seguintes, os gates de testes e de interface também rodam quando o `teste-manual.md` é mais novo que o relatório anterior (pela data de modificação do arquivo), mesmo sem commit novo, para essa lacuna poder fechar e um cenário ❌ novo entrar na área Testes.

**Rodada incremental:** da segunda rodada em diante, um revisor só roda de novo se o que ele lê mudou desde a rodada anterior (o `Commit:` do relatório anterior). Os revisores de alinhamento, código, cobertura de testes e documentação olham só o que mudou e dizem, para cada lacuna pendente deles, se ela continua ou foi corrigida; sem resposta, ela continua pendente. Eles voltam a revisar a branch inteira quando todos os revisores rodam de novo, quando o commit da rodada anterior saiu do histórico (rebase, por exemplo), quando houve um merge desde ele, quando o revisor ainda não rodou ou falhou na rodada anterior, ou quando você pede. Quando um documento de referência mudou depois do último relatório, o de alinhamento roda e confere também esse documento contra a branch. Um revisor que falhou na rodada anterior roda mesmo que nada do que ele lê tenha mudado. Os demais revisores revisam a branch inteira. Quando a revisão é só do que mudou e a mudança é pequena (até 10 arquivos e 300 linhas, só de testes e texto), um único revisor faz o papel dos que rodariam entre esses quatro, se forem dois ou mais. Uma lacuna que ficou sem revisão continua pendente: ela é copiada para a rodada nova com a decisão que já tinha, e não some do relatório.


## O resultado

Sempre termina com o arquivo **`$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/gate-checklist.md`**:

1. **Semáforo:** 🟢 pronto para PR, 🟡 pode abrir com notas, 🔴 há bloqueadores. Logo abaixo, a linha `Aprovado em:` guarda a data, o nome e a resposta quando você escolhe seguir para o PR; nas outras escolhas fica em "—". É só registro: o `/eng.pr` não a exige
2. **Lacunas por área**, cada uma com: o que é (com o número do revisor que a achou, como "(item 3)"), onde (`arquivo:linha` com o trecho), por que importa, a **refutação** (o que derrubaria a lacuna), sugestão, severidade e a coluna **Decisão**, que você preenche (🔧 Corrigir ou 👍 Aceitar + motivo; ou "Só gerar o relatório" para analisar com calma, sem decidir agora). **Aceitar** quer dizer "vi o problema e decidi não corrigir agora": não bloqueia o PR e fica registrado com o motivo
   Teste removido, pulado ou enfraquecido sem motivo registrado é 🔴. O motivo vale nos comentários do `plan.md` ou no corpo do commit ([regra no `eng.work`](./eng.work.md#regras-que-importam))
3. **Desvios da arquitetura**: todos os comentários `DESVIO-ARQ` que a branch acrescentou, com link, o quê e motivo. A lista é informação e não pede decisão; marcador sem motivo aparece nela e vira também lacuna 🟡
4. **Evidências** (comandos rodados e resultados) e o **PR Brief**, que o `eng.pr` aproveita: resumo, como testar, riscos, as **questões adiadas** do `architecture.md`, cada uma com a suposição adotada, e os **labels sugeridos** (ex.: `security`; a pessoa adiciona no host, o `jarvis vcs create-merge` não põe label)

Antes de gravar, um **passe crítico** confere a refutação de cada lacuna: a que não se sustenta sai do relatório (com o motivo), e a que pesa menos do que a severidade dada é rebaixada. O resumo traz a linha **Critério de parada**, e o PR Brief traz as rodadas por severidade, os ajustes do `architecture.md` e do `plan.md` antes da aprovação e até 3 linhas de **lições desta tarefa** (o que deu mais voltas, só para quem lê o PR; as que valem para outras tarefas são perguntadas à parte); com "Corrigir … e seguir para o PR" no fechamento, ele traz também as lacunas mandadas corrigir sem nova rodada do pre-pr.

**Rodadas:** se você rodar o `eng.pre-pr` de novo na mesma sessão (por exemplo, depois de corrigir lacunas com o `eng.work`), o relatório anterior não se perde: ele vira `gate-checklist-rodada-{N}.md`, e o `gate-checklist.md` passa a ser a rodada nova. Ela mostra o número da **Rodada**, o **Commit** em que foi gerada (no modo workspace, um por repositório com mudanças), os links das **Rodadas anteriores** e a **Resolução da rodada anterior**: para cada lacuna que você marcou como "Corrigir", se foi corrigida e em qual commit. O `eng.pr` usa sempre o `gate-checklist.md`, a rodada mais recente. O que você mandou corrigir (🔧) e continua presente volta já marcado 🔧 Corrigir, para você confirmar ou mudar; o que você aceitou (👍) não volta como pendência, e entra como lacuna nova se o problema reaparecer. As lacunas sem decisão, inclusive as ⚪, também entram na resolução.

Depois, com board, pergunta se registra o resultado como comentário no card: **Não, manter só na sessão (como hoje)**, **Sim, só o resumo** ou **Sim, o relatório completo**. O `/eng-global-task-comment` ainda mostra o texto e pergunta uma última vez antes de enviar (regra de ouro). Sem board (freelance), não pergunta e o relatório fica só na sessão. E **espera sua permissão** antes do `eng.pr`.

## Perguntas que ele faz

- **Lições para as próximas tarefas:** da segunda rodada em diante, se ela confirmou a correção de alguma lacuna 🔴 ou 🟡, "Gravar estas {n} lições para as próximas tarefas?" → **Gravar todas**, **Escolher quais** ou **Não gravar**. Vem antes das outras perguntas do fechamento, e nada é gravado sem a sua resposta. A lacuna que o `/eng.work` já propôs não volta. Detalhes em [`jarvis eng-global-lessons`](../comandos.md#lições-entre-tarefas-jarvis-lessons)
- **Critério de parada:** a revisão sempre roda e grava o relatório; o que muda é a pergunta do fim. O critério é atingido pelo **teto de rodadas** (pela urgência do `context.md`: alta 3, normal 5, baixa 8) ou por uma **rodada sem lacuna 🔴 ou 🟡 nova** (com os revisores de código e de testes tendo rodado).
- **Teto atingido, com lacuna pendente:** antes das perguntas das lacunas, "Teto de {T} rodadas da urgência {u} atingido. Como seguir?" → **Parar e seguir para o PR** (a recomendada), **Mais uma rodada** ou **Só gerar o relatório** (como hoje). Com "Parar" e 🔴 pendente, você decide as lacunas uma a uma (nunca em bloco); com "Mais uma rodada", valem as perguntas de sempre quando há 🔴 pendente (ou 🟡 que você já tinha mandado corrigir); só com ⚪ (ou 🟡 com o teto atingido), as lacunas sem decisão já viram 🔧 Corrigir e o `/eng.work` é chamado, depois da pergunta sobre o card. Depois de corrigir (à mão ou pelo `/eng.work`), você roda o `/eng.pre-pr` de novo. A pergunta se repete em cada rodada acima do teto. A escolha e as rodadas além do teto ficam no relatório (linha do critério de parada) e no PR Brief.
- **Com 🔴 pendente, ou 🟡 sem o critério atingido** (como hoje): "O que fazer com as {n} lacunas?" → **Corrigir todas**, **Corrigir só as bloqueadoras 🔴**, **Decidir uma a uma** ou **Só gerar o relatório**. Se o teto chegou, um aviso diz isso e a pergunta do teto (acima) vem antes.
- **Só com ⚪, ou com o critério atingido** (sem 🔴 pendente nem 🟡 que você já tinha mandado corrigir): uma pergunta só, "Restam {…} sem decisão. Como seguir?" → **Aceitar as ⚪ e seguir para o PR** (a recomendada), **Corrigir as ⚪ e seguir para o PR** (o `/eng.work` corrige e chama o `/eng.pr`, sem nova rodada do pre-pr; o PR Brief registra as lacunas mandadas corrigir sem revalidação, e o `/eng.pr` leva o PR Brief ao PR; com 🟡, o rótulo é "Corrigir as 🟡 e as ⚪ e seguir para o PR"), **Corrigir antes do PR** (corrige pelo `/eng.work`; para revalidar, escolha "Rodar o `/eng.pre-pr`" no "Depois do work") ou **Só gerar o relatório**. Só o teto aceita 🟡 em bloco; pela rodada sem lacuna nova, as 🟡 são decididas uma a uma. Uma decisão sua de rodada anterior nunca é trocada.
- **No fim (com 🔴 ou 🟡, depois de decidir):** "Como seguir?", depois de uma mensagem com o link do relatório. Com lacunas: **Corrigir as lacunas agora**, **Parar aqui para corrigir à mão (como hoje)**, ou **Abrir o PR assim mesmo**. Sem lacunas: **Abrir o PR agora** ou **Parar aqui (como hoje)**.

## Regras que importam

- Ao dizer "testes passando", o comando mostra **qual comando rodou e o resultado**
- Segurança: nenhum secret no diff, `npm audit` sem vulnerabilidade alta ou crítica e lockfile atualizado
- Se o PR tocar áreas sensíveis (auth, sessions, RBAC, CORS, CSP, permissões), registra o label `security` nos labels sugeridos do PR Brief (a pessoa adiciona no host) e recomenda a revisão de segurança antes do merge
- O ciclo para pela regra, não quando a lista esvazia: lacunas menores (⚪) não geram mais uma rodada por si só
- Nenhuma rodada é sobrescrita ou apagada: rodar de novo guarda a anterior ao lado, como `gate-checklist-rodada-{N}.md`
- Com a versão humanizada (`ARTIFACT_STYLE=human-generated`), o `.public.md` vai junto com a rodada e reserva o número dela; um `.public.md` solto (sem o relatório que o originou, um estado anormal) fica como está, com aviso
- **Links clicáveis:** a coluna "Onde" e as demais citações do `gate-checklist.md` viram links que abrem o arquivo na linha (`rules-on-demand/doc-links-rules.md`)

## Próximo passo típico

[`eng.pr`](./eng.pr.md)
