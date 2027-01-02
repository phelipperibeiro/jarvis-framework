# Architecture: EX-1

> **Criado em:** 2027-01-01  
> **Branch:** `feature/ex-1-cancelar-assinatura`  
> **Status:** 🔄 Em Revisão  
> **Aprovado em:** — (aguardando aprovação)

---

## 1. Visão Geral

### 1.1 Contexto

O cliente só cancela a assinatura falando com o suporte.

### 1.2 Objetivo

O cliente cancela a própria assinatura pela conta.

### 1.3 Escopo

**Incluído:**

- Cancelar pela página da conta

**Não incluído:**

- Exportar o histórico em PDF: fica para a próxima versão

### 1.4 Critérios de aceite

- [ ] **CA-01** — QUANDO o cliente confirma o cancelamento, ENTÃO a API DEVE responder 200 e gravar `status = cancelada`
- ~~**CA-02** — SE a assinatura já está cancelada, ENTÃO a API DEVE responder 200~~ → substituído por CA-05 em 2027-01-01: o cliente precisa saber
- [ ] **CA-03** — ENQUANTO o período pago não termina, o acesso DEVE continuar liberado
- [ ] **CA-04** — O cancelamento DEVE ficar no histórico da conta com data e autor
- [ ] **CA-05** — SE a assinatura já está cancelada, ENTÃO a API DEVE responder 409 com `ja_cancelada`

---

## 2. Análise Técnica

### 2.1 Estado Atual (As-Is)

Não há rota de cancelamento.

### 2.2 Estado Proposto (To-Be)

```
POST /assinaturas/{id}/cancelamento
```

### 2.3 Componentes Impactados

| Componente | Caminho | Tipo de Mudança | Descrição da Mudança |
| ---------- | ------- | --------------- | -------------------- |
| Rota | `src/assinaturas/cancelar.ts` | 🆕 Criação | Recebe o pedido e muda o `{status}` |

### 2.4 Padrões e Convenções a Seguir

Os da pasta `src/assinaturas/`.

### 2.5 Premissas e Passe Crítico

| Premissa | Fonte | O que a derrubaria | Como conferir |
| -------- | ----- | ------------------ | ------------- |
| A cobrança lê o `status` | lida: `src/cobranca/mensal.ts` | Outra tabela de status | Leitura |

**O que derrubaria este documento:** a cobrança não olhar o `status`.

Cobertura do card: 7 requisitos, 5 em critérios, 1 fora do escopo, 1 em questões

- Exportar o histórico em PDF → fora do escopo (1.3): fica para a próxima versão
- Prazo para se arrepender → [Q1](#q1)

---

## 3. Decisões Arquiteturais

### 3.1 Decisão: mudar o status em vez de apagar

**Decisão:** mudar o `status`, para manter o histórico.

---

## 4. Dependências

### 4.1 Dependências Internas

Módulo de cobrança.

### 4.2 Dependências Externas

Nenhuma.

### 4.3 Dependências de Outras Tasks

Nenhuma.

---

## 5. Riscos e Mitigações

| ID | Risco | Probabilidade | Impacto | Mitigação | Plano B |
| -- | ----- | ------------- | ------- | --------- | ------- |
| R1 | Cobrar depois do cancelamento | Baixa | Alto | Teste da cobrança mensal | Estorno |

---

## 6. Considerações Técnicas

### 6.0 Nove assuntos que costumam faltar

| Assunto | Pergunta | Resposta |
| ------- | -------- | -------- |
| Validação e limites | Que entrada é recusada, e qual é o limite de tamanho, faixa ou formato? | já coberto por [`validarId`](../src/ids.ts#L4) |
| Repetição do pedido | O que acontece se o mesmo pedido chegar duas vezes? | CA-05 |
| Permissão e limite de uso | Quem pode fazer isto, e quantas vezes? | quem: já coberto por [`donoDaConta`](../src/auth.ts#L9); quantas vezes: [Q1](#q1) |
| Mudança de estado | Que passagens de um estado para outro são proibidas? | CA-05; voltar a ativa: não se aplica: reativar é outra rota |

Fora desta tarefa: falha no meio e concorrência (é uma escrita só, numa linha); ciclo de vida do dado (nada é apagado); registros e métricas (o log de rotas já existe); queda de serviço externo (não há chamada de fora).

### 6.1 Segurança

Só o dono da conta cancela.

### 6.2 Performance

Sem requisito próprio.

### 6.3 Escalabilidade

Sem requisito próprio.

### 6.4 Observabilidade

Log da rota.

### 6.5 Estratégia de Testes

Teste de integração da rota.

---

## 7. Diagrama de Arquitetura

A rota chama o serviço, que grava no banco.

---

## 8. Questões em Aberto

### Q1 — Prazo para se arrepender

**Dúvida:** o cliente pode desfazer o cancelamento em quantos dias?

---

## 9. Referências

- Card EX-1

---

## 10. Próximos Passos

1. [ ] Executar o `eng.plan`

---

## Histórico de Revisões

| Data | Autor | Mudança |
| ---- | ----- | ------- |
| 2027-01-01 | ana.souza | Criação do documento |
