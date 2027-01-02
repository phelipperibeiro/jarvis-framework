---
description: Gera o pull-request.md na sessão e, com o Sim do usuário, faz o push e abre o merge request (MR)
auto_execution_mode: 3
agent: "$IDE/agents/engineering/eng.agent.md"
rules_file: "$IDE/rules-on-demand/engineering/eng.pr-rules.md"
template_file: "$IDE/templates/engineering/PR-template.md"
recommended_model: claude-sonnet-5
---

# Pull Request / Merge Request

Este comando **gera o `pull-request.md` na sessão e, com a escolha de publicar da Fase 0 (regra de ouro), faz o push e abre o Merge Request**. A branch e os commits vêm do `eng.start` e do `eng.work`.

> 📋 **Rules**: `$IDE/rules-on-demand/engineering/eng.pr-rules.md` — **antes de começar, leia esse arquivo e siga-o**: ele não é carregado automaticamente no início da sessão.
> 🔒 **Segurança:** antes de começar, leia `$IDE/rules-on-demand/engineering/eng.security-rules.md`, seção "Fase: eng.pr (Merge)", e siga-a.
> 📤 **Template**: `$IDE/templates/engineering/PR-template.md`
> 🔀 **Transições**: `$IDE/rules-on-demand/engineering/eng.transitions-rules.md` — perguntas de início e de fim deste comando (a opção padrão mantém o fluxo de sempre).
>
> 🔗 **Links**: antes de escrever o `pull-request.md`, leia `$IDE/rules-on-demand/doc-links-rules.md` e siga-a: toda citação com lugar exato (requisito, documento, código, card, PR) vira link. O PR sai do workspace: siga a regra 6 (URL absoluta para issue, PR, card e código no `blob/{sha}`; sessão e `$JARVIS_DOCS` em texto).

## Skills recomendados

- **pr**: siga o playbook do skill para padronizar branch, commits e MR.
  - Arquivo: `$IDE/skills/eng-global-pr/SKILL.md`
- **eng-qa** (tema 16, análise de cobertura da branch): se precisar validar lacunas de testes antes de abrir o MR.
  - Arquivo: `$IDE/skills/eng-qa/references/16-cobertura-da-branch.md`
- **eng-qa** + a especialização registrada em `QA_SPECIALIZATIONS` (se houver uma): para validar fluxos de usuário críticos ou executar testes automatizados antes de abrir o MR.
  - Arquivo: `$IDE/skills/eng-qa/SKILL.md`
- **eng-global-docs-write**: se houver necessidade de atualizar documentação junto do PR.
  - Arquivo: `$IDE/skills/eng-global-docs-write/SKILL.md`

## Agentes recomendados (opcional)

- **eng.qa.test-planner**: para análise detalhada de cobertura antes do MR.
  - Arquivo: `$IDE/agents/engineering/qa/eng.qa.test-planner.md`
  - Quando usar: Se houver dúvidas sobre cobertura de testes ou mudanças significativas.

### Skills invocados durante o workflow

| Passo | Skill | Condição |
|-------|-------|----------|
| Cabeçalho (agente) | `eng.agent` (agente) | Sempre — identidade do workflow |
| Skills recomendados | `/eng-global-pr` | Sempre — seguir o playbook do skill para padronizar branch, commits e MR |
| Skills recomendados | `/eng-qa` | Se for preciso validar lacunas de testes antes de abrir o MR (tema 16, análise de cobertura da branch) |
| Fase 1 › 1.2 Executar Testes Automatizados (Opcional) | `/eng-qa` + `QA_SPECIALIZATIONS` | Passo opcional, recomendado em mudanças significativas |
| Skills recomendados | `/eng-global-docs-write` | Se houver necessidade de atualizar documentação junto do PR |
| Agentes recomendados (opcional) | `eng.qa.test-planner` (agente) | Se houver dúvidas sobre cobertura de testes ou mudanças significativas |
| Fase 4 › 4.4 Criar MR/PR pela CLI | `jarvis vcs create-merge` (CLI do Jarvis → `gh`/`glab`) | Só se a escolha da Fase 0 for publicar (4.3): abre o MR/PR pela cadeia de `eng.integrations-rules.md`, pelo host do `origin` |
| Fase 5 › 5.2 Link do MR | `/eng-global-task-comment` | Depois de o MR ser criado (só ao publicar, 4.3): um único comentário no card com o link do MR, só com o Sim da pergunta (regra de ouro), seguindo o Passo 6 do skill `eng-global-pr` (freelance: registra no `task-log.md`) |

---

## Entrada

<task_manager_key>
#$ARGUMENTS
</task_manager_key>

Ler `TASK_MANAGER` do `$IDE/ENV.md`. Seguir `$IDE/rules/engineering/eng.integrations-rules.md`.

**Se não receber argumentos**, perguntar e **aguardar**:

