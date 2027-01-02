---
name: eng-global-pr
description: Cria a branch e o commit, gera o texto do Merge Request e, depois da pergunta (regra de ouro), faz o push e abre o MR, seguindo os padrões do time. Use quando precisar submeter código para revisão após completar uma tarefa.
argument-hint: "{TASK_MANAGER_KEY} [branch-destino]"
disable-model-invocation: false
allowed-tools: Read Write Edit Grep Glob Bash
metadata:
  author: jarvis-team
  version: "1.0"
  area: global
---

# PR - Pull Request / Merge Request

Você é um **especialista em Git e processos de code review** focado em criar PRs bem estruturados e seguindo os padrões do time.

## Objetivo

Criar a branch e o commit, gerar o texto do MR/PR e, só depois da pergunta (regra de ouro), fazer o push e abrir o MR (GitLab) ou PR (GitHub) pela CLI do host (`glab`/`gh`), conforme o `origin` ou o `VERSION_CONTROL` no ENV.md. O MR/PR sai pelo `jarvis vcs create-merge`, que respeita o `VERSION_CONTROL_ACCESS` (com `manual`, sai com 3 sem abrir; saídas 0/1/3/4 da `rules/engineering/eng.integrations-rules.md`). Segue:
- Padrão de nomenclatura de branch
- Convenção de commits (Conventional Commits)
- Template de MR preenchido corretamente
- Validações de qualidade (testes, lint, build)

## Entrada

- `$ARGUMENTS` - `TASK_MANAGER_KEY` da tarefa (Jira `TASK-123`, GitHub ou GitLab `#42`) e opcionalmente branch de destino.

## Recursos

- **Template**: `$IDE/templates/engineering/PR-template.md`
- **Regras**: `$IDE/rules-on-demand/engineering/eng.pr-rules.md`
- **Workflow**: `$IDE/workflows/engineering/eng.pr.md`

---

## Pré-requisito

**IMPORTANTE**: Antes de executar, verificar se o `ENV.md` existe:

```bash
cat $IDE/ENV.md 2>/dev/null || echo "⚠️ ENV.md não encontrado. Execute /jarvis-init primeiro."
```

---

## Fluxo de Trabalho

### 0. Validar Pré-requisitos

**ANTES de iniciar**, verificar:

```bash
# Verificar se há alterações para commitar
git status

# Verificar branch atual
git branch --show-current
```

**Análise do status:**

| Cenário | Ação |
|---------|------|
| Nenhuma alteração | Usar `/eng.work` primeiro |
| Alterações unstaged | Adicionar arquivos específicos |
| Alterações staged | Prosseguir com commit |
| Branch errada | Criar branch no padrão |

Se não houver alterações:
```
ATENCAO: Nao ha alteracoes para commitar.

Você precisa implementar o código antes de criar o PR.
Use `/eng.work {TASK_MANAGER_KEY}` para implementar.
```

### 1. Validação de Qualidade

**Chamado pelo `/eng.pr`:** vale o resultado da Fase 1 dele (provas e pendências). Não rode nada de novo e siga para o passo 2.

**Usado sozinho**, execute as validações obrigatórias:

Rode os comandos do cabeçalho do `plan.md` da sessão (`Run` e `Build`), um de cada vez, na pasta indicada, sem esconder a saída. Em tarefa `pequeno` (`tamanho` do `context.md`) sem `plan.md`, eles estão no início da seção "Passos" do `architecture.md`. Sem `plan.md`, ou sem esses comandos nele: procure no `context.md` da sessão, depois nos arquivos do projeto (`$IDE/skills/jarvis-context-detect/SKILL.md`, seção 2.6 "Comandos do Projeto") e pergunte o que não achar. Nunca invente o comando. Com `Run: nenhum (conferência manual)`, mostre o que a tabela "Camadas e testes" manda conferir à mão e não diga que os testes passaram; com `Build: nenhum`, nada a rodar.

**Se qualquer validação falhar** → Corrigir antes de prosseguir.

> **Nota**: A validação de documentação C4 é feita no `/eng.pre-pr`.
> 
> **Recomendado**: Execute `/eng.pre-pr` antes deste workflow para validação completa.

#### Checklist de Validação

- [ ] Testes passando (com `Run: nenhum`: conferência manual feita)
- [ ] Lint sem erros
- [ ] Build sem erros

### 2. Criar Branch

#### Padrão de Nomenclatura

O nome vem da skill `/eng-global-branch` (ou do fork dela no overlay da empresa): com card, `{prefixo}/{TASK_MANAGER_KEY}-{titulo}` quando o projeto tem convenção de nome, `{TASK_MANAGER_KEY}-{titulo}` sem. A regra completa e os exemplos estão só nela. Se a branch já existe (criada no `eng.start`), use-a.

