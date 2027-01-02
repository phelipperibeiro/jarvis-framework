# Regras das transições do ciclo de engenharia

## Objetivo

Dar fluidez ao ciclo `eng.start → eng.plan → eng.work → eng.pre-pr → eng.pr → eng.spec-consolidate` com perguntas nos pontos de início e de transição, sem mudar nada para quem prefere o fluxo de sempre.

## Escopo

Lida pelos workflows `eng.start`, `eng.plan`, `eng.work`, `eng.pre-pr` e `eng.pr` (cada um manda ler este arquivo). O `eng.debug` a lê para a pergunta "Aprovar a correção?", e o `eng.rpa.robot`, para gravar a aprovação. Vale para as perguntas da tabela "Transições" abaixo. A regra 5 (consolidado de links) vale também para a mensagem final do `eng.spec-consolidate`, que fecha o ciclo.

## Regras

### Obrigatório

1. **A opção padrão mantém o fluxo atual.** É a primeira (ou a marcada como padrão) e diz o que acontece, com "(como hoje)" ou o nome do fluxo. **Nunca** se chama "Ignorar": quem a escolhe não pula nada, segue o fluxo de sempre e interage com o documento como sempre fez. Exceção: na oferta de documentação do `eng.work`, o padrão é o "Sim, gerar ou atualizar agora", porque ele só grava com aprovação (mostra a proposta antes); o "Não" mantém o "(como hoje)" no rótulo.
2. **Formato:** `AskUserQuestion`, uma pergunta por decisão, no máximo 4 opções. **Não liste "Outros"**: o `AskUserQuestion` já o acrescenta sozinho para o texto livre, e listá-lo gasta uma das 4 vagas. Sem `AskUserQuestion`, use a tabela de opções de `prod-rules.md`.
3. **A resposta é a aprovação, e é gravada na hora.** "Aprovar e seguir" ou "Aprovar e parar aqui" valem como a aprovação explícita que as rules de cada comando exigem. Sem uma dessas respostas, nada avança (a exceção é o `eng.start` com Advisor e autonomia `alta`, que segue sem perguntar e grava isso). No mesmo turno, e antes de chamar o próximo comando, grave a resposta no documento aprovado (seção "Aprovação gravada", abaixo).
4. **Seguir para o próximo comando:** se a IDE permite chamar outro comando (no Claude Code, pelo Skill tool), chame-o com o mesmo `{TASK_MANAGER_KEY}`; senão, mostre o comando pronto para colar.
5. **Consolidado de links, acumulado a cada etapa.** Ao terminar e antes de **cada pergunta de transição** (todas as da tabela "Transições", inclusive as do início, como "O que fazer com o PR?", e mesmo quando a pergunta é repetida), cada comando mostra o bloco "📄 Arquivos da sessão" com **todos** os arquivos que já existem na sessão, e não só os da etapa, para que a lista fique sempre visível até o `eng.spec-consolidate`:
   - Ordem do ciclo: `context.md`, `debug-report.md` (do `eng.debug`), `architecture.md`, `plan.md`, `proofs.md` (do `jarvis eng-global-proofs`, no `eng.work`), `teste-manual.md` (do teste no navegador do fim do `eng.work`), `verification.md` (da verificação independente do fim do `eng.work`), as rodadas anteriores `gate-checklist-rodada-{N}.md` (uma por rodada, em ordem crescente do número do nome, se houver), `gate-checklist.md`, `pull-request.md`, `daily.md`, as versões `{nome}.public.md` (se houver) e os arquivos de `consolidation/` (do `eng.spec-consolidate`). Só entra o que existe.
   - Cada item é um link markdown com caminho relativo ao workspace (ex., com o `SESSIONS_DIR` padrão: `[architecture.md](.jarvis/sessions/eng/TASK-123/architecture.md)`), seguido de uma **nota curta de estado** entre parênteses: `novo` ou `atualizado` quando foi gerado ou alterado nesta etapa, mais o que mudou ou o que o arquivo contém (ex.: `plan.md (atualizado, com comentários por fase)`, `architecture.md (aprovado; 5 questões decididas)`, `daily.md (novo; aprovado, com timesheet)`, `gate-checklist-rodada-1.md (rodada 1; 27 lacunas)`, `gate-checklist.md (rodada 2, atual; 13 lacunas)`). Os arquivos que não mudaram na etapa aparecem sem nota ou com o estado em que ficaram.
   - A lista é **reimpressa inteira** a cada etapa, sem esconder os arquivos anteriores.
   - Logo abaixo, "🔗 Links" com o card/issue e, quando existir, o PR/MR.
   - **Antes de cada pergunta de transição**, escreva primeiro essa mensagem em markdown, com o resumo, e só então abra o `AskUserQuestion`. Isso vale também para as perguntas que não dependem de um arquivo: a lista é o mapa de onde a tarefa está no ponto de decisão. Na pergunta que depende de um arquivo (`architecture.md`, `plan.md`, `gate-checklist.md`, `pull-request.md`, `daily.md`), o resumo é o desse arquivo. A pergunta fica curta, só com a decisão e o nome do arquivo em texto simples; ela espera a resposta enquanto a pessoa abre e lê com calma. Não dependa do link dentro do `AskUserQuestion`.
