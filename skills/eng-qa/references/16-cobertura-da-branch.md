# 16. Análise de Cobertura da Branch

**Nível:** IMPORTANTE · **Agnóstico de tecnologia:** ✅

**Objetivo:** Garantir que todo código novo ou modificado na branch tenha cobertura de testes adequada antes do merge, com um plano priorizado para os testes que faltam.

**Quando usar:** antes de um merge/PR, ao avaliar a cobertura numa revisão de código, ou quando for preciso um plano para implementar os testes que faltam. **Não usar** para escrever o teste em si (é a implementação, com a ferramenta do projeto) nem quando não há diff contra uma base (avalie a cobertura do projeto como um todo, com os temas 2 e 14).

**Saída:** `$ENG_DOCS/qa/{task-id}-test_coverage_branch_report.md`

---

## Pré-requisito

A branch precisa de uma base de comparação (`origin/main` ou equivalente) para o `git diff` funcionar:

```bash
git diff origin/main...HEAD --name-only
```

## Padrões críticos

### Padrão 1: sempre analisar o diff primeiro

Antes de qualquer análise, obtenha as mudanças da branch:

```bash
git diff origin/main...HEAD --name-only
git diff origin/main...HEAD
git log origin/main..HEAD --oneline
```

Foque especialmente em:
- Novas funções/métodos/classes
- Lógica modificada em código existente
- Novos endpoints ou interfaces de API
- Mudanças de configuração
- Breaking changes

### Padrão 2: priorizar código crítico

Sempre priorize testes para:
- APIs públicas e endpoints
- Lógica de negócio e regras de validação
- Código de autenticação/autorização
- Manipulação de dados sensíveis

## Fluxo

### 1. Mapear código para testes

Para cada arquivo alterado, identifique o arquivo de teste correspondente:

| Padrão | Exemplo |
|--------|---------|
| `[filename].test.[ext]` | `user.test.ts` |
| `[filename].spec.[ext]` | `user.spec.ts` |
| `tests/[filename]_test.[ext]` | `tests/user_test.py` |
| `__tests__/[filename].[ext]` | `__tests__/user.ts` |
| `test_[filename].[ext]` | `test_user.py` |

### 2. Analisar a cobertura existente

Para arquivos com testes existentes, verificar:
- Testes para novas funções/métodos
- Testes para comportamento modificado
- Casos de borda da nova lógica
- Tratamento de erros para novos caminhos

### 3. Identificar lacunas

Determinar quais testes estão faltando:
- Funcionalidades novas sem testes
- Comportamentos modificados não refletidos
- Casos de borda ausentes
- Cenários de erro não cobertos
- Pontos de integração não testados

### 4. Priorizar por criticidade

| Prioridade | Critério |
|------------|----------|
| Alta | APIs públicas, lógica de negócio crítica, código de segurança |
| Média | Utilitários compartilhados, tratamento de erros |
| Baixa | Código de apresentação, configurações simples |

### 5. Gerar o relatório

Gerar o arquivo `$ENG_DOCS/qa/{task-id}-test_coverage_branch_report.md`:

````markdown
# Análise de Cobertura de Testes da Branch

## Informações da Branch
- **Branch:** [nome]
- **Base:** main
- **Arquivos alterados:** [número]
- **Arquivos com gaps de cobertura:** [número]

## Resumo Executivo
[Visão geral da cobertura e principais preocupações]

---

## Análise por Arquivo

### 1. `[caminho/do/arquivo.ts]`

**Mudanças Realizadas:**
- [Resumo das mudanças]

**Cobertura Atual:**
- Arquivo de teste: `[caminho]` ou ❌ Não encontrado
- Status: [✅ Totalmente coberto | ⚠️ Parcialmente coberto | ❌ Não coberto]

**Testes Ausentes:**
- [ ] [Cenário específico]
- [ ] [Outro cenário]

**Prioridade:** [Alta | Média | Baixa]

---

## Plano de Implementação

### Alta Prioridade

#### `[arquivo/funcionalidade]`
- **Arquivo de teste:** `[criar/atualizar em caminho]`
- **Cenários:**
  1. [Caso de teste com descrição]
  2. [Outro caso]
- **Estrutura sugerida:**
```[linguagem]
describe('[Funcionalidade]', () => {
  it('should [comportamento esperado]', () => {
    // arrange
    // act
    // assert
  });
});
```

### Média Prioridade
[Mesma estrutura]

### Baixa Prioridade
[Mesma estrutura]

---

## Estatísticas

| Métrica | Valor |
|---------|-------|
| Arquivos analisados | X |
| Com cobertura adequada | X |
| Precisam de testes | X |
| Cenários identificados | X |

## Recomendações

1. [Recomendação principal]
2. [Outra recomendação]
````

## Princípios

- Reportar só o que a branch mudou: código existente não alterado não é lacuna da branch.
- Toda recomendação de teste tem prioridade e cenário concreto.
- O relatório é o plano, não a implementação do teste.
- Caminhos críticos e casos de borda valem mais que quantidade de testes.
- Respeitar os padrões de teste e os helpers que o projeto já usa.
- Gerar o relatório mesmo quando a cobertura já está adequada, dizendo isso explicitamente.

## Checklist de conclusão

- [ ] Diff da branch analisado (`git diff origin/main...HEAD`)
- [ ] Cada arquivo alterado mapeado para o seu teste (ou marcado como ausente)
- [ ] Lacunas priorizadas por criticidade (alta/média/baixa)
- [ ] Relatório gerado em `$ENG_DOCS/qa/{task-id}-test_coverage_branch_report.md`

## Mensagem de conclusão

```
Análise de cobertura da branch concluída!

Branch: {nome da branch}
Arquivos analisados: {N}
Com gaps de cobertura: {N}

Prioridade alta: {N} cenários
Prioridade média: {N} cenários
Prioridade baixa: {N} cenários

Relatório: $ENG_DOCS/qa/{task-id}-test_coverage_branch_report.md
Próximo passo: implementar os testes do plano
```

**Usam mais:** Quality Engineering, Test Engineering, Quality Assurance
