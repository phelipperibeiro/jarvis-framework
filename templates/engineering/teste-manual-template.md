---
# Card ou número de controle da tarefa (TASK_MANAGER do ENV.md; freelance = número de controle).
task_key: {TASK-123}

# Branch e commit testados (git branch --show-current; git rev-parse --short HEAD).
branch: {nome-da-branch}
commit: {sha curto}

# Data do teste (YYYY-MM-DD).
created_at: {YYYY-MM-DD}

# Resultado geral, preenchido depois de executar. Opções: passou | passou com ressalva | falhou | não executado
resultado: {passou | passou com ressalva | falhou | não executado}
---

# Teste no navegador: {título curto da entrega}

> Roteiro e resultado do teste no navegador do fim do `/eng.work` (Fase 6.2), feito pelo Playwright MCP. Fica só na sessão (`$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/teste-manual.md`); nada daqui é publicado. O `/eng.pre-pr` usa este arquivo na área Testes.

## Ambiente

Declarado pela pessoa antes de testar. O Jarvis não presume URL nem acesso.

| Item | Valor |
|------|-------|
| Frontend | {URL, ex.: http://localhost:5173} |
| Backend | {URL, ex.: http://localhost:3000, ou "não se aplica"} |
| Banco | {meio de conferir informado pela pessoa, só leitura (ex.: comando, cliente, endpoint de consulta), ou "sem acesso ao banco"} |

- URL que não é local e não foi declarada aqui: **pare e pergunte** antes de abrir.
- Banco: só leitura, pelo meio acima. Sem meio informado, cada cenário registra "banco não conferido".

## Pré-requisitos

- [ ] Serviços no ar: {frontend, backend, filas, etc.}
- [ ] Usuário e papel: {usuário de teste existente ou login feito pela pessoa na janela do navegador}. **Nenhuma senha neste arquivo.**
- [ ] Configuração local: {variáveis, flags, seeds; sem valores secretos}

## Estado inicial

{O que já existe no banco ou na tela antes de começar (contagens, registros de referência), para comparar depois. Sem acesso ao banco: "banco não conferido".}

## Arquivos de teste

| Arquivo | Para que serve | Caminho |
|---------|----------------|---------|
| {nome} | {upload, importação, etc.} | {caminho} |

> Navegador rodando no Windows e o Jarvis no WSL: o navegador não enxerga o caminho do Linux. Copie o arquivo para uma pasta do Windows (ex.: `C:\Temp\{arquivo}`) e use esse caminho.

## Dados criados pelo teste

Nomes próprios, para achar e apagar depois sem tocar em dado de outra pessoa (ex.: `Roteiro1`, `Roteiro2`…).

| Dado | Nome usado |
|------|------------|
| {tipo de registro} | {Roteiro1} |

## Cenários

> Origem: {reaproveitados de `$ENG_DOCS/qa/strategies/{task-id}-test-strategy.md` do `eng.qa.test-planner` | montados a partir dos critérios de aceite do card e do `architecture.md`}. Um cenário por comportamento.

### Cenário 1: {comportamento}

**Passos:**

1. {passo}
2. {passo}

**Esperado:**

- Tela: {o que aparece}
- Requisições: {método, rota e status esperados}
- Banco: {estado esperado, ou "banco não conferido"}

**Resultado:** {✅ Passou | ⚠️ Passou com ressalva | ❌ Falhou}

**Evidência:** {snapshot ou screenshot em `.playwright-mcp/{arquivo}`; status das requisições; estado do banco ou "banco não conferido"}. {Na ressalva ou na falha: o que divergiu.}

### Cenário 2: {comportamento}

{mesma estrutura}

## Limpeza

O que o teste criou, para apagar no fim. **A aprovação do roteiro não vale para a limpeza:** pergunte e espere a confirmação da pessoa antes de apagar qualquer coisa.

| Dado | Id | Nome exato | Apagado? |
|------|----|------------|----------|
| {tipo} | {id} | {Roteiro1} | {sim, conferido | não (motivo)} |

- [ ] Confirmação da pessoa antes de apagar
- [ ] Conferido depois de apagar (tela e, com acesso, banco)

## Falhas e próximos passos

| Cenário | O que falhou | Hipótese |
|---------|--------------|----------|
| {n} | {descrição} | {causa provável} |

**Corrigir agora?** {resposta da pessoa}. O Jarvis não corrige sozinho: a correção só começa com o Sim.