6. **Limites que nenhuma escolha dispensa:** `MAX_AI_EXECUTION_PERCENTAGE`, testes e lint passando, e a parada em questão nova em aberto ou em defeito que já existia.

### Proibido

- Pergunta nova sem a opção que mantém o fluxo atual.
- Avançar para o próximo comando sem a resposta do usuário.
- **Terminar a mensagem final com uma pergunta em texto livre**, fora do `AskUserQuestion` ou da tabela de `prod-rules.md` ("Quer que eu rode…?", "Sigo?", "Prefere A ou B?"). Vale para a pergunta cuja resposta decide o próximo passo (rodar outra rodada, seguir para o próximo comando, aceitar um risco): ela sai por `AskUserQuestion`, com a opção recomendada primeiro, antes de o comando encerrar. Sem decisão pendente, não pergunte. Antes de enviar a mensagem final, confira se ela termina em uma pergunta desse tipo: se sim, troque por `AskUserQuestion` (ou, sem a ferramenta, pela tabela de `prod-rules.md`).
- Usar a escolha de um comando para contornar o `MAX_AI_EXECUTION_PERCENTAGE`.

### Transições

| Comando | Quando | Pergunta | Opções (padrão primeiro) |
|---|---|---|---|
| `eng.start` | Início, só **sem Advisor** | "Como tratar as questões em aberto que surgirem?" | Tratar no architecture.md (como hoje) · Uma a uma, assim que surgirem |
| `eng.start` | Fim, **sem Advisor**, ou com Advisor quando a aprovação é obrigatória (autonomia `média`/`baixa`, ou questão nova do passe crítico) | "Aprovar o architecture.md?" | Aprovar e parar aqui (como hoje) · Aprovar e seguir para o `/eng.plan` · Ajustar o documento · Mudar o tamanho (só com `tamanho` no `context.md`) |
| `eng.start` | Fim, tarefa `pequeno`, com e sem Advisor | "Aprovar o architecture.md?" | Aprovar e parar aqui (como hoje) · Aprovar e seguir para o `/eng.work` · Ajustar o documento · Mudar o tamanho |
| `eng.plan`, `eng.work` | Início, só com o documento da etapa anterior sem aprovação gravada (Regra 0.4 do Gate 0) | "O {documento} não tem aprovação gravada. Aprovar?" | Aprovar e continuar · Parar aqui para revisar |
| `eng.debug` | Fim, só na correção trivial (a que segue sem plano) | "Aprovar a correção?" | Aprovar a correção e parar aqui (como hoje) · Aprovar e seguir para o `/eng.work` · Ajustar a correção |
| `eng.plan` | Fim | "O que fazer com o plano?" | Aprovar e implementar agora · Aprovar e seguir manualmente (como hoje) · Ajustar o plano |
| `eng.work` | Início | Execução | Fase a fase, com aprovação (como hoje) · Tarefa a tarefa, com aprovação · Todas de uma vez ("N de M tarefas", pelo limite) · Todas de uma vez, em lotes ({K} lotes), só com mais de 8 tarefas e IDE com subagente ("Lotes", 1.4 do `eng.work`) |
| `eng.work` | Início | Commits | Um por fase (como hoje) · Um por tarefa · Um commit só ao final |
| `eng.work` | Início | Depois do work | Rodar o `/eng.pre-pr` · Rodar o `/eng.pr` · Fluxo normal (como hoje: o usuário segue os próximos comandos manualmente) |
| `eng.work` | Durante a execução em lotes, só quando um lote falha ("Lotes", 1.4 do `eng.work`) | "O lote {n} parou em {tarefa}: {motivo}. Como seguir?" | Terminar o lote num subagente novo · Terminar o lote nesta conversa · Parar aqui |
| `eng.work` | Antes do commit, só na tarefa `pequeno` que passou do limite de arquivos ou de passos, ou que tocou um tema sensível | "A tarefa cresceu: {motivo}. Como seguir?" | Rodar o `/eng.plan` · Voltar ao tamanho aprovado · Parar aqui |
| `eng.work` | Fim (Fase 6.2, antes da oferta de documentação; só se a entrega tem frontend, pela área ou pelo diff) | "Quer montar os cenários e testar esta entrega no navegador (Playwright)?" | Sim, montar os cenários e testar no navegador · Não, seguir sem testar (como hoje) |
| `eng.work` | Fim (Fase 6.2, antes de "Depois do work"; só se o diff ainda não altera o guia de uso do repositório) | "Quer gerar ou atualizar a documentação do projeto a partir desta entrega?" | Sim, gerar ou atualizar agora · Não, seguir sem atualizar (como hoje) |
| `eng.work` | Fim (Fase 6.2, depois das provas do plano inteiro; só com achado da verificação independente e sem "Todas de uma vez", que corrige direto) | "Corrigir os achados da verificação agora?" | Sim, corrigir numa passada · Não, seguir com os achados abertos (como hoje) |
| `eng.work` | Fim (Fase 6.2, antes de "Depois do work"; só com achado aberto na verificação independente e o `/eng.pr` como próximo passo) | "Restam {n} achados abertos na verificação. Como seguir?" | Seguir para o `/eng.pr` (como hoje) · Rodar o `/eng.pre-pr` antes · Parar aqui |
| `eng.pre-pr` | Fim | Teto de rodadas atingido com lacuna pendente (a rodada que atinge o teto e cada uma acima dele): "Teto de {T} rodadas da urgência `{u}` atingido. Como seguir?" (antes das perguntas das lacunas) | Parar e seguir para o PR · Mais uma rodada · Só gerar o relatório (como hoje) |
| `eng.pre-pr` | Fim | Com lacunas: "Como seguir?" (depois da mensagem com o link do relatório) | Corrigir as lacunas agora · Parar aqui para corrigir à mão (como hoje) · Abrir o PR assim mesmo |
| `eng.pre-pr` | Fim | Sem lacunas: "Como seguir?" | Abrir o PR agora · Parar aqui (como hoje) |
| `eng.pre-pr` | Fim | Variante B do fechamento (sem 🔴 pendente nem 🟡 herdada com `🔧 Corrigir`; só ⚪ sem decisão, ou também 🟡 com o critério de parada atingido): "Restam {c} lacunas ⚪… Como seguir?" (substitui as perguntas 2 e 4 do fechamento; com 🟡 sem decisão, o rótulo da primeira e da segunda opção varia conforme o gatilho: ver o "Fechamento" da `eng.pre-pr-rules.md`) | Aceitar as ⚪ e seguir para o PR · Corrigir as ⚪ e seguir para o PR · Corrigir antes do PR · Só gerar o relatório (como hoje) |
| `eng.pr` | Início | "O que fazer com o PR?" | Revisar o texto e publicar (como hoje) · Publicar sem revisar o texto · Só gerar os arquivos (o usuário abre o PR à mão; quem escolheu revisar também tem o `[Só gerar os arquivos]` na revisão da 4.2) |
| `eng.pr` | Fase 1.3, só com pendência da sessão sem resposta gravada (fase aberta, achado aberto da verificação ou lacuna 🔴 sem decisão) | "Restam {n} pendências sem resposta. Como seguir?" (depois da lista, com o comando que resolve cada uma) | Parar aqui para resolver · Seguir e registrar no PR (como hoje) |
| `eng.pr` | Fim | "O PR já foi aprovado e mergeado?" | Sim, rodar o `/eng.spec-consolidate --force` (publica e apaga os originais, sem `archive/`) · Ainda não (como hoje) · Sim, rodar o `/eng.spec-consolidate` · Sim, mas rodo o `/eng.spec-consolidate` depois |

