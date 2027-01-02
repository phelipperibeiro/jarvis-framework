---
description: Revisão de lacunas antes de abrir o PR/MR, com o relatório gate-checklist.md na sessão
auto_execution_mode: 3
rules_file: "$IDE/rules-on-demand/engineering/eng.pre-pr-rules.md"
recommended_model: claude-sonnet-5
---

# pre-pr

Antes de abrir o PR/MR, este comando **revê a branch atrás de possíveis lacunas** (produto, código, testes, requisitos não funcionais, interface, segurança, documentação) e gera um relatório, o **`gate-checklist.md`**, na pasta da sessão. Ele é estruturado e explicativo, para você decidir o que ajustar e o que não ajustar.

> ⚠️ **Só revisa.** O `eng.pre-pr` não corrige código, não escreve testes, não atualiza documentação e não publica nada no Central docs. Ele aponta; quem decide e ajusta é você (ou o `eng.work`, se pedir).

> 📋 **Rules**: `$IDE/rules-on-demand/engineering/eng.pre-pr-rules.md` — **antes de começar, leia esse arquivo e siga-o**: ele não é carregado automaticamente no início da sessão.
> 🔒 **Segurança:** antes de começar, leia `$IDE/rules-on-demand/engineering/eng.security-rules.md`, seções "Calibracao CDD por Risco" e "Quando o risco excede estas regras", e siga-as.
> 📐 **Rigor por contexto:** antes de começar, leia `$IDE/rules-on-demand/engineering/eng.cdd-rules.md` e siga-a.
> 🔀 **Transições**: `$IDE/rules-on-demand/engineering/eng.transitions-rules.md` — perguntas de início e de fim deste comando (a opção padrão mantém o fluxo de sempre).
>
> 🔗 **Links**: antes de escrever o `gate-checklist.md`, leia `$IDE/rules-on-demand/doc-links-rules.md` e siga-a: toda citação com lugar exato (requisito, documento, código, card, PR) vira link.

## Skills recomendados

- **eng-qa** (tema 16, análise de cobertura da branch): para avaliar cobertura de testes e identificar gaps antes do PR.
  - Arquivo: `$IDE/skills/eng-qa/references/16-cobertura-da-branch.md`
- **eng-global-docs-write**: para identificar documentação que ficou desatualizada com as mudanças da branch.
  - Arquivo: `$IDE/skills/eng-global-docs-write/SKILL.md`
- **jarvis-docs-index**: para atualizar o índice de documentação quando necessário.
  - Arquivo: `$IDE/skills/jarvis-docs-index/SKILL.md`
- **eng-platform** + a especialização registrada em `PLATFORM_SPECIALIZATIONS` (se houver uma): para validar thresholds de performance e analisar regressões quando a feature tiver requisitos não-funcionais de latência, throughput ou escalabilidade (temas 14, 15 e 16).
  - Arquivo: `$IDE/skills/eng-platform/SKILL.md`
- **Skills de backend e frontend**: para validar código de backend (endpoints, autenticação, workers) ou de frontend (componentes, performance de UI e acessibilidade WCAG 2.1 AA), aplique a regra `$IDE/rules/engineering/eng.specializations-rules.md` para a área envolvida: ela carrega o skill base e as especializações registradas no `ENV.md`.
  - Arquivo da regra: `$IDE/rules/engineering/eng.specializations-rules.md`

<arguments>
#$ARGUMENTS
</arguments>

### Skills invocados durante o workflow

