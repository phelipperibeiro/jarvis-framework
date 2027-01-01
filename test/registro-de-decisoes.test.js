// Guarda o registro das decisões difíceis de reverter (#298) nos textos: o eng.start cita e marca, o
// eng.spec-consolidate registra e o prod.pm-checker cobra. A numeração e a gravação têm testes próprios
// (decision-log.test.js, docs-storage.test.js). Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { DECISION_FIELDS, parseDecisions } from "../bin/lib/docs/decision-log.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "O registro de decisões é guardado de propósito (#298): ao mudar o texto, atualize template, regra, workflows, agentes e este teste juntos.";

const TEMPLATE = "templates/engineering/architecture-template.md";
const PRODUTO = "templates/engineering/central-product-template.md";
const REGRA = "rules-on-demand/engineering/eng.start-rules.md";
const START = "workflows/engineering/eng.start.md";
const CONSOLIDA = "workflows/engineering/eng.spec-consolidate.md";
const CONSOLIDADOR = "agents/engineering/eng.docs-consolidator.agent.md";
const PM = "agents/product/prod.pm-checker.md";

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

const regra = () => secao(REGRA, "Registro de decisões");
const passo = (n) => secao(CONSOLIDA, `Passo ${n}:`);

test("registro de decisões: a seção 3 traz os dois campos em cada decisão", () => {
  const bloco = secao(TEMPLATE, "3.1 Decisão");
  exige(`${TEMPLATE} (3.1)`, bloco, [
    /^\*\*Segue ou substitui:\*\* \{DEC-NNN \(segue\) \| DEC-NNN \(substitui\) \| nenhuma\}$/m,
    /^\*\*Registrar como DEC\?\*\* \{sim \| não\}/m,
    /^\*\*O que se perde:\*\* \{só com "sim"/m,
    /^\*\*Escopo:\*\* \{só com "sim"/m,
  ]);
  exige(`${TEMPLATE} (3.2)`, secao(TEMPLATE, "3.2 Decisão"), [/Repita a estrutura acima para cada decisão/]);
  exige(`${TEMPLATE} (3)`, secao(TEMPLATE, "3. Decisões Arquiteturais"), [/eng\.start-rules\.md`, "Registro de decisões"/]);
});

test("registro de decisões: a regra exige os três filtros para marcar sim", () => {
  exige(REGRA, regra(), [
    /escreva "sim" só quando as três respostas são sim:/,
    /^1\. \*\*É difícil de reverter\?\*\*/m,
    /^2\. \*\*Surpreende quem não estava lá\?\*\*/m,
    /^3\. \*\*Teve alternativa real\?\*\*/m,
    /^Faltou uma, é "não"\./m,
    /a aprovação do `architecture\.md` a confirma/,
    /\*\*Substitui, mas não passa nos três filtros:\*\*.*leve para a seção 8/,
  ]);
  assert.equal(regra().match(/^\d\. /gm).length, 3, `${REGRA}: são três filtros. ${DE_PROPOSITO}`);
  for (const arquivo of [START, TEMPLATE, CONSOLIDA]) {
    assert.doesNotMatch(read(arquivo), /Surpreende quem não estava lá/i, `${arquivo} repete os filtros: a fonte única é ${REGRA}.`);
  }
});

test("registro de decisões: o eng.start cita cada decisão ativa ligada à tarefa, em qualquer tamanho", () => {
  exige(`${START} (2.2)`, secao(START, "2.2 "), [
    /^jarvis docs fetch \{SQUAD\}\/\{WORKSPACE\}\/decisoes\.md$/m,
    /status `ativa` cujo Escopo toca a tarefa\. Cada uma é citada na seção 3.*"segue" ou "substitui", em qualquer tamanho/,
  ]);
  exige(`${START} (4.4)`, secao(START, "4.4 "), [/toda decisão em vigor ligada à tarefa está citada, e toda marca "sim" passa nos três filtros/]);
  exige(REGRA, regra(), [
    /\*\*Decisões em vigor:\*\* DEC-003 \(segue\); DEC-005 \(substitui\)/,
    /nas tarefas `pequeno` e `médio`, a seção 3 pode trazer só a linha, mais o bloco quando há "substitui"\. Sem decisão ligada, a linha não cria a seção/,
    /A antiga sai de vigor inteira: o que continua valendo dela é repetido na nova\./,
  ]);
  exige(REGRA, secao(REGRA, "Documento por tamanho"), [/\*\*Seção 3 em qualquer tamanho:\*\* ela entra sempre que houver decisão em vigor ligada à tarefa/]);
  exige(TEMPLATE, secao(TEMPLATE, "3. Decisões Arquiteturais"), [/^\*\*Decisões em vigor:\*\* \{DEC-003 \(segue\); DEC-005 \(substitui\)/m]);
});

test("registro de decisões: página que não existe não é erro", () => {
  exige(`${START} (2.2)`, secao(START, "2.2 "), [
    /^- \*\*Saída 2:\*\* a página ainda não existe\. Siga sem avisar: não é erro\.$/m,
    /^- \*\*Outra saída:\*\* avise em uma linha que as decisões não foram lidas e siga\.$/m,
  ]);
});

test("registro de decisões: com o Central docs desligado, os campos saem e o CLI não é chamado", () => {
  exige(`${START} (2.2)`, secao(START, "2.2 "), [/Se `CENTRAL_DOCS_STORAGE` vazio → pular só a busca no Central docs, inclusive a das decisões, sem chamar o CLI/]);
  exige(`${START} (4.2)`, secao(START, "4.2 "), [/Com `CENTRAL_DOCS_STORAGE` vazio, tire a linha e os campos que a nota do template lista/]);
  exige(REGRA, regra(), [/Com `CENTRAL_DOCS_STORAGE` vazio, nada desta seção vale/]);
  exige(TEMPLATE, secao(TEMPLATE, "3. Decisões Arquiteturais"), [
    /Com o Central docs desligado, apague a linha acima e os campos "Segue ou substitui", "Registrar como DEC\?", "O que se perde" e "Escopo"/,
  ]);
  exige(PM, secao(PM, "Quando chamado pelo"), [/\*\*`CENTRAL_DOCS_STORAGE` vazio:\*\* não rode o comando e siga sem lacuna/]);
});

test("registro de decisões: a consolidação lista, publica com o mesmo Sim e diz o número", () => {
  exige(`${CONSOLIDA} (Passo 3)`, passo(3), [/as decisões com "Registrar como DEC\? sim"/]);
  exige(`${CONSOLIDA} (Passo 4)`, passo(4), [
    /uma linha por decisão, com o título, o Escopo e/,
    /Ela não tem pergunta própria: .*o Sim do Passo 7 a publica/,
  ]);
  const passo5 = passo(5);
  exige(`${CONSOLIDA} (Passo 5)`, passo5, [/uma entrada `## DEC-NOVA — \{título\}` por decisão, só as novas/, /"tipo": "decision-log"/, /sem citá-lo/]);
  const campos = passo5.split("\n").find((l) => l.startsWith("- **`decisoes.md`**"));
  for (const campo of DECISION_FIELDS) assert.ok(campos.includes(campo), `${CONSOLIDA} (Passo 5) sem o campo "${campo}". ${DE_PROPOSITO}`);
  assert.equal(passo(7).match(/Pergunte com `AskUserQuestion`/g).length, 1, `${CONSOLIDA}: o Passo 7 tem uma pergunta só. ${DE_PROPOSITO}`);
  exige(`${CONSOLIDA} (Passo 7)`, passo(7), [/põe o número de cada uma no manifesto \(`decisionIds`\)/, /feche este PR, apague a branch dele/]);
  exige(`${CONSOLIDA} (Passo 10)`, passo(10), [/\{se registrou decisões:\} 📌 Decisões: \{DEC-NNN — título\}/]);
  exige(CONSOLIDADOR, read(CONSOLIDADOR), [/cada uma como `DEC-NOVA`\. Nunca escreva o número nem copie as já publicadas/]);
});

test("registro de decisões: sem decisão marcada, o manifesto sai sem decision-log", () => {
  exige(`${CONSOLIDA} (Passo 3)`, passo(3), [
    /Sem nenhuma marcada, ou numa sessão sem esse campo, não há o que registrar: não escreva `decisoes\.md` nem a entrada dele no manifesto/,
  ]);
  exige(`${CONSOLIDA} (Passo 5)`, passo(5), [/A última entrada, `decision-log`, só existe quando há decisão a registrar/]);
  exige(CONSOLIDADOR, read(CONSOLIDADOR), [/Sem nenhuma marcada, não crie o arquivo/]);
});

test("registro de decisões: a página do produto guarda só o que não virou DEC e linka a lista", () => {
  exige(PRODUTO, secao(PRODUTO, "Decisões transversais"), [/\[Decisões\]\(\.\.\/\{produto\}\/decisoes\.md\)/, /Aqui entram só as que não foram registradas lá/]);
  exige(`${CONSOLIDA} (Passo 3)`, passo(3), [/A decisão marcada para registro \(item 6\) é a exceção: vai só para `decisoes\.md`/]);
  exige(`${CONSOLIDA} (Passo 5)`, passo(5), [/A seção "Decisões transversais" dela só traz a decisão que não foi para `decisoes\.md`/]);
});

test("registro de decisões: contrariar decisão ativa sem substituir é lacuna bloqueadora com o número", () => {
  exige(PM, secao(PM, "Quando chamado pelo"), [
    /compare a branch com cada decisão de status `ativa` cujo Escopo ela toca/,
    /\*\*A branch contraria a decisão, e a seção 3 .* não diz que a substitui:\*\* lacuna 🔴\. Cite o número \(`DEC-NNN`\)/,
    /\*\*A seção 3 diz que a substitui\*\*.*: não é lacuna\./,
    /\*\*Decisão já `substituída por DEC-NNN`:\*\* não cobre\./,
  ]);
});

test("registro de decisões: o pm-checker segue sem lacuna quando não há página", () => {
  exige(PM, secao(PM, "Quando chamado pelo"), [
    /^.*`jarvis docs fetch \{SQUAD\}\/\{WORKSPACE\}\/decisoes\.md`/m,
    /\*\*Página que não existe\*\* \(o comando sai com 2\): siga sem lacuna/,
  ]);
});

test("registro de decisões: o template está nas listas de templates", () => {
  for (const arquivo of ["docs/estrutura/templates.md", "templates/AGENTS.md", CONSOLIDA, "skills/jarvis-docs-central/SKILL.md"]) {
    exige(arquivo, read(arquivo), [/central-decisions-template\.md/]);
  }
});

test("registro de decisões: o guia explica o que fazer com dois PRs abertos", () => {
  const guia = "docs/engenharia/eng.spec-consolidate.md";
  exige(guia, secao(guia, "Dois PRs com o mesmo número"), [
    /^1\. Faça o merge do primeiro PR\.$/m,
    /^2\. Feche o segundo e apague a branch dele, a local e a remota\.$/m,
    /^3\. Peça ao agente para publicar o mesmo manifesto de novo.*Ele pergunta antes de enviar\.$/m,
  ]);
});

test("registro de decisões: o exemplo do guia segue o formato que o CLI aceita", () => {
  const exemplo = secao("docs/engenharia/eng.spec-consolidate.md", "Decisões do produto").match(/```markdown\n([\s\S]*?)```/)[1];
  const { entries, problems } = parseDecisions(exemplo);
  assert.deepEqual(problems, []);
  assert.equal(entries.length, 1);
});
