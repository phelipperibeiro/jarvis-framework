// Guarda a regra "Integridade dos testes" (#292): o teste não muda só para passar. A regra mora na eng.work-rules.md;
// o eng.work, o testing-engineer e o revisor de código apontam para ela. Guarda também o marcador DESVIO-ARQ, do eng.work ao eng.pre-pr.
// Guarda o texto (a prosa não tem teste de comportamento); só a busca do marcador é executada de verdade.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "A integridade dos testes é guardada de propósito (#292): ao mudar o texto, atualize regra, workflows, agentes, guias e este teste juntos.";

const REGRA = "rules-on-demand/engineering/eng.work-rules.md";
const WORK = "workflows/engineering/eng.work.md";
const ENGENHEIRO = "agents/engineering/qa/eng.qa.testing-engineer.md";
const REVISOR = "agents/engineering/eng.dev-code-reviewer.md";
const PRE_PR = "workflows/engineering/eng.pre-pr.md";
const REGRA_PRE_PR = "rules-on-demand/engineering/eng.pre-pr-rules.md";
const RODADAS = "rules-on-demand/engineering/eng.pre-pr-rodadas-rules.md";
const GUIA_WORK = "docs/engenharia/eng.work.md";
const GUIA_PRE_PR = "docs/engenharia/eng.pre-pr.md";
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
    /O código está errado \| Corrija o código \|\n/,
    /a tarefa diz qual teste ou comportamento muda, ou o critério traz o valor novo \| Mude o teste e registre o motivo, com o `CA-NN` quando houver \|/,
    /Pare, mostre o critério e o teste lado a lado e pergunte/,
    /Mude o teste só com o Sim, e registre o motivo \|/,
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
    /3\. \*\*A quantidade de testes caiu\?\*\*.*Leia primeiro o diff.*esconde a remoção.*se caiu sem o diff explicar, ache o teste que deixou de rodar/,
    /não commite e diga quais testes são\. Registre o motivo só se ele for um dos casos acima; senão, desfaça a mudança ou pergunte/,
  ]);
  for (const fase of ["3.3.3 Revalidar", "5.3 Commit da Fase ou da Tarefa"])
    exige(`${WORK} (${fase})`, secao(WORK, fase), [/três perguntas de "Integridade dos testes"/]);
  exige(REGRA, secao(REGRA, "Checklist de Conclusão de Fase"), [/três perguntas de "Integridade dos testes".*\(não vale com `Run: nenhum`\)/]);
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
  for (const arquivo of [WORK, ENGENHEIRO, REVISOR, PRE_PR]) {
    const citacoes = read(arquivo).match(/"integridade d[^"]*"/gi) ?? [];
    assert.ok(citacoes.length, `${arquivo} não cita a regra. ${DE_PROPOSITO}`);
    for (const c of citacoes) assert.equal(c, `"${TITULO}"`, `${arquivo} cita outro título. ${DE_PROPOSITO}`);
  }
});

test("integridade: teste enfraquecido sem motivo é lacuna bloqueadora na área Testes", () => {
  exige(REVISOR, secao(REVISOR, "Quando chamado pelo `/eng.pre-pr`"), [
    /removido, pulado ou enfraquecido sem motivo registrado é 🔴.*"\(item 2\)".*área Testes/,
    /testes que já existiam e mudaram, a configuração de testes alterada e `skip` ou `only` novo/,
  ]);
  exige(REVISOR, read(REVISOR), [/"Integridade dos testes" de `\$IDE\/rules-on-demand\/engineering\/eng\.work-rules\.md`/]);
  exige(`${PRE_PR} (Gates)`, secao(PRE_PR, "Gates (revisão)"), [/enfraquecido sem motivo registrado é lacuna 🔴 "\(item 2\)", gravada na área Testes/]);
  exige(`${RODADAS} (Rodada incremental)`, read(RODADAS), [/\*\*Item 2 em duas áreas:\*\*.*ficam na área Testes.*ele conta nas duas/]);
});

test("integridade: o revisor procura o motivo no plan.md e no commit", () => {
  exige(REVISOR, secao(REVISOR, "Quando chamado pelo `/eng.pre-pr`"), [
    /"Teste alterado" nos comentários de fase do `plan\.md`/,
    /corpo dos commits da branch.*`git log --format='%h %B' \{BRANCH_BASE\}\.\.HEAD`/,
    /Com o motivo em um dos dois, não abra a lacuna/,
    /Motivo que não explica a mudança.*conta como sem motivo/,
    /Refutação diz os dois lugares/,
  ]);
  exige(`${PRE_PR} (Gates)`, secao(PRE_PR, "Gates (revisão)"), [/Passe a ele o caminho do `plan\.md` da sessão, se existir/]);
});

const desvios = () => secao(PRE_PR, "Desvios da arquitetura");

test("desvio: o eng.work escreve o marcador", () => {
  exige(REGRA, secao(REGRA, "Desvio da arquitetura"), [
    /fica no código depois do merge/,
    /não aceita comentário.*comentários da fase/,
  ]);
  exige(`${WORK} (3.1)`, secao(WORK, "3.1 Implementar Código"), [/"Desvio da arquitetura" da mesma regra/]);
});