| Passo | Skill | Condição |
|-------|-------|----------|
| Skills recomendados | `/eng-qa` | Para avaliar cobertura de testes e gaps antes do PR (tema 16, análise de cobertura da branch) |
| Skills recomendados | `/eng-global-docs-write` | Para identificar documentação desatualizada pelas mudanças da branch |
| Skills recomendados | `/jarvis-docs-index` | Se for necessário atualizar o índice de documentação |
| Skills recomendados | `/eng-platform` + `PLATFORM_SPECIALIZATIONS` | Se a feature tiver requisitos não-funcionais de latência, throughput ou escalabilidade |
| Skills recomendados | `/eng-backend` e `/eng-frontend` (via `eng.specializations-rules.md`) | Para validar código de backend (endpoints, autenticação, workers) ou de frontend (componentes, performance de UI, WCAG 2.1 AA); a regra também carrega as especializações registradas no ENV.md |
| Gates › item 1 | `prod.pm-checker` (agente) | Sempre na rodada 1; da rodada 2 em diante, só se o diff desde o `Commit:` da rodada anterior tiver qualquer arquivo, ou se um documento de referência mudou (Rodada incremental) — verificar alinhamento da branch com os docs de produto e engenharia |
| Gates › item 2 | `eng.dev-code-reviewer` (agente) | Sempre na rodada 1; da rodada 2 em diante, só se o diff desde o `Commit:` da rodada anterior tiver arquivo fora da pasta `docs/` da raiz do repositório (Rodada incremental) — revisar o código antes de lançar |
| Gates › item 3 | `eng.qa.test-planner` (agente) | Na rodada 1, salvo quando o `verification.md` o dispensa ("Conferência mecânica"), o que vale em qualquer rodada; da rodada 2 em diante, só se o diff desde o `Commit:` da rodada anterior tiver arquivo fora da pasta `docs/` da raiz do repositório (Rodada incremental) — identificar gaps de cobertura de testes na branch |
| Gates › item 4 | `eng.qa.test-architect` (agente) | Se a feature tiver requisitos não-funcionais (no `architecture.md` ou explícitos na task); da rodada 2 em diante, também só com arquivo fora da pasta `docs/` da raiz do repositório no diff desde o `Commit:` da rodada anterior |
| Gates › item 5 | `jarvis eng-global-proofs` ou, sem as provas, `/eng-qa` + `QA_SPECIALIZATIONS` | Sempre na rodada 1, com o resultado do `proofs.md` quando ele vale ("Conferência mecânica"); da rodada 2 em diante, só se o diff desde o `Commit:` da rodada anterior tiver qualquer arquivo, ou se o `teste-manual.md` da sessão for mais novo que o relatório da rodada anterior (Rodada incremental) — frontend e/ou backend conforme o projeto |
| Gates › item 6 | `eng.frontend.agent` (agente) | Se a branch tiver mudanças de interface (componentes, estilos, estado); da rodada 2 em diante, só se o diff desde o `Commit:` da rodada anterior as tiver, ou se o `teste-manual.md` da sessão for mais novo que o relatório da rodada anterior |
| Gates › item 7 | `eng.ux-designer.agent` (agente) | Se a branch introduzir nova feature de UI ou alterar fluxo de usuário; da rodada 2 em diante, só se o diff desde o `Commit:` da rodada anterior o fizer |
| Gates › item 8 | Nenhuma — checklist inline | Se a branch tocar em auth, sessions, inputs de usuário, CORS, CSP, permissões ou adicionar endpoints públicos; da rodada 2 em diante, só se o diff desde o `Commit:` da rodada anterior os tocar |
| Gates › item 9 | `eng.docs-writer` (agente) | Sempre na rodada 1; da rodada 2 em diante, só se o diff desde o `Commit:` da rodada anterior tiver qualquer arquivo (Rodada incremental) — apontar documentação do projeto desatualizada (sem editar) |
| Publicação do relatório | `/eng-global-task-comment` | Só se o usuário escolher um dos **Sim** no fim: o resumo ou o `gate-checklist.md` completo, com as decisões, vira um comentário na issue/card (freelance pula: nesse modo o relatório fica só na sessão) |

Da rodada 2 em diante, em diff pequeno, um só subagente faz os itens 1, 2, 3 e 9 ("Rodada incremental", "Agente único em diff pequeno").

## Regras de Execução

- **Escopo**: avalie apenas as mudanças desta branch em relação à **branch base** (`Branch base:` do `architecture.md`; sem ele, pergunte).
- **Só apontar**: cada agente/gate devolve lacunas, não correções. Nenhum arquivo do projeto é alterado por este comando.
- **Evidências**: cite o comando rodado e o resultado, ou `arquivo:linha` com o trecho, para cada lacuna, e o que a derrubaria (coluna Refutação; seção "Passe crítico").

## Conferência com o git

Em toda rodada, depois do Gate 0 e antes de tudo o que vem abaixo, leia `$IDE/rules-on-demand/engineering/eng.reconcile-rules.md` e siga-a. Aqui ela só mostra: o `plan.md` não muda.

**Mudança sem commit.** Não há fase atual, então compare com o plano inteiro:

