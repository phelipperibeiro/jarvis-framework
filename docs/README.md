# Documentação do Jarvis

Índice da pasta `docs/`. O [README](../README.md) na raiz é a **leitura rápida** (install/sync). Aqui está o material **detalhado**.

| Documento | Conteúdo |
|-----------|----------|
| [visao-geral.md](./visao-geral.md) | Proposta, CDD, conceitos, como as peças se montam, fluxos |
| [estrutura/](./estrutura/README.md) | Cada arquivo/pasta da raiz explicado em subpáginas |
| [engenharia/](./engenharia/README.md) | Universo de engenharia: um guia por comando `/eng.*` |
| [especializacoes-de-stack.md](./especializacoes-de-stack.md) | **Adaptar o Jarvis à sua stack**: skill base, especializações, listas no `ENV.md`, criador e passo do `/jarvis-init` |
| [overlay-de-empresa.md](./overlay-de-empresa.md) | **Adaptar o Jarvis à sua empresa**: `COMPANY_PROFILE`, overlay `$IDE/overlays/{perfil}/`, os dois resolvers, `/jarvis-fork`, `jarvis fork` e onde fica o skill novo da empresa (`$IDE/skills/`, com o prefixo do perfil) |
| [testes-no-navegador.md](./testes-no-navegador.md) | **Testar a interface no navegador**: Playwright MCP gravado pelo `jarvis init`, oferta do fim do `/eng.work`, roteiro `teste-manual.md`, resultado no `/eng.pre-pr` |
| [comandos.md](./comandos.md) | Consulta rápida: todos os comandos `eng.*` e `prod.*` numa página |
| [produto/](./produto/README.md) | Universo de produto (PM/PO) + um guia por comando `/prod.spec*` |
| [produto/prod.spec.guide.md](./produto/prod.spec.guide.md) | **Qual spec usar?** — árvore de decisão |

## Estrutura do repositório (mapa)

```
jarvis/
├── README.md              → leitura rápida
├── AGENTS.md              → instruções para agentes de IA neste repo
├── LICENSE                → MIT
├── package.json           → pacote jarvis-ai-framework + bin jarvis
├── taxonomy.md            → squads válidos e domínio de e-mail
├── agents/                → personas de IA
├── skills/                → playbooks executáveis
├── workflows/             → comandos slash / fluxos
├── rules/                 → guardrails (iguais para todos)
├── templates/             → ENV + modelos de documento
├── bin/                   → CLI (jarvis init, list, …)
├── docs/                  → esta documentação
└── node_modules/          → dependências locais de desenvolvimento (não é o produto)
```

Detalhe de cada item: [estrutura/README.md](./estrutura/README.md).

**Versão:** ver `package.json` · Repo: [phelipperibeiro/jarvis-framework](https://github.com/phelipperibeiro/jarvis-framework)
