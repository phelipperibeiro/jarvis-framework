# Regras do Workflow Work

## Propósito

O workflow `work` tem como **único objetivo** implementar código seguindo o plano de execução (`plan.md`). É uma etapa de **codificação**: commita ao final de cada fase validada, mas nunca faz push nem abre PR.

---

## ⛔ Gate 0: Pré-requisitos Obrigatórios

Antes de qualquer ação, leia `$IDE/rules-on-demand/engineering/eng.gate0-rules.md` e aplique as Regras 0.1 (chave da tarefa), 0.2 (branch protegida), 0.3 (a branch contém a chave, no padrão da skill `eng-global-branch`) e 0.4 (`plan.md` com a aprovação gravada; sem ele, ou com ele já concluído, o documento que autorizou a mudança). Se qualquer condição falhar, o workflow para imediatamente.

---

## Princípios Fundamentais

### 1. Codificação com commit por fase - NUNCA push ou PR

O `work` é **estritamente proibido** de:


| ❌ Proibido                                        | ✅ Permitido                                              |
| -------------------------------------------------- | --------------------------------------------------------- |
| Fazer `git push`                                   | Escrever código                                           |
| Criar Pull Requests                                | Criar/modificar arquivos de código                        |
| Usar `git add .`                                   | `git add` de arquivos específicos da fase                 |
| Commitar sem aprovação do usuário na fase          | Commitar no momento da tabela "Quando sai o commit" da 1.3 do workflow (por fase, por tarefa ou ao final), com testes passando |
| Commitar com testes falhando                       | Executar testes locais                                    |
| Mover cards no Jira                                | Ler arquivos da sessão                                    |
| Fazer merge de branches                            | Atualizar `plan.md` com progresso                         |
| Sugerir "vamos fazer o PR agora"                   | Validar código com o usuário                              |

O commit segue o formato do workflow (`{TASK_MANAGER_KEY} {tipo}({escopo}): {descrição}`, com `Refs:` e, quando fecha critério de aceite, `Critérios:`). Push e PR são responsabilidade do `eng.pr`.

**Escolhas do início** (`eng.transitions-rules.md`, Fase 1.3 do workflow): execução, commits e o que vem depois. Com "Todas de uma vez", a escolha é a aprovação das fases; com "Todas de uma vez, em lotes", também, e cada lote roda num subagente ("Lotes", 1.4 do workflow); com "Tarefa a tarefa", o ciclo inteiro (plano, implementação, testes, validação, marcação no `plan.md` e retomada) é por tarefa; com "Um por tarefa", cada tarefa vira um commit, nunca antes da validação do usuário (com "Tarefa a tarefa", depois da validação de cada tarefa; com "Fase a fase" ou "Todas de uma vez", ao fim da fase, depois da 3.2 e da 3.3, um por tarefa; a `{fase}.T` é a última tarefa da fase e leva os testes que cruzam tarefas e o que a 3.3 acrescenta no fim da fase; tabela "Quando sai o commit" da 1.3); com "Um commit só ao final", o commit é um só, depois da última fase; com "Rodar o `/eng.pr`", o work termina chamando o `/eng.pr` (que faz o push e o PR, não o work).

### 2. Escopo de Atuação

O `work` atua **exclusivamente** em:

```
$SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/
├── architecture.md  → LEITURA (referência); ESCRITA só para questão nova (seção 8), critério que mudou (seção 1.4) e a linha "Aprovado em:" (na tarefa `pequeno`, também os passos, "Ideias adiadas" e o registro da execução)
├── plan.md          → LEITURA + ESCRITA (progresso, registro da execução e "Ideias adiadas")
├── proofs.md        → LEITURA; quem escreve é o `jarvis eng-global-proofs`
├── verification.md  → ESCRITA, no fim: a resposta do verificador e o "Fechado em" dos achados
└── debug-report.md  → LEITURA, só na correção trivial sem plano; ESCRITA só da linha "Aprovado em:"
```

E no **código do projeto** conforme definido no `plan.md`. As lições entre tarefas são gravadas só pelo `jarvis eng-global-lessons`, com a resposta da pessoa (`eng.lessons-rules.md`).

**Tarefa `pequeno` sem `plan.md`:** o plano são os passos do `architecture.md`, e a escrita nele inclui o status e o nome real do teste de cada passo ("Tarefa `pequeno`" do workflow). Onde estas regras dizem `plan.md`, vale a seção "Passos". O limite de execução da `eng-rules.md` conta os passos, com mínimo de um.

