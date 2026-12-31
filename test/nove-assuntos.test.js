// Guarda a tabela dos nove assuntos que costumam faltar no architecture.md (#301): as linhas do template, as
// respostas aceitas, a profundidade pelo rigor e a conferência no passe crítico do eng.start.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "Os nove assuntos são guardados de propósito (#301): ao mudar o texto, atualize template, regra, workflow, guia e este teste juntos.";

const TEMPLATE = "templates/engineering/architecture-template.md";
const REGRA = "rules-on-demand/engineering/eng.start-rules.md";
const START = "workflows/engineering/eng.start.md";
const GUIA = "docs/engenharia/eng.start.md";

const ASSUNTOS = [
  "Validação e limites",
  "Falha no meio",
  "Repetição do pedido",
  "Permissão e limite de uso",
  "Concorrência",
  "Ciclo de vida do dado",
  "Registros e métricas",
  "Queda de serviço externo",
  "Mudança de estado",
];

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

// Células de cada linha de dados das tabelas do trecho (sem cabeçalho nem separador).
const linhasDeTabela = (texto) =>
  texto
    .split("\n")
    .filter((l, i, todas) => l.startsWith("|") && !/^\| -/.test(l) && !/^\| -/.test(todas[i + 1] ?? ""))
    .map((l) => l.slice(1, -1).split("|").map((c) => c.trim()));

const regra = () => secao(REGRA, "Nove assuntos");
const passeCritico = () => secao(START, "4.4 Passe Crítico");