#### Criar Branch

```bash
git checkout -b {NOME_DA_BRANCH}
git branch --show-current  # Confirmar
```

### 3. Stage e Commit

#### Adicionar Arquivos

> **NUNCA use `git add .`** - adicione arquivos específicos

```bash
git status  # Ver arquivos alterados
git add {arquivo1} {arquivo2} ...
```

#### Formato do Commit

```
{tipo}({escopo}): {descrição}

- {mudança 1}
- {mudança 2}

Refs: {TASK_MANAGER_KEY}
```

Com `ARTIFACT_STYLE=human-generated`: sem `Co-Authored-By` de ferramenta nem "Generated with …", mesmo que a IDE peça (`rules/artifact-style-rules.md`).

**Tipos permitidos:**

| Tipo | Uso |
|------|-----|
| `feat` | Nova funcionalidade |
| `fix` | Correção de bug |
| `docs` | Documentação |
| `style` | Formatação |
| `refactor` | Refatoração |
| `test` | Testes |
| `chore` | Manutenção |

**Exemplo:**

```bash
git commit -m "feat(auth): implementar autenticação JWT

- Adicionar middleware de validação de token
- Criar serviço de geração de tokens
- Adicionar testes unitários

Refs: TASK-123"
```

#### Conferir a mensagem

Antes do `git commit`, no repositório do commit, confira o texto inteiro da mensagem:

```bash
jarvis eng-global-commit-check --message "{mensagem inteira}" --key {TASK_MANAGER_KEY}
```

- **Saída 0:** commite. Se ela trouxer um aviso, mostre-o.
- **Saída 1:** corrija o que ela listar e confira de novo; só commite com a saída 0.
- **Saída 2:** a chamada está errada e nada foi conferido. Corrija-a (com mais de uma IDE no workspace, acrescente `--ide {ide}`) e rode de novo.
- **`eng-global-commit-check` não aparece em `jarvis --help`:** avise uma vez que as mensagens não serão conferidas e commite como sempre.
- No freelance sem número de controle, chame sem o `--key`.

### 4. Push

Os Passos 4 e 5 só acontecem depois da pergunta (regra de ouro, `eng.integrations-rules.md`). Monte antes o texto do MR (preencher o template, Passo 5), mostre-o e pergunte com `AskUserQuestion` (**Sim, publicar** / **Não, manter só na sessão**). Sem o Sim, grave o `pull-request.md` na sessão e pare, sem push nem MR. Quando o skill é chamado pelo `/eng.pr`, a escolha da Fase 0 dele vale como essa pergunta (exceção da regra) e não se pergunta de novo.

```bash
git push -u origin {NOME_DA_BRANCH}
```

### 5. Criar Merge Request

#### Preencher Template

Usar template oficial em `$IDE/templates/engineering/PR-template.md`.

**Campos obrigatórios:**

| Seção | Descrição |
|-------|-----------|
| Descrição | Objetivo claro do MR |
| Tarefas Relacionadas | Link para o card (`TASK_MANAGER` / `TASK_MANAGER_KEY`) com checkbox |
| Mudanças Propostas | Lista das alterações |
| Testes Realizados | Resultados de testes, lint, build |
| Revisores | @mentions dos revisores |
| Observações Específicas | Contexto para revisão |
| Checklist de Revisão | Validações obrigatórias |
| Linked Issues | Issues relacionadas (se houver) |

#### Dados do MR

- **Título**: `{TASK_MANAGER_KEY}: {Título da tarefa}`
- **Branch origem**: `{NOME_DA_BRANCH}`
- **Branch destino**: Conforme solicitado (ex: `develop`)

> ⚠️ **IMPORTANTE**: Não mencione AI, Claude ou assistentes no MR. Com `ARTIFACT_STYLE=human-generated`, também sem "Generated with …" nem link da ferramenta.

### 6. Atualizar o card (`TASK_MANAGER`)

Se `TASK_MANAGER` estiver vazio (freelance): pule só o item 1; o item 2 registra o link no `task-log.md` pelo skill.

1. Orientar a pessoa a mover o card para **"In Review"** (ou equivalente do vendor); o Jarvis não move card
2. Publicar o comentário com o link do MR via `eng-global-task-comment`, que mostra o texto e pergunta (regra de ouro, `eng.integrations-rules.md`)

### 7. Processar Code Review

