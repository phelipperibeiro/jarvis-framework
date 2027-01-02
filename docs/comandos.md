# Comandos do Jarvis — consulta rápida

Lista de todos os comandos `eng.*` (engenharia) e `prod.*` (produto). O nome de cada comando leva ao **guia didático** dele (quando usar, quando não usar, como funciona); a coluna Workflow leva ao arquivo-fonte que o agente segue. Guias de produto: [produto/](./produto/README.md). Guias de engenharia: [engenharia/](./engenharia/README.md).

> A fonte de cada comando é o arquivo em `workflows/`. Se um comando novo for criado ou removido, atualize esta página.

## Produto (`prod.*`)

Fonte: `workflows/product/`. Guia didático: [produto/README.md](./produto/README.md). Não sabe qual spec criar? Veja o [guia de decisão](./produto/prod.spec.guide.md).

| Comando                 | O que faz                                                                       | Workflow |
| ----------------------- | ------------------------------------------------------------------------------- | --- |
| [`/prod.spec`](./produto/prod.spec.md) | Ponto de entrada: guia a construção de especificações macro ou micro de produto | [workflow](../workflows/product/prod.spec.md) |
| [`/prod.spec.discovery`](./produto/prod.spec.discovery.md) | Investigação inicial de uma ideia: entrevista sobre o problema, os requisitos e a viabilidade, e gera um rascunho estruturado | [workflow](../workflows/product/prod.spec.discovery.md) |
| [`/prod.spec.prd`](./produto/prod.spec.prd.md) | Cria ou altera um PRD (Documento de Requisitos de Produto) | [workflow](../workflows/product/prod.spec.prd.md) |
| [`/prod.spec.frd`](./produto/prod.spec.frd.md) | Cria um FRD (Documento de Requisitos Funcionais) de uma feature | [workflow](../workflows/product/prod.spec.frd.md) |
| [`/prod.spec.ard`](./produto/prod.spec.ard.md) | Abre o ARD a partir de um PRD ou FRD, levantando os requisitos arquiteturais com o PM | [workflow](../workflows/product/prod.spec.ard.md) |
| [`/prod.spec.epic`](./produto/prod.spec.epic.md) | Cria um épico que agrupa histórias e tarefas | [workflow](../workflows/product/prod.spec.epic.md) |
| [`/prod.spec.issue`](./produto/prod.spec.issue.md) | Cria issues: histórias de usuário, tarefas técnicas e bugs | [workflow](../workflows/product/prod.spec.issue.md) |
| [`/prod.spec.breakdown`](./produto/prod.spec.breakdown.md) | Quebra uma spec grande em fatias (versões, épicos e histórias) | [workflow](../workflows/product/prod.spec.breakdown.md) |
| [`/prod.spec.clarify`](./produto/prod.spec.clarify.md) | Faz até 5 perguntas para esclarecer ambiguidades e grava as respostas na spec | [workflow](../workflows/product/prod.spec.clarify.md) |

## Engenharia (`eng.*`)

Fonte: `workflows/engineering/`. Guias didáticos: [engenharia/README.md](./engenharia/README.md).

### Ciclo de desenvolvimento

| Comando          | O que faz                                        | Workflow |
| ---------------- | ------------------------------------------------ | --- |
| [`/eng.start`](./engenharia/eng.start.md) | Inicia o planejamento e cria o `architecture.md` | [workflow](../workflows/engineering/eng.start.md) |
| [`/eng.plan`](./engenharia/eng.plan.md) | Planejamento de execução faseada da feature | [workflow](../workflows/engineering/eng.plan.md) |
| [`/eng.work`](./engenharia/eng.work.md) | Implementação do código, com commit por fase e sem push nem PR | [workflow](../workflows/engineering/eng.work.md) |
| [`/eng.pre-pr`](./engenharia/eng.pre-pr.md) | Validação antes de abrir o PR/MR | [workflow](../workflows/engineering/eng.pre-pr.md) |
| [`/eng.pr`](./engenharia/eng.pr.md) | Faz o push e abre o merge request, depois da pergunta (regra de ouro) | [workflow](../workflows/engineering/eng.pr.md) |
| [`/eng.spec-consolidate`](./engenharia/eng.spec-consolidate.md) | Registra no Central docs o que a entrega implementou (funcionalidade + entrega) | [workflow](../workflows/engineering/eng.spec-consolidate.md) |
| [`/eng.daily-report`](./engenharia/eng.daily-report.md) | Junta os `daily.md` das sessões em um relatório por dia, com alertas das sessões sem registro | [workflow](../workflows/engineering/eng.daily-report.md) |
| [`/eng.debug`](./engenharia/eng.debug.md) | Investiga um bug ou varre um escopo atrás de problemas, só lendo | [workflow](../workflows/engineering/eng.debug.md) |