Nas perguntas "Depois do work", "O que fazer com o plano?", no teto de rodadas, na variante B do fechamento do `eng.pre-pr`, nas ofertas de teste no navegador e de documentação do `eng.work`, na de corrigir os achados da verificação e na pergunta de merge do `eng.pr`, a opção "como hoje" não é a primeira (em "Depois do work", no teto, na variante B, nas duas ofertas do `eng.work` e na de corrigir os achados fica por último; na de merge, em segundo), por escolha de produto: as primeiras opções são as ações que o usuário mais quer. Na variante B, a #191 pede "Aceitar as ⚪ e seguir para o PR" como primeira opção (a recomendada), para lacunas menores não gerarem mais uma rodada; a segunda, "Corrigir as ⚪ e seguir para o PR" (#259), corrige pelo `/eng.work` e vai ao `/eng.pr` sem nova rodada, registrando isso no PR Brief. Mesmo assim, salvo na oferta de documentação (exceção da regra 1), é o fluxo que vale quando o usuário não escolhe. Na oferta de teste no navegador, o "Sim" vem primeiro só por ser a ação; o padrão continua o "Não, seguir sem testar (como hoje)", e a oferta nem é feita quando a entrega não tem frontend. Na de corrigir os achados, o "Sim" é a recomendada, e o "Não" vale quando o usuário não escolhe: os achados continuam abertos no `verification.md`. Na da tarefa que cresceu, não há opção "como hoje", porque a parada é nova: a primeira é a recomendada, e, sem escolha, vale "Parar aqui", sem commit. Na do lote que falhou, o caso é igual: sem escolha, vale "Parar aqui". No teto, "Parar e seguir para o PR" é a primeira (a recomendada), como o "Encerrar" do teto do discovery (#195). Na oferta de documentação, "Sim, gerar ou atualizar agora" é a primeira e o padrão, porque o Sim não grava nada sem aprovação (mostra a proposta antes); e a oferta nem é feita quando o diff desde a `Branch base:` já altera o guia de uso do repositório (`docs/`, `README` ou equivalente; o `CHANGELOG` sozinho não conta). Na pergunta de merge, o `--force` é a primeira (a recomendada), por ser o caminho mais usado; ele só roda com o clique explícito, e as travas do `/eng.spec-consolidate` (a de segredo e a pergunta de apagar a pasta da sessão) continuam. A última, "Sim, mas rodo o `/eng.spec-consolidate` depois", encerra sem chamar o comando e mostra os dois (`/eng.spec-consolidate {TASK_MANAGER_KEY}` e com `--force`). Na de pendências do `eng.pr` (#308), "Parar aqui para resolver" vem primeiro, porque seguir leva a pendência para o PR; sem resposta, nada é enviado.

