<div align="center">

# Jarvis

**Framework de desenvolvimento orientado por contexto para IDEs de IA.**

[O que e o Jarvis?](docs/visao-geral.md) &#8226; [Estrutura](docs/estrutura/README.md) &#8226; [Get Started](#get-started) &#8226; [Atualizar](#atualizar--sincronizar) &#8226; [GitHub](https://github.com/phelipperibeiro/jarvis-framework)

</div>

---

## Get Started

### 1. Instale

O Jarvis é instalado **só global** (comando `jarvis` no PATH):

```bash
npm install -g jarvis-ai-framework
```

Não instale o pacote dentro do projeto: o `jarvis init` roda **dentro do projeto** e copia os assets do Jarvis global para a pasta da IDE. Se ele achar uma cópia local (`node_modules` ou dependência no `package.json`), avisa que ela é ignorada.

Confira **onde** o binário ficou no PATH (útil se houver mais de uma instalação):

```bash
which jarvis
jarvis --version
```

> Quer editar o próprio framework (skills, agents, workflows) e ver as mudanças refletidas na hora? Veja [Desenvolvendo o Jarvis localmente](#desenvolvendo-o-jarvis-localmente) mais abaixo.

### 2. Bootstrap da IDE

```bash
jarvis init --ide cursor
```

IDEs: `windsurf` · `claude` · `cursor` · `codex` · `opencode` · `gemini` · `kiro`

Já usa o Jarvis em outra IDE? Use `--from` para levar o que é seu: veja [Trocar de IDE](#trocar-de-ide-migração).

### 3. No chat da IDE

```
/jarvis-init
```

Siga o guia do seu papel. Sem `/jarvis-init`, o `ENV.md` não existe e o resto dos comandos não tem contexto.

---

## Desenvolvendo o Jarvis localmente

Se você quer editar o framework (skills, agents, workflows) e ver as mudanças refletidas na hora, instale a partir de um clone local em vez do npm registry.

### 1. Clone

```bash
git clone https://github.com/phelipperibeiro/jarvis-framework.git
```

Ou baixe o ZIP e extraia. O path da pasta clonada é o que você usa no passo seguinte.

### 2. Instale a partir do clone

Global (comando `jarvis` no PATH):

```bash
npm install -g /caminho/para/jarvis
```

**`npm link`** (útil se você altera o clone e quer refletir na hora):

```bash
cd /caminho/para/jarvis
npm link
```

Isso já registra o comando `jarvis` no global. Não rode `npm link jarvis-ai-framework` dentro do workspace: isso cria uma cópia local em `node_modules`, que o `jarvis init` ignora (e avisa).

Confira **onde** o binário ficou no PATH (útil se houver mais de uma instalação):

```bash
which jarvis
jarvis --version
```

### 3. Bootstrap da IDE e 4. No chat da IDE

Mesmos passos 2 e 3 do [Get Started](#get-started) acima — `jarvis init --ide {ide}` e `/jarvis-init` no chat.

---

## Atualizar / sincronizar

**Instalou via npm registry** (fluxo padrão do [Get Started](#get-started)):

```bash
npm install -g jarvis-ai-framework@latest
jarvis init --upgrade --ide {ide}   # confere os caminhos do ENV.md (para sem alterar nada se sobrar $ sem valor) + assets + variáveis novas do ENV.md + documentos para as pastas novas + rules sincronizadas
```

`jarvis init --ide {ide}` numa pasta já instalada mostra o menu **Atualizar** (Enter, o mesmo que o `--upgrade`) / **Reinstalar** (o mesmo que o `--force`) / **Cancelar**, com a versão instalada e a do pacote. No fim, ele manda rodar o `/jarvis-init upgrade` quando há pendência da IDE e o `/jarvis-init repos` quando há repositório (subpasta com `.git`) fora do mapa `CDD-MIND-MAP.md`; sem nenhuma das duas, diz que não há nada pendente.

Na IDE, o `/jarvis-init upgrade` vai direto ao Upgrade (C), cuida do que precisa de conversa (Central docs antigo, o passo das stacks, o `AGENTS.md` e o `CDD-MIND-MAP.md` no padrão (os dois existem sempre, nos dois modos, e o `CLAUDE.md` é sempre cópia do `AGENTS.md`; enquanto não for, o `--upgrade` volta a acusar) e, no modo projeto, a decisão de tirar `AGENTS.md`/`CLAUDE.md` do git quando já estão versionados) e, no fim, valida o `ENV.md` inteiro: pergunta cada problema e regrava o arquivo separado por assunto, na ordem do template. O `--upgrade` **acrescenta** as chaves novas ao `ENV.md`, no fim do arquivo, e nenhuma chave existente muda, com duas exceções: as chaves que saíram do template (mensageria, banco de dados, observabilidade, SMTP, code quality, o bloco Data Engineering, chat, object storage, `TEST_FOLDER`, `HUB`, `AREA` e `POSITION`; `DATA_SPECIALIZATIONS` fica) são apagadas, e o resumo mostra só os nomes, nunca os valores. Antes de apagar o `POSITION`, ele grava a `SENIORITY` a partir do cargo, com aviso para conferir. Ele mostra os documentos que estão em caminhos antigos e pergunta antes de movê-los (`--yes` move sem perguntar; sem terminal interativo, não move). Também lista os skills instalados que saíram do framework e pergunta antes de removê-los (`--remove-stale` remove sem perguntar só os listados, e só com o `COMPANY_PROFILE` válido no `ENV.md`; skills registrados em `*_SPECIALIZATIONS` e os com o prefixo do perfil ativo ou de um perfil com pasta em `$IDE/overlays/` (ou link para ela, mesmo quebrado), como `claro-onboarding` com `COMPANY_PROFILE=claro`, nunca são listados; no Kiro, a cópia do skill em `steering/` sai junto). A segunda exceção: ele lista os itens de `*_SPECIALIZATIONS` que não têm skill instalado (ou têm nome inválido) e só os tira da lista com `s` no terminal; com `--yes` ou sem terminal, só lista, e a chave e os outros itens ficam.

**Instalou via clone local** (fluxo de [Desenvolvendo o Jarvis localmente](#desenvolvendo-o-jarvis-localmente)) — quando o repo no GitHub ganhar commits novos, sincronize assim:

### 1. Atualizar o clone

```bash
cd /caminho/para/jarvis
git pull
```

### 2. Atualizar o pacote instalado

**Global:**
```bash
npm install -g /caminho/para/jarvis
```

**Com `npm link`:** o `git pull` no clone já basta — o link aponta para a pasta.

Antes de seguir, confira se o `jarvis` do PATH é o que você acabou de atualizar:

```bash
which jarvis
jarvis --version
```

### 3. Espelhar assets na pasta da IDE

No **workspace** (onde roda o projeto / squad):

```bash
cd workspace-squad/
jarvis init --ide cursor
# confirme com "s" se a pasta .cursor/ (ou equivalente) já existir
```

Isso copia de novo `agents/`, `skills/`, `workflows/`, `rules/`, `templates/` para `.$IDE/` e atualiza o `jarvis-lock.json`.

Esse é o único caminho de atualização dos assets: o `npm install -g` não sincroniza nenhum projeto sozinho. Quando os assets do projeto estão atrás do Jarvis global, o `/jarvis-init` avisa no início e oferece o `jarvis init --upgrade`.

### 4. ENV.md (só se houver variáveis novas)

No chat da IDE:

```
/jarvis-init
```

Escolha **Upgrade (C)** — adiciona chaves novas do template sem apagar os valores atuais, oferece o passo opcional **"adicionar as stacks"** e, no modo projeto, pergunta se o `AGENTS.md`/`CLAUDE.md` versionados saem do git.

> **Vindo de uma versão anterior à 2.0?** O Upgrade é **obrigatório**: sem as chaves `BACKEND_SPECIALIZATIONS` e `FRONTEND_SPECIALIZATIONS`, os comandos `eng.*` de backend e de frontend param. Skills criados por você precisam de `metadata.area` (veja [especializações de stack](docs/especializacoes-de-stack.md#atualizando-de-uma-versão-anterior)).

### O que cada passo atualiza

| Passo | O que muda |
|-------|------------|
| `git pull` | Código do framework no clone |
| `npm install -g` | Binário `jarvis` + pacote que o `init` lê |
| `jarvis init` | Arquivos em `.$IDE/` (skills, agents, workflows…) e o Context7 e o Playwright no arquivo de MCP da IDE (ex.: `.mcp.json` no Claude Code; só acrescenta, sem apagar outros servidores; o Playwright é opcional e precisa do Chrome) |
| `/jarvis-init` Upgrade | Só `$IDE/ENV.md` (variáveis faltantes) e, se você aceitar o passo opcional "adicionar as stacks", as listas de especializações |

`ENV.md`, `$SESSIONS_DIR/` (padrão `.jarvis/sessions/`) e o `.gitignore` do workspace **não** são sobrescritos pelo sync de assets. O `jarvis init` cria `$SESSIONS_DIR/{eng,prod}` e, com `.git` na raiz (modo projeto), põe no `.gitignore` o `.jarvis/`, o `$SESSIONS_DIR/` (quando relativo e fora de `.jarvis/`), a pasta dos documentos (`docs/jarvis/`) e a pasta da IDE (no Codex, também o link `.agents/skills`), e mantém `AGENTS.md`, `CLAUDE.md`, `CDD-MIND-MAP.md` e `.playwright-mcp/` (snapshots do teste no navegador) no `.git/info/exclude` (local, fora do PR; para versionar de propósito, remova a linha). Se `AGENTS.md` ou `CLAUDE.md` já estiver versionado, o `/jarvis-init upgrade` pergunta se ele sai do git (`jarvis untrack`, sem commit). Sem `.git` (como no modo workspace) a raiz não é versionada e o init não toca em nenhum dos dois. Se o git não responder, o init avisa e segue (saída 0); se não conseguir gravar o exclude ou o `.gitignore`, mostra o erro e sai com 1.

| Papel | Descricao | Link |
|-------|-----------|------|
| **Produto** | Especificacoes, PRDs e gestao de requisitos | `workflows/product/` |
| **TechLead** | Arquitetura, tech specs e revisao tecnica | `workflows/engineering/` |
| **Developer** | Implementacao, testes e entrega de codigo | `workflows/engineering/` |
| **QA** | Planejamento, estratégia e cobertura de testes pelos agentes do ciclo (`eng.start` → `eng.pre-pr`); base `eng-qa` + `QA_SPECIALIZATIONS` | `agents/engineering/qa/` |

| Recurso | Descricao | Link |
|---------|-----------|------|
| **Skills** | Playbooks executaveis (`eng-backend`, `eng-frontend`, `eng-global-pr`, …) | `skills/` |
| **Identidade** | `USER=` no ENV.md (fallback: git / SO). `jarvis whoami` | — |
| **Documentacao** | Geracao e organizacao de docs tecnica e de negocio | `templates/` |
| **Troubleshooting** | Configuracao e uso | `/jarvis-init` |

---

## Trocar de IDE (migração)

Para usar outra IDE no mesmo workspace sem perder o que é seu (ex.: do Claude Code para o Codex):

```bash
jarvis init --ide codex --from claude
```

- Instala a IDE do `--ide` como uma instalação nova e copia da pasta de origem o `ENV.md` (só `IDE` e `FLOWS_FOLDER` mudam; os outros valores ficam), o `overlays/`, o `taxonomy.md`, o `members.md` e as skills que são suas (as que o framework não traz).
- A origem não muda e continua funcionando. No destino, nada que já existe é sobrescrito: com o `ENV.md` já lá, a migração para e manda usar o `--upgrade`, e o `--force` não é aceito junto do `--from`.
- Não copia, e o resumo lista para você copiar à mão: o que não tem equivalente na outra IDE (ex.: `settings.local.json`), os agents, workflows e rules que você criou (os arquivos que o framework não traz, em qualquer formato, menos os ocultos, como `.DS_Store`) e os servidores de MCP que não são do Jarvis (só os nomes; os valores nunca são lidos nem impressos).
- Com dois `ENV.md` no workspace, use `--ide {ide}` nos comandos `jarvis` do terminal; mudar uma variável numa IDE não muda na outra. Depois, rode `/jarvis-init upgrade` na IDE nova (no Codex, `$jarvis-init upgrade`) para ajustar o `AGENTS.md` às duas.
- No Codex, as skills ficam em `.codex/skills/` e o Codex as acha pelo link `.agents/skills` (sem link possível, uma cópia marcada com `.jarvis-copy`, refeita a cada sync: ponha suas skills em `.codex/skills/`; o que você criar na cópia fica, o sync avisa e a migração lista no resumo); os workflows viram skills com hífen (`/eng.start` → `$eng-start`) e os agents ganham um `.toml` em `.codex/agents/`. Um `agents/openai.yaml` ou um `.toml` que você escreveu não é regravado (o do Jarvis tem um comentário de gerado na 1ª linha). Codex e Gemini no mesmo workspace não são suportados: os dois usam `.agents/`. O `init` do Gemini para quando acha o link (ou a cópia) do Codex, e o do Codex para quando o Gemini está instalado (com `ENV.md` ou só pelo `jarvis init`), antes de escrever. Para migrar entre os dois, passe por uma IDE que ainda não está instalada no workspace (a mensagem da recusa traz os comandos; com o Gemini instalado só pelo `jarvis init`, sem `.agents/ENV.md`, não há o que migrar: basta tirar `.agents/`):

  ```bash
  jarvis init --ide cursor --from gemini   # 1. migra para uma IDE intermediária
  # 2. tire a pasta .agents/ (guarde antes o que é seu)
  jarvis init --ide codex --from cursor    # 3. migra para o destino
  ```

## Estilo dos artefatos

O `/jarvis-init` pergunta o `ARTIFACT_STYLE` (variável do `ENV.md`):

| Valor | O que acontece |
|---|---|
| `ai-generated` (padrão) | Metadados, links de rastreabilidade e padrões da ferramenta |
| `human-generated` | Nada do que o Jarvis publica (commit, PR/MR, comentário no card, issue; sempre depois da pergunta) leva marca de IA ou da IDE: o `/eng.pr` confere e limpa antes do push. Todo documento gerado pergunta, no fim, se você quer a versão humanizada, gravada ao lado como `{nome}.public.md` para repassar a clientes ou stakeholders |

Com `human-generated`, o `/jarvis-init` copia a rule `rules/artifact-style-rules.md`; com `ai-generated`, ela nem existe na sessão. Trocou o valor à mão? Rode `/jarvis-init upgrade`.

## Senioridade por assunto

O `/jarvis-init` pergunta a sua senioridade padrão (`SENIORITY`) e, se você quiser, uma diferente por área (`BACKEND_SENIORITY`, `FRONTEND_SENIORITY`, `QA_SENIORITY`, `DATA_SENIORITY`, `AUTOMATION_SENIORITY` e `PLATFORM_SENIORITY`; vazia = igual à padrão). A senioridade da área da tarefa calibra só a conversa:

| Valor | Como o Jarvis conversa |
|---|---|
| `junior` | Didático: explica o porquê, define termos, traz exemplos e confirma o entendimento com mais frequência |
| `pleno` | Equilibrado: explica só o que não é óbvio |
| `senior` | Direto: trade-offs e riscos, sem fundamentos |

A área vem do card e da sua mensagem; com mais de uma área, vale a menor senioridade. Ela não libera nem bloqueia comando, não muda o `MAX_AI_EXECUTION_PERCENTAGE` nem as rules carregadas. Para outro tom numa tarefa: `/jarvis-context-detect --override comunicacao=direto` (ou `didático`, `equilibrado`).

## Funciona com qualquer stack

O Jarvis não presume Go, PHP, NestJS ou React. Cada área (backend e frontend) tem uma **skill base neutra**, e cada projeto registra no `ENV.md` as **especializações** da sua stack (`BACKEND_SPECIALIZATIONS` e `FRONTEND_SPECIALIZATIONS`). Os comandos `eng.*` carregam a base mais o que o projeto registrou.

- **Na instalação:** o `/jarvis-init` oferece o passo opcional "adicionar as stacks", que lê o workspace e sugere registrar ou criar a especialização de cada stack
- **A qualquer momento:** `/jarvis-create-specialization backend golang` cria a especialização a partir do código do projeto, mostra para revisão e só então grava e registra
- **Consulta:** `/jarvis-list-specializations` mostra o que está instalado e registrado

Guia completo: [`docs/especializacoes-de-stack.md`](docs/especializacoes-de-stack.md).

---

## Funciona com qualquer empresa

A stack vem do código; o **processo** vem da empresa, e muda de cliente para cliente: de onde nasce a branch, como se entrega, quais gates valem, campos do MR. `COMPANY_PROFILE` no `ENV.md` (nasce como `stark-industries`, o overlay padrão) aponta para `.{ide}/overlays/{perfil}/`, uma pasta que espelha o core e guarda só o que a empresa substituiu. O `jarvis init --upgrade` atualiza o core e nunca grava arquivo no overlay.

- **`/jarvis-fork {artefato}`**: uma conversa até achar a seção do core que não serve, o menor ajuste, a simulação e o fork no overlay, só com o Sim; `--list`, `--update`, `--delete`
- **Dois resolvers**: uma rule universal confere o overlay na chamada (workflows, skills, agentes, templates); o `jarvis init` e o `/jarvis-init` copiam por cima as `rules/` do overlay na instalação

Guia completo: [`docs/overlay-de-empresa.md`](docs/overlay-de-empresa.md).

---

## Camadas

O Jarvis e organizado em 5 camadas.

| Camada | O que faz |
|--------|-----------|
| **Agents** | Agentes especializados de IA para engenharia, QA e produto |
| **Skills** | Playbooks executaveis com logica autonoma |
| **Templates** | Modelos de documentos (ARD, RFC, Tech Spec, PRD, Epic) |
| **Rules** | Regras de dominio carregadas no inicio da sessao, iguais para todos; as de uma etapa ou area ficam em `rules-on-demand/` |
| **Workflows** | Fluxos de execucao dos comandos slash |

---

## Suporte

Precisa de ajuda?

- **Documentacao completa (proposta e conceitos)** &mdash; [`docs/visao-geral.md`](docs/visao-geral.md)
- **Estrutura do repo (cada pasta/arquivo)** &mdash; [`docs/estrutura/`](docs/estrutura/README.md)
- **Lista rapida de comandos (`eng.*` e `prod.*`)** &mdash; [`docs/comandos.md`](docs/comandos.md)
- **Produto / PM / PO (comandos e exemplos)** &mdash; [`docs/produto/`](docs/produto/README.md)
- **Engenharia (um guia por comando `eng.*`)** &mdash; [`docs/engenharia/`](docs/engenharia/README.md)
- **Indice de docs/** &mdash; [`docs/README.md`](docs/README.md)
- **Instrucoes para agentes / mapa de skills** &mdash; `AGENTS.md`
- **Issues/Feedback** &mdash; skill `jarvis-report-issue` (pergunta antes de abrir; sem a CLI do host (`gh`), sem login, sem rede ou com o seu Não, a issue fica em `.jarvis/issues/issue-{desc}.md` para abrir à mão)
- **Duvidas sobre comandos** &mdash; Pergunte diretamente ao agent:
  `"Como funciona /eng.start?"` | `"Qual a diferenca entre /eng.work e /eng.pr?"` | `"O que e CDD?"`