### Arquitetura e specs técnicas

| Comando                     | O que faz                                              | Workflow |
| --------------------------- | ------------------------------------------------------ | --- |
| [`/eng.light-arch`](./engenharia/eng.light-arch.md) | Design arquitetural leve | [workflow](../workflows/engineering/eng.light-arch.md) |
| [`/eng.create-ard`](./engenharia/eng.create-ard.md) | Cria ou itera um ARD, a partir de PRD ou do código existente | [workflow](../workflows/engineering/eng.create-ard.md) |
| [`/eng.create-rfc`](./engenharia/eng.create-rfc.md) | Cria ou itera um RFC (RFC-Playbook) | [workflow](../workflows/engineering/eng.create-rfc.md) |
| [`/eng.build-tech-spec`](./engenharia/eng.build-tech-spec.md) | Cria a Tech Spec de um card (Delivery Spec) ou uma especificação técnica de referência (Reference Spec) | [workflow](../workflows/engineering/eng.build-tech-spec.md) |

### Frontend

| Comando                    | O que faz                                                                        | Workflow |
| -------------------------- | -------------------------------------------------------------------------------- | --- |
| [`/eng.frontend-component`](./engenharia/eng.frontend-component.md) | Cria ou refatora um componente frontend (neutro de stack: acessibilidade, tokens e testes) | [workflow](../workflows/engineering/frontend/eng.frontend-component.md) |
| [`/eng.frontend-review`](./engenharia/eng.frontend-review.md) | Revisão de PR frontend (tipagem, a11y, tokens, itens da stack) | [workflow](../workflows/engineering/frontend/eng.frontend-review.md) |
| [`/eng.frontend-perf-audit`](./engenharia/eng.frontend-perf-audit.md) | Auditoria de performance frontend (Core Web Vitals, bundle) | [workflow](../workflows/engineering/frontend/eng.frontend-perf-audit.md) |

### Fluxos especializados

| Comando               | O que faz                                                  | Workflow |
| --------------------- | ---------------------------------------------------------- | --- |
| [`/eng.rpa.robot`](./engenharia/eng.rpa.robot.md) | Ciclo de vida de um robô RPA | [workflow](../workflows/engineering/eng.rpa.robot.md) |

## Outros comandos

`/jarvis-init`, `/warm-up` e `/taxonomy` não estão nesta lista. Para o quadro completo do que o CLI instala, rode `jarvis list`.

### Provas do plano: `jarvis eng-global-proofs`

Comando do terminal, usado pelo [`/eng.work`](./engenharia/eng.work.md). Ele lê o `plan.md` de uma tarefa, roda os comandos das provas e do `Build`, um de cada vez, e grava o resultado no `proofs.md` da sessão.

```bash
jarvis eng-global-proofs TASK-123                  # o plano inteiro
jarvis eng-global-proofs TASK-123 --fase 2         # só as tarefas da fase 2
jarvis eng-global-proofs TASK-123 --tarefa 2.1     # só a tarefa 2.1
jarvis eng-global-proofs TASK-123 --dry-run        # lista os comandos, sem rodar nem gravar
jarvis eng-global-proofs TASK-123 --timeout 600    # encerra o comando que passar de 600 segundos
```

| Saída | Significado | O que fazer |
|---|---|---|
| 0 | As provas automáticas e o `Build` passaram | Seguir; as provas `manual:` continuam para você conferir |
| 1 | Uma prova ou um comando do `Build` falhou, ou o teste não apareceu na saída ("nenhum teste rodou"). O nome precisa aparecer inteiro numa linha de resultado: dentro do nome de outro teste, ou sozinho na linha, como o título de um grupo, não conta. Escreva o nome completo que a ferramenta imprime, como `somaValores()` ou `Loja.Testes.CarrinhoTests.SomaValores`. Se a linha de resultado da sua ferramenta não é reconhecida, ou ela imprime o teste sem marca de resultado, use a prova só com o comando. Depois de `>` ou `›`, o nome no fim da linha só conta se a linha começa por uma marca de resultado ou traz o arquivo de teste: `[info] > nome`, de um log, não conta | Ver o fim da saída no `proofs.md` e corrigir |
| 2 | Nada rodou: plano sem aprovação gravada, linha fora do formato, fase ou tarefa com número repetido, fase que não existe, todas as provas riscadas ou opção errada. Também sai com 2 o erro inesperado, como o `proofs.md` que não pôde ser gravado: nesse caso as provas podem ter rodado | Corrigir o que a mensagem aponta |

