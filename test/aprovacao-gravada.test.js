// Guarda a aprovação gravada no documento (#295): a regra nas transições, a linha nos templates,
// a exigência no Gate 0.4 e quem a grava em cada comando.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "A aprovação gravada é guardada de propósito (#295): ao mudar o texto, atualize regras, workflows, templates, guias e este teste juntos.";

const TRANSICOES = "rules-on-demand/engineering/eng.transitions-rules.md";
const ARQUITETURA = "templates/engineering/architecture-template.md";
const PLANO = "templates/engineering/plan-template.md";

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

const regra = () => secao(TRANSICOES, "Aprovação gravada");
const AGUARDANDO = "> **Aprovado em:** — (aguardando aprovação)";
const cabecalho = (arquivo) => read(arquivo).split("\n---\n")[0];

test("transições: a resposta é gravada no mesmo turno, com nome, data e resposta", () => {
  exige(TRANSICOES, secao(TRANSICOES, "Obrigatório"), [
    /3\. \*\*A resposta é a aprovação, e é gravada na hora\.\*\*.*No mesmo turno, e antes de chamar o próximo comando, grave a resposta/,
  ]);
  exige(`${TRANSICOES} (Aprovação gravada)`, regra(), [
    /\| A pessoa aprovou \| `> \*\*Aprovado em:\*\* \{AAAA-MM-DD\} por \{nome\}: "\{resposta\}"` \|/,
    /tal como foi dado.*vira `\[removido\]`/,
    /Só nasce de uma resposta da pessoa\.\*\* Nunca grave.*por dedução, por silêncio ou porque o `Status:`/,
    /"Ajustar…" e "Parar aqui para revisar" não gravam/,
    /Não é o Sim da regra de ouro: push, PR, comentário e publicação continuam perguntando/,
  ]);
});

test("transições: Advisor com autonomia alta grava que não houve aprovação explícita", () => {
  exige(`${TRANSICOES} (Aprovação gravada)`, regra(), [
    /\| Advisor com autonomia `alta`, sem pergunta à pessoa \| `> \*\*Aprovado em:\*\* sem aprovação explícita \(autonomia alta, Advisor\)` \|/,
    /Questão nova decidida pelo Advisor.*com autonomia `alta`, a linha antiga dá lugar à terceira forma, sem pergunta; com `média` ou `baixa`, valem os três passos/,
  ]);
});

test("transições: documento aprovado que muda perde a linha e pede de novo", () => {
  exige(`${TRANSICOES} (Aprovação gravada)`, regra(), [
    /\| `architecture\.md` \| Escopo, critérios de aceite, componentes, decisões e questões em aberto \|/,
    /\| `plan\.md` \| Criar, tirar ou reordenar fase ou tarefa; mudar o que, onde ou como fazer/,
    /1\. Pare, mesmo com "Todas de uma vez"/,
    /2\. Faça \*\*uma pergunta só\*\*: \*\*"Aprovar a mudança em \{documentos\}\?"\*\*/,
    /3\. Com a aprovação, mude o texto e troque a linha antiga pela nova.*Sem ela, nada muda e a linha antiga fica/,
  ]);
});

test("transições: status, comentários e escolhas não contam como mudança", () => {
  const linha = regra().split("\n").find((l) => l.startsWith("| `plan.md` |"));
  const naoConta = linha.split("|")[3];
  exige(`${TRANSICOES} (Não conta)`, naoConta, [
    /Status, comentários de fase/,
    /`Execução:`, `Commits:`, `Depois do work:`/,
    /nome real do teste/,
    /variante detalhada do `Run`/,
    /`\(a conferir\)`/,
  ]);
});

test("transições: o nome é o USER até o @", () => {
  exige(`${TRANSICOES} (Aprovação gravada)`, regra(), [
    /`\{nome\}`:\*\* o `USER` do `ENV\.md` até o `@` \(sem `@`, inteiro\)\. Nunca o e-mail/,
  ]);
});