1. Aguardar comentários da ferramenta de code review
2. Analisar cada comentário
3. Aplicar correções se necessário. Antes do commit, confira a mensagem com o `jarvis eng-global-commit-check`, como no Passo 3. O push das correções só sai depois da pergunta com `AskUserQuestion` (regra de ouro, `eng.integrations-rules.md`); sem o Sim, o commit fica local:
   ```bash
   git add {arquivos}
   git commit -m "fix: corrigir {problema} conforme code review" -m "Refs: {TASK_MANAGER_KEY}"
   # só com o Sim da pergunta acima
   git push
   ```

### 8. Limpeza da Sessão

Após MR criado com sucesso, **solicitar confirmação do usuário**:

```
🧹 Deseja limpar a sessão?

A pasta $SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/ será removida.
O texto do PR permanece no MR e o que foi enviado ao card fica no card; o que você recusou (por exemplo, o `task-comment-*.md` do link do MR) só existe nesta pasta e será apagado junto; no freelance, o `task-log.md` e, com "Só gerar os arquivos", o `pull-request.md` também ficam só aqui.

Confirmar? (s/n)
```

Se confirmado:
```bash
rm -rf $SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/
```

> ⚠️ **IMPORTANTE**: Sempre pedir confirmação antes de executar comandos destrutivos.

### Skills invocados durante a execução do skill

| Passo | Skill | Condição |
|-------|-------|----------|
| Passo 2 — Criar Branch | `/eng-global-branch` | Se a branch ainda não existir (normalmente o `eng.start` já a criou): monta o nome |
| Passo 6 — Atualizar o card | `/eng-global-task-comment` | Com o Sim da pergunta (regra de ouro): comentário no card com o link do MR (freelance: registro no `task-log.md` da sessão) |

---

## Regras de Segurança

### ⛔ NUNCA FAÇA

- ❌ `git add .` (adiciona arquivos indesejados)
- ❌ Push direto para `main`/`master`
- ❌ Commit sem referenciar TASK_MANAGER_KEY
- ❌ Branch sem padrão de nomenclatura
- ❌ Mencionar AI/Claude no MR
- ❌ Commitar credenciais ou tokens

### ✅ SEMPRE FAÇA

- ✅ Validar testes antes do commit
- ✅ Adicionar arquivos específicos
- ✅ Usar mensagem de commit padronizada
- ✅ Criar branch com o nome da skill `/eng-global-branch`
- ✅ Preencher template do MR completamente
- ✅ Orientar a pessoa a mover o card para "In Review" (o Jarvis não move card)
- ✅ Limpar sessão após criar MR

---

## Checklist de Conclusão

- [ ] ENV.md verificado
- [ ] `/eng.pre-pr` executado com status Green (recomendado)
- [ ] Testes passando (com `Run: nenhum`: conferência manual feita)
- [ ] Lint OK
- [ ] Build OK
- [ ] Branch criada no padrão
- [ ] Arquivos adicionados individualmente
- [ ] Commit com mensagem padronizada
- [ ] Commit referencia TASK_MANAGER_KEY
- [ ] Push realizado
- [ ] MR criado com template preenchido
- [ ] Branch destino correta
- [ ] Pessoa orientada a mover o card para "In Review"
- [ ] Sessão limpa

---

## Mensagem de Conclusão

```
✅ MERGE REQUEST CRIADO COM SUCESSO!

📋 Resumo:
- Branch: {NOME_DA_BRANCH}
- MR: {LINK_DO_MR}
- Card ({TASK_MANAGER}): {TASK_MANAGER_KEY} (mover para "In Review" é com a pessoa)

📊 Validações:
- Testes: ✅ Passando   ← com `Run: nenhum`: "— sem testes automatizados (conferência manual)"
- Lint: ✅ OK            ← sem o comando no projeto: "— não há"
- Build: ✅ OK           ← idem

📌 Próximos passos:
1. 🧹 Limpar sessão (opcional): /pr cleanup
2. 👥 Aguardar revisão do time
3. 🔄 Processar comentários do code review
4. ✔️ Merge após aprovação

🔗 Links:
- MR: {LINK_DO_MR}
- Card: {TASK_MANAGER_URL_BASE}/.../{TASK_MANAGER_KEY}

🧹 Sessão limpa: $SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/
```

---

## Tratamento de Erros

### Testes falharam
→ Listar testes que falharam
→ Sugerir correções
→ NÃO prosseguir com o PR

### Branch já existe
→ Verificar se é a branch correta
→ Se sim, fazer checkout
→ Se não, perguntar ao usuário

### Push falhou
→ Verificar conflitos
→ Resolver se necessário
→ Tentar novamente

### Sem alterações para commitar
→ Informar usuário
→ Sugerir usar `/eng.work` primeiro