- **Tarefa pequena:** sem `plan.md` e com `tamanho: pequeno` no `context.md`, ele lê os passos do `architecture.md`. O passo 2 é a tarefa `1.2`. Nos outros tamanhos, a falta do `plan.md` sai com 2.
- **O plano é a autorização.** Os comandos rodam no seu terminal como estão no `plan.md`. Em plano que você não escreveu, veja antes o que ele roda com `--dry-run`.
- O `proofs.md` guarda só a última execução: o escopo, o commit, se havia mudança sem commit, o resultado de cada prova e as 40 últimas linhas de cada comando. Linha que parece ter senha ou token (valor com 16 caracteres ou mais) é removida; valor mais curto não é reconhecido.
- O `Build` roda nos repositórios que têm prova automática. Se a fase só tem prova `manual:`, o comando não roda nada.

### Forma dos documentos: `jarvis eng-global-validate`

Comando do terminal, usado pelo [`/eng.start`](./engenharia/eng.start.md) e pelo [`/eng.plan`](./engenharia/eng.plan.md) antes de mostrar o documento a você. Ele só lê: não grava nada e não roda as provas.

```bash
jarvis eng-global-validate architecture TASK-123    # confere o architecture.md da sessão
jarvis eng-global-validate plan TASK-123            # confere o plan.md contra o architecture.md
```

```
❌ architecture.md: 2 problemas e 1 aviso
  linha 61: CA-04 fora dos quatro formatos → use "QUANDO … ENTÃO … DEVE …", "SE … ENTÃO … DEVE …", "ENQUANTO … DEVE …" ou "O sistema DEVE …"
  linha 131: a cobertura não fecha: 8 requisitos, mas 6 + 1 + 0 = 7 → releia o card e dê um destino a cada requisito
  ⚠️  linha 90: texto entre chaves fora de código: {n} → preencha, ou ponha entre crases se for proposital
```

| Saída | Significado | O que fazer |
|---|---|---|
| 0 | A forma está certa; pode haver avisos | Seguir. O aviso não reprova: veja se é texto do template que sobrou |
| 1 | Há problemas | Corrigir cada linha apontada. Se o texto está certo, deixe como está |
| 2 | Nada foi conferido: arquivo que não existe, chave inválida, opção errada ou erro inesperado | Corrigir o que a mensagem aponta |

- **O que ele confere no `architecture.md`:** seções do template, texto que sobrou dele, critérios `CA-NN`, a tabela dos nove assuntos e a conta da cobertura do card.
- **O que ele confere no `plan.md`:** critérios e prova de cada tarefa, `Run` citado que não está no cabeçalho, critério sem tarefa, fase sem a tarefa de testes (`X.T`) e dependência entre fases.
- **O tamanho da tarefa** (`tamanho` do `context.md`) decide o que é obrigatório: o template marca com `<!-- tamanho: … -->` a partir de que tamanho cada seção é exigida. Na tarefa pequena, os passos são conferidos como as tarefas do plano, de 1 a 5, e `jarvis eng-global-validate plan` lê o `architecture.md` se não há `plan.md`. Sem `tamanho`, tudo é exigido. Template do overlay sem as marcas gera um aviso com as seções que faltam.
- **O que ele não confere:** se o conteúdo faz sentido. Um critério vago no formato certo passa, e a sua revisão continua necessária.
- As seções obrigatórias vêm do template em uso: o do overlay da empresa ou, sem ele, o instalado na pasta da IDE. Depois de atualizar o CLI, rode `jarvis init --upgrade` para os dois ficarem na mesma versão.
- Num documento antigo, sem nenhum `CA-NN`, a falta dos campos novos sai como aviso.

### Mensagem de commit: `jarvis eng-global-commit-check`

Comando do terminal, usado pelo [`/eng.work`](./engenharia/eng.work.md) antes de cada commit e, se você quiser, pelo hook `commit-msg` do git. Ele confere a mensagem pela convenção do projeto e diz o que corrigir. Não faz o commit nem muda a mensagem.