- `TASK_MANAGER` vazio → *Qual o seu número de controle para esta tarefa? (ex: F-042)*
- `TASK_MANAGER` preenchido → *Qual o id do card no {TASK_MANAGER}?*

> A branch de destino é a **`Branch base:`** gravada no cabeçalho do `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/architecture.md` pelo `eng.start`. Só perguntar (`main`, `dev` ou Outro) se o campo não existir.
> 💡 A branch de feature já foi criada no `eng.start`. Este workflow apenas faz push e abre o MR.

---

## Fase 0: O que fazer com o PR (`eng.transitions-rules.md`)

Pergunte com `AskUserQuestion`: **"O que fazer com o PR?"**
- **Revisar o texto e publicar (como hoje):** gera o `pull-request.md`, você aprova, ajusta ou escolhe `[Só gerar os arquivos]` (4.2) e, com a aprovação, faz o push e abre o PR (4.4). A aprovação do texto é a confirmação da publicação.
- **Publicar sem revisar o texto:** gera o `pull-request.md` (4.1), faz o push e abre o PR (4.4) sem a revisão (4.2); você ajusta o texto direto no PR.
- **Só gerar os arquivos:** gera o `pull-request.md` (4.1), mostra para revisão (4.2) e não faz push nem abre o PR; você abre à mão. A Fase 7 gera o `daily.md` mesmo assim.

## Fase 1: Validação Pré-PR

**Conferência com o git.** Antes de rodar qualquer comando abaixo, leia `$IDE/rules-on-demand/engineering/eng.reconcile-rules.md` e siga-a: os testes têm de rodar na branch certa. Aqui ela só mostra: o `plan.md` não muda. Se houver mudança sem commit, faça agora a pergunta da 2.3, antes de conferir ou rodar as provas: elas têm de conferir o commit que vai no PR.

### 1.1 Executar Testes, Build, Tipos e Lint

**Tarefa `pequeno` sem `plan.md`** (`tamanho` do `context.md`): onde este comando diz plano ou `plan.md`, vale a seção "Passos" do `architecture.md` ("Documento por tamanho" de `$IDE/rules-on-demand/engineering/eng.start-rules.md`). O documento curto é o esperado: a falta do `plan.md` e das outras seções não é problema.

**Provas primeiro.** Quando o plano tem `Prova:`, veja o `proofs.md` da sessão, para todos os repositórios que a branch altera:

- **Está em dia e verde:** o `Escopo:` é `plano inteiro`, o `Resultado:` é ✅ e, em cada repositório, o `Commit:` é o `HEAD` e a linha "Mudança sem commit" diz `nenhuma`. Use o resultado gravado e não rode nada do que as provas cobrem. Mostre uma linha: `✅ Provas lidas do proofs.md ({contagem do Resultado}, commit {sha}).`
- **Não está em dia, ou não existe:** rode `jarvis eng-global-proofs {TASK_MANAGER_KEY}` uma vez e mostre a linha de resultado que ele imprime. O que acabou de rodar vale, mesmo com arquivo deixado fora do PR (2.3).
- **Fora das provas:** se nenhuma prova usa o `Run` de um repositório tocado, rode-o uma vez; se ele não tem prova nenhuma ou só tem prova `manual:`, rode também o `Build`.
- **Prova ou comando do `Build` vermelho, no que foi lido ou no que rodou:** pare aqui, antes do push, e mostre o que falhou. Vermelho não é pendência: a 1.3 não oferece seguir com ele. Depois da correção (1.2), volte ao começo da Fase 1.
- **Sem `Prova:` no plano, sem o comando** (`eng-global-proofs` não aparece em `jarvis --help`) **ou com saída 2:** siga o caminho abaixo. Nos dois últimos casos, avise antes: `ℹ️ Provas não conferidas pelo jarvis eng-global-proofs ({comando ausente | motivo da saída 2}): rodo os comandos do plano.` Plano sem aprovação não é aprovado aqui.

**Caminho sem as provas.** Rode os comandos do cabeçalho do `plan.md` (`Comandos de {repo}`), um de cada vez, na pasta indicada no bloco: cada `Run` e, no `Build`, cada comando separado por `;`. Com mais de um repositório, os de todos os que a branch altera.

- **Qualquer falha para aqui.** Não troque o comando por outro nem esconda a saída.
- **`Run: nenhum (conferência manual)`:** mostre o que a tabela "Camadas e testes" manda conferir à mão e registre "sem testes automatizados"; não diga que os testes passaram. `Build: nenhum`: nada a rodar.
- **`plan.md` ausente ou sem esses comandos** (anterior a eles): mostre o aviso abaixo, uma vez, e siga esta ordem: o bloco "Comandos do projeto" do `context.md`; a busca de `$IDE/skills/jarvis-context-detect/SKILL.md`, seção 2.6 "Comandos do Projeto"; a pergunta. Nunca invente o comando nem altere o plano antigo. Guarde a resposta da pessoa no bloco "Comandos do projeto" do `context.md` (crie o bloco se faltar), com a origem `informado pelo usuário`, para não perguntar de novo; sem `context.md`, ela vale só para esta execução.