- **Casa com a entrega:** o arquivo está no "Onde fazer" ou nos testes de alguma tarefa, foi gerado por ela, ou é citado numa lacuna do último `gate-checklist.md`. Siga, com o aviso de sempre ("Provas (item 5)", abaixo).
- **Não casa:** pare, liste os arquivos e pergunte com `AskUserQuestion`: **"Há mudança sem commit fora do plano: {arquivos}. Como seguir?"** → **Deixar como está e revisar assim** / **Parar aqui para eu resolver**. Nada é descartado nem commitado por este comando.

## Rodadas

O `/eng.pre-pr` pode rodar mais de uma vez na mesma sessão. Antes dos gates, veja se há algum `gate-checklist*.md` em `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/`:

- **Não há:** é a primeira rodada. Rode os gates pela condição de cada um e grave o relatório com `Rodada: 1`, sem a seção "Resolução da rodada anterior".
- **Há:** leia `$IDE/rules-on-demand/engineering/eng.pre-pr-rodadas-rules.md` e siga-o. É lá que estão as seções "Rodadas" (como preservar a rodada anterior), "Rodada incremental" (que gate roda e o que ele revisa) e "Resolução da rodada anterior", citadas neste arquivo.

## Conferência mecânica

Antes dos gates, em toda rodada, veja o que um comando já respondeu. Só o que faltar vai para um agente.

**Tarefa `pequeno` sem `plan.md`** (`tamanho` do `context.md`): onde este comando diz plano ou `plan.md`, vale a seção "Passos" do `architecture.md` ("Documento por tamanho" de `$IDE/rules-on-demand/engineering/eng.start-rules.md`). O documento curto é o esperado: a falta do `plan.md` e das outras seções não é lacuna. Diga isso aos agentes dos gates, com o caminho do `architecture.md` no lugar do `plan.md`.

### Provas (item 5)

Vale quando o `plan.md` da sessão tem `Prova:`. Sem `Prova:` no plano, com ou sem `proofs.md`, os itens 3 e 5 rodam por inteiro, sem aviso.

- **O `proofs.md` da sessão está em dia** quando o `Escopo:` é `plano inteiro` e, em cada repositório, o `Commit:` é o `HEAD` e a linha "Mudança sem commit" diz `nenhuma`. Use o resultado gravado e não rode nada.
- **Não está em dia, ou não existe:** rode `jarvis eng-global-proofs {TASK_MANAGER_KEY}` uma vez nesta rodada. O que acabou de rodar vale, mesmo com mudança sem commit; nesse caso, avise em uma linha quais arquivos estão sem commit.
- **Sem o comando** (`eng-global-proofs` não aparece em `jarvis --help`) **ou com saída 2:** mostre o aviso abaixo e rode o item 5 por inteiro. Plano sem aprovação não é aprovado aqui.

  ```
  ℹ️ Provas não conferidas pelo jarvis eng-global-proofs ({comando ausente | motivo da saída 2}): rodo os testes no item 5.
  ```

- **Fora das provas:** se nenhuma prova usa o `Run` de um repositório tocado, rode-o uma vez; se ele só tem prova `manual:`, rode também o `Build`.
- **Lacunas**, na área Testes e com "(item 5)": prova ou comando de `Build` que falhou é 🔴, e a revisão continua; `CA-NN` não riscado do `architecture.md` que não aparece em nenhuma prova é 🟡; prova `manual:` marcada `(a conferir)` no plano é 🟡.
- **A todo agente dos gates**, passe o caminho do `proofs.md` e a frase "não rode a suíte: o resultado está no `proofs.md`". Rodar um teste isolado, para confirmar uma suspeita, continua permitido.

### Verificação (item 3)

O `eng.qa.test-planner` não é chamado quando o `verification.md` da sessão atende a tudo isto:

- **Está em dia:** em cada repositório, o "Commit verificado" é o `HEAD`, ou um ancestral dele (`git merge-base --is-ancestor {verificado} HEAD`) e todo commit de `git rev-list {verificado}..HEAD` está citado em "Fechado em". Qualquer outro commit, mesmo só de documentação, o desatualiza.
- **Não há mudança sem commit:** `git status --porcelain` vazio em cada repositório da entrega. O verificador não viu esse código.
- **Cobriu a entrega inteira:** "Feita por" é `subagente sem a conversa`, a seção "Comportamento novo sem teste" existe (com linhas ou "Nenhum"), o `tipo` do `context.md` não é `hotfix` e o plano tem `Prova:` que não seja `manual:`.