```bash
jarvis eng-global-commit-check --message "feat(auth): criar login"                   # confere um texto
jarvis eng-global-commit-check --message "feat(auth): criar login" --key TASK-123    # e exige "Refs: TASK-123"
jarvis eng-global-commit-check .git/COMMIT_EDITMSG                                   # confere um arquivo
```

```
❌ mensagem de commit: 2 problemas
  linha 1: tipo desconhecido: "feature" → tipos aceitos: feat, fix, docs, style, refactor, perf, test, build, ci, chore, revert
  linha 1: falta a linha Refs: → acrescente "Refs: TASK-123"
```

| Saída | Significado | O que fazer |
|---|---|---|
| 0 | A mensagem está no padrão, ou o formato não foi conferido, com um aviso | Seguir |
| 1 | A mensagem tem problema | Corrigir cada linha apontada |
| 2 | Nada foi conferido: falta a mensagem, arquivo que não existe ou opção errada | Corrigir o que a mensagem aponta |

- **De onde sai a convenção:** do primeiro arquivo, entre `CONTRIBUTING.md`, `AGENTS.md` e `CLAUDE.md` do repositório, que fala de commit. Ele reconhece o formato `<type>(<scope>): <description>` ou `{tipo}({escopo}): {descrição}`, o nome "Conventional Commits" e os tipos em tabela ou lista. Se não entende a regra, não confere o assunto e avisa o nome do arquivo.
- **Sem regra no projeto**, vale `tipo(escopo): descrição`, com os tipos do exemplo acima e a linha `Refs:`.
- **Chave da tarefa:** no começo do assunto é opcional (`TASK-123 feat: …`). A linha `Refs:` é exigida com `--key`; sem ele, só se a convenção a cita e o nome da branch tem a chave.
- **Marcas de ferramenta de IA** (`Co-Authored-By` da ferramenta, "Generated with …" e o link dela) só reprovam com `ARTIFACT_STYLE=human-generated` no `ENV.md`.
- **O que ele não confere:** se a descrição é boa, nem as mensagens de merge, revert, `fixup!`, `squash!` e `amend!`.

**Hook do git.** Com ele, o git recusa a mensagem fora do padrão em qualquer commit, também nos feitos à mão. O `/jarvis-init` oferece a instalação; pelo terminal, dentro do repositório:

```bash
jarvis eng-global-commit-check --install-hook --ide claude
```

- **Só na sua máquina:** o arquivo é o `.git/hooks/commit-msg`, que não vai para o repositório. Num worktree, vale para todos os worktrees.
- **Nunca sobrescreve:** se já existe um `commit-msg`, ou se os hooks ficam em outra pasta (`core.hooksPath`, como no Husky), nada é gravado, e o comando mostra a linha para você acrescentar.
- **Na dúvida, não trava:** sem o `jarvis`, com uma versão sem o comando ou com a saída 2, o hook avisa e o commit passa.
- **Pular uma vez:** `git commit --no-verify`.
- **Remover:** apague o arquivo `.git/hooks/commit-msg`.

### Lições entre tarefas: `jarvis eng-global-lessons`

