// Retomar pelo que está nos arquivos e no git, não na conversa (#305): os campos do cabeçalho do plano, a conferência
// com o git e o que cada comando faz quando a sessão e o git discordam.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parsePlan } from "../bin/lib/proofs/plan-reader.js";
import { validateArchitecture } from "../bin/lib/validate/architecture.js";
import { validatePlan } from "../bin/lib/validate/plan.js";
import { validateSteps } from "../bin/lib/validate/steps.js";
import { ARQUITETURA as ARQUITETURA_OK, PLANO as PLANO_OK, erros, trocar } from "./validate-helpers.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "A retomada pelos arquivos é guardada de propósito (#305): ao mudar o texto, atualize regra, workflow, template, guia e este teste juntos.";

const REGRA = "rules-on-demand/engineering/eng.reconcile-rules.md";
const REGRA_WORK = "rules-on-demand/engineering/eng.work-rules.md";
const TRANSICOES = "rules-on-demand/engineering/eng.transitions-rules.md";
const WARM_UP = "rules-on-demand/warm-up-resume-rules.md";
const WORK = "workflows/engineering/eng.work.md";
const PRE_PR = "workflows/engineering/eng.pre-pr.md";
const PR = "workflows/engineering/eng.pr.md";
const REGRA_PR = "rules-on-demand/engineering/eng.pr-rules.md";
const RETOMADA = "templates/warm-up-retomada-template.md";
const DAILY = "templates/engineering/daily-template.md";
const GUIA_WORK = "docs/engenharia/eng.work.md";
const GUIA_PR = "docs/engenharia/eng.pr.md";
const GUIA_PRE_PR = "docs/engenharia/eng.pre-pr.md";
const EPLAN = "workflows/engineering/eng.plan.md";
const PLANO = "templates/engineering/plan-template.md";
const ARQUITETURA = "templates/engineering/architecture-template.md";

const CAMPOS = ["Respondido durante a execução", "Subagentes enviados", "Último commit"];
const VAZIOS = `> **Respondido durante a execução:** nenhum
>
> **Subagentes enviados:** nenhum
>
> **Último commit:** —
>
`;
const PREENCHIDOS = `> **Respondido durante a execução:**
> - 2027-01-02, 1.2, commit na parada: "Deixar sem commit"
>
> **Subagentes enviados:**
> - eng.qa.testing-engineer, 1.2: voltou
>
> **Último commit:** \`api@1a2b3c4\` "EX-1 feat(auth): criar AuthService"
>
`;

// Trecho de um título até o próximo título do mesmo nível ou acima. Dentro de um bloco de código, "# …" é comentário.
function secao(arquivo, titulo) {
  const linhas = read(arquivo).split("\n");
  let codigo = false;
  const niveis = linhas.map((l) => {
    if (/^\s*```/.test(l)) codigo = !codigo;
    return codigo ? 0 : (l.match(/^(#+) /)?.[1].length ?? 0);
  });
  const inicio = linhas.findIndex((l, i) => niveis[i] && l.replace(/^#+ /, "").startsWith(titulo));
  assert.notEqual(inicio, -1, `${arquivo} sem a seção "${titulo}". ${DE_PROPOSITO}`);
  const fim = niveis.findIndex((n, i) => i > inicio && n && n <= niveis[inicio]);
  return linhas.slice(inicio, fim === -1 ? undefined : fim).join("\n");
}

function exige(onde, texto, frases) {
  for (const frase of frases) assert.match(texto, frase, `${onde} sem ${frase}. ${DE_PROPOSITO}`);
}

const registro = () => secao(REGRA_WORK, "Registro da execução");

test("retomada: branch diferente da gravada para e pergunta, sem trocar", () => {
  exige(REGRA, read(REGRA), [
    /^\| A branch atual não é a gravada \| Pare e pergunte\. Não troque de branch \| Igual \|$/m,
    /`Branch:` do `architecture\.md`\) \| `git branch --show-current`/,
  ]);
});

test("retomada: mudança que não casa com a fase é listada e perguntada, sem descartar nada", () => {
  exige(REGRA, read(REGRA), [
    /^\| Mudança sem commit que não casa com a fase atual \| Pare, liste os arquivos e pergunte \|/m,
    /\*\*Nada é descartado\.\*\* Na conferência, `git stash`, `git checkout`, `git restore`, `git reset` e `git clean` são proibidos, e nenhum arquivo é movido ou apagado\./,
  ]);
  exige(REGRA, secao(REGRA, "Mudança que casa"), [
    /"Onde fazer" da fase atual, o teste dela/,
    /tarefa já `\[Completada ✅\]` cujo commit ainda não saiu/,
    /Na dúvida, não casa\./,
    /\*\*Deixar como está e seguir\*\*.+\*\*Fazem parte da tarefa\*\*.+\*\*Parar aqui\*\*/,
  ]);
});

test("retomada: fase não iniciada com commit é marcada depois da prova verde", () => {
  const texto = secao(REGRA, "Fase com commit");
  exige(REGRA, texto, [
    /rode `jarvis eng-global-proofs \{TASK_MANAGER_KEY\} --fase \{N\}`/,
    /marque `\[Completada ✅\]` só as tarefas com todas as provas verdes/,
    /Sem `Prova:`, vale o commit\./,
    /a fase também fica `\[Completada ✅\]`\. Não a refaça e não pergunte\./,
    /Prova vermelha: a tarefa continua pendente\./,
    /Não dá para saber de que fase é o commit: mostre-o e pergunte\./,
  ]);
  exige(REGRA, read(REGRA), [/^\| Fase `\[Não Iniciada ⏳\]` ou `\[Em Progresso ⏰\]` com o commit dela na branch \| "Fase com commit", abaixo \| Mostram e seguem \|$/m]);
});

test("retomada: plano e git em contradição, vale o git e a diferença é mostrada", () => {
  exige(REGRA, secao(REGRA, "O que fazer"), [
    /\*\*Em desacordo, vale o git\.\*\* Mostre a diferença com o que cada um diz/,
    /\*\*Só o `eng\.work` corrige o `plan\.md`\.\*\*/,
  ]);
});

test("retomada: último commit que sumiu é comparado pelos títulos, com aviso", () => {
  exige(REGRA, read(REGRA), [
    /^\| O `Último commit:` não está mais na branch \| Avise `ℹ️ Histórico reescrito: \{sha\} não está mais na branch`, ache cada fase pelo título do commit e atualize o campo \| Avisam e comparam pelo título \|$/m,
    /git merge-base --is-ancestor \{sha\} HEAD/,
  ]);
});

test("retomada: a conferência de git existe só na regra comum", () => {
  exige(WARM_UP, read(WARM_UP), [/^3\. \*\*Código\.\*\*.+"O que ler" de `\$IDE\/rules-on-demand\/engineering\/eng\.reconcile-rules\.md`, e só por ela: aqui nada é corrigido nem perguntado\.$/m]);
  for (const [onde, texto] of [
    [WORK, secao(WORK, "Fase 1: Leitura da Sessão")],
    [REGRA_WORK, secao(REGRA_WORK, "Interação com Usuário")],
    [PRE_PR, secao(PRE_PR, "Conferência com o git")],
    [PR, read(PR).match(/^\*\*Conferência com o git\.\*\*.+$/m)[0]],
    [WARM_UP, read(WARM_UP).match(/^3\. .+$/m)[0]],
  ]) {
    assert.doesNotMatch(texto, /git (status|log|merge-base)/, `${onde} repete a conferência. ${DE_PROPOSITO}`);
  }
});

test("retomada: fase completada sem commit nem código para e pergunta", () => {
  exige(REGRA, secao(REGRA, "Fase sem commit nem código"), [
    /Não entram aqui a fase cujo commit ainda vai sair, com o código no diretório de trabalho, nem a tarefa que não muda arquivo\./,
    /Pare e pergunte com `AskUserQuestion`/,
    /\*\*Vou procurar o código \(parar aqui\)\*\*.+\*\*Refazer a fase\*\*.+\*\*Manter completada\*\*/,
  ]);
});

test("retomada: o warm-up mantém os 9 itens e grava só o context.md", () => {
  const itens = read(WARM_UP).match(/^\d\. \*\*[^*]+\*\*/gm);
  assert.deepEqual(itens, [
    "1. **Sessão.**",
    "2. **Card e PR, só leitura.**",
    "3. **Código.**",
    "4. **Repositórios e áreas, sem perguntar.**",
    "5. **Central docs.**",
    "6. **O que mudou depois.**",
    "7. **Versões.**",
    "8. **Gravação, sem apelido nem `warm-ups/`.**",
    "9. **Resumo**",
  ], DE_PROPOSITO);
  assert.doesNotMatch(
    read(WARM_UP),
    /grav[^.|\n]*`(plan|architecture|proofs|verification|daily)\.md`/i,
    `${WARM_UP} manda gravar outro arquivo da sessão. ${DE_PROPOSITO}`
  );
  exige(WARM_UP, read(WARM_UP), [
    /só o `context\.md` é gravado/,
    /um único `## Retomada \(\{AAAA-MM-DD\}\)` no `context\.md` da sessão/,
    /local e remota, commits sobre a base, mudanças sem commit, se já foi mergeada\./,
  ]);
});

test("retomada: o plano passa no validate com e sem os três campos", () => {
  const opcoes = { architecture: ARQUITETURA_OK, template: read(PLANO) };
  const ancora = "> **Aprovado em:**";
  for (const campo of CAMPOS) assert.ok(!PLANO_OK.includes(campo), "o exemplo sem os campos não pode tê-los");
  for (const campos of ["", VAZIOS, PREENCHIDOS]) {
    const texto = trocar(PLANO_OK, ancora, `${campos}${ancora}`);
    assert.deepEqual(erros(validatePlan(texto, opcoes)), [], campos);
    assert.deepEqual(parsePlan(texto).tasks, parsePlan(PLANO_OK).tasks.map((t) => deslocar(t, campos)), "os campos não mudam as tarefas");
  }
  const cabecalho = read(PLANO).split("\n---\n")[0];
  assert.ok(cabecalho.includes(VAZIOS), `${PLANO} sem os três campos vazios no cabeçalho. ${DE_PROPOSITO}`);
  exige(PLANO, cabecalho, [/Retomou a tarefa, ou a conversa foi resumida\? Releia este arquivo e confira com o git antes de seguir/]);
});

// As linhas das tarefas descem com o cabeçalho maior; o resto da tarefa tem de ser igual.
function deslocar(valor, campos) {
  const n = campos.split("\n").length - 1;
  if (Array.isArray(valor)) return valor.map((v) => deslocar(v, campos));
  if (!valor || typeof valor !== "object") return valor;
  return Object.fromEntries(
    Object.entries(valor).map(([k, v]) => [k, k === "line" && typeof v === "number" ? v + n : deslocar(v, campos)])
  );
}

test("retomada: a resposta é gravada antes do próximo passo", () => {
  exige(REGRA_WORK, registro(), [
    /Grave na hora, e não no fim da fase\./,
    /\*\*Resposta da pessoa:\*\* grave a linha .+ assim que ela chegar, antes do próximo passo\./,
    /^\| Escolhas do início e aprovação \|/m,
    /^\| Questão nova \| Seção 8 do `architecture\.md`, e uma linha no campo com o link dela \|$/m,
    /^\| Validação de fase ou tarefa, commit na parada, ofertas do fim, achados da verificação e o que mais for respondido \| `Respondido durante a execução:` \|$/m,
    /a linha `Aprovado em:` fica como está/,
  ]);
  exige(TRANSICOES, read(TRANSICOES), [/^\| `plan\.md` \|.+registro da execução \(`Respondido durante a execução:`, `Subagentes enviados:`, `Último commit:`\)/m]);
  exige(WORK, secao(WORK, "5.3 Commit da Fase"), [/\*\*Depois de cada commit\*\*, atualize `Último commit:` no cabeçalho do `plan\.md`/]);
});

test("retomada: subagente é gravado antes de ser enviado, nos três pontos", () => {
  exige(REGRA_WORK, registro(), [
    /^> - eng\.qa\.testing-engineer, 1\.2: voltou$/m,
    /grave a linha com o nome dele, a tarefa ou etapa e `enviado` \*\*antes\*\* de enviá-lo, e troque por `voltou` quando a resposta chegar\. Vale para todo subagente do `eng\.work`/,
  ]);
  exige(WORK, secao(WORK, "3.1 Implementar Código"), [/registre o envio \("Registro da execução" da `eng\.work-rules\.md`\) e consulte `eng\.advisor\.agent`/]);
  exige(WORK, secao(WORK, "3.3.2"), [/Registre o envio \("Registro da execução" da `eng\.work-rules\.md`\) e invoque o agente/]);
  exige(WORK, secao(WORK, "6.2 Se Todas"), [/Antes de abrir, registre o envio \("Registro da execução" da `eng\.work-rules\.md`\)\./]);
});

test("retomada: a tarefa pequena grava no cabeçalho do architecture.md", () => {
  const curto = read("test/fixtures/validate/architecture-pequeno.md");
  const opcoes = { template: read(ARQUITETURA), size: "pequeno" };
  for (const campos of ["", VAZIOS, PREENCHIDOS]) {
    const texto = trocar(curto, "> **Aprovado em:**", `${campos}> **Aprovado em:**`);
    assert.deepEqual(erros(validateArchitecture(texto, opcoes)), [], campos);
    assert.deepEqual(erros(validateSteps(texto, opcoes)), [], campos);
  }
  exige(REGRA_WORK, registro(), [/na tarefa `pequeno`, os mesmos campos vão para o cabeçalho do `architecture\.md`, só quando há o que gravar/]);
  exige(WORK, secao(WORK, "Tarefa `pequeno`"), [/Respostas, subagentes e último commit vão para o cabeçalho do `architecture\.md`/]);
  exige(ARQUITETURA, secao(ARQUITETURA, "Passos (se aplicável)"), [/vai para o cabeçalho deste documento/]);
  exige(EPLAN, read(EPLAN), [/O registro da execução .+ vai para o cabeçalho dele\./]);
});

test("retomada: dado sensível na resposta vira [removido]", () => {
  exige(REGRA_WORK, registro(), [/E-mail, senha ou token na resposta vira `\[removido\]`, em qualquer lugar onde ela for gravada\./]);
});

test("retomada: resposta gravada é usada sem nova pergunta", () => {
  exige(WORK, secao(WORK, "1.1 Carregar Arquivos"), [
    /\*\*O que já foi respondido não é perguntado de novo\.\*\* Antes de qualquer pergunta deste comando, veja `Respondido durante a execução:`/,
    /use-a e diga em uma linha que a usou/,
    /\(na tarefa `pequeno`, no do `architecture\.md`\)/,
  ]);
});

test("retomada: subagente enviado é conferido antes de enviar outro", () => {
  exige(REGRA, secao(REGRA, "Subagente que não voltou"), [
    /não mande outro ainda/,
    /Ainda roda: espere\./,
    /Não deixou nada: troque por `não voltou` e só então envie outro\./,
  ]);
});

test("retomada: o eng.work confere depois do Gate 0", () => {
  const texto = secao(WORK, "1.1 Carregar Arquivos");
  exige(WORK, texto, [/Com os arquivos lidos, e antes da 1\.2, leia `\$IDE\/rules-on-demand\/engineering\/eng\.reconcile-rules\.md` e siga-a\./]);
  exige(REGRA, secao(REGRA, "Quando conferir"), [/\*\*No início do comando\*\*, depois do Gate 0/]);
  // As três leituras que os três comandos fazem; sem uma delas, a conferência fica cega para aquele ponto.
  exige(REGRA, secao(REGRA, "O que ler"), [
    /^\| Branch atual e a gravada .+ \| `git branch --show-current` \|$/m,
    /^\| Mudanças sem commit \| `git status --porcelain --untracked-files=all` \|$/m,
    /^\| Commits da entrega sobre a `Branch base:` \| `git log --oneline origin\/\{Branch base\}\.\.HEAD` \(sem a remota, a base local\) \|$/m,
    /Na correção do `debug-report\.md` e na manutenção de robô, .+ confira só a branch e as mudanças sem commit\./,
  ]);
});

test("retomada: conversa resumida pede a releitura do plano e a conferência", () => {
  exige(REGRA, secao(REGRA, "Quando conferir"), [/\*\*Sempre que a conversa for resumida\*\* no meio do comando: releia o `plan\.md` e faça a conferência antes do próximo passo\./]);
  exige(WORK, secao(WORK, "1.1 Carregar Arquivos"), [/\*\*sempre que a conversa for resumida\*\*: nesse caso, releia o `plan\.md` e confira de novo antes do próximo passo\./]);
});

test("retomada: as escolhas são mostradas, sem pergunta", () => {
  exige(WORK, secao(WORK, "1.3 Escolhas do início"), [
    /Retomada com escolhas já gravadas: não pergunte\. Mostre `Sigo com: \{resumo das três escolhas\}\. Para mudar, é só dizer\.` e siga\./,
  ]);
  exige(REGRA, secao(REGRA, "O que fazer"), [/\*\*Tudo de acordo:\*\* mostre uma linha e siga, sem nenhuma pergunta:/]);
  exige(TRANSICOES, read(TRANSICOES), [/numa retomada, mostre-as em uma linha e siga, sem perguntar\./]);
  for (const arquivo of [WORK, TRANSICOES, "rules-on-demand/engineering/eng.pre-pr-rules.md"]) {
    assert.doesNotMatch(read(arquivo), /Manter as escolhas/, `${arquivo} ainda pergunta se mantém as escolhas. ${DE_PROPOSITO}`);
  }
});

test("retomada: o eng.pre-pr confere antes das rodadas e não corrige o plano", () => {
  const texto = read(PRE_PR);
  assert.ok(texto.indexOf("\n## Conferência com o git\n") < texto.indexOf("\n## Rodadas\n"), DE_PROPOSITO);
  exige(PRE_PR, secao(PRE_PR, "Conferência com o git"), [
    /Em toda rodada, depois do Gate 0 .+ leia `\$IDE\/rules-on-demand\/engineering\/eng\.reconcile-rules\.md` e siga-a\. Aqui ela só mostra: o `plan\.md` não muda\./,
  ]);
});

test("retomada: o eng.pre-pr para só no arquivo fora do plano", () => {
  exige(PRE_PR, secao(PRE_PR, "Conferência com o git"), [
    /\*\*Casa com a entrega:\*\* .+ Siga, com o aviso de sempre/,
    /\*\*Não casa:\*\* pare, liste os arquivos e pergunte com `AskUserQuestion`/,
    /Nada é descartado nem commitado por este comando\./,
  ]);
  exige(GUIA_PRE_PR, read(GUIA_PRE_PR), [/Se o arquivo sem commit não está no plano nem numa lacuna da rodada anterior, o comando para, lista e pergunta/]);
});

test("retomada: o eng.pr confere antes do push", () => {
  const texto = read(PR);
  const conferencia = texto.indexOf("**Conferência com o git.** Antes de rodar qualquer comando abaixo, leia `$IDE/rules-on-demand/engineering/eng.reconcile-rules.md`");
  assert.ok(conferencia !== -1 && conferencia < texto.indexOf("### 1.1 Executar Testes"), `${PR}: a conferência vem antes dos testes. ${DE_PROPOSITO}`);
  assert.ok(conferencia < texto.indexOf("## Fase 3: Push"), DE_PROPOSITO);
});

test("retomada: o eng.pr não troca de branch sozinho", () => {
  const fase = secao(PR, "Fase 2: Verificar Branch");
  assert.doesNotMatch(fase, /git (checkout|switch)/, `${PR} troca de branch na Fase 2. ${DE_PROPOSITO}`);
  exige(PR, fase, [/^\| É outra, mesmo com o `\{TASK_MANAGER_KEY\}` no nome \| \*\*Pare e pergunte\*\*/m]);
});

test("retomada: o eng.pr pergunta antes de commitar", () => {
  const texto = secao(PR, "2.3 Verificar Commits");
  exige(PR, texto, [
    /com qualquer escolha da Fase 0, inclusive "Publicar sem revisar o texto"/,
    /^- \*\*Commitar e incluir no PR:\*\*/m,
    /^- \*\*Deixar fora do PR:\*\*/m,
    /^- \*\*Parar aqui:\*\*/m,
    /Nunca commite nem descarte sem essa resposta\./,
  ]);
  assert.ok(texto.indexOf("AskUserQuestion") < texto.indexOf("git commit"), `${PR}: a pergunta vem antes do commit. ${DE_PROPOSITO}`);
  exige(REGRA_PR, read(REGRA_PR), [/Ajuste fora do `eng\.work` é listado e perguntado/]);
});

test("retomada: a Fase 7.2 do eng.pr continua igual", () => {
  for (const [onde, texto] of [[PR, secao(PR, "7.2 Registrar o esforço")], [DAILY, read(DAILY)]]) {
    for (const campo of [...CAMPOS, "eng.reconcile-rules"]) {
      assert.ok(!texto.includes(campo), `${onde}: o daily.md não usa "${campo}". ${DE_PROPOSITO}`);
    }
  }
  // O texto inteiro da 7.2. Mudou de propósito, em outra tarefa? Troque o hash pelo que a falha mostra.
  assert.equal(
    createHash("sha256").update(secao(PR, "7.2 Registrar o esforço").trim()).digest("hex").slice(0, 12),
    "2c0c3f6f02ea",
    `${PR}: a Fase 7.2 (daily.md) mudou. ${DE_PROPOSITO}`
  );
  exige(PR, secao(PR, "7.2 Registrar o esforço"), [/\*\*só na sessão, nunca publicado\*\*/, /\*\*Gere sempre\*\*, com ou sem PR publicado/]);
});

test("retomada: plano concluído com prova falhando ou sem verificação volta ao eng.work", () => {
  const linhas = read(RETOMADA).split("\n").filter((l) => l.startsWith("| "));
  const posicao = (inicio) => {
    const i = linhas.findIndex((l) => l.startsWith(inicio));
    assert.notEqual(i, -1, `${RETOMADA} sem a linha "${inicio}". ${DE_PROPOSITO}`);
    return i;
  };
  const nova = posicao("| Plano concluído (na tarefa pequena, todos os passos), sem gate-checklist.md, e uma destas: proofs.md com falha; ou sem verification.md");
  assert.match(linhas[nova], /\| \/eng\.work \{KEY\}, que retoma o fim do plano/);
  assert.match(linhas[nova], /Prova: que não seja só manual: e o architecture\.md tem CA-NN/);
  // Vale a primeira linha que bate: a nova fica depois da fase pendente da tarefa pequena e antes das que mandam ao /eng.pre-pr.
  assert.ok(nova > posicao("| tamanho pequeno no context.md, architecture.md aprovado, sem plan.md, com passo pendente"), DE_PROPOSITO);
  assert.ok(nova < posicao("| tamanho pequeno no context.md, sem plan.md, com todos os passos"), DE_PROPOSITO);
  assert.ok(nova < posicao("| Plano concluído, sem gate-checklist.md ou com semáforo"), DE_PROPOSITO);
});

test("retomada: o eng.work retoma o fim do plano só no que falta", () => {
  exige(WORK, secao(WORK, "1.2 Identificar Fase Atual"), [
    /\*\*Todas `\[Completada ✅\]` e nada por implementar\*\* .+ Pule a 1\.3, mostre as escolhas gravadas e vá à 6\.2, só no que falta/,
    /provas do plano inteiro, se o `proofs\.md` não existe, tem falha, não é do `plano inteiro` ou não é do `HEAD`;/,
    /verificação independente, se não há `verification\.md`/,
  ]);
  exige(WORK, secao(WORK, "6.2 Se Todas"), [/Numa retomada do fim do plano \(1\.2\), faça só o que falta\./]);
});

test("retomada: o bloco do warm-up mantém as mesmas seções", () => {
  const bloco = read(RETOMADA).replace(/<!--[\s\S]*?-->/g, "");
  assert.deepEqual(bloco.match(/^##+ .+$/gm), [
    "## Retomada ({AAAA-MM-DD})",
    "### Atividade",
    "### Decisões vigentes",
    "### O que foi feito",
    "### Onde parou",
    "### Pendências",
    "### O que mudou depois",
    "### Contexto técnico",
    "### Próximo comando",
  ]);
});

test("retomada: o guia do eng.work explica a retomada e as paradas", () => {
  exige(GUIA_WORK, secao(GUIA_WORK, "Retomar de onde parou"), [
    ...CAMPOS.map((c) => new RegExp(`\\| \`${c}:\` \\|`)),
    /\*\*Se tudo concorda, mostra uma linha e segue, sem perguntar\.\*\*/,
    /^\| Arquivo sem commit que não é da fase atual \| Para, lista e pergunta/m,
    /Ele nunca descarta nem guarda à parte/,
  ]);
  exige(GUIA_WORK, secao(GUIA_WORK, "Perguntas que ele faz"), [/numa retomada ele só as mostra e segue/]);
});

test("retomada: o guia do eng.pr explica a pergunta antes do commit", () => {
  exige(GUIA_PR, secao(GUIA_PR, "Perguntas que ele faz"), [
    /\*\*Só quando há mudança sem commit:\*\*.+\*\*Commitar e incluir no PR\*\*, \*\*Deixar fora do PR\*\* ou \*\*Parar aqui\*\*/,
  ]);
  exige(GUIA_PR, secao(GUIA_PR, "Como funciona"), [/Em outra branch, para e pergunta, antes mesmo dos testes; não troca sozinho/]);
});

// Pontos que o ensaio da 3.1 mostrou ambíguos: o agente parou ou seguiu certo, mas sem apoio do texto.
test("retomada: as listas de paradas citam a diferença com o git", () => {
  exige(WORK, secao(WORK, "1.3 Escolhas do início"), [/uma diferença com o git que a conferência da 1\.1 manda perguntar e um defeito que já existia \*\*param\*\* a execução/]);
  exige(REGRA_WORK, secao(REGRA_WORK, "Interação com Usuário"), [/uma diferença com o git que a `eng\.reconcile-rules\.md` manda perguntar\./]);
});

test("retomada: incluir o arquivo na tarefa já é a aprovação da mudança", () => {
  exige(REGRA, secao(REGRA, "Mudança que casa"), [
    /"Fazem parte da tarefa" já é a aprovação dessa mudança: acrescente os arquivos ao "Onde fazer" da tarefa e troque a linha `Aprovado em:`/,
    /Sem resposta, não siga\./,
  ]);
});

test("retomada: sha que não existe conta como fora da branch, e campo atrasado é atualizado", () => {
  exige(REGRA, read(REGRA), [
    /saída diferente de 0, inclusive o erro de sha que não existe: não está mais na branch/,
    /\*\*`Último commit:` atrasado\*\* .+ não é desacordo por si só: no `eng\.work`, atualize o campo com o commit mais recente\./,
    /Resolvida a diferença, feche com a mesma linha/,
    /Registre nos comentários da fase: `- \*\*Atenção\*\*: já estava no commit \{sha\}/,
  ]);
});

test("retomada: a fase começada fica em progresso em qualquer execução", () => {
  exige(WORK, secao(WORK, "1.2 Identificar Fase Atual"), [/Ao começar uma fase, em qualquer execução, marque-a `\[Em Progresso ⏰\]`/]);
});
