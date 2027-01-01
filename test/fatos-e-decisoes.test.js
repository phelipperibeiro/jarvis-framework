// Perguntar só decisões e guardar ideias adiadas (#296): o que o eng.start lê e pergunta, os status das questões,
// o destino do que não está no plano no eng.work e o que chega ao PR e ao Central docs.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "As perguntas, os status e as ideias adiadas são guardados de propósito (#296): ao mudar o texto, atualize regra, workflow, template, guia e este teste juntos.";

const START = "workflows/engineering/eng.start.md";
const REGRA = "rules-on-demand/engineering/eng.start-rules.md";
const ARQUITETURA = "templates/engineering/architecture-template.md";
const PLANO = "templates/engineering/plan-template.md";
const GUIA_START = "docs/engenharia/eng.start.md";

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

const fatoOuDecisao = () => secao(REGRA, "Fato ou decisão");
const status = () => secao(REGRA, "Status das questões");
const decisoes = () => secao(START, "2.5 Decisões da Pessoa");

test("fatos e decisões: a leitura rápida vem antes das perguntas", () => {
  const titulos = read(START).match(/^### [23]\.\d .+$/gm);
  const numeros = titulos.map((l) => l.match(/\d\.\d/)[0]);
  assert.deepEqual(numeros, [...new Set(numeros)].sort(), `${START}: fases 2 e 3 repetidas ou fora de ordem. ${DE_PROPOSITO}`);
  const leitura = titulos.indexOf("### 2.4 Leitura Rápida");
  assert.ok(leitura !== -1 && leitura < titulos.indexOf("### 2.5 Decisões da Pessoa"), DE_PROPOSITO);
  const texto = secao(START, "2.4 Leitura Rápida");
  exige(START, texto, [
    /Antes de qualquer pergunta sobre a tarefa, procure a resposta\./,
    /Leia o `ENV\.md`, o que a 2\.2 trouxe do Central docs e, no código, os arquivos que o card cita ou que uma busca pelos termos dele encontra\./,
    /\*\*Commit base:\*\* antes de ler o código/,
  ]);
  assert.equal(read(START).match(/\*\*Commit base:\*\*/g).length, 1, `${START}: o commit base é anotado uma vez, antes da primeira leitura. ${DE_PROPOSITO}`);
  exige(START, secao(START, "2.1 Coleta"), [/Leia o card pela CLI/, /Peça à pessoa só o que a CLI não leu/]);
});

test("fatos e decisões: não há número fixo de perguntas", () => {
  for (const arquivo of [START, REGRA, GUIA_START]) {
    assert.doesNotMatch(
      read(arquivo),
      /\d\s*(-|a|e)\s*\d\s+perguntas|(m[íi]nimo|m[áa]ximo|ao menos|at[ée])( de)? \d+ perguntas/i,
      `${arquivo} com quantidade de perguntas. ${DE_PROPOSITO}`
    );
  }
  exige(REGRA, fatoOuDecisao(), [/Não há quantidade certa de perguntas: pode ser nenhuma\./]);
});

test("fatos e decisões: fato é escrito com link, sem pergunta", () => {
  exige(REGRA, fatoOuDecisao(), [
    /^\| \*\*Fato\*\* \| A resposta está no código, no `ENV\.md`, no card ou no Central docs \| Leia e escreva no documento, com o link\. Não pergunte, nem para confirmar \|$/m,
  ]);
  exige(START, decisoes(), [/pela seção "Fato ou decisão" de `eng\.start-rules\.md`/, /Os fatos que achou, cada um com o link/]);
});

test("fatos e decisões: só quatro assuntos viram pergunta, com sugestão e motivo", () => {
  exige(REGRA, fatoOuDecisao(), [
    /^\| \*\*Decisão\*\* \|.+\| Pergunte, com a sua sugestão e o motivo dela \|$/m,
    /\*\*Só quatro assuntos são decisão:\*\* escopo, prioridade, comportamento de produto e troca entre alternativas/,
    /Na dúvida entre fato e decisão\*\*, é decisão\./,
  ]);
  assert.doesNotMatch(read(REGRA), /Sempre pergunte sobre|sempre pergunte$/m, `${REGRA} manda perguntar sempre. ${DE_PROPOSITO}`);
});

test("fatos e decisões: sem decisão, o eng.start segue", () => {
  exige(START, decisoes(), [/^\*\*Nenhuma decisão muda o rumo\?\*\* Siga para a Fase 3 sem perguntar\. Não invente pergunta\.$/m]);
});

test("fatos e decisões: contradição entre código e card vira pergunta", () => {
  exige(REGRA, fatoOuDecisao(), [/\*\*O código e o card se contradizem:\*\* é decisão\. Mostre os dois lados, com o link de cada um, e pergunte qual vale\./]);
});

test("fatos e decisões: decisão respondida antes não é perguntada de novo", () => {
  exige(START, decisoes(), [
    /Pergunte agora só a decisão que muda o rumo da investigação\*\*/,
    /entra na seção 8 já respondida, com o status de "Status das questões", e não é perguntada de novo/,
    /As outras seguem o modo escolhido na Fase 0\.5/,
  ]);
});

test('fatos e decisões: "você decide" vira delegada, com a opção e o motivo', () => {
  exige(REGRA, status(), [
    /^\| `🤝 Delegada` \| A pessoa respondeu "você decide" \| ✅ "\(escolhida\)", demais ❌ \|.+o motivo em "Decisão adotada" \|$/m,
    /só nascem de uma resposta da pessoa\*\*, nunca do silêncio nem da aprovação do documento/,
  ]);
  exige(ARQUITETURA, secao(ARQUITETURA, "8. Questões em Aberto"), [/🤝 Delegada:.+a opção e o motivo/, /^\| Q1 \| \{.*🤝 Delegada.*\}/m]);
  exige(START, secao(START, "4.3 Questões em Aberto"), [/"Você decide" vira `🤝 Delegada`/]);
});

test("fatos e decisões: não querer decidir vira adiada, com a suposição escrita", () => {
  exige(REGRA, status(), [
    /^\| `⏸️ Adiada` \| A pessoa não quis decidir agora \| ✅ "\(assumida\)", demais 🔄 \|.+a suposição em "Decisão adotada" \|$/m,
    /Respondida depois da aprovação\*\*, ela conta como mudança do documento/,
  ]);
  exige(ARQUITETURA, secao(ARQUITETURA, "8. Questões em Aberto"), [/⏸️ Adiada:.+"Decisão adotada" traz a suposição/, /^\| Q1 \| \{.*⏸️ Adiada.*\}/m]);
  exige(PLANO, secao(PLANO, "Decisões Pendentes"), [/🤝 Delegada \\\| ⏸️ Adiada/, /adiada, a suposição \(⏸️\)/]);
  exige(START, secao(START, "4.3 Questões em Aberto"), [/"não quero decidir agora" vira `⏸️ Adiada`/]);
});

test("fatos e decisões: a decisão do Advisor continua Decidida", () => {
  exige(REGRA, status(), [
    /^\| `✅ Decidida` \| A pessoa escolheu uma opção, ou o Advisor decidiu \|/m,
    /A decisão do Advisor é `✅ Decidida`\*\*, nunca `🤝 Delegada`/,
  ]);
});

test("fatos e decisões: questão aberta é perguntada antes de gravar a aprovação", () => {
  const texto = secao(START, "5.2 Iteração");
  exige(START, texto, [
    /\*\*Questão ainda `🔄 Aberta`:\*\*.+pergunte cada uma antes de gravar a linha `Aprovado em:`/,
    /a opção assumida, a melhor alternativa, \*\*Você decide\*\* e \*\*Não quero decidir agora\*\*/,
    /Alguma muda:\*\* ajuste o documento.+pergunta de aprovação de novo/,
    /Questão sem resposta:\*\* não grave a aprovação\. Silêncio não vira `⏸️ Adiada`/,
  ]);
  assert.ok(texto.indexOf("Questão ainda `🔄 Aberta`") < texto.indexOf("grave primeiro a linha"), DE_PROPOSITO);
});

test("fatos e decisões: o guia do eng.start explica as perguntas e os status", () => {
  exige(GUIA_START, secao(GUIA_START, "O que ele pergunta e o que ele lê"), [
    /Fato ele lê, decisão ele pergunta\./,
    /Não há número certo de perguntas\./,
    /^\| "Você decide" \| `🤝 Delegada` \|.+o motivo \|$/m,
    /^\| "Não quero decidir agora" \| `⏸️ Adiada` \|.+suposição.+PR \|$/m,
  ]);
});