Se faltar qualquer uma, ou se a pessoa pedir, o item 3 roda. Dispensado, o item 3:

- **vira lacuna do que ficou aberto**, sem nova busca, na área Testes e com "(item 3)": cada achado `aberto` é 🟡, com o motivo gravado (inclusive "discordo"); cada linha de "Comportamento novo sem teste" que não virou achado é ⚪, salvo a que um teste criado depois já cobre;
- **conta como rodado** no `Commit:` deste relatório, e as Evidências dizem `dispensado (verification.md)`;
- **não fecha sozinho a pendência da rodada anterior**: a lacuna do item 3 que o `verification.md` não responde continua pendente, como "Sem resposta do agente".

### Busca no diff

Procure os marcadores abaixo nas linhas novas da branch inteira, inclusive as sem commit (no modo workspace, em cada repositório). Arquivos `.md`, `.mdx` e `.txt` ficam de fora: eles só citam o marcador.

```bash
git -c core.quotePath=false diff -U0 --no-color --no-ext-diff --src-prefix=a/ --dst-prefix=b/ "$(git merge-base {BRANCH_BASE} HEAD)" |
  awk '/^diff --git /{h=1} h&&/^\+\+\+ /{f=substr($0,7);sub(/\t$/,"",f);next} /^@@/{h=0;split($3,a,",");n=substr(a[1],2)+0;next} /^\+/{if(f!~/\.(md|mdx|txt)$/&&/\.(skip|only)\(|@ts-ignore|eslint-disable|rejectUnauthorized.?[ ]*:[ ]*false/)print f":"n":"substr($0,2);n++}'
git -c core.quotePath=false ls-files --others --exclude-standard | while IFS= read -r f; do
  case "$f" in *.md|*.mdx|*.txt) continue ;; esac
  grep -InHE '\.(skip|only)\(|@ts-ignore|eslint-disable|rejectUnauthorized.?[ ]*:[ ]*false' "$f"
done
true
```

| Marcador | O que fazer |
|---|---|
| `.skip(` e `.only(` | Passe a lista ao item 2, que confere o motivo registrado; sem motivo, 🔴 "(item 2)" na área Testes |
| `rejectUnauthorized: false` | Lacuna 🔴 na área Segurança; em arquivo de teste, 🟡 |
| `@ts-ignore` e `eslint-disable` | Lacuna ⚪ na área Código, só sem justificativa na própria linha ou na de cima |

A lacuna aberta aqui, sem agente, termina com "(busca no diff)" no lugar do "(item N)", passa pelo passe crítico e é reavaliada em toda rodada, porque a busca sempre roda. Se um revisor apontar o mesmo marcador, fica só esta. O `DESVIO-ARQ` tem busca própria ("Desvios da arquitetura", abaixo).

## Gates (revisão)

Abra cada agente com o `model:` do arquivo dele (`$IDE/rules-on-demand/engineering/eng.models-rules.md`, "Ao abrir um agente"). Passe a cada agente a `Branch base:` do `architecture.md` e, da rodada 2 em diante, o que a "Rodada incremental" manda passar ("Escopo da revisão"), mais o que a "Conferência mecânica" manda passar, e peça as lacunas no formato da tabela de "Lacunas" (com o "(item N)" e a Refutação; cada agente tem a seção "Quando chamado pelo `/eng.pre-pr`"). Na rodada 1, todos os gates abaixo rodam conforme a condição de cada um. Da rodada 2 em diante, vale também a seção "Rodada incremental": um gate só roda se o diff desde o `Commit:` da rodada anterior tocar o que ele lê.