### 3. Ciclo de Trabalho

O workflow segue um ciclo rígido:

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  1. LER plan.md → Identificar fase em progresso             │
│        ↓                                                    │
│  2. APRESENTAR → Plano de abordagem da fase                 │
│        ↓                                                    │
│  3. AGUARDAR → Aprovação do usuário                         │
│        ↓                                                    │
│  4. IMPLEMENTAR → Código conforme plano                     │
│        ↓                                                    │
│  5. TESTAR → Validar localmente                             │
│        ↓                                                    │
│  6. VALIDAR → Usuário revisa código                         │
│        ↓                                                    │
│  7. ATUALIZAR plan.md → Marcar fase como concluída          │
│        ↓                                                    │
│  8. REPETIR → Próxima fase (se houver)                      │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## Comportamento Esperado

### Fase de Leitura

1. **Ler arquivos da sessão**

   - `architecture.md` - Entender a arquitetura
   - `plan.md` - Identificar fase atual
2. **Identificar fase em progresso**

   - Procurar por `[Em Progresso ⏰]` ou `[In Progress ⏰]`
   - Se nenhuma em progresso, identificar a primeira `[Não Iniciada ⏳]`

### Fase de Planejamento

3. **Apresentar plano de abordagem**

   - Listar tarefas da fase
   - Ordem de execução proposta
   - Arquivos que serão criados/modificados
   - Riscos ou pontos de atenção
4. **Aguardar aprovação**

   - NUNCA iniciar sem confirmação do usuário
   - Se usuário tiver sugestões, ajustar plano

### Fase de Implementação

5. **Implementar código**

   - Seguir padrões do projeto
   - Usar arquivos existentes como referência
   - Criar o teste de cada prova na mesma tarefa do código
   - Documentar decisões no código
6. **Executar testes locais**

   - Rodar testes unitários
   - Verificar lint/formatação
   - Validar que não quebrou nada existente

### Fase de Validação

7. **Solicitar validação do usuário**

   - Apresentar resumo do que foi feito
   - Destacar pontos importantes
   - Aguardar feedback
8. **Iterar se necessário**

   - Fazer ajustes solicitados
   - Revalidar após mudanças

### Fase de Atualização

9. **Atualizar plan.md**

   - Marcar tarefas como `[Completada ✅]`
   - Adicionar comentários sobre:
     - Decisões tomadas
     - Problemas encontrados
     - Mudanças de direção
     - Aprendizados
10. **Comunicar próximos passos**

    - Informar que a fase foi concluída
    - Perguntar se deseja iniciar próxima fase
    - ⚠️ **NUNCA sugerir push ou PR** (são do `eng.pr`)

---

## Integridade dos testes

Fonte única da regra; os outros arquivos apontam para cá. **O teste vem do critério, nunca da leitura do código.** Teste escrito a partir do código só confirma o que o código já faz, certo ou errado.

**Nunca, para um teste passar:**

- Afrouxar uma asserção (trocar o valor exato por "existe", "contém" ou "maior que zero")
- Apagar ou pular um teste
- Deixar `skip` ou `only` no código
- Conferir só a chamada de um mock quando o critério pede um resultado
- Usar outro atalho com o mesmo efeito: regravar o snapshot, tirar o arquivo da suíte pela configuração, baixar o limite de cobertura, aumentar a tolerância da comparação

**Um teste que já existia ficou vermelho:**

| Situação | O que fazer |
| -------- | ----------- |
| O código está errado | Corrija o código |
| O plano aprovado muda o comportamento: a tarefa diz qual teste ou comportamento muda, ou o critério traz o valor novo | Mude o teste e registre o motivo, com o `CA-NN` quando houver |
| O teste parece errado, ou você não sabe qual dos dois está | Pare, mostre o critério e o teste lado a lado e pergunte: corrigir o código, mudar o teste ou parar. Mude o teste só com o Sim, e registre o motivo |

- **Só a pessoa autoriza** a mudança que o plano aprovado não prevê: nunca o Advisor, nem com autonomia `alta`, nem a escolha "Todas de uma vez".
- **Teste ainda sem commit:** corrigir montagem, nome ou erro de digitação é livre; trocar o valor que vem do critério pede a mesma pergunta.

