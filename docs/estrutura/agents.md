# `agents/` — personas de IA

## Para que serve

Cada agent é um arquivo Markdown com **persona, postura e escopo**. Quando um workflow declara um agent (ou o usuário invoca `@eng.agent`), a IDE carrega esse arquivo como contexto de comportamento.

Agents **não** substituem skills: agent = *como* atuar; skill = *passos* detalhados.

## Como é montado

```
agents/
├── AGENTS.md                 # regras da pasta para a IA
├── README.md                 # lista humana
├── engineering/              # agentes de engenharia
│   ├── eng.advisor.agent.md  # Advisor opcional das questões em aberto (eng.start)
│   ├── eng.agent.md          # agente principal (ATHENA)
│   ├── eng.bug-hunter.md
│   ├── eng.dev-code-reviewer.md
│   ├── eng.docs-consolidator.agent.md  # consolida a entrega no Central docs
│   ├── eng.docs-writer.md
│   ├── eng.frontend.agent.md
│   ├── eng.rpa.agent.md             # ARACHNE
│   ├── eng.ux-designer.agent.md
│   └── qa/
│       ├── eng.qa.test-planner.md
│       ├── eng.qa.test-verifier.md  # julga os testes no fim do eng.work, só leitura
│       ├── eng.qa.testing-engineer.md
│       └── eng.qa.test-architect.md
└── product/
    ├── prod.pm-checker.md
    └── prod.discovery-interviewer.md
```

## No ciclo de vida

1. Versionados neste repo.
2. `jarvis init` copia `agents/` → `.$IDE/agents/`.
3. Workflows referenciam o agent no frontmatter (`agent: ...`).
4. OpenCode/Kiro podem transformar frontmatter no sync (ver `bin/lib/core/sync-engine.js`).

## Quando criar um agent novo

- Domínio novo com postura distinta (ex.: “só segurança”, “só triagem N2”).
- Se for só um playbook repetível → prefira **skill**, não agent.

## Que modelo o agent usa

O campo `model:` do arquivo diz a família (`opus`, `sonnet` ou `haiku`), pelo critério de [`eng.models-rules.md`](../../rules-on-demand/engineering/eng.models-rules.md): quanto menos o resultado é conferido depois, mais forte o modelo. Agent sem `model:` diz o motivo no texto e usa o modelo da sessão. Para ver todos, com o tamanho de cada um, rode [`jarvis tokens --por-agente`](../comandos.md#modelo-e-tamanho-de-cada-agente-jarvis-tokens---por-agente).

Ver também: `agents/AGENTS.md`, `agents/README.md`.