1. Invoque o agente [prod.pm-checker]($IDE/agents/product/prod.pm-checker.md) para apontar desalinhamentos entre a branch e os documentos de produto e de engenharia (em `$PROD_DOCS`, `$ENG_DOCS` e no Central docs).
2. Invoque o agente [eng.dev-code-reviewer]($IDE/agents/engineering/eng.dev-code-reviewer.md) para apontar problemas de código (bugs, legibilidade, padrões do projeto) e testes enfraquecidos. Passe a ele o caminho do `plan.md` da sessão, se existir: os motivos dos testes alterados estão nos comentários de fase. Passe também os `.skip(` e `.only(` da "Busca no diff" e o resultado do `Build` no `proofs.md`: o que o lint e a checagem de tipos já conferiram ele não aponta. Pela "Integridade dos testes" da `eng.work-rules.md`, teste removido, pulado ou enfraquecido sem motivo registrado é lacuna 🔴 "(item 2)", gravada na área Testes.
3. **Se a "Conferência mecânica" não o dispensou**, invoque o agente [eng.qa.test-planner]($IDE/agents/engineering/qa/eng.qa.test-planner.md) para apontar lacunas de cobertura de testes. Lacunas críticas: funções públicas sem teste, lógica de negócio descoberta, tratamento de erro não validado.
4. **Se a feature tiver requisitos não funcionais** (no `architecture.md` ou explícitos na task), invoque o agente [eng.qa.test-architect]($IDE/agents/engineering/qa/eng.qa.test-architect.md) para apontar o que falta validar (performance, segurança, quality gates).
5. Registre o resultado dos testes automatizados da branch: o do `proofs.md`, quando ele vale ("Conferência mecânica"), sem rodar de novo; senão, use a base [eng-qa]($IDE/skills/eng-qa/SKILL.md) (ou a especialização registrada em `QA_SPECIALIZATIONS`) para rodá-los. Se a sessão tiver o `teste-manual.md` (teste no navegador do fim do `/eng.work`), leve à área Testes o resultado de cada cenário (✅ ⚠️ ❌) com a evidência; cenário ❌ sem correção vira lacuna 🟡 (a mesma severidade da lacuna "sem teste no navegador"; se discordar, mude na coluna Severidade).
6. **Se a branch tiver mudanças de interface**, invoque o agente [eng.frontend.agent]($IDE/agents/engineering/eng.frontend.agent.md) para apontar problemas de tipagem, tokens de design e acessibilidade (WCAG 2.1 AA), aplicando as especializações de frontend registradas. Com mudança de frontend pela mesma condição da oferta de teste no navegador do `/eng.work` (Fase 6.2: área frontend no `architecture.md` ou no `plan.md`, ou arquivo `.vue`, `.svelte`, `.jsx`, `.tsx`, `.css`, `.scss`, `.sass`, `.less`, `.html` ou em `components/`, `pages/`, `views/`, `layouts/` no diff; `.ts` e `.js` só pela área) e sem `teste-manual.md` com cenários executados na sessão, aponte a lacuna 🟡 "mudança de frontend sem teste no navegador" na área Interface e UX (Refutação: o `teste-manual.md` da sessão com os cenários executados).
7. **Se a branch introduzir nova feature de UI ou alterar fluxo de usuário**, invoque o agente [eng.ux-designer.agent]($IDE/agents/engineering/eng.ux-designer.agent.md) para apontar empty states, loading, mensagens de erro e consistência visual. Com o `teste-manual.md` na sessão, passe ao agente a evidência dos cenários (snapshots e screenshots em `.playwright-mcp/`) como base da análise.
8. **Se a branch tocar em auth, sessions, inputs de usuário, CORS, CSP, permissões ou adicionar endpoints públicos**, aplique o checklist de segurança (padrões da base [eng-backend]($IDE/skills/eng-backend/SKILL.md) + `BACKEND_SPECIALIZATIONS`, [eng-frontend]($IDE/skills/eng-frontend/SKILL.md) + `FRONTEND_SPECIALIZATIONS` e, para infraestrutura, [eng-platform]($IDE/skills/eng-platform/SKILL.md) + `PLATFORM_SPECIALIZATIONS`): sanitização de inputs e queries parametrizadas, auth guards, headers e CORS, secrets no diff, `npm audit` sem HIGH/CRITICAL.
9. Invoque o agente [eng.docs-writer]($IDE/agents/engineering/eng.docs-writer.md) para apontar documentação do projeto que ficou desatualizada (sem editar).

### Desvios da arquitetura

O `/eng.work` marca com `DESVIO-ARQ: {o quê} — {motivo}` o detalhe do código que diverge do `architecture.md`. Busque os marcadores em toda rodada, sem agente, nas linhas novas da branch inteira, inclusive as sem commit (no modo workspace, em cada repositório):

