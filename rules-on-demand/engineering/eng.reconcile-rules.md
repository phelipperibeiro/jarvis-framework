# Conferência da sessão com o git

Fonte única de como comparar o que a sessão diz com o que o git mostra. O `eng.work`, o `eng.pre-pr` e o `eng.pr` a leem depois do Gate 0; a retomada do `/warm-up` usa só "O que ler". A conversa pode ser resumida ou trocada, e o que só estava nela se perde: vale o que está nos arquivos e no git.

## Quando conferir

- **No início do comando**, depois do Gate 0 e de ler os arquivos da sessão.
- **Sempre que a conversa for resumida** no meio do comando: releia o `plan.md` e faça a conferência antes do próximo passo. O resumo não substitui o arquivo.

## O que ler

Em cada repositório da entrega, só com leitura e sem contar a pasta da sessão:

| Leitura | Comando |
|---|---|
| Branch atual e a gravada (`Branch:` do `architecture.md`) | `git branch --show-current` |
| Mudanças sem commit | `git status --porcelain --untracked-files=all` |
| Commits da entrega sobre a `Branch base:` | `git log --oneline origin/{Branch base}..HEAD` (sem a remota, a base local) |
| `Último commit:` do `plan.md`, se houver | `git merge-base --is-ancestor {sha} HEAD` (saída diferente de 0, inclusive o erro de sha que não existe: não está mais na branch) |

Na tarefa `pequeno`, sem `plan.md`, valem os passos e o cabeçalho do `architecture.md`. Na correção do `debug-report.md` e na manutenção de robô, não há fases nem campos: confira só a branch e as mudanças sem commit.

## O que fazer

**Tudo de acordo:** mostre uma linha e siga, sem nenhuma pergunta:

```
🔄 Sessão e git de acordo: {n} de {m} fases prontas, {mudanças da tarefa em andamento | nada sem commit}. Sigo em {tarefa ou etapa}.
```

**Em desacordo, vale o git.** Mostre a diferença com o que cada um diz (`plan.md: … · git: …`; para um arquivo que o plano não cita, `plan.md: fora da fase {N}`) e siga a tabela. Resolvida a diferença, feche com a mesma linha, trocando o começo: `🔄 Conferido com o git, {o que foi corrigido}: …`.

| Diferença | `eng.work` | `eng.pre-pr` e `eng.pr` |
|---|---|---|
| A branch atual não é a gravada | Pare e pergunte. Não troque de branch | Igual |
| Mudança sem commit que não casa com a fase atual | Pare, liste os arquivos e pergunte | Seguem o texto de cada um ("Mudança sem commit") |
| Fase `[Não Iniciada ⏳]` ou `[Em Progresso ⏰]` com o commit dela na branch | "Fase com commit", abaixo | Mostram e seguem |
| Fase `[Completada ✅]` sem commit e sem código | "Fase sem commit nem código", abaixo | Mostram e seguem |
| O `Último commit:` não está mais na branch | Avise `ℹ️ Histórico reescrito: {sha} não está mais na branch`, ache cada fase pelo título do commit e atualize o campo | Avisam e comparam pelo título |

- **`Último commit:` atrasado** (ainda na branch, mas com commits depois dele) não é desacordo por si só: no `eng.work`, atualize o campo com o commit mais recente.
- **Nada é descartado.** Na conferência, `git stash`, `git checkout`, `git restore`, `git reset` e `git clean` são proibidos, e nenhum arquivo é movido ou apagado.
- **Só o `eng.work` corrige o `plan.md`.** Os outros dois mostram a diferença.

### Mudança que casa com a fase atual

Casa o arquivo que está no "Onde fazer" da fase atual, o teste dela, o que um comando da tarefa gerou (por exemplo, o lockfile) e o de tarefa já `[Completada ✅]` cujo commit ainda não saiu (tabela "Quando sai o commit" do `eng.work`). O resto não casa. Na dúvida, não casa.

Pergunte com `AskUserQuestion`: **"Há mudança sem commit fora da fase {N}: {arquivos}. O que fazer?"** → **Deixar como está e seguir** (os arquivos ficam fora dos commits) / **Fazem parte da tarefa** (entram no commit da fase) / **Parar aqui**. A resposta vale para todos os arquivos listados; se a pessoa separar uns dos outros no texto livre, siga o que ela disser. Sem resposta, não siga.

"Fazem parte da tarefa" já é a aprovação dessa mudança: acrescente os arquivos ao "Onde fazer" da tarefa e troque a linha `Aprovado em:` ("Mudança depois da aprovação" de `eng.transitions-rules.md`), sem perguntar de novo.

### Fase com commit

1. Ache o commit pelo título e pelos arquivos dele. Commit que não é de fase nenhuma (documentação, correção da verificação) não é diferença.
2. Com `Prova:` na fase, rode `jarvis eng-global-proofs {TASK_MANAGER_KEY} --fase {N}` (sem o comando, confira as provas à mão) e marque `[Completada ✅]` só as tarefas com todas as provas verdes. A prova `manual:` fica `(a conferir)` e não trava. Sem `Prova:`, vale o commit.
3. Todas as tarefas verdes: a fase também fica `[Completada ✅]`. Não a refaça e não pergunte. Registre nos comentários da fase: `- **Atenção**: já estava no commit {sha}; marcada depois da conferência, sem refazer`.
4. Prova vermelha: a tarefa continua pendente. Mostre o que falta e siga por ela.
5. Não dá para saber de que fase é o commit: mostre-o e pergunte.

### Fase sem commit nem código

Não entram aqui a fase cujo commit ainda vai sair, com o código no diretório de trabalho, nem a tarefa que não muda arquivo.

O código pode estar em outra branch ou em outra máquina, e só a pessoa sabe. Pare e pergunte com `AskUserQuestion`: **"A fase {N} está completada, mas não achei commit nem código dela. O que fazer?"** → **Vou procurar o código (parar aqui)** / **Refazer a fase** (ela volta a `[Não Iniciada ⏳]`) / **Manter completada**.

### Subagente que não voltou

Com um item `enviado` em `Subagentes enviados:`, não mande outro ainda. Veja se ele ainda roda, quando a IDE mostra, e o que ele deixou (arquivos novos, `verification.md`). Ainda roda: espere. Terminou e deixou o resultado: use-o e troque por `voltou`. Não deixou nada: troque por `não voltou` e só então envie outro.
