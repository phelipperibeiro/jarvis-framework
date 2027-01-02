# Regras do Workflow Pre-PR

## Propósito

O workflow `pre-pr` valida a branch antes de abrir um Merge Request — revisão de código, testes, documentação e qualidade.

**Segurança:** leia `$IDE/rules-on-demand/engineering/eng.security-rules.md`, seção "Fase: eng.pre-pr", e aplique-a no `gate-checklist.md` (checklist e label `security` no PR Brief).

---

## ⛔ Gate 0: Pré-requisitos Obrigatórios

Antes de qualquer ação, leia `$IDE/rules-on-demand/engineering/eng.gate0-rules.md` e aplique as Regras 0.1 (chave da tarefa), 0.2 (branch protegida) e 0.3 (a branch contém a chave, no padrão da skill `eng-global-branch`). Se qualquer condição falhar, o workflow para imediatamente.

---

## Regras de Validação

### Só revisar

O `eng.pre-pr` **aponta lacunas e não corrige nada**: não altera código, não escreve testes, não atualiza documentação e não publica no Central docs. Fora o relatório, só o `proofs.md` da sessão é regravado, pelo `jarvis eng-global-proofs`, e o `lessons.json` recebe as lições que a pessoa aprovar, pelo `jarvis eng-global-lessons add`. Quem decide o que ajustar é o usuário.

### Escopo de Análise

Avaliar **apenas** as mudanças da branch atual em relação à branch base (`Branch base:` do `architecture.md`; sem ele, perguntar):

```bash
git diff {BRANCH_BASE}...HEAD
```

Da rodada 2 em diante, cada gate roda só se o diff desde o `Commit:` da rodada anterior tocar o que ele lê (seção "Rodada incremental" da `eng.pre-pr-rodadas-rules.md`). Os agentes dos itens 1, 2, 3 e 9 revisam só esse diff e as lacunas pendentes do item deles; as exceções, e o agente único para diff pequeno, estão na mesma seção.

### Evidências Obrigatórias

Cada lacuna cita onde está (`arquivo:linha` com o trecho) ou o comando que a revelou e o resultado, **e o que a derrubaria** (coluna Refutação). Antes de gravar, o passe crítico (seção "Passe crítico" do `eng.pre-pr.md`) remove a lacuna cuja refutação se sustenta e rebaixa a que pesa menos do que a severidade dada.

---

## Saída Final Obrigatória

O workflow **deve sempre** terminar com:

1. **`gate-checklist.md`** em `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/`, com todas as seções do modelo do `eng.pre-pr.md`, inclusive os desvios da arquitetura (`DESVIO-ARQ`). É sempre a rodada mais recente: ao rodar de novo na mesma sessão, a anterior é preservada (`eng.pre-pr-rodadas-rules.md`), nunca sobrescrita nem apagada.
2. **Decisões do usuário** gravadas na coluna Decisão, pela seção "Fechamento".
3. **Pergunta** (`AskUserQuestion`) sobre registrar o resultado como comentário no card (passo 3 do "Fechamento"). Nunca publicar sem a resposta. Freelance: não pergunta, só na sessão.
4. **Aguardar permissão explícita** do usuário para prosseguir para `/eng.pr`.

---

## Fechamento

