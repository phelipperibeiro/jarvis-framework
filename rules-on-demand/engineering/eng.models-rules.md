# Modelo por papel do agente

## Objetivo

Dizer que modelo cada agente usa e por quê, para gastar menos sem perder qualidade onde um erro passaria direto.

## Escopo

Vale para os agentes de `agents/` e para todo subagente que um comando abre. É lida por quem cria ou muda um agente e pelos comandos que abrem agente (`eng.work`, `eng.pre-pr`). O modelo da conversa principal é da pessoa: nenhum comando o troca.

## Regras

### Obrigatório

1. **Escolha pelo que acontece com o resultado:**

   | `model:` | Quando | Exemplos |
   |----------|--------|----------|
   | `haiku` | Trabalho mecânico, com resultado que se confere na hora: listar, copiar, converter formato | Nenhum agente hoje |
   | `sonnet` | Produz ou aponta algo que outra etapa ou a pessoa ainda confere | Escrever testes, apontar lacunas no `/eng.pre-pr` |
   | `opus` | Dá a última palavra, decide o rumo ou escreve o que ninguém vai refazer | Julgar se o teste prova o critério, revisar código, consolidar a entrega |

2. **Na dúvida entre dois níveis, o mais forte.**
3. **Quem revisa código ou julga teste nunca usa `haiku`.**
4. **Declare a família** (`opus`, `sonnet` ou `haiku`), nunca a versão: a versão sai de linha, a família não.
5. **Agente sem modelo fixo diz o motivo.** O texto dele traz, na mesma linha, a frase "não declara `model:`" e o motivo, com "porque" ou "por isso". Exemplo: o Advisor recebe o modelo de quem o chama.

### Ao abrir um agente

| Como ele é aberto | Modelo |
|-------------------|--------|
| Pelo nome, e a IDE lê o `model:` do arquivo | O do arquivo, sem fazer nada |
| Subagente genérico que segue o arquivo do agente, inclusive o do overlay da empresa | Passe o `model:` do arquivo que ele vai seguir |
| Subagente sem arquivo de agente, como o lote do `eng.work` | O da sessão |

**A IDE não deixa escolher, ou não aceita o valor:** abra no modelo da sessão, sem erro e sem perguntar.

### Proibido

- `model:` em workflow: trocaria o modelo da conversa.
- Pular, barrar ou mudar uma etapa por causa do modelo.

## Referências

- `jarvis tokens --por-agente`: modelo e tamanho de cada agente
- `test/modelo-dos-agentes.test.js` (repositório do Jarvis): barra agente sem modelo nem motivo e guarda o modelo de cada um; ao mudar um modelo, mude os dois
