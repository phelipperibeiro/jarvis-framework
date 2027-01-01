# Gate 0 — Pré-requisitos de eng.plan, eng.work, eng.pre-pr e eng.pr

Lida pela rule de cada um desses comandos antes de qualquer ação. Se qualquer condição falhar, o comando para imediatamente.

### Regra 0.1 — TASK_MANAGER_KEY obrigatório

Ler `TASK_MANAGER` do ENV.md. Ver `eng.integrations-rules.md` (freelance vs board).

Se `$ARGUMENTS` não trouxer o key: **perguntar e aguardar**. Não inventar. Não exigir `XXX-000`.

- Freelance (`TASK_MANAGER` vazio): *Qual o seu número de controle para esta tarefa?*
- Com board: *Qual o id do card no {TASK_MANAGER}?*

Sem resposta → **PARAR**. Com resposta → seguir (pasta da sessão em lowercase; o nome da branch segue a skill `eng-global-branch`).

### Regra 0.2 — Proibido executar em branch protegida

Verificar branch atual:

```bash
git branch --show-current
```

Se for `main`, `master`, `develop`, `staging` ou `homolog`:

```
🚫 BLOQUEADO: Você está em uma branch protegida ({BRANCH_ATUAL}).

Este workflow só pode ser executado em uma branch de feature.
Execute /eng.start {TASK_MANAGER_KEY} primeiro para criar a branch correta.

Branch esperada: no padrão da skill eng-global-branch (ex.: feature/{TASK_MANAGER_KEY}-{titulo} ou {TASK_MANAGER_KEY}-{titulo})
```

**→ PARAR. Não executar nenhuma fase.**

### Regra 0.3 — Branch deve corresponder ao TASK_MANAGER_KEY

Se a branch atual **não contém** o `{TASK_MANAGER_KEY}` no nome (GitHub/GitLab: o número, sem `#`):

```
⚠️ ATENÇÃO: A branch atual ({BRANCH_ATUAL}) não corresponde à tarefa {TASK_MANAGER_KEY}.

  Branch atual:  {BRANCH_ATUAL}
  Esperado:      branch contendo {TASK_MANAGER_KEY} (padrão da skill eng-global-branch, ex.: feature/{TASK_MANAGER_KEY}-{titulo})

Confirmar que está na branch certa? (s/n)
```

**→ Aguardar confirmação explícita antes de prosseguir.**

O nome é montado pela skill `eng-global-branch` (ou pelo fork dela no overlay da empresa). No freelance sem número de controle, a branch não tem chave e esta confirmação é esperada.

---

### Regra 0.4 — Documento da etapa anterior aprovado (só `eng.plan` e `eng.work`)

O `eng.pre-pr` e o `eng.pr` não aplicam esta regra. Antes da Fase 0, leia a linha `Aprovado em:` do documento (formas da linha: `eng.transitions-rules.md`, "Aprovação gravada"):

| Comando | Documento conferido |
|---|---|
| `eng.plan` | `architecture.md` |
| `eng.work` | `plan.md` |
| `eng.work` numa tarefa `pequeno` (`tamanho` do `context.md`) sem `plan.md` | `architecture.md`, que traz os passos |
| `eng.work` sem `plan.md`, ou com ele já concluído | O documento que autorizou a mudança: o `debug-report.md` com próximo passo `/eng.work` (correção trivial do `eng.debug`) ou o `architecture.md` com a seção "Robô" (manutenção do `eng.rpa.robot`) |

- **Passa:** a linha com data, nome e resposta. Também passa `sem aprovação explícita (autonomia alta, Advisor)`, com um aviso: `ℹ️ {documento} seguiu sem aprovação explícita (autonomia alta, Advisor).`
- **Não passa:** sem a linha, com "—" ou com texto entre chaves que sobrou do template, mesmo com `Status: ✅ Aprovado`. É o caso da sessão criada antes desta regra.
- **Plano já concluído:** todas as fases do `plan.md` estão `[Completada ✅]` e a sessão tem um desses dois documentos com a mudança ainda por implementar (confira com `git log`): vale a linha dele, e não a do plano antigo. Sem mudança por implementar, vale a do `plan.md`.
- **O documento não existe:** esta regra não se aplica; vale o pré-requisito do próprio comando.

**Não passou:** mostre o aviso, o resumo do documento e o consolidado de links da sessão (regra 5 de `eng.transitions-rules.md`):

```
⚠️ {documento} sem aprovação gravada: preciso dela antes de seguir.
```

Depois pergunte com `AskUserQuestion`: **"O {documento} não tem aprovação gravada. Aprovar?"**

- **Aprovar e continuar:** grave a linha e siga. Com ela gravada, a pergunta não se repete, nem numa retomada.
- **Parar aqui para revisar:** nada é gravado e o comando termina. O ajuste é feito no comando que escreve o documento (`/eng.start`, `/eng.plan`, `/eng.debug` ou `/eng.rpa.robot`).

**→ Aguardar a resposta antes de prosseguir.**

---
