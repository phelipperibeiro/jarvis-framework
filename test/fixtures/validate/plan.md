# Cancelar assinatura

> 📋 **Plano de Execução** | Card: EX-1
>
> **Comandos de `api`** (rodar em `api/`):
> - Run unit: `npm test` (`package.json`)
> - Build: `npm run lint` (`package.json`)
>
> **Aprovado em:** — (aguardando aprovação)

---

## Resumo

A rota muda o status da assinatura, e a cobrança passa a olhar para ele.

---

## FASE 1: Rota [Não Iniciada ⏳]

### 1.1 Coluna de status [Não Iniciada ⏳]

**Critérios:** nenhum (preparação: cria a coluna que a rota grava)

**O que fazer:**
Criar a coluna `status`.

**Prova:**
- `npm run lint`

### 1.2 Cancelar e recusar repetição [Não Iniciada ⏳]

**Critérios:** CA-01, CA-05

**O que fazer:**
Criar a rota `POST /assinaturas/{id}/cancelamento`.

**Prova:**
- CA-01: `run unit | cancela a assinatura ativa`
- CA-05: `run unit | recusa a assinatura já cancelada`

### 1.T Testes da Fase 1 [Não Iniciada ⏳]

**Critérios:** nenhum (confere a fase)

**Prova:**
- `npm test`

---

## FASE 2: Acesso e histórico [Não Iniciada ⏳]

> ⚠️ **Dependência**: Requer FASE 1 completada

### 2.1 Acesso até o fim do período [Não Iniciada ⏳]

**Critérios:** CA-03, CA-04

**O que fazer:**
Manter o acesso e gravar o histórico.

**Prova:**
- CA-03: `run unit | mantém o acesso até o fim do período`
- CA-04: manual: cancelar uma assinatura e abrir o histórico da conta

### 2.T Testes da Fase 2 [Não Iniciada ⏳]

**Critérios:** CA-01

**Prova:**
- CA-01: `run unit | cancela e a cobrança do mês seguinte não sai`

---

## Dependências entre Tarefas

```
FASE 1 → FASE 2
```