Comando do terminal que guarda o que uma tarefa ensinou, para as próximas não repetirem o erro. Quem o usa no dia a dia são os comandos do Jarvis: o [`/eng.work`](./engenharia/eng.work.md#lições-para-as-próximas-tarefas) e o [`/eng.pre-pr`](./engenharia/eng.pre-pr.md) propõem lições e só gravam com o seu aval; o [`/eng.start`](./engenharia/eng.start.md#lições-de-outras-tarefas) e o [`/eng.plan`](./engenharia/eng.plan.md) leem as confirmadas.

```bash
# registra uma lição, com o achado de onde ela veio
jarvis eng-global-lessons add "Ao testar uma regra, conferir também a frase que proíbe o contrário" \
  --sinal teste_fraco --area geral --tarefa TASK-123 --lugar "verification.md#A1"

jarvis eng-global-lessons list                                  # todas, com o status e as origens
jarvis eng-global-lessons list --confirmadas --area backend     # só as confirmadas de backend e as gerais

# registra que a lição atrapalhou uma tarefa
jarvis eng-global-lessons penalize L-001 --tarefa TASK-140 --motivo "não se aplicava a esta tela"

jarvis eng-global-lessons prune --dry-run                       # mostra as candidatas com mais de 45 dias
jarvis eng-global-lessons prune                                 # e as remove
```

O status sai da contagem de tarefas diferentes:

| Status | Quando | Influencia o planejamento? |
|---|---|---|
| `candidata` | Uma tarefa a registrou | Não |
| `confirmada` | Duas tarefas ou mais a registraram | Sim |
| `suspensa` | Atrapalhou duas tarefas; não volta, mesmo que outra tarefa a registre | Não |

Toda lição vem de um achado, e o `--sinal` diz qual:

| Sinal | De onde vem |
|---|---|
| `teste_fraco` | A verificação independente achou um teste que passaria com o código errado |
| `criterio_sem_teste` | Ela achou um critério ou comportamento sem teste |
| `criterio_impreciso` | Ela achou um critério que aceitava mais de uma leitura |
| `desvio_arq` | O código divergiu do `architecture.md`, com o motivo no marcador `DESVIO-ARQ` |
| `prova_vermelha` | Uma prova falhou na execução do plano inteiro, no fim do `/eng.work` |
| `lacuna_pre_pr` | O `/eng.pre-pr` achou uma lacuna 🔴 ou 🟡, já corrigida |

| Saída | Significado | O que fazer |
|---|---|---|
| 0 | Feito, ou não havia nada a gravar: a mensagem diz qual | Seguir |
| 1 | Há lição parecida, e nada foi gravado | Repetir com `--mesma L-NNN`, se é a mesma, ou com `--nova`, se é outra |
| 2 | Recusado, e nada foi gravado: falta uma opção, o lugar não existe, possível segredo ou arquivo ilegível. Também sai com 2 o erro inesperado | Corrigir o que a mensagem aponta |

- **`--area`:** `backend`, `frontend`, `qa`, `data`, `automation`, `platform` ou `geral`, que vale para toda tarefa. Mais de uma, separe por vírgula.
- **`--lugar`:** um arquivo da sessão da tarefa (`verification.md#A1`) ou do workspace (`repo/caminho.js:12`). O comando confere se o arquivo existe, e não o item nem a linha.
- **Lição e motivo:** uma linha, com até 200 caracteres, sem dado do caso (nome, cliente, valor).
- **Parecida** é a que tem ao menos metade das palavras da mais curta em comum. O comando compara palavras, e não sentido: a mesma ideia escrita de outro jeito passa sem aviso. Leia o `list` antes de gravar.
- **Limpeza:** o `prune` só remove candidata sem registro há mais de 45 dias, e só quando você o roda. O `list` avisa quantas já passaram do prazo.

> ⚠️ **As lições ficam só na sua máquina**, em `$SESSIONS_DIR/lessons.json` (por padrão, dentro de `.jarvis/`), fora do git e do Central docs. Apagar a pasta `.jarvis/` ou trocar de computador perde todas.

### Modelo e tamanho de cada agente: `jarvis tokens --por-agente`

Mostra que modelo cada agente usa e quanto ele pode ler, do maior para o menor. Serve para decidir o modelo de um agente novo e para achar o que vale encolher.

```bash
jarvis tokens --por-agente           # tabela
jarvis tokens --por-agente --json    # os mesmos dados, com a lista de arquivos somados
```

```
Agente                        Modelo     KB agente  KB skills  Tokens (≈)
eng.bug-hunter                sonnet           5.0       50.8       13948
eng.qa.test-verifier          opus             6.0        0.0        1504
eng.advisor.agent             da sessão        3.9        0.0         980
```

- **Modelo:** o `model:` do arquivo do agente. `da sessão` quer dizer que ele não declara um, e quem o abre decide.
- **KB skills:** todo arquivo de skill citado em "## Skills Disponíveis" do agente. É um teto, porque o agente só lê os que precisa. Arquivo citado que não existe aparece como `ausente` e soma 0.
- **Tokens:** os bytes divididos por 4. É uma estimativa, boa para comparar um agente com outro.
- **O que fica de fora:** o overlay da empresa, as especializações do projeto e o código que o agente lê. A medida é do Jarvis instalado com o CLI, e por isso não depende do `ENV.md`.

O critério para escolher o modelo está em [`eng.models-rules.md`](../rules-on-demand/engineering/eng.models-rules.md).

**Overlay de empresa:** `/jarvis-fork {artefato}` ajusta um comando do core a uma empresa sem editar o core (fork para `$IDE/overlays/{COMPANY_PROFILE}/`), com `--list`, `--update` e `--delete`. Guia: [overlay-de-empresa.md](./overlay-de-empresa.md).
