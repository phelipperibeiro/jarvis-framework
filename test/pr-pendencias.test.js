// O /eng.pr aproveita as provas do commit atual e mostra o que a sessão tem em aberto antes do push (#308).
// Guarda o texto: a prosa não tem teste de comportamento. Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildReport } from "../bin/lib/proofs/report.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const PR = "workflows/engineering/eng.pr.md";
const REGRA = "rules-on-demand/engineering/eng.pr-rules.md";
const TRANSICOES = "rules-on-demand/engineering/eng.transitions-rules.md";
const SKILL = "skills/eng-global-pr/SKILL.md";
const GUIA = "docs/engenharia/eng.pr.md";

const FASE_1 = "Fase 1: Validação Pré-PR";
const PROVAS = "1.1 Executar Testes, Build, Tipos e Lint";
const PENDENCIAS = "1.3 Pendências";

const DE_PROPOSITO =
  "Guardado de propósito (#308): ao mudar o texto, atualize workflow, regras, skill, guia e este teste juntos.";

// Trecho de um título até o próximo do mesmo nível ou acima. Dentro de um bloco de código, "# …" não é título.
function secao(arquivo, titulo) {
  const linhas = read(arquivo).split("\n");
  let codigo = false;
  const niveis = linhas.map((l) => {
    if (/^\s*```/.test(l)) codigo = !codigo;
    return codigo ? 0 : (l.match(/^(#+) /)?.[1].length ?? 0);
  });
  const inicio = linhas.findIndex((l, i) => niveis[i] && l.replace(/^#+ /, "") === titulo);
  assert.notEqual(inicio, -1, `${arquivo} sem a seção "${titulo}". ${DE_PROPOSITO}`);
  const fim = niveis.findIndex((n, i) => i > inicio && n && n <= niveis[inicio]);
  return linhas.slice(inicio, fim === -1 ? undefined : fim).join("\n");
}

function exige(onde, texto, frases) {
  for (const frase of frases) assert.match(texto, frase, `${onde} sem ${frase}. ${DE_PROPOSITO}`);
}

function linha(onde, texto, comeco) {
  const achada = texto.split("\n").find((l) => l.trimStart().startsWith(comeco));
  assert.ok(achada, `${onde} sem a linha "${comeco}". ${DE_PROPOSITO}`);
  return achada;
}

test("eng.pr: proofs.md verde e em dia dispensa rodar", () => {
  const emDia = linha(PR, secao(PR, PROVAS), "- **Está em dia e verde:**");
  exige(PR, emDia, [
    /o `Escopo:` é `plano inteiro`, o `Resultado:` é ✅/,
    /o `Commit:` é o `HEAD` e a linha "Mudança sem commit" diz `nenhuma`/,
    /Use o resultado gravado e não rode nada do que as provas cobrem/,
  ]);
  // Os rótulos citados são os que o `jarvis eng-global-proofs` grava.
  const repo = { name: "api", folder: "." };
  const proofs = buildReport({
    key: "1",
    scope: "plano inteiro",
    date: new Date(0),
    advisor: false,
    run: {
      code: 0,
      results: [],
      executions: [{ repo, cwd: "/x", command: "t", build: false, ok: true, label: "passou", result: { tail: [], ms: 1 } }],
    },
    git: new Map([["/x", { commit: "abc", changes: [] }]]),
  });
  for (const rotulo of [/\*\*Escopo:\*\* plano inteiro/, /\*\*Resultado:\*\* ✅/, /\*\*Commit:\*\* `abc`/, /\*\*Mudança sem commit:\*\* nenhuma/])
    assert.match(proofs, rotulo);
});

test("eng.pr: proofs.md ausente ou desatualizado refaz as provas uma vez", () => {
  const provas = secao(PR, PROVAS);
  exige(PR, linha(PR, provas, "- **Não está em dia, ou não existe:**"), [/rode `jarvis eng-global-proofs \{TASK_MANAGER_KEY\}` uma vez e mostre a linha de resultado/]);
  exige(PR, linha(PR, provas, "- **Fora das provas:**"), [
    /nenhuma prova usa o `Run` de um repositório tocado, rode-o uma vez/,
    /não tem prova nenhuma ou só tem prova `manual:`, rode também o `Build`/,
  ]);
});

test("eng.pr: sem Prova, sem o comando ou com saída 2 roda Run e Build como hoje", () => {
  const provas = secao(PR, PROVAS);
  exige(PR, linha(PR, provas, "- **Sem `Prova:` no plano, sem o comando**"), [
    /`eng-global-proofs` não aparece em `jarvis --help`/,
    /com saída 2:\*\* siga o caminho abaixo/,
    /ℹ️ Provas não conferidas pelo jarvis eng-global-proofs/,
    /Plano sem aprovação não é aprovado aqui/,
  ]);
  const caminho = provas.indexOf("**Caminho sem as provas.** Rode os comandos do cabeçalho do `plan.md`");
  assert.ok(caminho > provas.indexOf("- **Sem `Prova:` no plano"), `${PR}: o caminho de hoje vem depois das provas. ${DE_PROPOSITO}`);
});

test("eng.pr: prova ou Build vermelho para antes do push, sem opção de seguir", () => {
  const vermelho = linha(PR, secao(PR, PROVAS), "- **Prova ou comando do `Build` vermelho");
  exige(PR, vermelho, [/no que foi lido ou no que rodou/, /pare aqui, antes do push/, /a 1\.3 não oferece seguir com ele/, /Depois da correção \(1\.2\), volte ao começo da Fase 1/]);
  exige(PR, secao(PR, PENDENCIAS), [/^Com as provas verdes, junte/m]);
});

test("eng.pr: a mudança sem commit é perguntada antes das provas e só uma vez", () => {
  const fase = secao(PR, FASE_1);
  const pergunta = fase.indexOf("Se houver mudança sem commit, faça agora a pergunta da 2.3");
  assert.ok(pergunta !== -1 && pergunta < fase.indexOf(`### ${PROVAS}`), `${PR}: a pergunta vem antes das provas. ${DE_PROPOSITO}`);
  exige(PR, secao(PR, "2.3 Verificar Commits da Branch"), [
    /\*\*Esta pergunta é feita no começo da Fase 1\*\*, antes das provas/,
    /só pergunte de novo se surgiu mudança depois dela/,
    /se a resposta gerar commit, volte à 1\.1/,
  ]);
  exige(REGRA, secao(REGRA, FASE_1), [/\*\*Mudança sem commit:\*\* perguntada primeiro, antes das provas/]);
});

test("eng.pr: a conferência vale para cada repositório que a branch altera", () => {
  const provas = secao(PR, PROVAS);
  exige(PR, provas, [/veja o `proofs\.md` da sessão, para todos os repositórios que a branch altera/]);
  exige(PR, linha(PR, provas, "- **Está em dia e verde:**"), [/em cada repositório, o `Commit:`/]);
});

test("eng.pr: código deixado fora do PR fica registrado no pull-request.md", () => {
  exige(PR, linha(PR, secao(PR, "2.3 Verificar Commits da Branch"), "- **Deixar fora do PR:**"), [
    /registre os arquivos em "Pendências aceitas" \(4\.1\)/,
  ]);
  exige(PR, aceitas(), [/As provas rodaram com arquivos fora do PR: \{lista\}/]);
});

// Da regra "Pendências aceitas" até a escolha do template, na geração do pull-request.md.
function aceitas() {
  const texto = read(PR);
  const inicio = texto.indexOf("**Pendências aceitas.**");
  const fim = texto.indexOf("Template, nesta ordem (o primeiro que existir):");
  assert.ok(inicio !== -1 && inicio < fim, `${PR}: "Pendências aceitas" vem antes do template. ${DE_PROPOSITO}`);
  return texto.slice(inicio, fim);
}

test("eng.pr: fase aberta, achado aberto e 🔴 sem decisão saem numa lista, com o comando de cada um", () => {
  const pendencias = secao(PR, PENDENCIAS);
  for (const [comeco, arquivo, comando] of [
    ["| Fase ou tarefa", "`plan.md`", "`/eng.work {TASK_MANAGER_KEY}`"],
    ["| Achado `aberto`", "`verification.md`", "`/eng.work {TASK_MANAGER_KEY}`"],
    ["| Lacuna 🔴 sem decisão", "`gate-checklist.md`", "`/eng.pre-pr {TASK_MANAGER_KEY}`"],
    ["| Lacuna 🔴 com `🔧 Corrigir`", "`gate-checklist.md`", "`/eng.pre-pr {TASK_MANAGER_KEY}`"],
  ]) {
    const l = linha(PR, pendencias, comeco);
    assert.ok(l.includes(arquivo) && l.endsWith(`| ${comando} |`), `${PR}: "${comeco}" sem ${arquivo} ou ${comando}. ${DE_PROPOSITO}`);
  }
  exige(PR, linha(PR, pendencias, "| Fase ou tarefa"), [/na tarefa `pequeno`, passo\) que não está `\[Completada ✅\]`/]);
  exige(PR, pendencias, [/Cada fase aberta conta como uma pendência/, /liste todas numa mensagem só, uma por linha, com o comando que resolve cada uma/]);
  // As colunas citadas existem nos documentos que os comandos gravam.
  assert.match(read("templates/engineering/verification-template.md"), /\| Fechado em \|/);
});

test("eng.pr: a pergunta das pendências é uma só, com os mesmos rótulos da tabela de transições", () => {
  const pendencias = secao(PR, PENDENCIAS);
  const pergunta = "Restam {n} pendências sem resposta. Como seguir?";
  const opcoes = ["Parar aqui para resolver", "Seguir e registrar no PR (como hoje)"];
  assert.equal(pendencias.split(pergunta).length - 1, 1, `${PR}: uma pergunta só. ${DE_PROPOSITO}`);
  assert.deepEqual([...pendencias.matchAll(/^ {4}- \*\*(.+?):\*\*/gm)].map((m) => m[1]), opcoes, DE_PROPOSITO);
  exige(PR, pendencias, [/\*\*Alguma sem resposta:\*\* faça \*\*uma\*\* pergunta com `AskUserQuestion`, com qualquer escolha da Fase 0/]);
  const transicao = linha(TRANSICOES, read(TRANSICOES), "| `eng.pr` | Fase 1.3");
  assert.ok(transicao.includes(`"${pergunta}"`) && transicao.endsWith(`| ${opcoes.join(" · ")} |`), `${TRANSICOES}: ${DE_PROPOSITO}`);
});

test("eng.pr: pendência com resposta gravada não é perguntada de novo", () => {
  const pendencias = secao(PR, PENDENCIAS);
  exige(PR, linha(PR, pendencias, "| Achado `aberto`"), [/`Respondido durante a execução:` cita o número do achado/]);
  exige(PR, linha(PR, pendencias, "| Lacuna 🔴 com `🔧 Corrigir`"), [/O relatório tem a aprovação gravada/, /marcada para corrigir, sem confirmação/]);
  exige(PR, pendencias, [
    /\*\*Todas já respondidas:\*\* siga, sem perguntar de novo/,
    /citando só as que não têm resposta/,
    /`👍 Aceitar: motivo` já está decidida e não entra na lista/,
    /Na dúvida se a resposta gravada é daquela pendência, ela não vale: pergunte/,
  ]);
});

test("eng.pr: toda pendência que segue entra em Pendências aceitas, sem repetir o PR Brief", () => {
  exige(PR, secao(PR, PENDENCIAS), [/toda pendência da lista, perguntada agora ou já aceita, entra em "Pendências aceitas"/]);
  exige(PR, aceitas(), [
    /acrescente a seção `## Pendências aceitas` no fim do corpo, com qualquer template/,
    /uma linha por pendência/,
    /sem repetir o que já veio do PR Brief \(a pendência que está nos dois fica só nesta seção\), sem link da sessão e sem trecho de saída de comando/,
  ]);
  exige(REGRA, secao(REGRA, FASE_1), [/o que segue vai para "Pendências aceitas" do `pull-request\.md`/]);
});

test("eng.pr: sem pendência mostra uma linha e segue", () => {
  exige(PR, linha(PR, secao(PR, PENDENCIAS), "- **Nenhuma pendência:**"), [/`✅ Nenhuma pendência na sessão\.` e siga, sem pergunta/]);
  exige(PR, aceitas(), [/Sem nenhuma das duas, a seção não existe/]);
});

test("eng.pr: etapa pulada, prova manual e documento sem aprovação geram só aviso", () => {
  const pendencias = secao(PR, PENDENCIAS);
  const avisos = pendencias.slice(pendencias.indexOf("**Avisos**"));
  exige(PR, avisos, [
    /^\*\*Avisos\*\*, uma linha cada, sem pergunta e sem ir para o PR/,
    /sem `gate-checklist\.md`: `ℹ️ O \/eng\.pre-pr não rodou/,
    /prova `manual:` marcada `\(a conferir\)` no plano: `ℹ️ Provas manuais a conferir: \{tarefas\}\.`/,
    /^- `architecture\.md` ou `plan\.md` .*sem a aprovação gravada, ou com a forma do Advisor.*: `ℹ️ \{documento\} sem aprovação explícita\.`$/m,
  ]);
  assert.equal(avisos.split("\n").filter((l) => l.startsWith("- ")).length, 3, `${PR}: três avisos. ${DE_PROPOSITO}`);
});

test("eng.pr: sem resposta não há push nem PR", () => {
  const pendencias = secao(PR, PENDENCIAS);
  exige(PR, pendencias, [/Sem resposta, não há push nem PR\./, /\*\*Parar aqui para resolver:\*\* o comando termina, e nada é enviado/]);
  const texto = read(PR);
  assert.ok(texto.indexOf(`### ${PENDENCIAS}`) < texto.search(/^git push/m), `${PR}: as pendências vêm antes do push. ${DE_PROPOSITO}`);
});

test("eng-global-pr: chamado pelo eng.pr não roda os testes de novo", () => {
  const validacao = secao(SKILL, "1. Validação de Qualidade");
  exige(SKILL, linha(SKILL, validacao, "**Chamado pelo `/eng.pr`:**"), [/vale o resultado da Fase 1 dele/, /Não rode nada de novo/]);
  assert.ok(
    validacao.indexOf("**Usado sozinho**, execute as validações obrigatórias") < validacao.indexOf("Rode os comandos do cabeçalho"),
    `${SKILL}: sozinho, continua rodando. ${DE_PROPOSITO}`
  );
});

test("guia do eng.pr: explica as provas aproveitadas, as pendências e a pergunta", () => {
  exige(GUIA, read(GUIA), [
    /Com o `proofs\.md` verde, do plano inteiro e do commit atual, usa o resultado e não roda os testes; se ele falta ou está desatualizado, roda o `jarvis eng-global-proofs` uma vez/,
    /\*\*Só quando há pendência sem resposta:\*\*.*\*\*Parar aqui para resolver\*\* ou \*\*Seguir e registrar no PR \(como hoje\)\*\*/,
  ]);
  exige(GUIA, secao(GUIA, "Pendências antes do PR"), [
    /^\| Fase, tarefa ou passo não completado \| `\/eng\.work` \|$/m,
    /`verification\.md`/,
    /`gate-checklist\.md`/,
    /não é perguntado de novo/,
    /"Pendências aceitas" do PR/,
    /vermelho não é pendência/,
  ]);
});