```
ℹ️ plan.md sem os comandos do projeto: procuro no context.md e nos arquivos do repositório; o que não achar, pergunto.
```

### 1.2 Executar Testes Automatizados (Opcional)

Para mudanças significativas, use a base [eng-qa](../../skills/eng-qa/SKILL.md) (ou a especialização registrada em `QA_SPECIALIZATIONS`, se houver uma) para validar os cenários afetados pelo diff antes de abrir o MR.

> **Nota**: Este passo é opcional mas recomendado para mudanças significativas.

**Se qualquer validação falhar:**
→ Corrigir os problemas antes de prosseguir
→ Informar o usuário sobre os erros

### 1.3 Pendências

Com as provas verdes, junte o que a sessão ainda tem aberto, sem corrigir nada aqui. Documento que não existe não é pendência.

| Pendência | Onde ler | Já respondida quando | Comando que resolve |
|---|---|---|---|
| Fase ou tarefa (na tarefa `pequeno`, passo) que não está `[Completada ✅]` | `plan.md` (ou "Passos" do `architecture.md`) | Nunca: é sempre perguntada | `/eng.work {TASK_MANAGER_KEY}` |
| Achado `aberto` | Coluna "Fechado em" do `verification.md` | `Respondido durante a execução:` cita o número do achado | `/eng.work {TASK_MANAGER_KEY}` |
| Lacuna 🔴 sem decisão | Coluna "Decisão" do `gate-checklist.md` (a rodada mais recente) | Nunca: é sempre perguntada | `/eng.pre-pr {TASK_MANAGER_KEY}` |
| Lacuna 🔴 com `🔧 Corrigir`, mostrada como "marcada para corrigir, sem confirmação" | O mesmo `gate-checklist.md` | O relatório tem a aprovação gravada ("Aprovação gravada" de `eng.transitions-rules.md`) | `/eng.pre-pr {TASK_MANAGER_KEY}` |

Lacuna 🔴 com `👍 Aceitar: motivo` já está decidida e não entra na lista. Na dúvida se a resposta gravada é daquela pendência, ela não vale: pergunte. Cada fase aberta conta como uma pendência, com as tarefas abertas dela na mesma linha.

- **Nenhuma pendência:** mostre `✅ Nenhuma pendência na sessão.` e siga, sem pergunta.
- **Com pendência:** liste todas numa mensagem só, uma por linha, com o comando que resolve cada uma e, nas já respondidas, `(já aceita)`.
  - **Todas já respondidas:** siga, sem perguntar de novo.
  - **Alguma sem resposta:** faça **uma** pergunta com `AskUserQuestion`, com qualquer escolha da Fase 0, citando só as que não têm resposta: **"Restam {n} pendências sem resposta. Como seguir?"**
    - **Parar aqui para resolver:** o comando termina, e nada é enviado.
    - **Seguir e registrar no PR (como hoje):** o comando continua.

  Sem resposta, não há push nem PR.
- **O que segue vai para o PR:** toda pendência da lista, perguntada agora ou já aceita, entra em "Pendências aceitas" do `pull-request.md` (4.1).

**Avisos**, uma linha cada, sem pergunta e sem ir para o PR:

- sessão sem `gate-checklist.md`: `ℹ️ O /eng.pre-pr não rodou nesta tarefa.`
- prova `manual:` marcada `(a conferir)` no plano: `ℹ️ Provas manuais a conferir: {tarefas}.`
- `architecture.md` ou `plan.md` (na tarefa `pequeno`, só o `architecture.md`) sem a aprovação gravada, ou com a forma do Advisor ("Aprovação gravada" de `eng.transitions-rules.md`): `ℹ️ {documento} sem aprovação explícita.`

---

## Fase 2: Verificar Branch

> 🌿 **GitFlow**: a branch foi criada no `eng.start` e os commits foram feitos pelo `eng.work`.
> Esta fase apenas verifica que estamos na branch correta antes do push.

### 2.1 Verificar Branch Ativa

A branch de feature foi criada no `eng.start`. Verificar:

```bash
git branch --show-current
```

A branch segue o padrão da skill `eng-global-branch` (criada no `eng.start`): com card, contém o `{TASK_MANAGER_KEY}`.

**Cenários:**

| Situação | Ação |
|----------|------|
| É a `Branch:` do `architecture.md` | ✅ Prosseguir |
| É outra, mesmo com o `{TASK_MANAGER_KEY}` no nome | **Pare e pergunte** ("O que fazer" da `eng.reconcile-rules.md`). Não troque de branch sozinho: mostre a gravada (`{NOME_DA_BRANCH}`, o `Branch:` do `architecture.md`) e deixe a pessoa decidir |

### 2.2 Confirmar Branch de Destino

