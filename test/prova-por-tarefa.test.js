// Guarda a prova de cada tarefa do plan.md (#300): o formato na regra e no template, a exigência no eng.plan
// e a trava no eng.work.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "A prova por tarefa é guardada de propósito (#300): ao mudar o texto, atualize regras, workflows, template, guias e este teste juntos.";

const REGRA_PLAN = "rules-on-demand/engineering/eng.plan-rules.md";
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

const provaDaTarefa = () => secao(REGRA_PLAN, "Prova da tarefa");
const tarefasDoTemplate = () =>
  read(PLANO)
    .split(/^(?=#{2,3} )/m)
    .filter((t) => /^### \d+\.(\d+|T) /.test(t));

test("eng.plan-rules: a prova tem três formatos e o critério na frente", () => {
  exige(`${REGRA_PLAN} (Prova da tarefa)`, provaDaTarefa(), [
    /Toda tarefa tem ao menos uma prova, inclusive a `X\.T`/,
    /\n- CA-01: `run unit \| .+`\n- CA-02, CA-03: `npm run build`\n- CA-04: manual: /,
    /\| `run \{nome\} \\\| \{teste\}` \|.*`Run` do cabeçalho.*`\{repo\}: \{nome\}`.*código 0 e o nome do teste está na saída, sem marca de pulado/,
    /\| `\{comando\}` \|.*código 0/,
    /\| `manual: \{o que a pessoa confere\}` \|/,
    /só o nome do teste.*sem símbolo.*sem duração/,
    /Cada `CA-NN` não riscado da seção 1\.4 aparece em ao menos uma prova/,
    /Sem prefixo:\*\* tarefa de preparação.*`architecture\.md` sem `CA-NN`/,
  ]);
  exige(REGRA_PLAN, secao(REGRA_PLAN, "Fase 4: Detalhamento de Tarefas"), [/- \*\*Prova\*\*: /]);
});

test("eng.plan-rules: sem testes no projeto, a prova é manual ou comando", () => {
  exige(`${REGRA_PLAN} (Prova da tarefa)`, provaDaTarefa(), [
    /`Run: nenhum`:\*\* a prova é `manual:` ou um comando que não é teste/,
    /`manual:` não é atalho/,
  ]);
});

test("plan-template: toda tarefa tem Prova e nenhuma tem Como verificar", () => {
  const tarefas = tarefasDoTemplate();
  assert.equal(tarefas.length, 8);
  for (const t of tarefas) {
    assert.match(t, /^\*\*Prova:\*\*\n- .*`run \{nome\} \| \{nome do teste\}`$/m, `${PLANO}, "${t.split("\n")[0]}". ${DE_PROPOSITO}`);
  }
  assert.doesNotMatch(read(PLANO), /Como verificar/, `${PLANO} ainda tem "Como verificar". ${DE_PROPOSITO}`);
});

test("plan-template: a X.T existe em toda fase e pede só testes que cruzam tarefas", () => {
  const texto = read(PLANO);
  const fases = texto.match(/^## FASE \d+/gm);
  const deTeste = tarefasDoTemplate().filter((t) => /^### \d+\.T /.test(t));
  assert.equal(deTeste.length, fases.length);
  for (const t of deTeste) exige(PLANO, t, [/O teste de cada tarefa é escrito na própria tarefa; aqui ficam só os testes que cruzam tarefas/, /Sem teste entre tarefas, só esta linha/]);
  exige(`${REGRA_PLAN} (Prova da tarefa)`, provaDaTarefa(), [/`X\.T`:\*\* existe em toda fase e guarda só os testes que cruzam tarefas\. Sem nenhum, a prova dela é o comando de cada `Run`/]);
});

test("o template usa o formato de prova da eng.plan-rules", () => {
  exige(PLANO, read(PLANO).split("\n---\n")[0], [
    /\*\*Prova:\*\* .*`run \{nome\} \| \{nome do teste\}`.*comando sozinho \(vale o código de saída\).*`manual: \{o que a pessoa confere\}`.*eng\.plan-rules\.md`, "Prova da tarefa"/,
  ]);
});

const PLAN = "workflows/engineering/eng.plan.md";
const GUIA_PLAN = "docs/engenharia/eng.plan.md";
const detalhe = () => secao(PLAN, "Fase 3: Criação do Plano");
const passeCritico = () => secao(PLAN, "Fase 4: Validação");
const checklistDoPlano = () => secao(REGRA_PLAN, "Checklist de Conclusão");

test("eng.plan: toda tarefa sai com Prova", () => {
  exige(`${PLAN} (Fase 3)`, detalhe(), [/- \*\*Prova\*\*: ao menos uma por critério citado.*"Prova da tarefa" de `eng\.plan-rules\.md`.*nada é executado aqui/]);
  exige(`${PLAN} (Fase 4)`, passeCritico(), [/toda tarefa tem o que, onde, como e prova;/]);
  exige(REGRA_PLAN, checklistDoPlano(), [/Toda tarefa, inclusive a `X\.T`, tem `Prova:`.*`manual:` só onde não há teste nem comando que sirva/]);
  for (const f of [PLAN, REGRA_PLAN]) assert.doesNotMatch(read(f), /[Cc]omo (verificar|testar)/, `${f} ainda pede o campo antigo. ${DE_PROPOSITO}`);
});

test("eng.plan: o passe crítico confere que o Run citado existe", () => {
  exige(`${PLAN} (Fase 4)`, passeCritico(), [/todo `run \{nome\}` tem o `Run \{nome\}` no cabeçalho/]);
  exige(REGRA_PLAN, checklistDoPlano(), [/Todo `run \{nome\}` das provas tem o `Run \{nome\}` no cabeçalho/]);
});

test("eng.plan: todo critério tem ao menos uma prova", () => {
  exige(`${PLAN} (Fase 4)`, passeCritico(), [/todo `CA-NN` não riscado aparece em ao menos uma prova/]);
  exige(REGRA_PLAN, checklistDoPlano(), [/Todo `CA-NN` não riscado aparece em ao menos uma prova \(não vale para `architecture\.md` sem `CA-NN`\)/]);
});

test("eng.plan: teste que depende da tarefa seguinte junta as duas", () => {
  exige(`${PLAN} (Fase 3)`, detalhe(), [/Se ele depende da tarefa seguinte, junte as duas, em vez de adiar o teste/, /guarda só os testes que cruzam tarefas/]);
  exige(`${REGRA_PLAN} (Prova da tarefa)`, provaDaTarefa(), [/junte as duas tarefas, em vez de adiar o teste/]);
});

test("eng.plan: ferramenta que não imprime nomes pergunta pela variante detalhada", () => {
  exige(`${PLAN} (Fase 2)`, secao(PLAN, "Fase 2: Pesquisa no Codebase"), [
    /Ferramenta que não imprime o nome dos testes que passam.*Pergunte uma vez.*Com o Sim, .*`informado pelo usuário`; nenhum arquivo do projeto muda\. Com o Não, a prova é um comando que roda só aquele teste/,
  ]);
});

test("guia do eng.plan explica a prova", () => {
  exige(GUIA_PLAN, secao(GUIA_PLAN, "Prova de cada tarefa"), [/\*\*Prova:\*\*\n- CA-01: `run unit \| /, /só completa a tarefa com a prova verde/]);
  exige(GUIA_PLAN, secao(GUIA_PLAN, "Perguntas que ele faz"), [/não mostra o nome dos testes que passam/]);
});

test("eng.plan, regra e guia citam os mesmos formatos de prova", () => {
  const formatos = [/`run \{nome\} \\?\| \{teste\}`/, /`manual:/, /comando/];
  for (const [onde, texto] of [[PLAN, detalhe()], [REGRA_PLAN, provaDaTarefa()], [GUIA_PLAN, secao(GUIA_PLAN, "Prova de cada tarefa")]]) exige(onde, texto, formatos);
});