test("desvio: o marcador não dispensa a nova aprovação", () => {
  exige(REGRA, secao(REGRA, "Desvio da arquitetura"), [
    /escopo, critério, componente ou decisão.*nova aprovação.*`eng\.transitions-rules\.md`.*não leva marcador/,
  ]);
});

test("desvio: o eng.pre-pr busca o marcador e lista arquivo, linha, o quê e motivo", () => {
  exige(PRE_PR, desvios(), [
    /em toda rodada, sem agente/,
    /linhas novas da branch inteira/,
    /comentários de fase do `plan\.md`/,
    /\*\*Todo marcador achado\*\* entra na seção "Desvios da arquitetura"/,
    /não pede decisão nem conta como lacuna/,
  ]);
  exige(`${PRE_PR} (Modelo)`, read(PRE_PR), [/## Desvios da arquitetura\n\{Um por linha: \[`\{arquivo\}:\{linha\}`\].*\{o quê\} — \{motivo, ou "sem motivo.*"Nenhum\."\}\n\n## Lacunas\n/]);
  exige(REGRA_PRE_PR, read(REGRA_PRE_PR), [/desvios da arquitetura \(`DESVIO-ARQ`\)/]);
});

test("desvio: marcador sem motivo é lacuna importante", () => {
  exige(PRE_PR, desvios(), [
    /Marcador sem motivo\*\* \(nada depois do `—`, ou sem ele; `-` também vale\).*entra na lista com "sem motivo".*lacuna 🟡 na área Código.*"\(busca DESVIO-ARQ\)"/,
    /reavaliada em toda rodada/,
    /Se um revisor apontar o mesmo marcador, fica só esta lacuna/,
  ]);
});

test("desvio: o formato do marcador é o mesmo em todos os arquivos", () => {
  for (const arquivo of [REGRA, WORK, PRE_PR])
    assert.ok(read(arquivo).includes("`DESVIO-ARQ: {o quê} — {motivo}`"), `${arquivo} sem o formato. ${DE_PROPOSITO}`);
});

test("desvio: a busca do eng.pre-pr acha só os marcadores novos, com arquivo e linha", { skip: process.platform === "win32" }, () => {
  const comando = desvios().match(/```bash\n([\s\S]*?)```/)?.[1];
  assert.ok(comando, `${PRE_PR} sem o comando da busca. ${DE_PROPOSITO}`);
  const marca = "DESVIO-ARQ" + ": "; // separado para a busca não achar este arquivo
  const dir = mkdtempSync(join(tmpdir(), "desvio-"));
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: dir, encoding: "utf8" });
  const grava = (nome, linhas) => writeFileSync(join(dir, nome), linhas.join("\n") + "\n");
  try {
    git("init", "-q", "-b", "base");
    grava("a.js", ["um", `// ${marca}antigo — já estava na base`, "tres"]);
    git("add", "a.js");
    git("commit", "-q", "-m", "base");
    git("checkout", "-q", "-b", "tarefa");
    grava("a.js", ["um", `// ${marca}antigo — já estava na base`, "tres", "quatro", `// ${marca}fila em memória — sem Redis no ambiente`]);
    grava("regra.md", [`Formato: ${marca}{o quê} — {motivo}`]);
    grava("ação.js", ["++ i;", `// ${marca}nome com acento — motivo`]);
    git("add", "a.js", "regra.md", "ação.js");
    git("commit", "-q", "-m", "tarefa");
    grava("a.js", ["um", `// ${marca}antigo — já estava na base`, "tres", "quatro", `// ${marca}fila em memória — sem Redis no ambiente`, `// ${marca}sem commit`]);
    grava("novo arquivo.js", ["x", `// ${marca}não rastreado — motivo`]);
    grava("validação.js", [`// ${marca}acento e não rastreado — motivo`]);
    const saida = execFileSync("bash", ["-c", comando.replaceAll("{BRANCH_BASE}", "base")], { cwd: dir, encoding: "utf8" });
    assert.deepEqual(saida.trim().split("\n"), [
      `a.js:5:// ${marca}fila em memória — sem Redis no ambiente`,
      `a.js:6:// ${marca}sem commit`,
      `ação.js:2:// ${marca}nome com acento — motivo`,
      `novo arquivo.js:2:// ${marca}não rastreado — motivo`,
      `validação.js:1:// ${marca}acento e não rastreado — motivo`,
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("integridade: os guias explicam a regra e o marcador", () => {
  exige(GUIA_WORK, secao(GUIA_WORK, "Regras que importam"), [
    /\*\*Teste não muda só para passar\.\*\*.*corrige o código.*pergunta/,
    /Só você autoriza/,
    /`DESVIO-ARQ[:] \{o quê\} — \{motivo\}`/, // [:] para a busca não achar este arquivo
  ]);
  exige(GUIA_PRE_PR, secao(GUIA_PRE_PR, "O resultado"), [
    /Teste removido, pulado ou enfraquecido sem motivo registrado é 🔴/,
    /\*\*Desvios da arquitetura\*\*.*`DESVIO-ARQ`.*sem motivo.*🟡/,
  ]);
});