Branch de destino: a **`Branch base:`** do `architecture.md` (`{BRANCH_BASE}`). Sem o campo, pergunte com `AskUserQuestion` (`main`, `dev` ou Outro); não presuma.

> ⚠️ **Nunca fazer push direto para `main` ou `master`** sem confirmação explícita do usuário.

### 2.3 Verificar Commits da Branch

```bash
git log {BRANCH_BASE}..HEAD --oneline
```

Deve listar os commits das fases implementadas no `eng.work`.

**Esta pergunta é feita no começo da Fase 1**, antes das provas. Aqui, só pergunte de novo se surgiu mudança depois dela (por exemplo, a correção de um teste vermelho). Nesse caso, se a resposta gerar commit, volte à 1.1: as provas precisam ser do novo `HEAD`.

**Se houver mudanças não commitadas** (ex: ajuste manual fora do `eng.work`, ou correção da Fase 1), liste os arquivos e pergunte com `AskUserQuestion`, com qualquer escolha da Fase 0, inclusive "Publicar sem revisar o texto": **"Há mudança sem commit: {arquivos}. O que fazer?"**

- **Commitar e incluir no PR:** um commit com esses arquivos, como abaixo.
- **Deixar fora do PR:** os arquivos ficam no diretório de trabalho. Se algum for código, avise que os testes da Fase 1 rodaram com ele e registre os arquivos em "Pendências aceitas" (4.1).
- **Parar aqui:** o comando termina, e nada é enviado.

Nunca commite nem descarte sem essa resposta.

```bash
# Só com "Commitar e incluir no PR". Adicionar arquivos individualmente (NUNCA git add .)
git add {arquivo1} {arquivo2}
git commit -m "{TASK_MANAGER_KEY} chore: ajustes pré-PR

Refs: {TASK_MANAGER_KEY}"
```

---

## Fase 3: Push

> ⚠️ O push só acontece **depois da escolha de publicar** (Fase 0 e 4.3). Esta fase descreve o comando; ele roda dentro da publicação.

### 3.0 Conferir marcas de IA (só com `ARTIFACT_STYLE=human-generated`)

Antes do push, siga `$IDE/rules/artifact-style-rules.md`: nada publicado leva marca de IA ou da IDE.

```bash
TERMOS='co-authored-by|generated with|claude|anthropic|chatgpt|openai|copilot|\bIA\b|\bAI\b|sub-?agent|advisor'
RANGE=$(git rev-parse --abbrev-ref @{u} >/dev/null 2>&1 && echo '@{u}..HEAD' || echo '{BRANCH_BASE}..HEAD')
git log --format='%h %B' $RANGE | grep -inE "$TERMOS"
grep -inE "$TERMOS" $SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/pull-request.md
```

Revise cada ocorrência antes de remover: a busca é larga e pode achar texto legítimo (ex.: `ai-generated`, um link para o PR, "advisor" dentro de uma URL como `eng.advisor.agent.md`; isso só é legítimo quando o PR mexe no próprio arquivo do framework).

- **Nada encontrado (ou só falsos positivos):** siga para o push.
- **No `pull-request.md`:** remova os trechos (o texto aprovado na 4.2 muda só nisso e no sha dos links, abaixo).
- **Nas mensagens de commit:** reescreva **só os commits de `$RANGE`** (ainda não enviados), sem modo interativo, por exemplo, com `{ref}` = o início de `$RANGE` (`@{u}` ou `{BRANCH_BASE}`), `git rebase {ref} --exec 'M=$(git rev-parse --git-dir)/MSG_LIMPA; git log -1 --format=%B | sed -E "/^Co-Authored-By:/Id" > "$M" && git commit -q --amend -F "$M"'`, ajustando o `sed` aos termos achados. Depois, rode a busca de novo e troque, nos links de código do `pull-request.md`, o sha antigo pelo novo `HEAD` (`doc-links-rules.md`, regra 6).
- **Commit já enviado com marca:** não reescreva; avise o usuário e pare.

Informe no resumo o que foi removido. Com `ai-generated` (ou vazio), pule este passo.

### 3.1 Enviar para Remote

```bash
git push -u origin {NOME_DA_BRANCH}
```

**Verificar push:**

```bash
git log --oneline -3
```

---

## Fase 4: Criar Merge Request / Pull Request

Ler `VERSION_CONTROL` do `$IDE/ENV.md` (`github` | `gitlab`).
Use **MR** se GitLab, **PR** se GitHub.

### 4.1 Gerar `pull-request.md` na sessão

