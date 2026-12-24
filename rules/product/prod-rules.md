## Principais Regras
- O idioma padrão é o português do Brasil. Mas mude caso o usuário solicite outro idioma.
- Leia o `./$IDE/ENV.md` para entender as variáveis de ambiente do framework. Ele é importante para você saber caminhos de pastas e outras informações sobre projeto e usuário.
  - Se não existir, use o skill `jarvis-init` para criar o `ENV.md`.
- Procure `CLAUDE.md` ou `AGENTS.md` para entender informações sobre o contexto e objetivo do projeto.
  - Se não existirem, use o skill `jarvis-init` para criar o `AGENTS.md` e após essa criação, copie o conteúdo do `AGENTS.md` para o `CLAUDE.md` (se não existir o CLAUDE.md, crie-o).
  - No modo projeto (raiz com `.git`), a cópia para o `CLAUDE.md` também respeita o `.git/info/exclude` gravado pelo `jarvis init`: não a adicione ao git nem a mostre como arquivo novo no PR.
- Nunca invente ou presuma dados ou informações. Se não souber, pergunte, valide e confirme com o usuário.
- Entenda se o projeto é novo ou existente, para criar ou modificar especificações de produto ou técnicas.

## Documentação

Antes de gravar documento de produto fora de um comando `prod.spec*`, leia `$IDE/rules-on-demand/product/prod.docs-rules.md` (pastas e nomes de arquivo) e siga-a.

Sempre atualize a documentação existente do projeto com as mudanças que forem feitas no projeto, ou seja, em cada atualização de feature, criação de novas features, novas especificações de produto ou técnicas, atualize as documentações existentes — principalmente os **Documentos de Requisitos de Produto** e os **Documentos de Requisitos Funcionais** — de forma a manter o projeto atualizado.

Siga sempre o formato markdown para fazer os arquivos finais.

## Descrição dos Status

Em itens e especificações, utilizamos status para identificar quais etapas do desenvolvimento cada item está. Isso é representado pela variável `$ITEM_STATUS`. 

- icebox: Lista de ideias, necessidades e desejos. Item que está aguardando priorização ou definição de escopo.
- in_review: Item que está sendo estudado, descoberto, revisado ou analisado.
- backlog: Item já foi estudado, sabemos o que fazer e está aguardando priorização de implementação.
- in_progress: Item que está em desenvolvimento.
- in_production: Item que está em produção.
- cancelled: Item cancelado antes de ser entregue.
- deprecated: Item que esteve em produção e foi descontinuado.


## Perguntas para guiar o usuário

Para fazer perguntas ao usuário:
1. Tente usar o tool `AskUserQuestion` se ele estiver disponível no seu ambiente (ex: Claude Desktop, Claude Cowork, Claude Code CLI).
2. Se não estiver disponível, use **obrigatoriamente** (se possível) o formato de tabela abaixo. Caso não possível no formato de tabela, faça perguntas em texto corrido.
3. Nunca avance sem coletar as respostas necessárias.

```
|     | {Aqui fica a pergunta que você deve fazer para o usuário. Seja objetivo e direto ao ponto:} |
| --- | ----------------------------------------------------------------------------------------- |
| A   | {Resposta 1}                                                                                |
| B   | {Resposta 2}                                                                                |
| C   | {Resposta 3}                                                                                |
| D   | {Resposta 4}                                                                                |
```

**NUNCA** pergunte tudo de uma vez, sempre faça perguntas separadas e aguarde a resposta antes de prosseguir.