**Com Advisor**, o `eng.start` não ganha pergunta nova: o Advisor decide as questões em aberto e o gate do fim segue a autonomia do `context.md`, como já estava, salvo se o passe crítico (Fase 4.4 do `eng.start`) abriu questão nova: nesse caso, como com autonomia `média` ou `baixa`, a aprovação explícita é obrigatória e é pedida pela pergunta "Aprovar o architecture.md?" da tabela. Na tarefa `pequeno`, ela é obrigatória sempre: não há `plan.md` para aprovar depois.

### Recomendado

- Mostre, na própria opção, o que muda na prática (ex.: "Todas de uma vez (6 de 6 tarefas)", "Um por tarefa (até 6 commits)").
- No `eng.work`, grave as escolhas no cabeçalho do `plan.md`; numa retomada, mostre-as em uma linha e siga, sem perguntar.

## Aprovação gravada

Fonte única da linha `Aprovado em:`; os outros arquivos apontam para cá. A conversa pode ser resumida, e a aprovação dada nela se perde; a linha fica no documento, e a Regra 0.4 do Gate 0 (`eng.gate0-rules.md`) a exige na etapa seguinte.

**Formas da linha**, no cabeçalho do documento (no `debug-report.md`, na seção "Próximo passo"):

| Situação | Linha |
|---|---|
| Ainda sem aprovação | `> **Aprovado em:** — (aguardando aprovação)` |
| A pessoa aprovou | `> **Aprovado em:** {AAAA-MM-DD} por {nome}: "{resposta}"` |
| Advisor com autonomia `alta`, sem pergunta à pessoa | `> **Aprovado em:** sem aprovação explícita (autonomia alta, Advisor)` |

