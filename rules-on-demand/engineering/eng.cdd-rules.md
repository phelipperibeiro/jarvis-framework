# Regras de Rigor por Contexto (CDD)

Rigor de documentação, testes, code review e urgência conforme o contexto da tarefa. Lido pelo `eng.start`, `eng.plan`, `eng.work`, `eng.pre-pr`, `eng.debug`, `eng.frontend-review`, pelo revisor de código e pelo planejador de testes; fora de comando, não é carregado. O "Escape Hatch" (o usuário pode sobrescrever qualquer regra contextual) fica em `rules/engineering/eng-rules.md`.

---

## 📊 Regras Graduais por Contexto (CDD)

> **Princípio CDD**: Não existe "best practice" universal. O rigor deve ser proporcional ao contexto.

### Documentação por Tipo de Tarefa

| Contexto | Obrigatório | Opcional | Desnecessário |
|----------|-------------|----------|---------------|
| **Feature nova com impacto arquitetural** | architecture.md, tech-spec.md, ARD | RFC | - |
| **Feature simples/isolada** | architecture.md (simplificado) | tech-spec.md | ARD, RFC |
| **Bug fix isolado** | Comentário no PR explicando root cause | architecture.md | ARD, RFC |
| **Hotfix de produção** | - | Comentário no PR | Tudo (documentar DEPOIS do deploy) |
| **Refactor/Tech debt** | architecture.md, análise de impacto | ARD | - |

### Testes por Contexto do Projeto

| Contexto do Projeto | Obrigatório | Opcional | Desnecessário |
|---------------------|-------------|----------|---------------|
| **Projeto com cobertura > 70%** | Testes unitários + integração | E2E | - |
| **Projeto com cobertura 40-70%** | Testes unitários para código novo | Integração | Cobertura retroativa |
| **Projeto sem testes existentes** | - | Testes para código novo | Exigir cobertura |
| **Hotfix de produção** | Teste que reproduz o bug | Testes adicionais | - |

### Code Review por Tamanho de PR

| Tamanho do PR | Comportamento esperado |
|---------------|------------------------|
| **< 100 linhas** | Review simplificado, foco em funcionalidade |
| **100-500 linhas** | Review completo com checklist |
| **> 500 linhas** | Sugerir split antes de review |

### Rigor por Urgência

| Sinal de Urgência | Ajuste no Rigor |
|-------------------|-----------------|
| Branch `hotfix/*` | Rigor mínimo, foco cirúrgico |
| Label "urgente" ou "incidente" | Skip documentação prévia, documentar depois |
| Deadline < 24h | Reduzir cerimônia, manter qualidade de código |
| Sem pressão temporal | Fluxo completo com todas as validações |
