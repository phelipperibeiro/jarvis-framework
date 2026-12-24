# Regras de Documentos de Produto

Variáveis de ambiente, comandos e padrão de nomes e pastas dos documentos de produto. Lido por todos os comandos `prod.spec.*` antes de começar. Não é carregado sozinho: a `rules/product/prod-rules.md` manda lê-lo antes de gravar documento de produto fora de comando. Os princípios, os status e o formato das perguntas ficam em `rules/product/prod-rules.md`.

---

## Variáveis de ambiente

Pré-requisitos do `ENV.md` (validação, detecção de `$IDE`, `$SESSIONS_DIR` e isolamento de IDE): ver `rules/engineering/eng-rules.md` (sempre carregada).

Para os comandos de produto, o `ENV.md` também deve ter estas variáveis preenchidas (não vazias):
`RULES_FOLDER`, `PROD_FOLDER_NAME`, `PROD_RULES`, `PROD_FLOWS`, `PROD_TEMPLATES` e `PROD_DOCS`.

Se o `ENV.md` não existir ou estiver incompleto, interrompa o comando, avise o usuário e, após confirmação, execute via Skill tool o `jarvis-init`. Se o usuário recusar, o agente pode avançar apenas para criar especificações de produto e deve confirmar com o usuário antes de salvar qualquer arquivo. Nesse caso (arquivo inexistente ou recusa), crie o `$IDE/ENV.md` com estas variáveis-base:
```
RULES_FOLDER=.$IDE/rules
PROD_FOLDER_NAME=product
PROD_RULES=$RULES_FOLDER/$PROD_FOLDER_NAME
PROD_FLOWS=.$IDE/$FLOWS_FOLDER
PROD_TEMPLATES=.$IDE/$TEMPLATES_FOLDER/$PROD_FOLDER_NAME
PROD_DOCS=$DOCS_FOLDER/jarvis/$PROD_FOLDER_NAME
DISCOVERIES_DOCS=$DOCS_FOLDER/jarvis/discoveries
```

Descrição das variáveis mais importantes para as rotinas de produto:

- $DOCS_FOLDER é o nome da pasta principal de documentações do projeto. Ela fica localizada na raiz do projeto.
- $PROD_DOCS é a pasta dos documentos de produto gerados pelos comandos (PRD, FRD, épicos, histórias): `$JARVIS_DOCS/product` (`docs/jarvis/product`), nos dois modos de trabalho e fora do versionamento do código. Os de engenharia ficam em `$ENG_DOCS` (`docs/jarvis/engineering`).
- $DISCOVERIES_DOCS é a pasta dos discoveries: `$JARVIS_DOCS/discoveries` (`docs/jarvis/discoveries`), fora de `product/`. ENV sem a variável: use `$PROD_DOCS/discoveries` se essa pasta existir, senão `$JARVIS_DOCS/discoveries`, e avise para rodar `jarvis init --upgrade`.
- $PROD_FOLDER_NAME é o nome padrão da pasta de produto que será usada em diversos contextos do projeto.
- $TEMPLATES_FOLDER é o nome da pasta principal de templates do projeto.
- $PROD_TEMPLATES é o caminho completo para os templates de produto.
- $FLOWS_FOLDER é o nome da pasta de workflows e comandos utilizados pelos IDEs. (o nome pode variar de acordo com a IDE utilizada)
- $RULES_FOLDER é o nome da pasta principal de regras invioláveis que os agentes devem seguir.
- $PROD_RULES é o caminho para a pasta que contém as regras de produto. Leia todos os arquivos dentro dessa pasta para entender as regras de produto.
- $CENTRAL_DOCS_STORAGE e $CENTRAL_DOCS_LOCATION configuram o Central docs: o registro do que **foi implementado** (um documento por funcionalidade e um por entrega, gerados pelo `/eng.spec-consolidate`), com um índice global. Ligado por padrão (`filesystem`); vazio = desligado. Os documentos de trabalho (PRD, FRD, ARD, RFC, SPEC) não são publicados lá. Leitura e publicação sempre por `jarvis docs fetch | sync | publish`.
- `$SESSIONS_DIR/prod/{TASK_MANAGER_KEY}/` guarda rascunhos WIP de spec (PRD/FRD/clarify). A spec canônica continua em `$PROD_DOCS` (não é substituída pela pasta de sessão).