test("templates: architecture e plan nascem aguardando aprovação", () => {
  for (const arquivo of [ARQUITETURA, PLANO]) {
    const linhas = cabecalho(arquivo).split("\n").filter((l) => l.startsWith("> **Aprovado em:**"));
    assert.equal(linhas.length, 1, `${arquivo}: a linha "Aprovado em:" tem de aparecer uma vez. ${DE_PROPOSITO}`);
    assert.doesNotMatch(linhas[0], /[{}]/, `${arquivo}: a linha não pode nascer com texto entre chaves. ${DE_PROPOSITO}`);
    exige(arquivo, cabecalho(arquivo), [/eng\.transitions-rules\.md`, "Aprovação gravada"/]);
  }
});

test("os templates usam a forma da linha definida nas transições", () => {
  assert.ok(regra().includes(`\`${AGUARDANDO}\``), `${TRANSICOES} sem a forma "aguardando". ${DE_PROPOSITO}`);
  for (const arquivo of [ARQUITETURA, PLANO]) {
    const linha = cabecalho(arquivo).split("\n").find((l) => l.startsWith("> **Aprovado em:**"));
    assert.equal(linha.trimEnd(), AGUARDANDO, `${arquivo}. ${DE_PROPOSITO}`);
  }
});

const GATE = "rules-on-demand/engineering/eng.gate0-rules.md";
const START = "workflows/engineering/eng.start.md";
const PLAN = "workflows/engineering/eng.plan.md";
const REGRA_START = "rules-on-demand/engineering/eng.start-rules.md";
const gate04 = () => secao(GATE, "Regra 0.4");

test("Gate 0.4: eng.plan exige o architecture.md aprovado", () => {
  exige(`${GATE} (0.4)`, gate04(), [
    /Antes da Fase 0, leia a linha `Aprovado em:`/,
    /\| `eng\.plan` \| `architecture\.md` \|/,
    /Aguardar a resposta antes de prosseguir/,
  ]);
  exige(PLAN, secao(PLAN, "Pré-requisitos"), [/\*\*DEVE ter a aprovação gravada\*\*.*Regra 0\.4/]);
});

test("Gate 0.4: eng.work exige o plan.md aprovado", () => {
  exige(`${GATE} (0.4)`, gate04(), [
    /\| `eng\.work` \| `plan\.md` \|/,
    /mostre o aviso, o resumo do documento e o link dele/,
    /\*\*Aprovar e continuar:\*\* grave a linha e siga/,
    /\*\*Parar aqui para revisar:\*\* nada é gravado e o comando termina/,
  ]);
});

test("Gate 0.4: sessão antiga avisa, pergunta uma vez e grava", () => {
  exige(`${GATE} (0.4)`, gate04(), [
    /\*\*Não passa:\*\* sem a linha, com "—" ou com texto entre chaves.*mesmo com `Status: ✅ Aprovado`.*sessão criada antes desta regra/,
    /⚠️ \{documento\} sem aprovação gravada/,
    /Com ela gravada, a pergunta não se repete, nem numa retomada/,
  ]);
});

test("Gate 0.4: aceita a linha do Advisor e avisa", () => {
  exige(`${GATE} (0.4)`, gate04(), [
    /Também passa `sem aprovação explícita \(autonomia alta, Advisor\)`, com um aviso: `ℹ️ \{documento\} seguiu sem aprovação explícita/,
  ]);
});

test("Gate 0.4: sem plan.md, vale o documento que autorizou", () => {
  exige(`${GATE} (0.4)`, gate04(), [
    /\| `eng\.work` sem `plan\.md` \|.*`debug-report\.md` com próximo passo `\/eng\.work`.*`architecture\.md` com a seção "Robô"/,
    /O documento não existe:\*\* esta regra não se aplica; vale o pré-requisito/,
  ]);
});

test("eng.start e eng.plan gravam a aprovação antes do próximo comando", () => {
  exige(START, secao(START, "5.2 Iteração"), [
    /grave primeiro a linha `Aprovado em:`.*"Aprovação gravada"\); só depois, com "seguir", chame o `\/eng\.plan/,
  ]);
  exige(PLAN, secao(PLAN, "Fase 4: Validação"), [
    /grave a linha `Aprovado em:` no cabeçalho do `plan\.md`.*antes de chamar o `\/eng\.work` ou de terminar/,
  ]);
  exige(REGRA_START, secao(REGRA_START, "Fase de Aprovação"), [/Gravar a linha `Aprovado em:`.*e só então informar/]);
});

test("eng.start: Advisor com autonomia alta grava a forma própria", () => {
  exige(START, secao(START, "5.2 Iteração"), [
    /Quando seguir sem perguntar, grave `sem aprovação explícita \(autonomia alta, Advisor\)` antes de chamar o `eng\.plan`: nunca um nome ou uma resposta que ninguém deu/,
  ]);
});

test("eng.plan e mudança de critério pedem a nova aprovação", () => {
  exige(PLAN, secao(PLAN, "Fase 4: Validação"), [/"Mudança depois da aprovação" de `eng\.transitions-rules\.md`, com uma pergunta só/]);
  exige(REGRA_START, secao(REGRA_START, "Critérios de aceite"), [
    /só com o ok do usuário, que é também a nova aprovação dos documentos que mudam e troca a linha `Aprovado em:`/,
  ]);
});

test("só o eng.plan e o eng.work aplicam a Regra 0.4", () => {
  const cita = (cmd) => /Gate 0[\s\S]*?0\.4/.test(read(`rules-on-demand/engineering/eng.${cmd}-rules.md`).split("\n---\n")[1]);
  assert.deepEqual(["plan", "work", "pre-pr", "pr"].filter(cita), ["plan", "work"], DE_PROPOSITO);
  exige(`${GATE} (0.4)`, gate04(), [/O `eng\.pre-pr` e o `eng\.pr` não aplicam esta regra/]);
  exige(TRANSICOES, secao(TRANSICOES, "Transições"), [
    /\| `eng\.plan`, `eng\.work` \| Início, só com o documento da etapa anterior sem aprovação gravada.*\| Aprovar e continuar · Parar aqui para revisar \|/,
  ]);
});

const WORK = "workflows/engineering/eng.work.md";
const DEBUG = "workflows/engineering/eng.debug.md";
const ROBO = "workflows/engineering/eng.rpa.robot.md";
const RELATORIO = "templates/engineering/debug-report-template.md";

test("eng.work: mudar o que foi aprovado pede nova aprovação", () => {
  exige(WORK, secao(WORK, "5.2 Adicionar Comentários"), [
    /pede a nova aprovação \*\*antes\*\* da mudança, mesmo com "Todas de uma vez": siga "Mudança depois da aprovação"/,
    /Sem a aprovação, o plano fica como está/,
  ]);
  exige(WORK, read(WORK), [
    /trocar o tipo da prova ou o que ela confere é desvio do plano \(5\.2\) e pede o ok do usuário, que é a nova aprovação/,
    /Advisor com autonomia `alta`: a forma própria, sem pergunta; nos demais casos, a nova aprovação/,
  ]);
});

test("eng.work: marcar tarefa e comentar mantém a linha", () => {
  exige(WORK, secao(WORK, "5.1 Marcar Fase como Concluída"), [
    /\*\*A linha `Aprovado em:` do `plan\.md` não muda aqui\.\*\* Marcar status, escrever comentários e registrar as escolhas/,
  ]);
});

test("eng.work: sem plan.md, segue com a correção aprovada", () => {
  exige(WORK, secao(WORK, "Se faltar o plan.md"), [
    /o Gate 0\.4.*confere a aprovação.*`debug-report\.md` com próximo passo `\/eng\.work`.*`architecture\.md` com a seção "Robô"/,
    /Fora deles, não prossiga sem o plano/,
  ]);
});

test("eng.debug: a correção trivial é aprovada e gravada no debug-report.md", () => {
  exige(DEBUG, secao(DEBUG, "Passo 4"), [
    /Correção trivial.*\*\*"Aprovar a correção\?"\*\* → \*\*Aprovar a correção e parar aqui \(como hoje\)\*\* \/ \*\*Aprovar e seguir para o `\/eng\.work`\*\* \/ \*\*Ajustar a correção\*\*/,
    /grave a linha `Aprovado em:` na seção "Próximo passo" do `debug-report\.md`.*antes de chamar o `\/eng\.work/,
    /Correção com alternativas ou risco.*Aqui não há pergunta/,
  ]);
  assert.ok(secao(RELATORIO, "Próximo passo").includes(`\n${AGUARDANDO}\n`), `${RELATORIO}. ${DE_PROPOSITO}`);
  exige(TRANSICOES, secao(TRANSICOES, "Transições"), [/\| `eng\.debug` \| Fim, só na correção trivial.*\| "Aprovar a correção\?" \|/]);
});

test("eng.rpa.robot: grava a aprovação nos dois modos", () => {
  const frases = read(ROBO).match(/grave a linha `Aprovado em:` no cabeçalho do `architecture\.md` antes de seguir/g) ?? [];
  assert.equal(frases.length, 2, `${ROBO}: criar e manter gravam a linha. ${DE_PROPOSITO}`);
});

test("todo caminho sem plan.md grava a linha no documento que o gate lê", () => {
  const linha = gate04().split("\n").find((l) => l.startsWith("| `eng.work` sem `plan.md` |"));
  exige(`${GATE} (0.4)`, linha, [/`debug-report\.md`.*`eng\.debug`/, /`architecture\.md` com a seção "Robô".*`eng\.rpa\.robot`/]);
  exige(DEBUG, secao(DEBUG, "Passo 4"), [/grave a linha `Aprovado em:`.*do `debug-report\.md`/]);
  // A manutenção do robô é o modo que chama o eng.work direto, e o architecture.md dela tem a seção que o gate procura.
  exige(`${ROBO} (U2.5)`, secao(ROBO, "Fase U2.5"), [/\| \*\*Robô\*\* \|/, /o `\/eng\.work` a exige, porque aqui não há `plan\.md`/]);
});