**Critério de parada.** Calcule-o depois dos gates e antes de gravar o relatório, e grave a linha `Critério de parada:` no Resumo. Ele não impede a rodada de rodar nem de gravar o relatório: muda só o que o fechamento mostra e pergunta. Parecido com o orçamento de etapas do `ReAct` e com o do `/eng.debug` (ver #171).

- **Teto de rodadas**, pela `urgencia` do `context.md` (o mesmo campo do orçamento do `/eng.debug`): `alta` 3 · `normal` 5 · `baixa` 8; sem `context.md`, vale `normal`. Atingido quando o `Rodada:` desta rodada é igual ou maior que o teto.
- **Rodada sem lacuna nova** (da rodada 2 em diante, e só se os gates de código e de cobertura de testes, itens 2 e 3, rodaram nesta rodada; o item 3 dispensado pelo `verification.md` conta como rodado): nenhuma lacuna 🔴 ou 🟡 desta rodada é nova. Nova é a que não aparece na "Resolução da rodada anterior" como `Ainda presente` ou `Não reavaliada`. Atingido, leva à variante B (abaixo), mas não aceita 🟡 sozinho: só o teto aceita 🟡; com este gatilho, as 🟡 sem decisão são decididas uma a uma na própria variante B.
- **Aviso de teto:** sempre que o teto for atingido e houver lacuna pendente, de qualquer severidade, comece a mensagem do passo 1 com: "⚠️ Teto de {T} rodadas da urgência `{u}` atingido; as pendências seguem abertas. A seguir: parar ou mais uma rodada (cada rodada a mais fica registrada no PR)."

Lacuna **pendente** é a sem decisão ou a herdada com `🔧 Corrigir`, inclusive as copiadas como "(não reavaliada nesta rodada)". Uma decisão herdada nunca é trocada por outra opção da variante B. O passo 2 tem duas variantes:

| Situação | Variante |
|---|---|
| Nenhuma 🔴 pendente, nenhuma 🟡 herdada com `🔧 Corrigir`, há lacuna sem decisão, e as sem decisão são só ⚪, ou também 🟡 com o critério de parada atingido (teto ou rodada sem lacuna nova) | **B** (severidade como gatilho) |
| Qualquer outro caso (inclusive sem lacuna pendente) | **A** (as perguntas de sempre) |

Com o teto atingido e lacuna pendente, a **pergunta do teto** (depois do passo 1) escolhe o caminho; nada muda dentro das variantes.

1. Mostre o semáforo, o resumo e a lista de lacunas por severidade, com o consolidado de links da sessão (regra 5 de `eng.transitions-rules.md`: tudo o que já existe, com o `gate-checklist.md` novo e, antes dele e em ordem, as rodadas anteriores `gate-checklist-rodada-{N}.md`; o atual leva a nota "rodada {N}, atual").
   **Lições para as próximas tarefas.** Da rodada 2 em diante, logo depois da mensagem e antes de qualquer outra pergunta deste fechamento, cujas opções não mudam.
   - **Só serve** a lacuna 🔴 ou 🟡 com situação `Corrigida` na "Resolução da rodada anterior" deste relatório. O lugar é o relatório em que ela apareceu, como `gate-checklist-rodada-1.md#Código-2`. Fica de fora a que o `/eng.work` já propôs: a resposta está em `Respondido durante a execução:` do `plan.md` (na tarefa `pequeno`, do `architecture.md`).
   - **Sem nenhuma:** siga sem propor e sem chamar o `add`.
   - **Com alguma:** leia `$IDE/rules-on-demand/engineering/eng.lessons-rules.md`, siga "Propor" e "Perguntar e gravar" e grave só depois de **Gravar todas** ou **Escolher quais**. Se `eng-global-lessons` não aparece em `jarvis --help`, mostre o aviso de uma linha da regra e siga.

   **Pergunta do teto.** Só quando o teto foi atingido e há lacuna pendente: na rodada que atinge o teto e em cada uma acima dele (sem pendência, o passo 4 já pergunta como seguir). Antes do passo 2, pergunte com `AskUserQuestion`: **"Teto de {T} rodadas da urgência `{u}` atingido. Como seguir?"**
   - **Parar e seguir para o PR** (a primeira, a recomendada): segue o passo 2 pela tabela das variantes: quando ela dá B, é a variante B, como hoje; quando dá A com 🔴 pendente ou 🟡 herdada com `🔧 Corrigir`, é a variante A direto em "Decidir uma a uma": cada 🔴 e 🟡 vira `🔧 Corrigir` ou `👍 Aceitar` com o motivo, nunca em bloco, e o passo 4 vale como na variante A; quando dá A só por ⚪ herdadas com `🔧 Corrigir`, não há o que decidir: pula o passo 2 e segue nos passos 3 e 4. As pendências seguem no PR Brief.
   - **Mais uma rodada**: se a tabela dá A, segue a variante A (as perguntas de sempre; quando dá A só por ⚪ herdadas com `🔧 Corrigir`, não há o que decidir: pula o passo 2 e segue nos passos 3 e 4, e o "Corrigir as lacunas agora" do passo 4 chama o `/eng.work`); se dá B (só ⚪, ou também 🟡 com o critério atingido, sem 🔴 pendente), não abre a variante B: marca as lacunas sem decisão como `🔧 Corrigir`, como o "Corrigir antes do PR" da B, e, depois do passo 3, chama o `/eng.work {TASK_MANAGER_KEY}` (ou mostra o comando). O que ficar `🔧 Corrigir` é corrigido pelo `/eng.work` (no "Depois do work", escolha "Rodar o `/eng.pre-pr`") ou à mão, e o `/eng.pre-pr` roda de novo: a rodada seguinte fica além do teto.
   - **Só gerar o relatório (como hoje)** (a última): o comando termina sem os passos 2, 3 e 4. É o fluxo que vale quando a pessoa não escolhe.

   Grave a escolha na linha `Critério de parada:` do relatório (`escolha no teto: parar | mais uma rodada | só o relatório`), atualizando a linha já gravada, antes de seguir.

   Rodada além do teto: se a linha `Critério de parada:` da rodada anterior (a do arquivo renomeado) traz `escolha no teto: mais uma rodada` ou `rodadas … além do teto`, ou se o `Rodada:` desta é maior que o teto, a linha desta rodada acrescenta `rodadas {T+1} a {N} além do teto, por decisão da pessoa` (a faixa vai da primeira rodada acima do teto até esta). O PR Brief repete a faixa na linha "Rodadas do pre-pr". Sem pergunta do teto nesta rodada (sem pendência), a linha não leva `escolha no teto`.

2. Peça as decisões com `AskUserQuestion`, depois da mensagem em markdown do passo 1 (com o link clicável).

   **Variante A.** Se o gatilho "sem lacuna nova" foi atingido (há 🔴 pendente ou 🟡 herdada com `🔧 Corrigir`, senão seria a B), comece com: "ℹ️ Nenhuma 🔴 ou 🟡 nova nesta rodada: as pendentes são as da rodada anterior." Pergunta: **"O que fazer com as {n} lacunas encontradas ({a} 🔴 bloqueadoras, {b} 🟡 importantes)? Relatório: gate-checklist.md."**
   - **Corrigir todas antes do PR:** marca as {n} como "🔧 Corrigir"; você corrige à mão ou com o `/eng.work`.
   - **Corrigir só as bloqueadoras 🔴:** marca as 🔴 sem decisão como "🔧 Corrigir"; as 🟡 sem decisão ficam "👍 Aceitar", com um motivo só, pedido uma vez. As lacunas herdadas continuam "🔧 Corrigir".
   - **Decidir uma a uma:** mostra cada lacuna 🔴 e 🟡 (as herdadas já com "🔧 Corrigir") e você escolhe "🔧 Corrigir" ou "👍 Aceitar" (com o motivo), com `AskUserQuestion` por lacuna.
   - **Só gerar o relatório (vou analisar com calma):** não registra decisão agora; a coluna **Decisão** fica vazia (exceto as decisões herdadas), o `gate-checklist.md` fica na sessão para você analisar e o comando termina sem as perguntas 3 e 4. Rode o `/eng.pre-pr` de novo (este relatório é preservado como `gate-checklist-rodada-{N}.md`), ou preencha o arquivo à mão, quando decidir.

   **Variante B.** A resposta já decide como seguir, e o passo 4 não é feito. Pergunta: **"Restam {lista} sem decisão{ (motivo)}. Relatório: gate-checklist.md. Como seguir?"**, com `{lista}` = "{c} lacunas ⚪", "{c} ⚪ e {b} 🟡" ou "{b} 🟡" (sem termo em zero) e o motivo, quando há 🟡: "teto de {T} rodadas atingido" ou "nenhuma 🔴 ou 🟡 nova nesta rodada" (com os dois gatilhos atingidos, vale o teto).
   - **Aceitar as ⚪ e seguir para o PR** (é a primeira opção, a recomendada). Grava `👍 Aceitar: aceito no fechamento da rodada {N}` nas ⚪ sem decisão; depois do passo 3, chame o `/eng.pr {TASK_MANAGER_KEY}` (ou mostre o comando). O rótulo muda conforme o caso:
     - com 🟡 sem decisão e o **teto** atingido: "Aceitar as 🟡 e as ⚪ e seguir para o PR" (ou "Aceitar as 🟡 e seguir para o PR", sem ⚪); as 🟡 levam `👍 Aceitar: teto de rodadas atingido na rodada {N}`;
     - com 🟡 sem decisão e só o gatilho **sem lacuna nova**: "Aceitar as ⚪ e decidir as 🟡 uma a uma" (ou "Decidir as 🟡 uma a uma", sem ⚪); cada 🟡 é perguntada com `AskUserQuestion` (🔧 Corrigir ou 👍 Aceitar com o motivo); as ⚪ mantêm o Aceitar já gravado; depois do passo 3, chame o `/eng.work {TASK_MANAGER_KEY}` se alguma 🟡 ficou `🔧 Corrigir`, senão o `/eng.pr {TASK_MANAGER_KEY}` (ou mostre o comando);
     - com ⚪ herdadas em `🔧 Corrigir`, o rótulo acrescenta "({h} ⚪ seguem em 🔧 Corrigir)": elas mantêm a decisão e vão como pendências no PR Brief.
   - **Corrigir as ⚪ e seguir para o PR:** corrige as pendentes e vai direto ao PR, sem nova rodada do `/eng.pre-pr`. Marca as sem decisão como `🔧 Corrigir` (as herdadas em `🔧 Corrigir` já estão marcadas e entram junto, sem trocar a decisão delas) e insere no PR Brief já gravado, na posição do modelo (depois de "Ajustes antes da aprovação"), a linha `- Mandadas corrigir depois da rodada {N}, sem nova rodada do pre-pr: {lista}`, com todas as pendentes, inclusive as {h} ⚪ herdadas; a descrição da opção na pergunta também cita as {h} herdadas. "Mandadas corrigir", e não "corrigidas": a linha é gravada antes do `/eng.work`, e vale mesmo se ele parar no meio. Depois do passo 3, chame o `/eng.work {TASK_MANAGER_KEY}` (ou mostre o comando) com a instrução "corrigir as lacunas {lista} (`🔧 Corrigir` no gate-checklist.md) e, no 'Depois do work', rodar o `/eng.pr`": é a escolha da própria pessoa e vale como a resposta ao "Depois do work"; o `/eng.work` troca a escolha gravada no "Depois do work" por "Rodar o `/eng.pr`" e mantém as outras, sem perguntar. Quem chama o `/eng.pr` é o `/eng.work`: o controle não volta ao `/eng.pre-pr`. O rótulo muda conforme o caso:
     - com 🟡 sem decisão (pelo teto ou pela rodada sem lacuna nova): "Corrigir as 🟡 e as ⚪ e seguir para o PR" (ou "Corrigir as 🟡 e seguir para o PR", sem ⚪); as 🟡 também viram `🔧 Corrigir` e entram na linha do PR Brief, que avisa o revisor de que foram mandadas corrigir sem revalidação.
   - **Corrigir antes do PR:** marca as sem decisão como `🔧 Corrigir`; depois do passo 3, chame o `/eng.work {TASK_MANAGER_KEY}` para as pendentes (ou mostre o comando).
   - **Só gerar o relatório (vou analisar com calma):** como na variante A; o comando termina sem os passos 3 e 4. É a opção que mantém o fluxo de hoje e a que vale quando a pessoa não escolhe.

   Grave as decisões na coluna **Decisão** como `🔧 Corrigir` ou `👍 Aceitar: motivo` (a opção "Corrigir … e seguir para o PR" grava `🔧 Corrigir`, sem motivo). As opções acima valem só para as lacunas sem decisão, exceto "Decidir uma a uma", que também deixa mudar as herdadas 🔴 e 🟡 (as ⚪ herdadas mudam à mão); as herdadas entram em `{n}` e, conforme a severidade, em `{a}` ou `{b}`.
3. **Modo freelance (`TASK_MANAGER` vazio):** não pergunte; o relatório fica só na sessão. **Com board**, pergunte com `AskUserQuestion` (nunca publique sem a resposta): **"Registrar o resultado do `/eng.pre-pr` como comentário no card {TASK_MANAGER_KEY}?"**
   - **Não, manter só na sessão (como hoje):** nada é enviado ao card (o texto fica no `gate-checklist.md`).
   - **Sim, só o resumo:** `/eng-global-task-comment {TASK_MANAGER_KEY}` com o semáforo, o resumo e as lacunas 🔴 com a decisão de cada uma.
   - **Sim, o relatório completo:** `/eng-global-task-comment {TASK_MANAGER_KEY}` com o conteúdo do `gate-checklist.md`.

   O texto vai para fora do workspace: converta os links pela regra 6 de `doc-links-rules.md` (URL absoluta; sessão e `$JARVIS_DOCS` em texto).
4. Próximo passo (só na variante A do passo 2): corrigir o que foi marcado "🔧 Corrigir" (à mão ou com o `/eng.work`) e rodar o `/eng.pr`, que usa o PR Brief deste relatório. Antes, escreva uma mensagem em markdown com o consolidado de links da sessão (regra 5) e o resumo; depois pergunte com `AskUserQuestion` (`eng.transitions-rules.md`):
   - **Com {n} lacunas marcadas "🔧 Corrigir"** — **"O `/eng.pre-pr` encontrou {n} lacunas a corrigir ({a} 🔴, {b} 🟡). Leia o gate-checklist.md com calma e responda quando decidir. Como seguir?"**
     - **Corrigir as lacunas agora:** chame o `/eng.work {TASK_MANAGER_KEY}` para as {n} lacunas (ou mostre o comando).
     - **Parar aqui para corrigir à mão (como hoje):** o comando termina.
     - **Abrir o PR assim mesmo:** chame o `/eng.pr {TASK_MANAGER_KEY}`; as {n} pendências seguem registradas no PR Brief.
   - **Sem lacunas a corrigir** — **"Relatório sem lacunas a corrigir (gate-checklist.md). Como seguir?"**: **Abrir o PR agora** (chame o `/eng.pr {TASK_MANAGER_KEY}`) / **Parar aqui (como hoje)**.

**Linha `Aprovado em:` do relatório.** Assim que a pessoa escolher seguir para o PR, e antes de chamar o próximo comando, grave data, nome e resposta no cabeçalho do `gate-checklist.md` (forma da linha em `eng.transitions-rules.md`, "Aprovação gravada"):

- **Gravam:** "Abrir o PR agora", "Abrir o PR assim mesmo" e, na variante B, as opções que terminam no `/eng.pr` ("Aceitar … e seguir para o PR" e "Corrigir … e seguir para o PR"). Em "decidir as 🟡 uma a uma", grave só depois da última resposta, e só se nenhuma 🟡 ficou `🔧 Corrigir`.
- **Não gravam:** as demais. A linha fica em "—".
- **Rodada nova começa em "—":** a aprovação da anterior fica no arquivo renomeado e não passa para esta.
- É um registro, e não uma trava: o `eng.pr` não exige a linha, e ela não vale como o Sim do push e do PR.