Escreva o título e a descrição do PR em **`$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/pull-request.md`** (primeira linha `# {título}`, depois o corpo). Se a sessão tiver o `gate-checklist.md` do `eng.pre-pr`, use o PR Brief e as decisões da rodada mais recente (o `gate-checklist.md`; as rodadas anteriores, `gate-checklist-rodada-{N}.md`, são histórico). **Sem o `gate-checklist.md`**, leia a seção 8 do `architecture.md` e, se houver questão `⏸️ Adiada`, liste cada uma na descrição: `Questões adiadas: {Qn}: {questão} — suposição adotada: {suposição}`. Os labels sugeridos do PR Brief **não** entram no corpo do PR nem na criação do MR (o `jarvis vcs create-merge` não põe label): eles aparecem na mensagem final (7.3), para a pessoa adicionar no host.

**Pendências aceitas.** Se a 1.3 seguiu com pendência, ou se a 2.3 deixou código fora do PR, acrescente a seção `## Pendências aceitas` no fim do corpo, com qualquer template:

- uma linha por pendência: o que ficou aberto, em linguagem de quem revisa, e `já aceita` ou `aceita ao abrir o PR`;
- com código deixado fora: `As provas rodaram com arquivos fora do PR: {lista}`;
- sem repetir o que já veio do PR Brief (a pendência que está nos dois fica só nesta seção), sem link da sessão e sem trecho de saída de comando: o PR é lido por quem não tem a sessão.

Sem nenhuma das duas, a seção não existe.

Template, nesta ordem (o primeiro que existir):

```bash
cat $IDE/.gitlab/merge_request_templates/default.md 2>/dev/null \
  || cat .github/PULL_REQUEST_TEMPLATE.md 2>/dev/null \
  || cat pull_request_template.md 2>/dev/null \
  || cat $IDE/templates/engineering/PR-template.md
```

Preencher com a tarefa. Link do card:

| TASK_MANAGER | URL |
|--------------|-----|
| jira | `{TASK_MANAGER_URL_BASE}/browse/{TASK_MANAGER_KEY}` |
| github | `{TASK_MANAGER_URL_BASE}/issues/{número}` |
| gitlab | `{TASK_MANAGER_URL_BASE}/-/issues/{número}` |

`{TASK_MANAGER_KEY}` = `{TASK_MANAGER_KEY}`.

> ⚠️ Não mencione AI, Claude ou assistentes no MR/PR. Com `ARTIFACT_STYLE=human-generated`, também sem "Generated with …" nem link da ferramenta (`rules/artifact-style-rules.md`).

### 4.2 Revisão do texto

Mostre o consolidado de links da sessão (regra 5 de `eng.transitions-rules.md`, com o `pull-request.md` novo), o título e o resumo das seções e pergunte com `AskUserQuestion` (depois da mensagem com o consolidado de links): `[Aprovar]` / `[Ajustar]`, mais `[Só gerar os arquivos]` quando a Fase 0 foi "Revisar o texto e publicar" (essa opção troca a escolha da Fase 0 por "Só gerar os arquivos": nada é enviado). Ajuste até a aprovação ou até o `[Só gerar os arquivos]`. (Pulada com "Publicar sem revisar o texto" na Fase 0.)

### 4.3 Publicar ou não (sem pergunta nova)

A decisão vem da Fase 0, que vale como a pergunta do push e do PR (exceção da regra de ouro, `eng.integrations-rules.md`), ou do `[Só gerar os arquivos]` da 4.2, que a troca por "Só gerar os arquivos"; não pergunte de novo. Aprovado o texto na 4.2 (ou escolhido o `[Só gerar os arquivos]` dela; com "Publicar sem revisar o texto", sem a revisão), siga a escolha:

- **Só gerar os arquivos:** nada é enviado. O `pull-request.md` fica na sessão para você publicar quando quiser (à mão ou rodando o `/eng.pr` de novo). Pule para a Fase 7, que gera o `daily.md` mesmo assim (para não passar batido quando você abrir o PR à mão), com a mensagem "PR não publicado".
- **Revisar o texto e publicar** ou **Publicar sem revisar o texto:** faça o push (Fase 3) e crie o MR/PR (4.4).

### 4.4 Criar MR/PR pela CLI do vendor

- **Título**: `{TASK_MANAGER_KEY}: {Título da tarefa}`
- **Branch origem**: `{NOME_DA_BRANCH}`
- **Branch destino**: `{BRANCH_BASE}` (a `Branch base:` do `architecture.md`)
- **Descrição**: o corpo do `pull-request.md` aprovado (sem a linha do título)

```bash
BODY_FILE=$(mktemp)
tail -n +2 $SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/pull-request.md > "$BODY_FILE"

jarvis vcs create-merge \
  --source "${NOME_DA_BRANCH}" \
  --target "${BRANCH_BASE}" \
  --title "${TITULO_DO_PULL_REQUEST_MD}" \
  --body-file "$BODY_FILE"

rm -f "$BODY_FILE"
```

Segue a cadeia de `rules/engineering/eng.integrations-rules.md`. O comando lê `git remote get-url origin` (vendor pelo host; senão `VERSION_CONTROL`) e chama a CLI do vendor (`gh pr create` / `glab mr create`), com o login dela; nenhum token.