## Arquivos de instruções e comandos

Sempre siga as instruções de acordo com as relações abaixo.  
**Guia para humanos (desenvolvedores aprendendo produto):** `docs/produto/` — uma página por comando, termos por extenso.

- `$PROD_FLOWS/prod.spec.discovery.md` — Investigação inicial de uma ideia (rascunho estruturado; não define tarefas) → [docs/produto/prod.spec.discovery.md](../../docs/produto/prod.spec.discovery.md)
- `$PROD_FLOWS/prod.spec.prd.md` — Documento de Requisitos de Produto (*Product Requirements Document*) → [docs/produto/prod.spec.prd.md](../../docs/produto/prod.spec.prd.md)
- `$PROD_FLOWS/prod.spec.frd.md` — Documento de Requisitos Funcionais (*Functional Requirements Document*) → [docs/produto/prod.spec.frd.md](../../docs/produto/prod.spec.frd.md)
- `$PROD_FLOWS/prod.spec.ard.md` — ARD a partir do produto (requisitos arquiteturais com o PM; conduz o `eng.create-ard`) → [docs/produto/prod.spec.ard.md](../../docs/produto/prod.spec.ard.md)
- `$PROD_FLOWS/prod.spec.breakdown.md` — Quebra de especificação grande em fatias → [docs/produto/prod.spec.breakdown.md](../../docs/produto/prod.spec.breakdown.md)
- `$PROD_FLOWS/prod.spec.clarify.md` — Esclarecimento de ambiguidades na spec → [docs/produto/prod.spec.clarify.md](../../docs/produto/prod.spec.clarify.md)
- `$PROD_FLOWS/prod.spec.epic.md` — Épico (agrupador de histórias/tarefas) → [docs/produto/prod.spec.epic.md](../../docs/produto/prod.spec.epic.md)
- `$PROD_FLOWS/prod.spec.issue.md` — Histórias de usuário, tarefas e bugs → [docs/produto/prod.spec.issue.md](../../docs/produto/prod.spec.issue.md)

Ponto de entrada quando o tipo ainda é incerto: `$PROD_FLOWS/prod.spec.md` → [docs/produto/prod.spec.md](../../docs/produto/prod.spec.md)  
**Guia de decisão (qual spec usar):** [docs/produto/prod.spec.guide.md](../../docs/produto/prod.spec.guide.md) · índice: [docs/produto/README.md](../../docs/produto/README.md)

## Padrão de nomes e pastas

Dentro das pastas do projeto, os caminhos de pastas e o nome dos arquivos finais devem ser criados seguindo esse padrão:

- Documento de Requisitos de Produto: `$PROD_DOCS/prd-{id}-{nome}/prd-{id}-{nome}.md`
- Documento de Requisitos Funcionais: `$PROD_DOCS/prd-{id}-{nome-do-pai}/frd-{id}-{nome}.md`
- Épico: `$PROD_DOCS/prd-{id}-{nome-do-pai}/issues/epic-{id}-{nome}.md`
- História / tarefa: `$PROD_DOCS/prd-{id}-{nome-do-pai}/issues/{story|task}-{id}-{nome}.md`
- Discovery (rascunho de uma ideia, anterior ao PRD): `$DISCOVERIES_DOCS/discovery-{id}-{nome}.md`. Usa `status` (`in_review` enquanto o rascunho existe; `cancelled` se o veredito for não seguir) e `verdict` (vazio durante a entrevista, `proceed`, `investigate_more` ou `do_not_proceed`). O veredito é uma recomendação; um PRD, FRD, épico ou issue criado depois prevalece como fonte da verdade.

O ID deve ser iterado nos novos arquivos seguindo a sequência existente.