```bash
git -c core.quotePath=false diff -U0 --no-color --no-ext-diff --src-prefix=a/ --dst-prefix=b/ "$(git merge-base {BRANCH_BASE} HEAD)" |
  awk '/^diff --git /{h=1} h&&/^\+\+\+ /{f=substr($0,7);sub(/\t$/,"",f);next} /^@@/{h=0;split($3,a,",");n=substr(a[1],2)+0;next} /^\+/{if(/DESVIO-ARQ[:]/&&!/DESVIO-ARQ[:] *[{]/)print f":"n":"substr($0,2);n++}'
git -c core.quotePath=false ls-files --others --exclude-standard | while IFS= read -r f; do
  grep -nH 'DESVIO-ARQ[:]' "$f" | grep -v 'DESVIO-ARQ[:] *[{]'
done
true
```

Procure também nos comentários de fase do `plan.md` da sessão, onde ficam os de arquivo que não aceita comentário.

- **Todo marcador achado** entra na seção "Desvios da arquitetura" do relatório. A lista é informação: não pede decisão nem conta como lacuna.
- **Marcador sem motivo** (nada depois do `—`, ou sem ele; `-` também vale): entra na lista com "sem motivo" e é também lacuna 🟡 na área Código, terminando com "(busca DESVIO-ARQ)" no lugar do "(item N)". Se um revisor apontar o mesmo marcador, fica só esta lacuna. Ela é reavaliada em toda rodada, porque a busca sempre roda: some quando o marcador ganha o motivo ou sai.

## Relatório: `gate-checklist.md` (obrigatório)

### Passe crítico