Se o CLI `jarvis` não estiver instalado no repo alvo, usar `node {caminho-do-clone-do-jarvis}/bin/jarvis.js vcs create-merge ...`.

| Saída | O que aconteceu | O que fazer |
|--------|-------|---------|
| `0` | PR/MR criado | Seguir para a Fase 5 |
| `1` | Uso incorreto (ex.: arquivo da descrição inexistente, branch ou título inválido) | Corrigir a chamada e rodar de novo; não rodar a CLI direto |
| `3` | Indisponível, nada enviado (CLI ausente, sem login, `VERSION_CONTROL_ACCESS=manual` ou inválido, ENV.md ambíguo, host não suportado) | Leia o motivo na mensagem. `VERSION_CONTROL_ACCESS` `manual` ou inválido: **não** rodar a CLI; o `pull-request.md` e o link que o comando mostra bastam (corrija o valor, se for inválido). ENV.md ambíguo: repetir com `--ide` ou `--env`. Só com CLI ausente ou sem login, e a CLI logada depois, rodar direto: `gh pr create --repo {host}/{dono}/{repo} --head {NOME_DA_BRANCH} --base {BRANCH_BASE} --title "{título}" --body-file "$BODY_FILE"` (ou `glab mr create --repo {URL} --source-branch ... --target-branch ... --title ... -d "{corpo}" --yes`). Senão, o `pull-request.md` fica pronto e o comando mostra o link de novo PR/MR para abrir à mão |
| `4` | Enviado com erro (inclusive timeout) | **Não** repetir: conferir no host se o PR/MR foi criado; se não, abrir à mão com o `pull-request.md` |

Branch de origem inexistente no remote: conferir se o push (Fase 3) foi feito.

---

## Fase 5: Atualizar Board

Pular a 5.1 se `TASK_MANAGER` estiver vazio (freelance); a 5.2 registra o link do MR no `task-log.md` da sessão.

### 5.1 Mover Card

Oriente a pessoa a mover o card para a etapa equivalente a "em revisão" no board (o Jarvis não move card). Quem assumiu o card o move; ninguém precisa liberar a transição.

### 5.2 Link do MR no card

Siga o Passo 6 do skill `eng-global-pr`: monte um único comentário, com o link e a branch, e publique-o no card com `/eng-global-task-comment`, que mostra o texto e pergunta (regra de ouro, `eng.integrations-rules.md`); sem o Sim, ele fica no `task-comment-*.md` da sessão. É o único comentário do `eng.pr` no card.

---

## Fase 6: Processar Code Review

### 6.1 Aguardar Comentários

Aguarde 3-5 minutos para a ferramenta de code review processar.

### 6.2 Analisar Comentários

Para cada comentário:

1. Avaliar se requer correção
2. Avaliar se pode ser explicado/ignorado
3. Apresentar ao usuário

### 6.3 Aplicar Correções

Se necessário, faça as correções e o commit. O push das correções sai só depois da pergunta (regra de ouro, `eng.integrations-rules.md`): mostre o commit e pergunte com `AskUserQuestion` (**Sim, publicar** / **Não, manter só local**); sem o Sim, o commit fica local.

```bash
# Fazer mudanças
git add {arquivos_alterados}
git commit -m "fix: corrigir {problema} conforme code review" -m "Refs: {TASK_MANAGER_KEY}"
# só com o Sim da pergunta acima
git push
```

---

## Fase 7: Conclusão

### 7.1 Registrar Métricas de Lead Time

Lead time = minutos inteiros (truncados) entre o `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/.timestamp_start` (UTC, gravado pelo `eng.start`) e agora; calcule com `date` (GNU: `date -d`; macOS: `date -j -f "%Y-%m-%dT%H:%M:%SZ"`). Grave os minutos em `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/.lead_time_minutes` e use, na mensagem final (7.3), `LEAD_TIME_MSG` = `⏱️ Lead time: {horas} horas ({minutos} minutos)`, com horas = minutos ÷ 60, com uma casa decimal.
Sem o `.timestamp_start`: não grave nada e use `⏱️ Lead time: não calculado (timestamp inicial ausente)`.
Ilegível (o `date` não converte o conteúdo): não grave nada e use `⏱️ Lead time: não calculado (timestamp inicial ilegível)`.

### 7.2 Registrar o esforço em `daily.md`

Regras em `$IDE/rules-on-demand/engineering/eng.pr-rules.md` (seção "daily.md"); template em `$IDE/templates/engineering/daily-template.md`. Arquivo: `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/daily.md`, **só na sessão, nunca publicado**.