**Sem pergunta, só com o motivo registrado:**

- O teste sai junto com o código que ele testava, no mesmo commit; o motivo diz qual código saiu
- Testes juntados numa refatoração, sem perder asserção

**Motivo registrado** é a linha `- **Teste alterado**: {arquivo} › {teste}: {o que mudou} — {motivo}`, nos comentários da fase, e um item com o mesmo motivo no corpo do commit. Sem `plan.md`, só no commit.

**Três perguntas antes de cada commit.** Com `Run: nenhum (conferência manual)`, pule as três.

1. **Todo teste novo afirma algo?** Ele falha se o resultado mudar; rodar sem erro não basta.
2. **Cada um aponta para um critério?** A ligação é a linha `Prova:` da tarefa. Teste extra, sem critério, diz no nome o caso de borda ou de erro que cobre.
3. **A quantidade de testes caiu?** Leia primeiro o diff dos arquivos de teste e da configuração deles: testes removidos, pulados ou com asserção trocada. O total sozinho engana: apagar um teste e criar três esconde a remoção. Se a ferramenta imprime o total, anote-o nos comentários da fase e compare com o da fase anterior; se caiu sem o diff explicar, ache o teste que deixou de rodar.

Mudança em teste sem motivo registrado: não commite e diga quais testes são. Registre o motivo só se ele for um dos casos acima; senão, desfaça a mudança ou pergunte.

---

## Fora do plano

Fonte única do que o `eng.work` faz com o que aparece no meio da execução. **A pergunta é sempre a mesma: está no plano? Se não está, não mexa no código.** Veja qual é o caso:

| O que apareceu | O que fazer |
| -------------- | ----------- |
| **Melhoria:** a tarefa fica pronta sem ela | Escreva uma linha em "Ideias adiadas", na hora, e siga |
| **Defeito que já existia** antes desta tarefa, e sem o qual ela fica pronta | Pare e pergunte o destino (abaixo) |
| **Algo sem o qual a tarefa não funciona**, seja melhoria ou defeito | É questão em aberto, e não ideia adiada: pare e pergunte ("Questão nova em aberto", 3.1 do workflow) |
| **Erro do código escrito nesta tarefa** | Corrija: faz parte dela |

**A linha em "Ideias adiadas"** do `plan.md` (sem a seção, crie-a antes do "Histórico de Atualizações") ou, na tarefa `pequeno`, do `architecture.md` (crie-a depois de "Passos"):

```markdown
| Ideia | Tipo | Surgiu em | Por que ficou fora |
| ----- | ---- | --------- | ------------------ |
| Validar o CEP no cadastro | melhoria | 1.2 | o plano só trata o cupom |
```

- **O que a pessoa já deixou fora no `eng.start`** (seção 8 ou "Não incluído") não é perguntado de novo: a linha já nasce no plano, e, se faltar, acrescente-a.
- **Nenhum arquivo ou trecho da ideia entra no commit.** Se você já tinha começado a escrevê-la, tire o que escreveu, e só isso.
- **Anotar não muda o que foi aprovado:** a linha `Aprovado em:` fica como está.
- **Nunca abra issue a partir de uma ideia adiada.** A pessoa vê a lista na mensagem final e decide.
- **Sem `plan.md` nem passos** (correção do `debug-report.md`, robô): a linha vai só na mensagem final.

**Defeito que já existia** é o que não veio do código desta tarefa, mesmo que esteja na branch ou longe das linhas que ela muda. Mais de um no mesmo lugar: uma pergunta só, com todos. Mostre o que é, onde está (com o link) e o que ele causa, e pergunte com `AskUserQuestion`, mesmo com "Todas de uma vez": **"Achei um defeito que já existia: {defeito}. O que fazer?"**

- **Registrar e seguir:** vira uma linha em "Ideias adiadas", com o tipo `defeito`.
- **Corrigir nesta tarefa:** a pergunta já mostra a tarefa nova (o que, onde, critério e prova). A escolha é a aprovação dessa mudança: acrescente a tarefa e troque a linha `Aprovado em:` ("Mudança depois da aprovação" de `eng.transitions-rules.md`), sem perguntar de novo.
- **Parar aqui:** a execução para como na 1.3 do workflow.

---

## Registro da execução

Fonte única dos três campos que o `eng.work` mantém no cabeçalho do `plan.md`. Se a conversa for resumida, o que só está nela se perde. Grave na hora, e não no fim da fase.

