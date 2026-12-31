// Guarda a regra "Integridade dos testes" (#292): o teste não muda só para passar. A regra mora na eng.work-rules.md;
// o eng.work, o testing-engineer e o revisor de código apontam para ela.
// Guarda só o texto (a prosa não tem teste de comportamento).
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "A integridade dos testes é guardada de propósito (#292): ao mudar o texto, atualize regra, workflows, agentes, guias e este teste juntos.";

const REGRA = "rules-on-demand/engineering/eng.work-rules.md";
const WORK = "workflows/engineering/eng.work.md";
const ENGENHEIRO = "agents/engineering/qa/eng.qa.testing-engineer.md";
const TITULO = "Integridade dos testes";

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

const regra = () => secao(REGRA, TITULO);

test("integridade: a regra lista o que nunca se faz com um teste", () => {
  exige(REGRA, regra(), [
    /O teste vem do critério, nunca da leitura do código/,
    /Afrouxar uma asserção/,
    /Apagar ou pular um teste/,
    /Deixar `skip` ou `only`/,
    /só a chamada de um mock quando o critério pede um resultado/,
    /atalho com o mesmo efeito.*regravar o snapshot.*tirar o arquivo da suíte.*limite de cobertura.*tolerância/,
  ]);
});

test("integridade: teste existente vermelho corrige o código ou pergunta à pessoa", () => {
  exige(REGRA, regra(), [
    /O código está errado \| Corrija o código/,
    /a tarefa diz qual teste ou comportamento muda, ou o critério traz o valor novo/,
    /Pare, mostre o critério e o teste lado a lado e pergunte/,
    /só com o Sim/,
    /Só a pessoa autoriza.*nunca o Advisor, nem com autonomia `alta`.*nem a escolha "Todas de uma vez"/,
    /Teste ainda sem commit.*trocar o valor que vem do critério pede a mesma pergunta/,
  ]);
});

test("integridade: teste que sai com o código e testes juntados só pedem o motivo", () => {
  exige(REGRA, regra(), [
    /Sem pergunta, só com o motivo registrado/,
    /sai junto com o código que ele testava, no mesmo commit; o motivo diz qual código saiu/,
    /Testes juntados.*sem perder asserção/,
    /- \*\*Teste alterado\*\*: \{arquivo\} › \{teste\}: \{o que mudou\} — \{motivo\}/,
    /no corpo do commit.*Sem `plan\.md`, só no commit/,
  ]);
  exige(REGRA, secao(REGRA, "Comentários Obrigatórios"), [/\*\*Teste alterado\*\*: /]);
});

test("integridade: as três perguntas vêm antes de cada commit", () => {
  exige(REGRA, regra(), [
    /Três perguntas antes de cada commit/,
    /1\. \*\*Todo teste novo afirma algo\?\*\*/,
    /2\. \*\*Cada um aponta para um critério\?\*\*.*linha `Prova:`.*caso de borda ou de erro/,
    /3\. \*\*A quantidade de testes caiu\?\*\*.*Leia primeiro o diff.*esconde a remoção/,
  ]);
  for (const fase of ["3.3.3 Revalidar", "5.3 Commit da Fase ou da Tarefa"])
    exige(`${WORK} (${fase})`, secao(WORK, fase), [/três perguntas de "Integridade dos testes"/]);
  exige(REGRA, secao(REGRA, "Checklist de Conclusão de Fase"), [/três perguntas de "Integridade dos testes"/]);
});

test("integridade: com Run nenhum as três perguntas não são feitas", () => {
  exige(REGRA, regra(), [/Com `Run: nenhum \(conferência manual\)`, pule as três/]);
});

test("integridade: sem motivo registrado o eng.work não commita e diz quais testes", () => {
  exige(`${WORK} (5.3)`, secao(WORK, "5.3 Commit da Fase ou da Tarefa"), [
    /removido, pulado ou enfraquecido sem motivo registrado → \*\*NÃO commitar\*\*.*[Dd]iga quais testes são/,
  ]);
  exige(`${WORK} (NÃO FAÇA)`, secao(WORK, "⛔ NÃO FAÇA"), [/NÃO mude um teste só para ele passar/]);
});

test("integridade: o eng.work aponta para a regra na criação do teste e na prova vermelha", () => {
  exige(`${WORK} (3.1)`, secao(WORK, "3.1 Implementar Código"), [/"Integridade dos testes" de `\$IDE\/rules-on-demand\/engineering\/eng\.work-rules\.md`/]);
  exige(`${WORK} (3.2)`, secao(WORK, "3.2 Executar Validações Locais"), [/Prova vermelha ou teste não encontrado: pare\.\*\*.*"Integridade dos testes"/]);
});

test("integridade: o testing-engineer aponta para a regra sem repetir a lista", () => {
  const texto = read(ENGENHEIRO);
  exige(ENGENHEIRO, texto, [
    /"Integridade dos testes" de `\$IDE\/rules-on-demand\/engineering\/eng\.work-rules\.md`/,
    /\*\*Teste o critério, não o código como está\*\*/,
  ]);
  for (const repetido of [/[Aa]frouxar/, /`only`/, /snapshot/])
    assert.doesNotMatch(texto, repetido, `${ENGENHEIRO} repete a lista da regra (${repetido}). ${DE_PROPOSITO}`);
});

test("integridade: todo apontamento usa o título que existe na regra", () => {
  const titulos = read(REGRA).split("\n").filter((l) => /^#+ /.test(l) && l.includes(TITULO));
  assert.deepEqual(titulos, [`## ${TITULO}`], `${REGRA}: o título mudou ou se repetiu. ${DE_PROPOSITO}`);
  for (const arquivo of [WORK, ENGENHEIRO]) {
    const citacoes = read(arquivo).match(/"integridade d[^"]*"/gi) ?? [];
    assert.ok(citacoes.length, `${arquivo} não cita a regra. ${DE_PROPOSITO}`);
    for (const c of citacoes) assert.equal(c, `"${TITULO}"`, `${arquivo} cita outro título. ${DE_PROPOSITO}`);
  }
});