1. **Gere sempre**, com ou sem PR publicado: quem abre o PR à mão ("Só gerar os arquivos" na Fase 0 ou o `[Só gerar os arquivos]` da 4.2) também precisa do registro, e é aí que ele costuma passar batido. Se houver PR (o criado na 4.4 ou o PR já aberto da branch, via CLI/adapter do vendor, ex.: `gh pr view --json state,number,url`), preencha o campo `pr`; sem PR, deixe-o vazio e atualize quando o PR for aberto.
2. **Data:** pergunte com `AskUserQuestion`: **"Registrar o esforço com qual data?"** → `Hoje ({AAAA-MM-DD})` | `Outra data` (o usuário digita `AAAA-MM-DD`).
3. **Dias trabalhados** (só se o período entre a data do `.timestamp_start` e a data do registro tiver mais de um dia), uma pergunta por vez:
   - se o período tiver sábado ou domingo: **"Você trabalhou em {datas de sábado/domingo}?"** (Sim / Não; com várias datas, pode responder por data);
   - **"Houve feriado no período?"** → Não | Sim (o usuário informa as datas);
   - **"Teve algum dia em que você não trabalhou no período?"** → Não | Sim (o usuário informa as datas).

   Dias trabalhados = datas do período − fim de semana não trabalhado − feriados − dias não trabalhados. Registre no `worked_days` do frontmatter.
4. ***Post mortem*:**
   - **automático** se o `context.md` tiver `tipo: bugfix` ou `hotfix`, ou se houver **mais de 1 dia trabalhado**;
   - nos outros casos, pergunte (**Sim / Não**): **"A tarefa exigiu investigação ou análise longa?"**
5. **Nova execução** (o `daily.md` já existe): entenda o contexto e pergunte com `AskUserQuestion`: **"De onde veio a mudança desde o último registro?"**
   - **Ajuste meu:** reescreva o registro **focando no que foi entregue**, sem mencionar troca de escopo nem retrabalho.
   - **Pedido da liderança** (gerente, PM, tech lead): documente na seção "Mudança de escopo" o que mudou, quem pediu (como o usuário informar) e o impacto.

   Atualize a seção da data escolhida. Se a data for nova, acrescente uma seção `## AAAA-MM-DD`.
6. **Gerar** a descrição detalhada **e** a linha de timesheet, juntas.
   - **Fontes:** `architecture.md`, `plan.md`, `gate-checklist.md` (a rodada mais recente), `pull-request.md`, `git log {BRANCH_BASE}..HEAD`, o PR/MR e o card.
   - **Descrição:** um parágrafo narrativo (contexto técnico, trabalho realizado, decisões), mais o *post mortem* quando couber (problema e causa raiz, investigação, solução/direcionamento), com detalhe suficiente para embasar questionamentos futuros.
   - **Timesheet:** **uma única linha** (`{TASK_KEY} — {resumo}`).
   - Sem e-mails, tokens nem valores de variáveis.
7. **Revisão conjunta:** mostre a descrição e a linha de timesheet **juntas** e pergunte com `AskUserQuestion` (depois da mensagem com o consolidado de links, com o `daily.md` novo): `[Aprovar]` / `[Ajustar]`. Com Ajustar, aplique os ajustes pontuais **nas duas** e mostre de novo, até aprovar.

### 7.3 Mensagem Final

```
✅ MERGE REQUEST CRIADO COM SUCESSO!       ← com o PR publicado
📝 PR NÃO PUBLICADO                         ← com "Só gerar os arquivos", ou quando a 4.4 termina sem PR no host (saída 3 sem a CLI direta, ou saída 4 sem o PR criado); o pull-request.md fica pronto

📋 Resumo:
- Branch: {NOME_DA_BRANCH}
- MR: {LINK_DO_MR}   ← sem PR publicado: "— (abra à mão com o pull-request.md)"
- Card: {URL do card, pela tabela da 4.1}   ← só com board; com o PR aberto, mova-o para a etapa equivalente a "em revisão" (o Jarvis não move card)
- Labels: {labels sugeridos no PR Brief do gate-checklist.md, ex.: security}   ← só se houver; sem o relatório, ou sem o campo nele, avalie `rules-on-demand/engineering/eng.security-rules.md` (seção "Fase: eng.pre-pr") direto; a pessoa adiciona no host (o `jarvis vcs create-merge` não põe label)

📊 Validações:
- Testes: ✅ Passando   ← com `Run: nenhum`: "— sem testes automatizados (conferência manual)"
- Lint: ✅ OK            ← sem o comando no projeto: "— não há"
- Build: ✅ OK           ← idem

{LEAD_TIME_MSG}

📄 Arquivos da sessão (consolidado acumulado, regra 5 de `eng.transitions-rules.md`; só os que existem):
- [context.md]({caminho relativo}) ({nota de estado})
- [architecture.md]({caminho relativo}) ({nota de estado})
- [plan.md]({caminho relativo}) ({nota de estado})
- [gate-checklist-rodada-{N}.md]({caminho relativo}) (rodada {N})  ← uma por rodada anterior do `eng.pre-pr`, em ordem crescente do número do nome, se houver
- [gate-checklist.md]({caminho relativo}) ({nota de estado})  ← se o `eng.pre-pr` rodou
- [pull-request.md]({caminho relativo}) (novo; {publicado como PR #N | gerado, PR não publicado})
- [daily.md]({caminho relativo}) (novo; {aprovado, com timesheet})
🕒 Timesheet: {LINHA_DE_TIMESHEET_APROVADA}

📌 Próximos passos (com o PR publicado):
1. Aguardar revisão do time e processar os comentários do code review
2. Merge após aprovação
3. /eng.spec-consolidate {TASK_MANAGER_KEY} depois do merge → registrar no Central docs o que esta entrega implementou
📌 Próximos passos (sem o PR publicado):
1. Abrir o PR com o pull-request.md (à mão ou rodando o /eng.pr de novo)
2. /eng.spec-consolidate {TASK_MANAGER_KEY} depois do merge

🗂️ A sessão $SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/ não é apagada (o /eng.spec-consolidate precisa dela).
   Remova à mão quando quiser.

🔗 Links:
- MR: {LINK_DO_MR}   ← só com o PR publicado
- Card: {URL do card, pela tabela da 4.1}   ← só com board
```