- **`{nome}`:** o `USER` do `ENV.md` até o `@` (sem `@`, inteiro). Nunca o e-mail: o documento pode ir ao Central docs.
- **`{resposta}`:** a opção escolhida ou o texto livre, tal como foi dado, em uma linha. E-mail, senha ou token no texto livre vira `[removido]`.
- **`{AAAA-MM-DD}`:** a data local (`date +%F`).
- **Só nasce de uma resposta da pessoa.** Nunca grave a segunda forma por dedução, por silêncio ou porque o `Status:` diz `✅ Aprovado`. "Ajustar…" e "Parar aqui para revisar" não gravam.
- **`Status:`** (só no `architecture.md`) muda junto: `✅ Aprovado` só quando a pessoa aprovou (segunda forma); com "—" ou com a forma do Advisor, `🔄 Em Revisão`.
- **Documento antigo, sem a linha:** acrescente-a no fim do bloco do cabeçalho (as linhas com `>`), sem mexer no resto.
- **Vale só para o documento.** Não é o Sim da regra de ouro: push, PR, comentário e publicação continuam perguntando na hora (`eng.integrations-rules.md`).

**Mudança depois da aprovação.** Conta como mudança o que a pessoa aprovou:

| Documento | Conta | Não conta |
|---|---|---|
| `architecture.md` | Escopo, critérios de aceite, componentes, decisões e questões em aberto | Linha em "Ideias adiadas", histórico, correção de link ou de português |
| Passos do `architecture.md` (tarefa `pequeno`) | O mesmo que nas tarefas do `plan.md` | O mesmo que no `plan.md` |
| `plan.md` | Criar, tirar ou reordenar fase ou tarefa; mudar o que, onde ou como fazer, os critérios, o tipo da prova ou o que ela confere | Status, comentários de fase, linha em "Ideias adiadas", escolhas do início (`Execução:`, `Commits:`, `Depois do work:`), registro da execução (`Respondido durante a execução:`, `Subagentes enviados:`, `Último commit:`), nome real do teste na prova, variante detalhada do `Run`, `(a conferir)`, histórico, correção de link ou de português |
| `debug-report.md` | A correção proposta | O resto |

Quando algo que conta precisa mudar num documento já aprovado:

1. Pare, mesmo com "Todas de uma vez", e mostre o que muda em cada documento.
2. Faça **uma pergunta só**: **"Aprovar a mudança em {documentos}?"** → **Aprovar a mudança** / **Manter como está** / **Ajustar a mudança**. Se o comando já pede o ok da pessoa para essa mudança (critério, desvio do plano), é a mesma pergunta, e não outra.
3. Com a aprovação, mude o texto e troque a linha antiga pela nova, com a data e a resposta de agora, em todos os documentos que mudaram. Sem ela, nada muda e a linha antiga fica.

**Questão nova decidida pelo Advisor** (no `eng.plan` ou no `eng.work`): com autonomia `alta`, a linha antiga dá lugar à terceira forma, sem pergunta; com `média` ou `baixa`, valem os três passos acima.

**Limite:** quem edita o documento à mão não passa por aqui, e a linha antiga fica. Se você notar a edição, avise e peça a aprovação.

## Exceções

- O usuário pode dar as escolhas em texto livre ("faça todas as fases, um commit, direto ao PR"); valem como as respostas das perguntas correspondentes. É o "Escape Hatch" de `eng-rules.md` ("o usuário pode sempre fazer override de qualquer regra contextual com instrução explícita").

## Referências

- `workflows/engineering/eng.{start,plan,work,pre-pr,pr}.md`
- `rules-on-demand/engineering/eng.gate0-rules.md` (Regra 0.4: a etapa seguinte exige a aprovação gravada)
- `rules/engineering/eng-rules.md` (`MAX_AI_EXECUTION_PERCENTAGE`)
- `rules/product/prod-rules.md` (formato sem `AskUserQuestion`)
