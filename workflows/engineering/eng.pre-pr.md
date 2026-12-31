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
| Gates › item 3 | `eng.qa.test-planner` (agente) | Sempre na rodada 1; da rodada 2 em diante, só se o diff desde o `Commit:` da rodada anterior tiver arquivo fora da pasta `docs/` da raiz do repositório (Rodada incremental) — identificar gaps de cobertura de testes na branch |
| Gates › item 4 | `eng.qa.test-architect` (agente) | Se a feature tiver requisitos não-funcionais (no `architecture.md` ou explícitos na task); da rodada 2 em diante, também só com arquivo fora da pasta `docs/` da raiz do repositório no diff desde o `Commit:` da rodada anterior |
| Gates › item 5 | `/eng-qa` + `QA_SPECIALIZATIONS` | Sempre na rodada 1; da rodada 2 em diante, só se o diff desde o `Commit:` da rodada anterior tiver qualquer arquivo, ou se o `teste-manual.md` da sessão for mais novo que o relatório da rodada anterior (Rodada incremental) — frontend e/ou backend conforme o projeto |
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

## Rodadas

O `/eng.pre-pr` pode rodar mais de uma vez na mesma sessão. Antes dos gates, veja se há algum `gate-checklist*.md` em `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/`:

- **Não há:** é a primeira rodada. Rode os gates pela condição de cada um e grave o relatório com `Rodada: 1`, sem a seção "Resolução da rodada anterior".
- **Há:** leia `$IDE/rules-on-demand/engineering/eng.pre-pr-rodadas-rules.md` e siga-o. É lá que estão as seções "Rodadas" (como preservar a rodada anterior), "Rodada incremental" (que gate roda e o que ele revisa) e "Resolução da rodada anterior", citadas neste arquivo.

## Gates (revisão)

Passe a cada agente a `Branch base:` do `architecture.md` e, da rodada 2 em diante, o que a "Rodada incremental" manda passar ("Escopo da revisão"), e peça as lacunas no formato da tabela de "Lacunas" (com o "(item N)" e a Refutação; cada agente tem a seção "Quando chamado pelo `/eng.pre-pr`"). Na rodada 1, todos os gates abaixo rodam conforme a condição de cada um. Da rodada 2 em diante, vale também a seção "Rodada incremental": um gate só roda se o diff desde o `Commit:` da rodada anterior tocar o que ele lê.

1. Invoque o agente [prod.pm-checker]($IDE/agents/product/prod.pm-checker.md) para apontar desalinhamentos entre a branch e os documentos de produto e de engenharia (em `$PROD_DOCS`, `$ENG_DOCS` e no Central docs).
2. Invoque o agente [eng.dev-code-reviewer]($IDE/agents/engineering/eng.dev-code-reviewer.md) para apontar problemas de código (bugs, legibilidade, padrões do projeto) e testes enfraquecidos. Passe a ele o caminho do `plan.md` da sessão, se existir: os motivos dos testes alterados estão nos comentários de fase. Pela "Integridade dos testes" da `eng.work-rules.md`, teste removido, pulado ou enfraquecido sem motivo registrado é lacuna 🔴 "(item 2)", gravada na área Testes.
3. Invoque o agente [eng.qa.test-planner]($IDE/agents/engineering/qa/eng.qa.test-planner.md) para apontar lacunas de cobertura de testes. Lacunas críticas: funções públicas sem teste, lógica de negócio descoberta, tratamento de erro não validado.
4. **Se a feature tiver requisitos não funcionais** (no `architecture.md` ou explícitos na task), invoque o agente [eng.qa.test-architect]($IDE/agents/engineering/qa/eng.qa.test-architect.md) para apontar o que falta validar (performance, segurança, quality gates).
5. Use a base [eng-qa]($IDE/skills/eng-qa/SKILL.md) (ou a especialização registrada em `QA_SPECIALIZATIONS`) para rodar os testes automatizados da branch e registrar o resultado. Se a sessão tiver o `teste-manual.md` (teste no navegador do fim do `/eng.work`), leve à área Testes o resultado de cada cenário (✅ ⚠️ ❌) com a evidência; cenário ❌ sem correção vira lacuna 🟡 (a mesma severidade da lacuna "sem teste no navegador"; se discordar, mude na coluna Severidade).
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
{Comandos rodados (testes, lint, build, audit) e resultados. Uma linha por item de gate que rodaria: rodou na branch inteira | no recorte | no agente único | pulado | falhou ou não respondeu.}

## PR Brief
- Resumo do que mudou:
- Como testar:
- Riscos / trade-offs:
- Rodadas do pre-pr: {N} (🔴/🟡/⚪ por rodada: {a/b/c, …}); critério de parada: {rodada {K}, por {teto | sem lacuna nova}{; rodadas {a} a {b} além do teto, por decisão da pessoa} | não agiu}
- Ajustes antes da aprovação: architecture.md {n} · plan.md {m}   ← da linha "Ajustes antes da aprovação" do cabeçalho de cada um ("—" se a linha não existir)
- Mandadas corrigir depois da rodada {N}, sem nova rodada do pre-pr: {lista}   ← só com a opção "Corrigir … e seguir para o PR" do fechamento; senão, omita. `{lista}` = a área e o `#` de cada lacuna (ex.: "Código #1, Testes #2")
- Lições desta tarefa: {até 3 linhas: o que deu mais voltas, por quê, e em qual rodada apareceu; só o que faria a próxima tarefa gastar menos rodadas}   ← registro só desta tarefa; guardar e recuperar lições entre tarefas é a #169
- Labels sugeridos: {só o nome, ex.: `security`}   ← critério em `rules-on-demand/engineering/eng.security-rules.md` (seção "Fase: eng.pre-pr") (auth, sessions, RBAC, CORS, CSP, permissões); a pessoa adiciona no host (o `jarvis vcs create-merge` não põe label); nem o label nem esta nota entram no `pull-request.md`; o `eng.pr` lembra o label na mensagem final
```

A coluna **Decisão** nasce vazia: quem preenche é o usuário (exceto a decisão herdada da rodada anterior).

## Fechamento

Siga a seção "Fechamento" de `$IDE/rules-on-demand/engineering/eng.pre-pr-rules.md`: o critério de parada (calculado depois dos gates e antes de gravar), as perguntas sobre as lacunas, o registro no card, o próximo passo e a linha `Aprovado em:` do relatório.
