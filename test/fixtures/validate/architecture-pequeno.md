# Architecture: EX-1

> **Criado em:** 2027-01-01  
> **Branch:** `feature/ex-1-cupom-vencido`  
> **Status:** 🔄 Em Revisão  
> **Aprovado em:** — (aguardando aprovação)

---

## 1. Visão Geral

### 1.1 Contexto

O carrinho aceita cupom vencido, e o desconto só é recusado no pagamento.

### 1.3 Escopo

**Incluído:**

- Recusar o cupom vencido no carrinho

**Não incluído:**

- Aviso de cupom perto de vencer: outra tarefa

Sem superfície de segurança nova.

### 1.4 Critérios de aceite

- [ ] **CA-01** — SE o cupom está vencido, ENTÃO a API DEVE responder 422 com `cupom_vencido`
- [ ] **CA-02** — QUANDO o cupom é recusado, ENTÃO o total do carrinho DEVE ficar igual

### 2.5 Premissas e Passe Crítico

**Cobertura do card:** 2 requisitos, 2 em critérios, 0 fora do escopo, 0 em questões

## Passos

**Comandos de `api`** (rodar em `api/`):
- Run unit: `npm test` (`package.json`)
- Build: `npm run lint` (`package.json`)

### Passo 1: Recusar o cupom vencido [Não Iniciada ⏳]

Comparar a validade em `src/cupons/validar.ts`.

**Critérios:** CA-01

**Prova:**
- CA-01: `run unit | recusa o cupom vencido`

### Passo 2: Manter o total [Não Iniciada ⏳]

Não recalcular o carrinho quando o cupom é recusado.

**Critérios:** CA-02

**Prova:**
- CA-02: `run unit | mantém o total quando o cupom é recusado`
