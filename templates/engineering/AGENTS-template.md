 AGENTS.md

> Este arquivo segue a convenção [AGENTS.md](https://agents.md/) - um formato aberto para guiar agentes de IA em projetos de código.

 Project Overview

{WORKSPACE} é o workspace mantido pelo squad {SQUAD}.

{PROJECT_DESCRIPTION}

> Mapa de tecnologias do projeto: [CDD-MIND-MAP.md](CDD-MIND-MAP.md) (tecnologias e papel de cada repositório, ou da raiz no modo projeto; lido pelo /warm-up).

<!-- jarvis:repos:start -->
Repositórios do workspace (gerado pelo `/jarvis-init repos`; o mapa [CDD-MIND-MAP.md](CDD-MIND-MAP.md) é a fonte):

{REPOS_BLOCK}
<!-- jarvis:repos:end -->

 Tech Stack

{TECH_STACK}

 Setup Commands

```bash
{SETUP_COMMANDS}
```

 Code Style

{CODE_STYLE}

 Testing Instructions

{TESTING_INSTRUCTIONS}

 PR Instructions

- Formato do título: `{TASK_MANAGER_KEY}-{titulo-em-kebab-case}`
- Mensagem de commit: `{tipo}({escopo}): {descrição}`
- Sempre execute lint e testes antes de commitar
- Referencie o TASK_MANAGER_KEY no commit: `Refs: {TASK_MANAGER_KEY}`

 Security Considerations

- Nunca commite credenciais, tokens ou senhas
- Use variáveis de ambiente para dados sensíveis
- Siga as práticas de segurança definidas em `{IDE_FOLDER}/rules/engineering/`
- Reporte vulnerabilidades ao time de segurança (a pessoa do projeto, pela via combinada; o Jarvis não envia nada sem perguntar)

 Available Workflows

O projeto utiliza o framework JARVIS com os seguintes comandos principais:

| Comando | Descrição |
|---------|-----------|
| `/jarvis-init` | Inicializar ambiente e criar ENV.md |
| `/eng.start` | Iniciar nova tarefa (cria architecture.md) |
| `/eng.plan` | Criar plano de execução faseado |
| `/eng.work` | Implementar código seguindo o plano |
| `/eng.pr` | Push e Merge Request, depois da pergunta (regra de ouro) |
| `/eng.debug` | Investigar e resolver bugs |

 For AI Agents

Se você é um agente de IA trabalhando neste projeto:

. Leia primeiro: `{IDE_FOLDER}/README.md` para entender o framework JARVIS
. Regras: Siga as regras em `{IDE_FOLDER}/rules/`
. Sessões: Use `.jarvis/sessions` (o padrão de `SESSIONS_DIR` no `ENV.md`) para contexto de tarefas em andamento
. Templates: Use os templates em `{IDE_FOLDER}/templates/` para documentos
. Idioma: Toda documentação deve ser em português do Brasil (pt-BR)

<!-- jarvis:codex:start -->
No Codex:

- No início de cada tarefa, leia todos os `.md` de `.codex/rules/` (o Codex não os carrega sozinho).
- Os comandos do Jarvis são skills: `/eng.plan` no texto dos workflows é a skill `$eng-plan` (hífen no lugar do ponto).
<!-- jarvis:codex:end -->

 Additional Resources

- README.md - Visão geral do projeto para humanos
- {IDE_FOLDER}/JARVIS.md - Guia completo do framework
- {IDE_FOLDER}/MCPs.md - Integrações MCP disponíveis
