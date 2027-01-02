# Architecture: {TASK_MANAGER_KEY}

> 📁 **Sessão**: `$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/`
> 🎫 **Jira**: `{TASK_MANAGER_KEY}` (converta para lowercase no nome da pasta)

> **Criado em:** {DATA}  
> **Issue:** {JIRA_ISSUE_KEY}  
> **Branch:** `{branch}`  
> **Branch base:** {main | dev | outra — perguntada no eng.start; destino do PR no eng.pr}  
> **Commit base:** `{sha}` (no modo workspace, `{repo}@{sha}` por repositório: as linhas citadas nos links são deste commit)  
> **Status:** 🔄 Em Revisão | ✅ Aprovado | ❌ Rejeitado  
> **Aprovado em:** — (aguardando aprovação)  
> **Advisor:** {modelo escolhido no início do eng.start} | não utilizado  
> **Questões em aberto:** tratar no architecture.md (como hoje) | uma a uma, assim que surgirem (só sem Advisor)  
> **Ajustes antes da aprovação:** {0} (o `eng.start` soma 1 a cada "Ajustar o documento"; o `eng.pre-pr` copia o número para o PR Brief)

> ⚠️ **Atenção:** {o que exige atenção e por quê}

> **Como usar o alerta:** use o formato acima só para o que o leitor não pode deixar passar: risco, bloqueio, divergência, dado sensível ou ação irreversível. Texto comum continua sem ícone, para o alerta não perder a força. Os alertas-modelo das seções 5, 6.1, 6.5.2 e 6.5.3 mostram o uso. Ao preencher, use o alerta acima só se houver algo a alertar no documento inteiro (senão, apague-o) e apague os alertas-modelo que não se aplicam e esta nota. A linha "Aprovado em:" fica como está até a pessoa aprovar: `rules-on-demand/engineering/eng.transitions-rules.md`, "Aprovação gravada".

> **Tamanho da tarefa:** a marca `<!-- tamanho: … -->` abaixo de um título diz a partir de que tamanho a seção é exigida; sem marca, ela vale nos três. O que entra em cada tamanho: `rules-on-demand/engineering/eng.start-rules.md`, "Documento por tamanho". Apague esta nota e as marcas ao preencher.

---

## 1. Visão Geral

### 1.1 Contexto

{Descreva a motivação e o contexto de negócio por trás desta tarefa. Por que isso está sendo feito? Qual problema resolve?}

### 1.2 Objetivo

<!-- tamanho: médio -->

{Qual é o resultado esperado? O que o usuário/sistema poderá fazer após a implementação?}

### 1.3 Escopo

**Incluído:**

- {item incluído no escopo}
- {item incluído no escopo}

**Não incluído:**

- {item explicitamente fora do escopo}
- {item explicitamente fora do escopo}

### 1.4 Critérios de aceite

> Um por linha, numerado, em um dos quatro formatos abaixo (use só os que servirem), com valor concreto (código, mensagem, limite, campo) e sem palavra vaga. Regra completa: `rules-on-demand/engineering/eng.start-rules.md`, "Critérios de aceite". Só esta seção recebe `CA-NN` (a 6.5.5 não). O link do `RQT-n` entra só quando há FRD. Apague esta nota ao preencher.