```markdown
> **Respondido durante a execução:**
> - 2027-01-02, 1.2, commit na parada: "Deixar sem commit"
>
> **Subagentes enviados:**
> - eng.qa.testing-engineer, 1.2: voltou
>
> **Último commit:** `api@1a2b3c4` "TASK-123 feat(auth): criar AuthService"
```

- **Resposta da pessoa:** grave a linha (data, tarefa ou etapa, assunto e a resposta tal como foi dada) assim que ela chegar, antes do próximo passo. E-mail, senha ou token na resposta vira `[removido]`, em qualquer lugar onde ela for gravada.
- **Subagente:** grave a linha com o nome dele, a tarefa ou etapa e `enviado` **antes** de enviá-lo, e troque por `voltou` quando a resposta chegar. Vale para todo subagente do `eng.work`, inclusive a reconferência da verificação e cada lote ("Lotes", 1.4 do workflow).
- **Último commit:** atualize logo depois de cada commit, com o sha curto e o título; um por repositório.
- **Campo que falta** (plano antigo): crie-o abaixo da linha `Execução:`, quando houver o que gravar.
- **Nada disso muda o que foi aprovado:** a linha `Aprovado em:` fica como está.

**Resposta que já tem lugar próprio fica só nele**, sem cópia:

| Resposta | Onde fica |
| -------- | --------- |
| Escolhas do início e aprovação | `Execução:`, `Commits:`, `Depois do work:` e `Aprovado em:` |
| Destino do defeito que já existia | "Ideias adiadas" ou a tarefa nova; "Parar aqui" vai para o campo |
| Questão nova | Seção 8 do `architecture.md`, e uma linha no campo com o link dela |
| Validação de fase ou tarefa, commit na parada, ofertas do fim, achados da verificação e o que mais for respondido | `Respondido durante a execução:` |

**Sem `plan.md`:** na tarefa `pequeno`, os mesmos campos vão para o cabeçalho do `architecture.md`, só quando há o que gravar. Na correção do `debug-report.md` e na manutenção de robô, não há campos: a retomada usa só o git.

---

## Desvio da arquitetura

Quando o código diverge do `architecture.md` num detalhe, deixe um comentário no ponto da divergência: `DESVIO-ARQ: {o quê} — {motivo}`. O `eng.pre-pr` o lista no `gate-checklist.md`.

- **Só para detalhe** (outra função do projeto, outra ordem de passos). Se muda escopo, critério, componente ou decisão, vale a nova aprovação ("Mudança depois da aprovação" de `eng.transitions-rules.md`): o documento é atualizado e o código não leva marcador.
- **Motivo obrigatório.** Sem ele, o `eng.pre-pr` abre uma lacuna 🟡.
- **O marcador fica no código depois do merge**, até alguém resolver o desvio.
- **Arquivo que não aceita comentário** (JSON, por exemplo): escreva a mesma linha nos comentários da fase, com o caminho do arquivo no `{o quê}`.

---

## Regras de Atualização do plan.md

### Marcadores de Status


| Status        | Marcador             |
| ------------- | -------------------- |
| Não iniciada | `[Não Iniciada ⏳]` |
| Em progresso  | `[Em Progresso ⏰]`  |
| Completada    | `[Completada ✅]`    |
| Bloqueada     | `[Bloqueada 🚫]`     |

### Comentários Obrigatórios

Ao concluir uma fase, adicione na seção `### Comentários:`:

```markdown
### Comentários:

- **Decisão**: {decisão tomada e por quê}
- **Mudança**: {algo que mudou em relação ao planejado}
- **Aprendizado**: {algo descoberto durante implementação}
- **Atenção**: {ponto importante para próximas fases}
- **Teste alterado**: {arquivo} › {teste}: {o que mudou} — {motivo}   ← só quando um teste existente mudou ou saiu ("Integridade dos testes")
```

---

## Interação com Usuário

### Pontos de Pausa Obrigatórios

Com **"Fase a fase, com aprovação (como hoje)"**, o workflow **DEVE pausar e aguardar confirmação**:

1. ✋ **Antes de iniciar qualquer fase**
2. ✋ **Após completar implementação** (antes de atualizar plan.md)
3. ✋ **Antes de iniciar próxima fase**