test("nove assuntos: a 6.0 vem antes da 6.1 e traz as nove linhas em ordem, cada uma com pergunta", () => {
  const titulos = [...read(TEMPLATE).matchAll(/^### (6\.\d) /gm)].map((m) => m[1]);
  assert.deepEqual(titulos, ["6.0", "6.1", "6.2", "6.3", "6.4", "6.5"], `${TEMPLATE}: ordem da seção 6. ${DE_PROPOSITO}`);
  const linhas = linhasDeTabela(secao(TEMPLATE, "6.0 Nove assuntos que costumam faltar"));
  assert.deepEqual(linhas.map((l) => l[0]), ASSUNTOS, `${TEMPLATE}: linhas da 6.0. ${DE_PROPOSITO}`);
  for (const [assunto, pergunta, resposta] of linhas) {
    assert.match(pergunta, /\?$/, `${TEMPLATE}: "${assunto}" sem pergunta. ${DE_PROPOSITO}`);
    assert.equal(resposta, "{resposta}", `${TEMPLATE}: "${assunto}" já vem respondido. ${DE_PROPOSITO}`);
  }
});

test("nove assuntos: rigor alto pede as nove linhas", () => {
  exige(REGRA, regra(), [/^\| `alto` \| As nove linhas, todas respondidas \|$/m]);
});

test("nove assuntos: rigor padrão pede as linhas tocadas e a frase com nome e motivo das outras", () => {
  exige(REGRA, regra(), [
    /^\| `padrão` \| As linhas que a tarefa toca e, abaixo da tabela, a frase "Fora desta tarefa:", com o nome e o motivo de cada assunto que ficou de fora\. Na dúvida, o assunto entra na tabela \|$/m,
  ]);
  exige(TEMPLATE, secao(TEMPLATE, "6.0"), [/\nFora desta tarefa: \{assunto e assunto\} \(\{motivo\}\)/]);
});

test("nove assuntos: rigor mínimo troca a tabela pela linha de dispensa", () => {
  exige(REGRA, regra(), [/^\| `mínimo` \| Só a linha `Dispensada: rigor mínimo\.`, no lugar da tabela \|$/m]);
});

test("nove assuntos: sem rigor definido vale o padrão", () => {
  exige(REGRA, regra(), [/^\| Sem `context\.md`, ou sem `rigor` nele \| O mesmo que `padrão` \|$/m]);
});

test("nove assuntos: tarefa só de documentação dispensa a tabela com o motivo", () => {
  exige(REGRA, regra(), [
    /Tarefa só de documentação\*\*, em qualquer `rigor`: só a linha `Dispensada: tarefa só de documentação \(\{o que ela muda\}\)\.`, no lugar da tabela/,
  ]);
});

test("nove assuntos: só quatro respostas são aceitas, e o CA-NN é escrito na 1.4", () => {
  const texto = regra();
  exige(REGRA, texto, [
    /Nenhuma linha fica em branco, e só estas quatro valem/,
    /O critério é escrito na seção 1\.4, e a tabela só cita o número dele/,
    /sem o link do ponto exato, a resposta não vale/,
    /O motivo cita algo dela .*"não é relevante" não é motivo/,
  ]);
  const respostas = linhasDeTabela(texto.slice(texto.indexOf("**Respostas aceitas.**"))).map((l) => l[0]);
  assert.deepEqual(
    respostas,
    ["`CA-NN`", "`já coberto por {link do código}`", "`não se aplica: {motivo}`", "Link da questão na seção 8"],
    `${REGRA}: respostas aceitas. ${DE_PROPOSITO}`,
  );
  exige(TEMPLATE, secao(TEMPLATE, "6.0"), [
    /`CA-NN` \(escrito na 1\.4\), `já coberto por \{link do código\}`, `não se aplica: \{motivo\}` ou o link da questão aberta na seção 8/,
    /eng\.start-rules\.md`, "Nove assuntos"/,
  ]);
});

test("nove assuntos: pergunta de duas partes aceita respostas separadas por ponto e vírgula", () => {
  exige(REGRA, regra(), [/Pergunta de duas partes:\*\* junte as respostas na mesma linha, separadas por ponto e vírgula\. Cada parte usa uma das quatro formas e diz a que se refere/]);
  exige(TEMPLATE, secao(TEMPLATE, "6.0"), [/uma destas respostas, ou mais de uma, separadas por ponto e vírgula/]);
  exige(GUIA, secao(GUIA, "Nove assuntos que costumam faltar"), [/juntar respostas na mesma linha, separadas por ponto e vírgula/]);
});

test("nove assuntos: decisão de produto vira questão, sem critério inventado", () => {
  exige(REGRA, regra(), [
    /\| Link da questão na seção 8 \| A resposta depende de decisão de produto que ninguém tomou\. Não invente o critério \|/,
    /Questão respondida:\*\* troque o link por uma das outras três respostas/,
  ]);
  exige(`${START} (4.2)`, secao(START, "4.2 Preenchimento"), [/a que depende de decisão de produto vira questão na seção 8/]);
});

test("nove assuntos: a 4.2 aponta a regra e a 4.4 confere linha em branco e CA-NN inexistente", () => {
  exige(`${START} (4.2)`, secao(START, "4.2 Preenchimento"), [
    /Nove assuntos \(seção 6\.0\):\*\* responda a tabela pela seção "Nove assuntos" de `eng\.start-rules\.md`/,
    /conforme o `rigor` do `context\.md` e quando a tabela é dispensada \(a exceção ao "TODAS" acima\)/,
  ]);
  exige(`${START} (4.4)`, passeCritico(), [
    /Confira a seção 6\.0 contra "Nove assuntos" de `eng\.start-rules\.md`: a quantidade de linhas \(ou a dispensa\) segue o `rigor`, nenhuma está em branco nem deixa parte da pergunta sem resposta, todo `CA-NN` citado existe na 1\.4/,
    /todo "não se aplica" ou "Fora desta tarefa" tem um motivo ligado à tarefa/,
  ]);
  exige(REGRA, secao(REGRA, "Checklist de Conclusão"), [/Nove assuntos \(seção 6\.0\) respondidos ou dispensados conforme o `rigor`, sem linha em branco/]);
});

test("nove assuntos: a 4.4 troca o já coberto sem link antes de apresentar", () => {
  const texto = passeCritico();
  exige(`${START} (4.4)`, texto, [
    /O que falhar é corrigido agora: "já coberto" sem link pede a leitura do código e, se ele não resolve, vira `CA-NN`, "não se aplica" ou questão na seção 8/,
  ]);
  assert.ok(
    texto.indexOf("Confira a seção 6.0") < texto.indexOf("Só então siga para a Fase 5"),
    `${START} (4.4): a conferência vem antes de apresentar. ${DE_PROPOSITO}`,
  );
});

test("nove assuntos: o guia traz a mesma profundidade da regra", () => {
  const texto = secao(GUIA, "Nove assuntos que costumam faltar");
  const semMaiuscula = texto.toLowerCase();
  for (const assunto of ASSUNTOS) assert.ok(semMaiuscula.includes(assunto.toLowerCase()), `${GUIA} sem "${assunto}". ${DE_PROPOSITO}`);
  exige(GUIA, texto, [
    /^\| `alto` \| As nove linhas \|$/m,
    /^\| `padrão`, ou sem `rigor` definido \| As linhas que a tarefa toca e uma frase com o nome e o motivo das que ficaram de fora \|$/m,
    /^\| `mínimo` \| Só `Dispensada: rigor mínimo\.` \|$/m,
    /Tarefa só de documentação dispensa a tabela em qualquer `rigor`/,
  ]);
});

test("nove assuntos: o guia ensina a pedir rigor alto", () => {
  exige(GUIA, secao(GUIA, "Nove assuntos que costumam faltar"), [
    /Toda feature sai como `padrão`/,
    /`\/jarvis-context-detect \{TASK_MANAGER_KEY\} --override rigor=alto`/,
  ]);
});