- [ ] **CA-01** — QUANDO {gatilho}, ENTÃO o sistema DEVE {resultado com valor concreto} ([{RQT-n}]({RAIZ}$PROD_DOCS/{prd}/{frd}.md#{âncora-do-título}))
- [ ] **CA-02** — SE {problema}, ENTÃO o sistema DEVE {resultado com valor concreto}
- [ ] **CA-03** — ENQUANTO {estado}, o sistema DEVE {resultado com valor concreto}
- [ ] **CA-04** — O sistema DEVE {regra que vale sempre}

---

## 2. Análise Técnica

<!-- tamanho: médio -->

### 2.1 Estado Atual (As-Is)

<!-- tamanho: médio -->

{Descreva como o sistema funciona hoje. Quais são os fluxos atuais? Quais componentes estão envolvidos?}

```
Fluxo atual (se aplicável):
1. {passo 1}
2. {passo 2}
3. {passo 3}
```

### 2.2 Estado Proposto (To-Be)

<!-- tamanho: médio -->

{Descreva como o sistema funcionará após a implementação. Quais são as mudanças principais?}

```
Novo fluxo:
1. {passo 1}
2. {passo 2}
3. {passo 3}
```

### 2.3 Componentes Impactados

<!-- tamanho: médio -->

> Caminhos como link relativo a este arquivo (`rules-on-demand/doc-links-rules.md`); arquivo ainda não criado fica em texto. `{RAIZ}` é a sequência de `../` até a pasta do workspace, contada para este arquivo (`doc-links-rules.md`, regra 1); troque ao gravar. Apague esta nota ao preencher.

| Componente | Caminho | Tipo de Mudança | Descrição da Mudança |
| ---------- | ------- | --------------- | -------------------- |
| {Nome}     | `{path}` | 🆕 Criação      | {descrição}          |
| {Nome}     | [`{path}`]({RAIZ}{repo}/{path}#L{n}) | ✏️ Modificação  | {descrição}          |
| {Nome}     | [`{path}`]({RAIZ}{repo}/{path}) | 🗑️ Remoção      | {descrição}          |

### 2.4 Padrões e Convenções a Seguir

<!-- tamanho: grande -->

| Padrão             | Descrição                      | Referência no Projeto      |
| ------------------ | ------------------------------ | -------------------------- |
| {nome do padrão}   | {breve descrição}              | {caminho/arquivo-exemplo}  |
| {convenção de API} | {ex: REST, naming conventions} | {caminho/arquivo-exemplo}  |
| {padrão de testes} | {ex: AAA, mocks}               | {caminho/arquivo-exemplo}  |

### 2.5 Premissas e Passe Crítico

> Preenchida no passe crítico (Fase 4.4 do `eng.start`), antes da aprovação. Parecido com o `Reflection`: um passe contra o próprio documento (ver #171). Só entram premissas que mudam o plano se estiverem erradas; até cerca de 10 linhas.

| Premissa | Fonte | O que a derrubaria | Como conferir |
| -------- | ----- | ------------------ | ------------- |
| {afirmação em que o documento se apoia} | {lida: [`{arquivo}:{n}`]({RAIZ}{repo}/{caminho}#L{n}) \| presumida} | {fato que, se verdadeiro, invalida a premissa} | {leitura, comando ou pergunta} |

**O que derrubaria este documento:** {a premissa mais frágil, em uma frase}

> Toda premissa **presumida** que mudaria o plano vira, antes da aprovação, uma leitura feita (e passa a "lida") ou uma questão em aberto na seção 8.

Cobertura do card: {n} requisitos, {k} em critérios, {m} fora do escopo, {q} em questões

- {requisito} → fora do escopo (1.3): {motivo}
- {requisito} → {link da questão na seção 8}

Instruções de entrega: {branch, PR, crédito, comandos de validação pedidos no card} _(só quando houver; fora da conta)_

> A conta fecha (`n = k + m + q`), e a lista traz só o que não virou critério; sem nenhum, apague-a. O que conta e como reler o card: `rules-on-demand/engineering/eng.start-rules.md`, "Cobertura do card". Apague esta nota ao preencher.

### 2.6 Lições usadas (se aplicável)

> Só as lições de outras tarefas que mudaram algo neste documento (`rules-on-demand/engineering/eng.lessons-rules.md`). Escreva o título como `### 2.6 Lições usadas`. Sem nenhuma, apague a seção. Apague esta nota ao preencher.

| Lição | Texto | O que mudou aqui |
| ----- | ----- | ---------------- |
| {L-003} | {texto da lição, como o comando mostrou} | {critério, risco, decisão ou teste que ela mudou, com o número} |

---

## Passos (se aplicável)

> Só na tarefa pequena: de 1 a 5 passos, no lugar do `plan.md`. Escreva o título como `## Passos`. Os comandos e a `Prova:` seguem o formato do `plan.md` (`rules-on-demand/engineering/eng.plan-rules.md`, "Prova da tarefa"). O que o `eng.work` registra na execução (respostas, subagentes e último commit) vai para o cabeçalho deste documento: `rules-on-demand/engineering/eng.work-rules.md`, "Registro da execução". Nos outros tamanhos, apague a seção. Apague esta nota ao preencher.

**Comandos de `{repo}`** (rodar em `{pasta}`):
- Run {nome}: `{comando}` (`{arquivo de origem}`)
- Build: `{build}`; `{tipos}`; `{lint}` (`{arquivo de origem}`)

### Passo 1: {nome do passo} [Não Iniciada ⏳]

{O que muda, onde e como, em até três frases}

**Critérios:** {CA-01}

**Prova:**
- {CA-01}: `run {nome} | {nome do teste}`

## Ideias adiadas (se aplicável)

> Só na tarefa pequena, que não tem `plan.md`; nos outros tamanhos, apague a seção. Escreva o título como `## Ideias adiadas`. Uma linha por ideia, no lugar de "Nenhuma.":
> `| Ideia | Tipo | Surgiu em | Por que ficou fora |`
> Tipo é `melhoria` ou `defeito`; "Surgiu em" é o número do passo. Regra: `rules-on-demand/engineering/eng.work-rules.md`, "Fora do plano". Apague esta nota ao preencher.

Nenhuma.

---

## 3. Decisões Arquiteturais

<!-- tamanho: grande -->

**Decisões em vigor:** {DEC-003 (segue); DEC-005 (substitui) | nenhuma ligada a esta tarefa}

> **Registro de decisões:** o que citar acima, quando marcar "sim" e quando esta seção entra numa tarefa menor: `rules-on-demand/engineering/eng.start-rules.md`, "Registro de decisões". Com o Central docs desligado, apague a linha acima e os campos "Segue ou substitui", "Registrar como DEC?", "O que se perde" e "Escopo". Apague esta nota ao preencher.

### 3.1 Decisão: {Título da Decisão}

**Contexto:**  
{Por que precisamos tomar esta decisão? Qual é o problema?}

**Opções Consideradas:**

| Opção   | Descrição | Prós        | Contras     |
| ------- | --------- | ----------- | ----------- |
| Opção A | {desc}    | {vantagens} | {problemas} |
| Opção B | {desc}    | {vantagens} | {problemas} |

**Decisão:** {Opção escolhida}

**Justificativa:**  
{Por que esta opção foi escolhida? Quais critérios pesaram na decisão?}

**Consequências:**

- {consequência positiva}
- {consequência negativa/trade-off}

**Segue ou substitui:** {DEC-NNN (segue) | DEC-NNN (substitui) | nenhuma}

**Registrar como DEC?** {sim | não} — {motivo, pelos três filtros}

**O que se perde:** {só com "sim": o custo aceito com a escolha}

**Escopo:** {só com "sim": as funcionalidades ou partes do produto que a decisão atinge}

---

### 3.2 Decisão: {Outra Decisão se houver}

{Repita a estrutura acima para cada decisão arquitetural importante}

---

## 4. Dependências

<!-- tamanho: grande -->

### 4.1 Dependências Internas

<!-- tamanho: grande -->

| Módulo/Componente | Motivo da Dependência  | Status              |
| ----------------- | ---------------------- | ------------------- |
| {módulo}          | {por que depende}      | ✅ Existe / 🔄 Em desenvolvimento |

### 4.2 Dependências Externas

<!-- tamanho: grande -->

| Biblioteca/Serviço | Versão | Motivo                | Já existe no projeto? |
| ------------------ | ------ | --------------------- | --------------------- |
| {biblioteca}       | {ver}  | {para que será usada} | ✅ Sim / ❌ Não       |

### 4.3 Dependências de Outras Tasks

<!-- tamanho: grande -->

| Task         | Descrição           | Status              |
| ------------ | ------------------- | ------------------- |
| {JIRA-XXX}   | {o que precisa}     | ✅ Concluída / 🔄 Em andamento |

---

## 5. Riscos e Mitigações

<!-- tamanho: médio -->

| ID  | Risco                     | Probabilidade | Impacto | Mitigação              | Plano B           |
| --- | ------------------------- | ------------- | ------- | ---------------------- | ----------------- |
| R1  | {descrição do risco}      | Alta/Média/Baixa | Alto/Médio/Baixo | {como mitigar} | {alternativa} |
| R2  | {descrição do risco}      | Alta/Média/Baixa | Alto/Médio/Baixo | {como mitigar} | {alternativa} |

> ⚠️ **Atenção:** {risco de impacto Alto sem plano B definido, ou bloqueio que impede o início do trabalho}

---

## 6. Considerações Técnicas

<!-- tamanho: médio -->

### 6.0 Nove assuntos que costumam faltar

<!-- tamanho: médio -->

> Cada linha recebe uma destas respostas, ou mais de uma, separadas por ponto e vírgula: `CA-NN` (escrito na 1.4), `já coberto por {link do código}`, `não se aplica: {motivo}` ou o link da questão aberta na seção 8. Quantas linhas entram, e quando a tabela é dispensada: `rules-on-demand/engineering/eng.start-rules.md`, "Nove assuntos". O detalhe continua nas seções 6.1 a 6.5. Apague esta nota ao preencher.

| Assunto | Pergunta | Resposta |
| ------- | -------- | -------- |
| Validação e limites | Que entrada é recusada, e qual é o limite de tamanho, faixa ou formato? | {resposta} |
| Falha no meio | Se a operação parar no meio, o que fica gravado e como ela é retomada ou desfeita? | {resposta} |
| Repetição do pedido | O que acontece se o mesmo pedido chegar duas vezes? | {resposta} |
| Permissão e limite de uso | Quem pode fazer isto, e quantas vezes? | {resposta} |
| Concorrência | O que acontece se dois pedidos mudarem o mesmo dado ao mesmo tempo? | {resposta} |
| Ciclo de vida do dado | Quanto tempo o dado fica guardado, e quem o apaga? | {resposta} |
| Registros e métricas | Como alguém descobre que isto falhou, sem ler o código? | {resposta} |
| Queda de serviço externo | O que a pessoa vê se o serviço de fora não responder? | {resposta} |
| Mudança de estado | Que passagens de um estado para outro são proibidas? | {resposta} |

Fora desta tarefa: {assunto e assunto} ({motivo}); {assunto} ({motivo}). _(só quando a tabela não traz as nove linhas)_

### 6.1 Segurança

<!-- tamanho: médio -->

- **Autenticação/Autorização:** {considerações}
- **Validação de Dados:** {considerações}
- **Dados Sensíveis:** {considerações}
- **OWASP:** {considerações relevantes}

> ⚠️ **Atenção:** {dado sensível envolvido (pessoal, financeiro ou credencial), onde ele trafega ou fica guardado e como é protegido}

### 6.2 Performance

<!-- tamanho: grande -->

- **Latência esperada:** {ex: < 200ms p95}
- **Throughput:** {ex: X req/s}
- **Otimizações planejadas:** {lista}
- **Pontos de atenção:** {gargalos potenciais}

### 6.3 Escalabilidade

<!-- tamanho: grande -->

- **Como escala horizontalmente:** {descrição}
- **Limitações conhecidas:** {lista}

### 6.4 Observabilidade

<!-- tamanho: grande -->

- **Logs necessários:** {lista de logs importantes}
- **Métricas:** {métricas a adicionar/monitorar}
- **Alertas:** {alertas a configurar}

### 6.5 Estratégia de Testes

<!-- tamanho: médio -->

> 💡 **Nota**: Se a feature tiver requisitos de performance ou segurança, esta seção deve ser preenchida pelo agente `eng.qa.test-architect` durante o `eng.start`.

#### 6.5.1 Tipos de Teste Necessários

> Uma linha por camada que a tarefa toca. Diga o que precisa ser provado, não um percentual. O `eng.plan` leva esta tabela para o `plan.md`, com a pasta e o comando. Apague esta nota ao preencher.

| Camada | Tipo de teste | O que precisa cobrir | Prioridade |
| ------ | ------------- | -------------------- | ---------- |
| {ex.: regra de negócio} | Unitário | {comportamentos e erros, com os `CA-NN`} | {Alta/Média/Baixa} |
| {ex.: rota ou serviço} | Integração | {comportamentos e erros, com os `CA-NN`} | {Alta/Média/Baixa} |
| {ex.: fluxo do usuário} | E2E | {cenários críticos} | {Alta/Média/Baixa} |

#### 6.5.2 Requisitos de Performance (se aplicável)

| Métrica           | Threshold Aceitável | Como Medir              |
| ----------------- | ------------------- | ----------------------- |
| Latência p95      | {< 200ms}           | {Artillery/k6}          |
| Throughput        | {X req/s}           | {ferramenta}            |
| Tempo de resposta | {< Xms}             | {ferramenta}            |

> ⚠️ **Atenção:** os limites desta tabela devem ser coerentes com a Seção 6.2 (Performance); divergência entre as duas seções invalida o teste.

#### 6.5.3 Requisitos de Segurança (se aplicável)

| Aspecto           | O que validar                    | Como Testar             |
| ----------------- | -------------------------------- | ----------------------- |
| RBAC              | {permissões por role}            | {testes automatizados}  |
| Input Validation  | {campos críticos}                | {fuzzing/injection}     |
| Autenticação      | {endpoints protegidos}           | {testes de acesso}      |

> ⚠️ **Atenção:** o que esta tabela valida deve ser coerente com a Seção 6.1 (Segurança); divergência entre as duas seções deixa a superfície de ataque sem teste.

#### 6.5.4 Estrutura de Testes

```
{pasta de testes do projeto}/
├── unit/           # Testes unitários
├── integration/    # Testes de integração
├── e2e/            # Testes end-to-end
└── fixtures/       # Dados de teste
```

#### 6.5.5 Critérios de Aceite para Testes

- [ ] Cada linha da 6.5.1 tem ao menos um teste que a prova (ou a conferência manual, se o projeto segue sem testes automatizados)
- [ ] Todos os cenários críticos cobertos por E2E
- [ ] Testes de regressão passando
- [ ] {Requisito específico de performance, se aplicável}
- [ ] {Requisito específico de segurança, se aplicável}

---

## 7. Diagrama de Arquitetura

<!-- tamanho: grande -->

```mermaid
graph TD
    subgraph "Frontend"
        A[Componente A] --> B[Componente B]
    end
    
    subgraph "Backend"
        C[Service] --> D[Repository]
        D --> E[(Database)]
    end
    
    B --> C
```

{Explique o diagrama se necessário}

---

## 8. Questões em Aberto

<!-- tamanho: médio -->

> Tudo que for **diferente do código ou ambíguo no card** vira uma questão aqui, detalhada a ponto de outro agente entendê-la sem reconstruir a análise. No mínimo 3 opções, mais a **4 — Outra**.
> **Com Advisor** (cabeçalho), a sugestão do Advisor prevalece e é a decisão adotada; o agente principal não a substitui nem contesta. **Sem Advisor**, "Sugestão do Sub-Agent (Advisor)" e "Divergência" ficam "N/A (Advisor não utilizado)", a regra em destaque é omitida e a decisão é a do usuário ao revisar o documento.
> Questão levantada depois do `eng.start` (consulta por exceção) entra aqui, numerada em sequência, marcada "levantada no `eng.plan`" ou "no `eng.work`". Sem questão em aberto, escreva "Nenhuma" e o motivo em uma frase.
> **Marcação para leitura rápida:** enquanto a questão estiver 🔄 Aberta, a opção assumida ganha ✅ e "(assumida)" no título, e as alternativas ganham 🔄, inclusive a **4 — Outra**; a coluna "Arquiteto (sugestão)" mostra a opção assumida (`{n} — {nome curto}`), a da decisão fica "— (aguardando)" e a "Comparação", "—". Decidida a questão, a opção escolhida ganha ✅ e "(escolhida)" no título, e as demais ganham ❌, inclusive a **4 — Outra**; a coluna da decisão mostra `✅ {n} — {nome curto}` e a "Comparação" diz "Igual", "Mesma opção; {ajuste}" ou "**Diferente**"; só quando a opção decidida é outra, a célula do Arquiteto ganha ⚠️. Enquanto a questão estiver 🔄 Aberta, "Decisão adotada" fica "— (aguardando decisão)". Apague esta nota ao preencher.
> **"Você decide"** = 🤝 Delegada: marque como a Decidida e escreva em "Decisão adotada" a opção e o motivo. **"Não quero decidir agora"** = ⏸️ Adiada: a opção continua ✅ "(assumida)", a coluna da decisão mostra `⏸️ {n} — {nome curto}` e "Decisão adotada" traz a suposição. Regra completa: `rules-on-demand/engineering/eng.start-rules.md`, "Status das questões". Apague esta nota ao preencher.

| ID | Status | Questão | Quem responde | Arquiteto (sugestão) | {Advisor \| Usuário} (decisão adotada) | Comparação | Deadline |
| -- | ------ | ------- | ------------- | -------------------- | -------------------------------------- | ---------- | -------- |
| Q1 | {✅ Decidida \| 🤝 Delegada \| ⏸️ Adiada \| 🔄 Aberta} | {resumo objetivo da questão} | {Advisor \| nome do usuário} | {{n} — {nome curto}} | {✅ {n} — {nome curto} \| ⏸️ {n} — {nome curto} \| — (aguardando)} | {Igual \| Mesma opção; {ajuste} \| **Diferente** \| —} | {— \| data} |

### Q1 — {Título da questão}

**Contexto:**
{Explicação detalhada do problema e por que a decisão é necessária.}

**Arquivos/componentes envolvidos:**
* [`{símbolo}` (`{arquivo}:{n}`)]({RAIZ}{repo}/{caminho}#L{n}) — {relação com a questão}
* [{RQT-n}]({RAIZ}$PROD_DOCS/{prd}/{frd}.md#{âncora-do-título}) — {o que o requisito diz sobre a questão}

**Dúvida:**
{Descrição clara e inequívoca do que precisa ser decidido.}

**Opções:**

**✅ 1. {Opção assumida} (assumida)**
* Como funciona: {descrição}
* Vantagens: {vantagens}
* Desvantagens: {desvantagens}
* Impacto: {impacto}

**🔄 2. {Alternativa}** (mesmo formato)

**🔄 3. {Alternativa}** (mesmo formato)

**🔄 4. Outra**
* Alternativa adicional identificada pelo Sub-Agent/Advisor, detalhada caso ele entenda que nenhuma das opções anteriores é a melhor abordagem.

**Sugestão do Agente Principal (Architect):**
{recomendação do agente principal + justificativa técnica}

**Sugestão do Sub-Agent (Advisor):**
{recomendação independente do Advisor + justificativa técnica}

**Decisão adotada:**
✅ **{n} — {recomendação do Sub-Agent/Advisor}**

> **Regra:** a recomendação do Advisor sempre prevalece e deve ser adotada na implementação, independentemente de ser igual ou diferente da recomendação do Agente Principal.

**Divergência:**
{se houver diferença entre as recomendações, explicar objetivamente por que o Advisor escolheu uma abordagem diferente.}

**Impacto da decisão:**
{consequências da decisão adotada para a arquitetura e implementação.}

---

## 9. Referências

<!-- tamanho: grande -->

- [PRD/Requisitos]({RAIZ}$PROD_DOCS/{prd}/{prd}.md)
- [Documentação relacionada]({caminho relativo a este arquivo ou URL})
- [Código de referência]({RAIZ}{repo}/{caminho}#L{n})
- [Card]({URL do card}) · [PR/MR]({URL do PR/MR})
- [Documentação externa]({URL})

---

## 10. Próximos Passos

<!-- tamanho: grande -->

Após aprovação deste documento:

1. [ ] Executar `eng.plan` para criar o plano detalhado de execução
2. [ ] Revisar subtarefas com o time
3. [ ] Executar `eng.work` para iniciar implementação

---

## Histórico de Revisões

<!-- tamanho: grande -->

| Data   | Autor  | Mudança              |
| ------ | ------ | -------------------- |
| {data} | {nome} | Criação do documento |