Depois dos gates e antes de gravar o relatório, faça **um** passe contra a lista de lacunas. Parecido com o `Reflection` (um passe contra a própria conclusão), como o "Crítico antes de concluir" da skill `eng-global-investigation` (ver #171), mas sem nota de 0 a 100 nem novas tentativas.

- **Para cada lacuna**, confira a **Refutação** (o que a derrubaria) no lugar que ela aponta, e se o **Onde** traz o trecho ou o resultado do comando, e não só `arquivo:linha`.
- **Se a refutação se sustenta** (o lugar apontado mostra que a lacuna não existe), a lacuna **sai** da tabela. Registre-a numa linha abaixo da tabela da área: "Removidas no passe crítico: {lacuna} — {motivo}".
- **Se a lacuna existe, mas pesa menos do que a severidade dada** (por exemplo, 🟡 que é só redação), ela é **rebaixada**, com "(rebaixada: {motivo})" na coluna Lacuna, antes do "(item N)".
- **Sem evidência verificável** (nem trecho, nem comando, nem resultado): rebaixe para ⚪ ou peça ao gate o lugar exato antes de gravar.
- O passe vale só para as lacunas achadas pelos gates nesta rodada: as copiadas como "(não reavaliada nesta rodada)" e as que voltam com decisão herdada não passam por ele. O passe não acrescenta lacunas novas nem muda a decisão herdada de uma lacuna. Com mais de um sufixo, a ordem é "(rebaixada: …) (não reavaliada nesta rodada) (item N)".

### Modelo

Grave em `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/gate-checklist.md`:

```markdown
# Gate checklist — {TASK_MANAGER_KEY}

> Branch: {branch} → {branch base} · Data: {AAAA-MM-DD} · Rodada: {N} · Commit: {sha curto do HEAD; no modo workspace, `{repo}@{sha}` por repositório com mudanças na branch}
> **Semáforo:** 🟢 pronto para PR | 🟡 pode abrir com notas | 🔴 há bloqueadores
> **Aprovado em:** —

## Rodadas anteriores
{Um link por rodada anterior, em ordem crescente do número do nome (buracos aceitos): [`gate-checklist-rodada-{N}.md`](gate-checklist-rodada-{N}.md) ({data}, {semáforo}). Na primeira rodada: "Nenhuma (primeira rodada)."}

## Resolução da rodada anterior
{Só da rodada 2 em diante; na primeira, omita esta seção.}

| # anterior | Lacuna | Decisão anterior | Situação | Corrigido em |
|---|---|---|---|---|
| {Área} #{n} | {lacuna da rodada anterior} | {🔧 Corrigir \| vazia} | {Corrigida \| Ainda presente \| Não reavaliada \| Removida no passe crítico} | {hash \| sem commit: {arquivo} \| —} |

## Resumo
{3 a 5 frases: o que a branch faz, quantas lacunas por severidade e o principal risco.}

Critério de parada: {atingido na rodada {N} (teto de {T} rodadas da urgência `{u}`{; escolha no teto: parar | mais uma rodada | só o relatório}{; rodadas {T+1} a {N} além do teto, por decisão da pessoa} | sem lacuna 🔴 ou 🟡 nova) | não atingido}

## Desvios da arquitetura
{Um por linha: [`{arquivo}:{linha}`]({RAIZ}{repo}/{caminho}#L{linha}): {o quê} — {motivo, ou "sem motivo (lacuna {#})"}. Sem marcador: "Nenhum."}

## Lacunas

### {Área: Produto e documentação | Código | Testes | Não funcionais | Interface e UX | Segurança | Documentação do projeto}

| # | Lacuna | Onde | Por que importa | Refutação | Sugestão | Severidade | Decisão |
|---|---|---|---|---|---|---|---|
| 1 | {o que falta ou está errado} (item {N}) | [`{arquivo}:{linha}`]({RAIZ}{repo}/{caminho}#L{linha}): {trecho, ou o comando e o resultado} | {impacto, em linguagem simples} | {o que derrubaria esta lacuna, com o lugar a conferir} | {como resolver} | 🔴 Bloqueador / 🟡 Importante / ⚪ Menor | {🔧 Corrigir \| 👍 Aceitar: motivo} |

(uma tabela por área; a Refutação é o que, se verdadeiro, mostraria que a lacuna não existe, e o passe crítico a confere antes de gravar; a coluna Lacuna termina com o item do gate que a achou, entre parênteses, por exemplo "(item 3)", que a rodada incremental usa para saber se ela foi reavaliada; área sem lacuna: "Nenhuma lacuna encontrada."; área cujos gates não rodaram nesta rodada: "Não reavaliada nesta rodada (sem diff no escopo desde `{Commit da rodada anterior}`)", seção "Rodada incremental", que também traz o motivo do gate que falhou)

## Evidências
{Comandos rodados (testes, lint, build, audit) e resultados. Uma linha por item de gate que rodaria: rodou na branch inteira | no recorte | no agente único | pulado | falhou ou não respondeu | dispensado (verification.md), só no item 3. Provas (item 5): lido do proofs.md | refeito nesta rodada{, com os arquivos sem commit} | rodado sem o jarvis eng-global-proofs.}

## PR Brief
- Resumo do que mudou:
- Como testar:
- Riscos / trade-offs:
- Questões adiadas: {Qn}: {questão} — suposição adotada: {suposição}   ← uma por questão `⏸️ Adiada` da seção 8 do `architecture.md`, para quem revisa ver o que ninguém decidiu; sem nenhuma, omita a linha
- Rodadas do pre-pr: {N} (🔴/🟡/⚪ por rodada: {a/b/c, …}); critério de parada: {rodada {K}, por {teto | sem lacuna nova}{; rodadas {a} a {b} além do teto, por decisão da pessoa} | não agiu}
- Ajustes antes da aprovação: architecture.md {n} · plan.md {m}   ← da linha "Ajustes antes da aprovação" do cabeçalho de cada um ("—" se a linha não existir)
- Mandadas corrigir depois da rodada {N}, sem nova rodada do pre-pr: {lista}   ← só com a opção "Corrigir … e seguir para o PR" do fechamento; senão, omita. `{lista}` = a área e o `#` de cada lacuna (ex.: "Código #1, Testes #2")
- Lições desta tarefa: {até 3 linhas: o que deu mais voltas, por quê, e em qual rodada apareceu; só o que faria a próxima tarefa gastar menos rodadas}   ← registro só desta tarefa
- Labels sugeridos: {só o nome, ex.: `security`}   ← critério em `rules-on-demand/engineering/eng.security-rules.md` (seção "Fase: eng.pre-pr") (auth, sessions, RBAC, CORS, CSP, permissões); a pessoa adiciona no host (o `jarvis vcs create-merge` não põe label); nem o label nem esta nota entram no `pull-request.md`; o `eng.pr` lembra o label na mensagem final
```

A coluna **Decisão** nasce vazia: quem preenche é o usuário (exceto a decisão herdada da rodada anterior).

## Fechamento

Siga a seção "Fechamento" de `$IDE/rules-on-demand/engineering/eng.pre-pr-rules.md`: o critério de parada (calculado depois dos gates e antes de gravar), a proposta de lições para as próximas tarefas, as perguntas sobre as lacunas, o registro no card, o próximo passo e a linha `Aprovado em:` do relatório.