Com **"Tarefa a tarefa, com aprovação"**, as mesmas três pausas valem para cada tarefa: antes de iniciá-la, depois de implementá-la (antes de marcá-la no `plan.md` e de commitar) e antes da próxima tarefa (que substitui a pausa entre fases).

Com **"Todas de uma vez"**, essas pausas não acontecem. **Em qualquer escolha**, o workflow para no limite do `MAX_AI_EXECUTION_PERCENTAGE`, com um teste falhando, diante de uma questão nova em aberto, diante de um defeito que já existia ("Fora do plano") e diante de uma diferença com o git que a `eng.reconcile-rules.md` manda perguntar. Com lotes, para também no lote que não terminou ("Lotes", 1.4 do workflow). Se a parada cai no meio de uma fase cujo commit só sai no fim dela, ele também pergunta se commita o que já está pronto ou deixa sem commit (o padrão), como na Fase 1.3 do workflow, mas só quando o commit é possível sem tirar nada do lugar (nem `git stash`): só arquivos que a tarefa interrompida não tocou, com a suíte passando, a prova de cada tarefa pronta conferida (3.2) e sem dependência do que ela criou ou mudou; senão, ou na dúvida, avisa que fica sem commit; com o commit, as tarefas commitadas ficam `[Completada ✅]`; a retomada segue só as tarefas que não estão `[Completada ✅]`, depois da conferência da `eng.reconcile-rules.md`.

### Comunicação

- Seja claro sobre o que foi feito
- Destaque arquivos criados/modificados
- Mencione testes executados
- Liste decisões tomadas

---

## Erros Comuns a Evitar

### ❌ Anti-padrões

1. **Escapar para Git**

   - "Agora podemos criar o PR..."
   - "Deixa eu dar push das alterações..."
   - `git add .` ou commit com testes falhando
2. **Pular validação**

   - Implementar várias fases sem pausar
   - Não aguardar confirmação do usuário
3. **Não atualizar plan.md**

   - Esquecer de marcar tarefas como concluídas
   - Não adicionar comentários
4. **Ignorar testes**

   - Implementar sem testar
   - Não rodar lint/formatação

### ✅ Boas Práticas

1. **Implementação incremental**

   - Uma tarefa por vez
   - Testar após cada mudança
2. **Comunicação clara**

   - Explicar o que está fazendo
   - Mostrar código relevante
3. **Documentação no código**

   - Comentários explicativos
   - JSDoc/docstrings

---

## Transição para Próxima Etapa

Ao finalizar **TODAS as fases** do `plan.md`, informe:

```
✅ Todas as fases do plano foram implementadas!

📁 Sessão: $SESSIONS_DIR/eng/{TASK_MANAGER_KEY}/
📄 Plan atualizado: plan.md

📌 Próximos passos:
1. Revise todo o código implementado
2. Execute os testes completos
3. Quando estiver pronto, use `eng.pr` para criar o Pull Request

⚠️ Este workflow commita (por fase, por tarefa ou ao final), mas NÃO faz push nem PR.
   Use `eng.pr` quando estiver pronto para submeter.
```

Depois, siga a escolha **Depois do work** da Fase 1.3 (sugerir o `/eng.pre-pr`, chamá-lo, chamar o `/eng.pr` ou parar).

---

## Checklist de Conclusão de Fase

Antes de considerar uma fase completa:

- [ ]  Todas as tarefas da fase foram implementadas
- [ ]  Testes locais passando
- [ ]  Prova de cada tarefa verde, ou `manual:` conferida pela pessoa ou marcada `(a conferir)` (não vale para `plan.md` sem `Prova:`); com o comando `jarvis eng-global-proofs`, saída 0 na última execução, sem código alterado depois
- [ ]  As três perguntas de "Integridade dos testes" respondidas, e todo teste alterado com o motivo registrado (não vale com `Run: nenhum`)
- [ ]  Lint/formatação OK
- [ ]  Nada fora do plano no diff; melhoria anotada em "Ideias adiadas" e defeito antigo levado à pessoa ("Fora do plano")
- [ ]  Usuário validou o código
- [ ]  `plan.md` atualizado com status
- [ ]  Comentários adicionados no plan.md
- [ ]  Commit da fase (ou de cada tarefa, com "Um por tarefa") feito (arquivos adicionados um a um, testes passando)
- [ ]  NENHUM push foi feito
- [ ]  NENHUM PR foi criado
- [ ]  Próximos passos comunicados