### 7.4 Versões humanizadas (só com `ARTIFACT_STYLE=human-generated`)

Pergunte uma vez, com `AskUserQuestion` de várias perguntas em abas (`rules/artifact-style-rules.md`, regra 2), uma aba por documento da sessão que existir: `architecture.md`, `plan.md`, `gate-checklist.md` e `daily.md` (o `pull-request.md` não entra: já é público; as rodadas anteriores `gate-checklist-rodada-{N}.md` não ganham versão humanizada, só o `gate-checklist.md` atual). Cada aba: **"Gerar a versão humanizada de {documento}?"** → **Não (como hoje)** / **Sim**. Com Sim, grave `{nome}.public.md` ao lado do original, seguindo o checklist da regra, e mostre o link. Com outro `ARTIFACT_STYLE`, pule esta etapa.

### 7.5 PR mergeado? (`eng.transitions-rules.md`)

Pergunte com `AskUserQuestion`: **"O PR já foi aprovado e mergeado?"**, com as opções nesta ordem. A primeira é a recomendada (o caminho mais usado); "Ainda não (como hoje)" continua sendo o fluxo de quem não escolhe, e o `--force` só roda com o clique explícito.
- **Sim, rodar o `/eng.spec-consolidate --force` (publica e apaga os originais, sem `archive/`):** chame o `/eng.spec-consolidate {TASK_MANAGER_KEY} --force` (ou mostre o comando). A própria flag vale como o Sim de publicar e de apagar os originais conferidos; a trava de segredo continua, e a pasta da sessão só sai com o Sim da pergunta própria (Passo 9.1).
- **Ainda não (como hoje):** encerre com a mensagem acima.
- **Sim, rodar o `/eng.spec-consolidate`:** chame o `/eng.spec-consolidate {TASK_MANAGER_KEY}` (ou mostre o comando).
- **Sim, mas rodo o `/eng.spec-consolidate` depois:** encerre sem chamar o comando e mostre os dois, para a pessoa rodar quando quiser: `/eng.spec-consolidate {TASK_MANAGER_KEY}` (publica, com o seu Sim; arquivar e apagar os originais são chamadas à parte, com `--archive` e `--finalize`) e `/eng.spec-consolidate {TASK_MANAGER_KEY} --force` (publica e apaga os originais, sem `archive/`).

## Regras Importantes

### ⛔ NÃO FAÇA

- ❌ `git add .` (adiciona arquivos indesejados)
- ❌ Push direto para `main`/`master`
- ❌ Commit sem referenciar TASK_MANAGER_KEY
- ❌ Branch sem padrão de nomenclatura
- ❌ Mencionar AI/Claude no MR

### ✅ FAÇA SEMPRE

- ✅ Validar testes antes do commit
- ✅ Adicionar arquivos específicos
- ✅ Usar mensagem de commit padronizada
- ✅ Branch com o nome da skill `eng-global-branch`
- ✅ Preencher template do MR completamente
- ✅ Orientar a pessoa a mover o card para a etapa equivalente a "em revisão" (o Jarvis não move card)
- ✅ Gerar o `pull-request.md` na sessão e só publicar com a escolha de publicar da Fase 0 (4.3)
- ✅ Com PR aberto, registrar o esforço no `daily.md` (7.2), com revisão conjunta da descrição e do timesheet
- ✅ **Nunca apagar a sessão:** o `/eng.spec-consolidate` precisa dela

---

## Tratamento de Erros

### Se os testes falharem:

→ Listar testes que falharam
→ Sugerir correções
→ NÃO prosseguir com o PR

### Se já existir uma branch com o mesmo nome:

→ Verificar se é a branch correta
→ Se sim, fazer checkout nela
→ Se não, perguntar ao usuário

### Se o push falhar:

→ Verificar se há conflitos
→ Resolver conflitos se necessário
→ Tentar push novamente
