// Testes do `jarvis eng-global-validate architecture` (#303): regras, template em uso e comando.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { runValidate } from "../bin/commands/validate.js";
import {
  ARCHITECTURE_RULES,
  readRigor,
  validateArchitecture,
} from "../bin/lib/validate/architecture.js";
import { requiredHeadings, resolveTemplate } from "../bin/lib/validate/template.js";
import {
  ARQUITETURA,
  MODELO_ARQUITETURA,
  SESSAO,
  avisos,
  erros,
  linhaDe,
  repoRoot,
  semNumeros,
  trocar,
  workspace,
} from "./validate-helpers.js";

const conferir = (texto, { template = MODELO_ARQUITETURA, rigor } = {}) =>
  validateArchitecture(texto, { template, rigor });
const estragar = (de, para) => trocar(ARQUITETURA, de, para);
const FORA = ARQUITETURA.match(/^Fora desta tarefa:.*$/m)[0];
const TABELA = ARQUITETURA.match(/^\| Assunto \|[\s\S]*?\n\n/m)[0];
const COBERTURA = ARQUITETURA.match(/^Cobertura do card:.*$/m)[0];
const secao = (titulo) => new RegExp(`^${titulo}\\n[\\s\\S]*?(?=^#{2,3} )`, "m");
const semSecao = (titulo) => {
  const sem = ARQUITETURA.replace(secao(titulo), "");
  assert.notEqual(sem, ARQUITETURA);
  return sem;
};

// Cada item estraga o exemplo correto num ponto: regra, trecho, troca e o trecho da linha apontada.
const ESTRAGOS = [
  [
    "bloco-aberto",
    "| 2027-01-01 | ana.souza |",
    "```\n| 2027 | ana.souza |",
    "```\n".trim(),
    { ultima: true },
  ],
  ["secao-ausente", "### 1.2 Objetivo\n", "", "### 1.3 Escopo"],
  [
    "sobra-do-template",
    "Log da rota.",
    "- **Logs necessários:** {lista de logs importantes}",
    "Logs necessários",
  ],
  ["chave-fora-de-codigo", "Log da rota.", "Log de {nome da rota}.", "{nome da rota}"],
  [
    "criterios-ausentes",
    ARQUITETURA.match(/- \[ \] \*\*CA-01[\s\S]*?ja_cancelada`\n/)[0],
    "Os do card.\n",
    "### 1.4",
  ],
  ["criterio-sem-numero", "**CA-04** — O cancelamento", "O cancelamento", "O cancelamento DEVE"],
  ["criterio-repetido", "**CA-04** — O", "**CA-03** — O", "O cancelamento DEVE"],
  ["criterio-formato", "O cancelamento DEVE ficar", "O cancelamento fica", "O cancelamento fica"],
  [
    "criterio-substituto",
    "substituído por CA-05",
    "substituído por CA-09",
    "substituído por CA-09",
  ],
  ["assuntos-ausentes", `${TABELA}${FORA}`, "Nada a dizer.", "### 6.0"],
  ["assunto-dispensa", TABELA, "Dispensada: sem tempo.\n\n", "Dispensada"],
  [
    "assunto-em-branco",
    "chegar duas vezes? | CA-05 |",
    "chegar duas vezes? | — |",
    "chegar duas vezes?",
  ],
  [
    "assunto-resposta",
    "chegar duas vezes? | CA-05 |",
    "chegar duas vezes? | N/A |",
    "chegar duas vezes?",
  ],
  ["assunto-sem-link", "[`validarId`](../src/ids.ts#L4)", "`validarId`", "`validarId`"],
  ["assunto-sem-motivo", "não se aplica: reativar é outra rota", "não se aplica", "voltar a ativa"],
  [
    "assunto-criterio",
    "chegar duas vezes? | CA-05 |",
    "chegar duas vezes? | CA-08 |",
    "chegar duas vezes?",
  ],
  ["assunto-questao", "quantas vezes: [Q1](#q1)", "quantas vezes: Q7", "quantas vezes: Q7"],
  ["assunto-esquecido", "ciclo de vida do dado (nada é apagado); ", "", "Fora desta tarefa:"],
  ["cobertura-ausente", `${COBERTURA}\n`, "", "### 2.5"],
  ["cobertura-formato", COBERTURA, "Cobertura do card: tudo coberto", "Cobertura do card:"],
  ["cobertura-conta", "card: 7 requisitos", "card: 8 requisitos", "Cobertura do card:"],
  [
    "cobertura-lista",
    "- Exportar o histórico em PDF → fora do escopo (1.3): fica para a próxima versão\n",
    "",
    "Cobertura do card:",
  ],
];

test("validate architecture: toda regra tem um exemplo estragado que ela reprova", () => {
  for (const [regra, de, para, trecho, { ultima } = {}] of ESTRAGOS) {
    const texto = estragar(de, para);
    const achados = conferir(texto);
    const achado = achados.find((p) => p.rule === regra);
    assert.ok(achado, `${regra} não foi apontada: ${JSON.stringify(achados)}`);
    assert.deepEqual([...new Set(achados.map((p) => p.rule))], [regra], `${regra} veio com outra`);
    const linhas = texto.split("\n");
    const esperada = ultima
      ? linhas.findLastIndex((l) => l.includes(trecho)) + 1
      : linhaDe(texto, trecho);
    assert.equal(achado.line, esperada, regra);
    assert.ok(achado.fix, regra);
    const dir = workspace({ [`${SESSAO}/architecture.md`]: texto });
    const { code } = runValidate({ _: ["architecture", "EX-1"] }, dir);
    assert.equal(code, ARCHITECTURE_RULES[regra] === "error" ? 1 : 0, regra);
  }
  assert.deepEqual(ESTRAGOS.map(([r]) => r).sort(), Object.keys(ARCHITECTURE_RULES).sort());
});

// --- Seções e sobras ------------------------------------------------------------------------

test("validate architecture: seção obrigatória que falta é apontada pelo título", () => {
  const titulos = requiredHeadings(MODELO_ARQUITETURA);
  assert.ok(titulos.length > 25);
  for (const { level, title } of titulos) {
    const linha = `${"#".repeat(level)} ${title}\n`;
    const achado = conferir(estragar(linha, "")).find((p) => p.rule === "secao-ausente");
    assert.equal(achado?.message, `falta a seção "${linha.trim()}"`);
    assert.equal(achado.level, "error");
  }
  // Nome livre e seção opcional não são cobrados.
  assert.ok(titulos.every(({ title }) => !title.includes("{") && !title.includes("se aplicável")));
});

test("validate architecture: no rigor mínimo, subseção que falta é aviso, salvo a 1.4", () => {
  const nivel = (titulo, rigor) =>
    conferir(semSecao(titulo), { rigor }).find((p) => p.rule === "secao-ausente").level;
  assert.equal(nivel("### 6.3 Escalabilidade", "mínimo"), "warning");
  assert.equal(nivel("### 6.3 Escalabilidade", "padrão"), "error");
  assert.equal(nivel("### 1.4 Critérios de aceite", "mínimo"), "error");
  const semParte = estragar("## 5. Riscos e Mitigações\n", "");
  assert.ok(erros(conferir(semParte, { rigor: "mínimo" })).includes("secao-ausente"));
});

test("validate architecture: linha igual à do template é erro, outra chave é aviso", () => {
  const com = (linha) => conferir(estragar("Log da rota.", linha));
  const igual = com("- **Métricas:** {métricas a adicionar/monitorar}");
  assert.deepEqual(erros(igual), ["sobra-do-template"]);
  // Vale também quando a chave está entre crases no template.
  const comCrases = MODELO_ARQUITETURA.split("\n").find((l) => l.startsWith("> **Branch:**"));
  assert.deepEqual(erros(com(comCrases)), ["sobra-do-template"]);
  const outra = com("Restam {n} itens.");
  assert.deepEqual([erros(outra), avisos(outra)], [[], ["chave-fora-de-codigo"]]);
  assert.deepEqual(com("Muda o `{status}`."), []);
  assert.deepEqual(com("```\n- **Métricas:** {métricas a adicionar/monitorar}\n{x}\n```"), []);
});

test("validate architecture: o template sem preencher reprova, sem repetir a mesma linha", () => {
  const achados = conferir(MODELO_ARQUITETURA);
  assert.ok(achados.length > 50);
  const linhas = achados.filter((p) => p.level === "error").map((p) => p.line);
  assert.equal(new Set(linhas).size, linhas.length);
});

// --- Critérios, nove assuntos e cobertura ---------------------------------------------------

test("validate architecture: critério sem número, repetido ou fora do formato é apontado", () => {
  const regras = (texto) =>
    erros(
      conferir(estragar("O cancelamento DEVE ficar no histórico da conta com data e autor", texto))
    );
  for (const bom of [
    "O sistema DEVE gravar a data",
    "As rotas DEVEM responder 401",
    "`docs/conta.md` DEVE explicar a tela",
    "QUANDO o dia vira, ENTÃO o job DEVE rodar",
    "SE o banco cai, ENTÃO a API DEVE responder 503",
    "ENQUANTO a fila está cheia, a API DEVE responder 429",
  ]) {
    assert.deepEqual(regras(bom), [], bom);
  }
  for (const ruim of [
    "O sistema deve gravar a data",
    "O sistema DEVE",
    "QUANDO o dia vira, o job DEVE rodar",
    "Se o banco cai, a API DEVE responder 503",
    "SE o banco cai, ENTÃO a API responde 503",
    "Gravar a data",
  ]) {
    assert.deepEqual(regras(ruim), ["criterio-formato"], ruim);
  }
});

test("validate architecture: critério recuado também é conferido, e o detalhe dele não", () => {
  const depois = (linha) =>
    erros(conferir(ARQUITETURA.replace(/^(- \[ \] \*\*CA-01.*)$/m, `$1\n${linha}`)));
  assert.deepEqual(depois(" - [ ] **CA-09** — Gravar a data"), ["criterio-formato"]);
  assert.deepEqual(depois("  - **CA-09** — Gravar a data"), ["criterio-formato"]);
  assert.deepEqual(depois("  - vale também para o plano anual"), []);
  assert.deepEqual(depois("  - CA-01 vale também para o plano anual"), []);
});

test("validate architecture: critério riscado não conta, e o substituto precisa existir", () => {
  const citaRiscado = conferir(
    estragar("chegar duas vezes? | CA-05 |", "chegar duas vezes? | CA-02 |")
  );
  assert.match(citaRiscado[0].message, /CA-02, que foi substituído/);
  // O texto riscado pode estar em qualquer formato.
  const antigo = estragar(
    "~~**CA-02** — SE a assinatura já está cancelada, ENTÃO a API DEVE responder 200~~",
    "~~**CA-02** — Responder 200~~"
  );
  assert.deepEqual(conferir(antigo), []);
});

test("validate architecture: resposta em branco, fora das quatro formas ou com CA inexistente é apontada", () => {
  const responder = (resposta) =>
    erros(conferir(estragar("chegar duas vezes? | CA-05 |", `chegar duas vezes? | ${resposta} |`)));
  for (const boa of [
    "CA-05",
    "CA-01; CA-05",
    "não se aplica: só lê dados",
    "Não se aplica: a tarefa só lê dados",
    "[Q1](#q1)",
    "já coberto por [`x` (`a.ts:3`)](../a.ts#L3)",
    "CA-05; em lote: não se aplica: não há lote (ver; a; rota)",
  ]) {
    assert.deepEqual(responder(boa), [], boa);
  }
  for (const [ruim, regra] of [
    ["", "assunto-em-branco"],
    ["-", "assunto-em-branco"],
    ["sim", "assunto-resposta"],
    ["não se aplica", "assunto-sem-motivo"],
    ["não se aplica: —", "assunto-sem-motivo"],
    ["CA-05; em lote: não se aplica", "assunto-sem-motivo"],
    ["já coberto por `a.ts`", "assunto-sem-link"],
    ["já coberto; CA-05 em [x](y)", "assunto-sem-link"],
    ["CA-77", "assunto-criterio"],
    ["Q9", "assunto-questao"],
  ]) {
    assert.deepEqual(responder(ruim), [regra], ruim);
  }
});

test("validate architecture: assunto que falta na 6.0 segue o rigor", () => {
  assert.deepEqual(conferir(ARQUITETURA, { rigor: "padrão" }), []);
  const alto = conferir(ARQUITETURA, { rigor: "alto" });
  assert.deepEqual(erros(alto), Array(5).fill("assunto-esquecido"));
  assert.match(alto.map((p) => p.message).join("\n"), /"Falha no meio"[\s\S]*"Concorrência"/);

  // No mínimo, a tabela parcial passa, mesmo sem a linha "Fora desta tarefa:".
  assert.deepEqual(conferir(estragar(FORA, ""), { rigor: "mínimo" }), []);
  assert.ok(erros(conferir(estragar(FORA, ""))).includes("assunto-esquecido"));

  const dispensa = (texto) => estragar(`${TABELA}${FORA}`, texto);
  const regras = (texto, rigor) => erros(conferir(dispensa(texto), { rigor }));
  assert.deepEqual(regras("Dispensada: rigor mínimo.", "mínimo"), []);
  assert.deepEqual(regras("Dispensada: rigor mínimo.", "padrão"), ["assunto-dispensa"]);
  for (const rigor of ["mínimo", "padrão", "alto"]) {
    assert.deepEqual(regras("Dispensada: tarefa só de documentação (muda o guia).", rigor), []);
    assert.deepEqual(regras("", rigor), ["assuntos-ausentes"]);
  }
  // Todos fora, com motivo, só no padrão.
  const nove = requiredTopics().map((t) => t.toLowerCase());
  const todos = `Fora desta tarefa: ${nove.join(", ")} (só muda um texto).`;
  assert.deepEqual(regras(todos, "padrão"), []);
  assert.deepEqual(regras(todos, "alto"), ["assuntos-ausentes"]);
  const semMotivo = estragar("ciclo de vida do dado (nada é apagado)", "ciclo de vida do dado");
  assert.deepEqual(erros(conferir(semMotivo)), ["assunto-sem-motivo"]);

  for (const [contexto, esperado] of [
    ["", "padrão"],
    ["CONTEXT_PROFILE:\n  rigor: mínimo", "mínimo"],
    ["rigor: minimo", "mínimo"],
    ["  rigor: alto          # mínimo | padrão | alto", "alto"],
    ["rigor: [mínimo|padrão|alto]", "padrão"],
  ]) {
    assert.equal(readRigor(contexto), esperado, contexto);
  }
});

/** Nomes dos assuntos na tabela do template. */
function requiredTopics() {
  const tabela = MODELO_ARQUITETURA.match(/^### 6\.0[\s\S]*?^### /m)[0];
  return [...tabela.matchAll(/^\| ([^|]+?) \|.*\{resposta\} \|$/gm)].map((m) => m[1]);
}

test("validate architecture: cobertura que falta, não fecha ou não bate com a lista é apontada", () => {
  const conta = conferir(estragar("card: 7 requisitos", "card: 8 requisitos"));
  assert.equal(conta[0].message, "a cobertura não fecha: 8 requisitos, mas 5 + 1 + 1 = 7");
  const lista = conferir(estragar("- Prazo para se arrepender → [Q1](#q1)\n", ""));
  assert.match(
    lista[0].message,
    /tem 1 itens, mas a conta diz 2 \(1 fora do escopo \+ 1 em questões\)/
  );
  const semLista = estragar(
    /Cobertura do card:[\s\S]*?\[Q1\]\(#q1\)/.exec(ARQUITETURA)[0],
    "Cobertura do card: 1 requisito, 1 em critério, 0 fora do escopo, 0 em questões\n\nInstruções de entrega: PR único."
  );
  assert.deepEqual(conferir(semLista), []);
  // Lista recuada é a mesma lista; subitem e continuação não contam nem a encerram.
  const comLista = (itens) =>
    conferir(
      estragar(
        /Cobertura do card:[\s\S]*?\[Q1\]\(#q1\)/.exec(ARQUITETURA)[0],
        `Cobertura do card: 3 requisitos, 1 em critérios, 1 fora do escopo, 1 em questões\n\n${itens}`
      )
    );
  assert.deepEqual(comLista("  - CSV → fora\n  - Prazo → Q1"), []);
  assert.deepEqual(comLista("- CSV → fora\n  - sem colunas\n  por enquanto\n- Prazo → Q1"), []);
  assert.deepEqual(erros(comLista("  - CSV → fora\n    - Prazo → Q1")), ["cobertura-lista"]);
  const umaQuestao = estragar(
    /Cobertura do card:[\s\S]*?\[Q1\]\(#q1\)/.exec(ARQUITETURA)[0],
    "Cobertura do card: 2 requisitos, 1 em critérios, 0 fora do escopo, 1 em questão\n\n- Prazo → Q1\n  com detalhe"
  );
  assert.deepEqual(conferir(umaQuestao), []);
});

const BLOCO_COBERTURA = /Cobertura do card:[\s\S]*?\[Q1\]\(#q1\)/.exec(ARQUITETURA)[0];

test("validate architecture: itens das instruções de entrega não contam como lista da cobertura", () => {
  const ENTREGA = "Instruções de entrega:\n\n- branch a partir da main\n- um PR único";
  const comBloco = (bloco) => conferir(estragar(BLOCO_COBERTURA, bloco));
  // A lista dos dois requisitos falta: os itens da entrega não a substituem.
  const falta = comBloco(`${COBERTURA}\n\n${ENTREGA}`);
  assert.deepEqual(erros(falta), ["cobertura-lista"]);
  assert.match(falta[0].message, /tem 0 itens, mas a conta diz 2/);
  // Sem nada fora dos critérios, os itens da entrega não viram lista.
  const zero = "Cobertura do card: 5 requisitos, 5 em critérios, 0 fora do escopo, 0 em questões";
  assert.deepEqual(comBloco(`${zero}\n\n${ENTREGA}`), []);
  assert.deepEqual(comBloco(`${zero}\n\nInstruções de entrega:\n- branch\n  a partir da main`), []);
  // Linha em branco entre as instruções não as transforma em requisitos.
  const soltas =
    "Instruções de entrega:\n\n- branch a partir da main\n\n- um PR único\n\n- sem bump";
  assert.deepEqual(comBloco(`${zero}\n\n${soltas}`), []);
  assert.deepEqual(erros(comBloco(`${COBERTURA}\n\n${soltas}`)), ["cobertura-lista"]);
  // A lista da cobertura vem antes das instruções em lista, como no template.
  const lista = "- PDF → fora do escopo (1.3): próxima versão\n- Prazo → [Q1](#q1)";
  assert.deepEqual(comBloco(`${COBERTURA}\n\n${lista}\n\n${ENTREGA}`), []);
  const depois = comBloco(`${COBERTURA}\n\n${ENTREGA}\n\n${lista}`);
  assert.deepEqual(erros(depois), ["cobertura-lista"]);
  assert.match(depois[0].fix, /antes de Instruções de entrega/);
  // Escritas numa linha só, as instruções podem vir antes da lista; a linha que a apresenta, também.
  assert.deepEqual(comBloco(`${COBERTURA}\n\nInstruções de entrega: PR único.\n\n${lista}`), []);
  assert.deepEqual(comBloco(`${COBERTURA}\n\nNão viraram critério:\n\n${lista}`), []);
});

test("validate architecture: cobertura dentro de citação é contada", () => {
  const citar = (texto) =>
    texto
      .split("\n")
      .map((l) => (l ? `> ${l}` : ">"))
      .join("\n");
  const comBloco = (bloco) => conferir(estragar(BLOCO_COBERTURA, citar(bloco)));
  assert.deepEqual(comBloco(BLOCO_COBERTURA), []);
  const umItem = comBloco(BLOCO_COBERTURA.replace(/\n- Prazo.*$/, ""));
  assert.deepEqual(erros(umItem), ["cobertura-lista"]);
  assert.match(umItem[0].message, /tem 1 itens, mas a conta diz 2/);
  const entrega = `${BLOCO_COBERTURA}\n\nInstruções de entrega:\n- um PR único`;
  assert.deepEqual(comBloco(entrega), []);
});

// --- Documento correto escrito de outro jeito ------------------------------------------------

test("validate architecture: jeitos diferentes de escrever o mesmo não reprovam", () => {
  const partido = FORA.replace("; ciclo de vida", ";\nciclo de vida");
  const emLista = FORA.replace("Fora desta tarefa: ", "Fora desta tarefa:\n\n- ").replaceAll(
    "; ",
    "\n- "
  );
  for (const [nome, de, para] of [
    [
      "questão só pela âncora",
      "chegar duas vezes? | CA-05 |",
      "chegar duas vezes? | [prazo](#q1--prazo) |",
    ],
    ["fora desta tarefa em duas linhas", FORA, partido],
    ["fora desta tarefa em lista", FORA, emLista],
    ["fora desta tarefa com o rótulo em negrito", "Fora desta tarefa:", "**Fora desta tarefa**:"],
    [
      "motivo sem parênteses",
      "ciclo de vida do dado (nada é apagado)",
      "ciclo de vida do dado: nada é apagado",
    ],
    ["cobertura com o rótulo em negrito", "Cobertura do card: 7", "**Cobertura do card**: **7**"],
    [
      "cobertura citada no escopo",
      "- Cancelar pela página da conta\n",
      "- Cancelar pela página da conta\n- Cobertura do card: mostrar na tela\n",
    ],
    ["linha antes da lista da cobertura", "em questões\n", "em questões\n\nSem critério:\n"],
    ["três crases em linha no começo", "Log da rota.", "```npm test``` é o comando."],
    [
      "critério em duas linhas",
      "ENTÃO a API DEVE responder 409",
      "ENTÃO\n  a API DEVE responder 409",
    ],
    [
      "critério com negrito nas palavras",
      "— SE a assinatura já está cancelada, ENTÃO a API DEVE responder 409",
      "— **SE** a assinatura já está cancelada, **ENTÃO** a API **DEVE** responder 409",
    ],
    [
      "não se aplica no meio de outra resposta",
      "chegar duas vezes? | CA-05 |",
      "chegar duas vezes? | CA-05 (em lote não se aplica) |",
    ],
  ]) {
    assert.deepEqual(conferir(estragar(de, para)), [], nome);
  }
  assert.deepEqual(conferir(ARQUITETURA.replace(/\n/g, "\r\n")), []);
  assert.deepEqual(conferir(ARQUITETURA.normalize("NFD")), []);
  assert.equal(readRigor("rigor: mínimo".normalize("NFD")), "mínimo");
});

test("validate architecture: separador diferente depois do número não esconde o formato errado", () => {
  for (const inicio of [
    "**CA-04:** ",
    "**CA-04** (RQT-1) — ",
    "**CA-04** [RQT-1](a.md) — ",
    "**CA-04** — **QUANDO** o dia vira, ",
  ]) {
    const quando = inicio.includes("QUANDO") ? "" : "QUANDO o dia vira, ";
    const texto = estragar(
      "**CA-04** — O cancelamento DEVE",
      `${inicio}${quando}o cancelamento DEVE`
    );
    assert.deepEqual(erros(conferir(texto)), ["criterio-formato"], inicio);
  }
});

test("validate architecture: assunto citado só no motivo de outro não foi respondido", () => {
  const texto = estragar(
    "falha no meio e concorrência (é uma escrita só, numa linha)",
    "falha no meio (não há concorrência)"
  );
  const [achado, ...resto] = conferir(texto);
  assert.deepEqual(resto, []);
  assert.match(achado.message, /"Concorrência" não foi respondido/);
});

// --- Documento antigo e template sem as partes novas ----------------------------------------

test("validate architecture: sem nenhum CA-NN, campo novo que falta é aviso", () => {
  const numerado = semSecao("### 6.0 Nove assuntos que costumam faltar").replace(
    /^Cobertura do card:.*\n\n.*\n.*\n/m,
    ""
  );
  assert.deepEqual(erros(conferir(numerado)), ["secao-ausente", "cobertura-ausente"]);
  const antigo = conferir(semNumeros(numerado));
  assert.deepEqual(erros(antigo), []);
  assert.deepEqual(
    [...new Set(avisos(antigo))],
    ["secao-ausente", "criterio-sem-numero", "cobertura-ausente"]
  );
  const semCriterios = semNumeros(numerado).replace(secao("### 1.4 Critérios de aceite"), "");
  assert.deepEqual(erros(conferir(semCriterios)), []);
});

test("validate architecture: documento antigo ainda reprova seção antiga e sobra do template", () => {
  const antigo = semNumeros(semSecao("### 6.0 Nove assuntos que costumam faltar"));
  assert.deepEqual(erros(conferir(trocar(antigo, "### 1.2 Objetivo\n", ""))), ["secao-ausente"]);
  assert.deepEqual(
    erros(conferir(trocar(antigo, "Log da rota.", "- **Alertas:** {alertas a configurar}"))),
    ["sobra-do-template"]
  );
});

test("validate architecture: template sem a 6.0 e sem a cobertura não cobra essas partes", () => {
  const template = MODELO_ARQUITETURA.replace(/^### 6\.0[\s\S]*?(?=^### 6\.1)/m, "").replace(
    /^Cobertura do card:.*$/m,
    ""
  );
  const texto = semSecao("### 6.0 Nove assuntos que costumam faltar").replace(COBERTURA, "");
  assert.deepEqual(conferir(texto, { template }), []);
});

test("validate architecture: o exemplo usa as partes fixas que existem no template", () => {
  // Se um título ou a linha da conta mudar no template, a regra deixaria de valer sem ninguém notar.
  assert.match(MODELO_ARQUITETURA, /^### 1\.4 Critérios de aceite$/m);
  assert.match(MODELO_ARQUITETURA, /^### 6\.0 Nove assuntos/m);
  assert.match(MODELO_ARQUITETURA, /^## 8\. Questões em Aberto$/m);
  assert.match(
    MODELO_ARQUITETURA.replace(/\{\w\}/g, "1"),
    /^Cobertura do card: 1 requisitos, 1 em critérios, 1 fora do escopo, 1 em questões$/m
  );
  assert.equal(requiredTopics().length, 9);
});

// --- Comando --------------------------------------------------------------------------------

const rodar = (args, dir) => {
  const linhas = [];
  const r = runValidate({ _: args }, dir, { log: (l) => linhas.push(l) });
  // eslint-disable-next-line no-control-regex
  return { ...r, saida: linhas.join("\n").replace(/\x1b\[[0-9;]*m/g, "") };
};

test("validate architecture: o exemplo completo sai com 0", () => {
  const r = rodar(["architecture", "EX-1"], workspace());
  assert.equal(r.code, 0);
  assert.equal(r.saida, "✅ architecture.md: nenhum problema");
  assert.equal(rodar(["architecture", "#ex-1"], workspace()).code, 0);
});

test("validate: todos os problemas saem de uma vez, com a linha e o que fazer", () => {
  let texto = estragar("card: 7 requisitos", "card: 8 requisitos");
  texto = trocar(texto, "**CA-04** — O cancelamento DEVE", "**CA-04** — O cancelamento vai");
  texto = trocar(texto, "### 7. Diagrama".slice(1), "## 7. Desenho");
  texto = trocar(texto, "Log da rota.", "Log de {rota}.");
  const r = rodar(["architecture", "EX-1"], workspace({ [`${SESSAO}/architecture.md`]: texto }));
  assert.equal(r.code, 1);
  const [titulo, ...linhas] = r.saida.split("\n");
  assert.equal(titulo, "❌ architecture.md: 3 problemas e 1 aviso");
  assert.equal(linhas.length, 4);
  assert.ok(
    linhas.every((l) => /^ {2}(⚠️ {2})?linha \d+: .+ → .+$/.test(l)),
    r.saida
  );
  const numeros = linhas.slice(0, 3).map((l) => Number(l.match(/linha (\d+)/)[1]));
  assert.deepEqual(
    numeros,
    [...numeros].sort((a, b) => a - b)
  );
  assert.match(linhas[3], /⚠️/);
});

test("validate: arquivo ausente, chave inválida ou documento desconhecido sai com 2", () => {
  const dir = workspace({ [`${SESSAO}/architecture.md`]: null });
  for (const [args, motivo] of [
    [["architecture", "EX-1"], /architecture\.md não encontrado/],
    [["architecture", "EX-2"], /architecture\.md não encontrado/],
    [["architecture", "../EX-1"], /chave inválida/],
    [["architecture", ".."], /chave inválida/],
    [["gate-checklist", "EX-1"], /documento desconhecido/],
    [["EX-1"], /documento desconhecido/],
    [["architecture"], /falta a chave/],
    [[], /falta o documento/],
    [["architecture", "EX-1", "--fse"], /argumento desconhecido/],
  ]) {
    const r = rodar(args, dir);
    assert.equal(r.code, 2, args.join(" "));
    assert.match(r.error, motivo);
    assert.equal(r.saida, "");
  }
});

/** Conteúdo e data de cada arquivo da pasta. */
const retrato = (dir) =>
  readdirSync(dir, { recursive: true })
    .map((p) => join(dir, p))
    .filter((p) => statSync(p).isFile())
    .map((p) => [p, statSync(p).mtimeMs, readFileSync(p, "utf8")]);

test("validate: nenhum arquivo é alterado", () => {
  const dir = workspace({
    [`${SESSAO}/architecture.md`]: estragar("card: 7 requisitos", "card: 8 requisitos"),
  });
  const antes = retrato(dir);
  assert.equal(rodar(["architecture", "EX-1"], dir).code, 1);
  rodar(["plan", "EX-1"], dir);
  assert.deepEqual(retrato(dir), antes);
});

test("validate: critério vago passa e o gate-checklist.md não é lido", () => {
  const dir = workspace({
    [`${SESSAO}/architecture.md`]: estragar(
      "O cancelamento DEVE ficar no histórico da conta com data e autor",
      "O sistema DEVE funcionar corretamente"
    ),
    [`${SESSAO}/gate-checklist.md`]: "{texto sem preencher}",
  });
  assert.equal(rodar(["architecture", "EX-1"], dir).saida, "✅ architecture.md: nenhum problema");
});

test("validate: documento sem aprovação gravada sai com 0", () => {
  const semLinha = ARQUITETURA.replace(/^> \*\*Aprovado em:.*\n/m, "");
  assert.notEqual(semLinha, ARQUITETURA);
  const dir = workspace({ [`${SESSAO}/architecture.md`]: semLinha });
  assert.equal(rodar(["architecture", "EX-1"], dir).code, 0);
});

test("validate: o rigor vem do context.md da sessão", () => {
  const dir = workspace({ [`${SESSAO}/context.md`]: "CONTEXT_PROFILE:\n  rigor: alto\n" });
  assert.match(rodar(["architecture", "EX-1"], dir).saida, /5 problemas/);
});

// --- Template em uso ------------------------------------------------------------------------

const OVERLAY = ".claude/overlays/acme/templates/engineering/architecture-template.md";

test("validate architecture: o template do overlay vence o instalado", () => {
  const env = (dir) => join(dir, ".claude/ENV.md");
  const nome = "architecture-template.md";
  const fork = `---\nforked_from: 9.2.0\nnota: "{x}"\n---\n\n# Da empresa\n`;
  const comOverlay = resolveTemplate(nome, env(workspace({ [OVERLAY]: fork })));
  assert.match(comOverlay.path, /overlays\/acme/);
  assert.equal(comOverlay.text.trim(), "# Da empresa");
  assert.deepEqual(comOverlay.warnings, []);

  const instalado = resolveTemplate(nome, env(workspace()));
  assert.match(instalado.path, /\.claude\/templates\/engineering/);

  const sem = workspace({ [`.claude/templates/engineering/${nome}`]: null });
  const pacote = resolveTemplate(nome, env(sem));
  assert.equal(pacote.path, join(repoRoot, "templates/engineering", nome));
  assert.match(pacote.warnings[0], /template do pacote/);
  assert.match(rodar(["architecture", "EX-1"], sem).saida, /^⚠️ .*pacote\n✅/);

  const invalido = workspace({ ".claude/ENV.md": "COMPANY_PROFILE=../fora\n" });
  assert.match(
    resolveTemplate(nome, env(invalido)).warnings[0],
    /COMPANY_PROFILE "..\/fora" inválido/
  );
});

test("validate: o binário usa as seções do template do overlay", () => {
  const binario = (args, dir) => {
    const env = { ...process.env };
    for (const nome of ["IDE", "JARVIS_ENV_FILE", "NODE_TEST_CONTEXT"]) delete env[nome];
    return spawnSync(
      process.execPath,
      [join(repoRoot, "bin/jarvis.js"), "eng-global-validate", ...args],
      {
        cwd: dir,
        env,
        encoding: "utf8",
      }
    );
  };
  const dir = workspace({
    [OVERLAY]: `---\nforked_from: 9.2.0\n---\n${MODELO_ARQUITETURA}\n## 11. Aprovação do jurídico\n`,
  });
  const r = binario(["architecture", "EX-1"], dir);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /falta a seção "## 11\. Aprovação do jurídico"/);
  assert.equal(binario(["architecture", "EX-1"], workspace()).status, 0);
  assert.equal(binario(["plan", "EX-1"], workspace()).status, 0);
  const erro = binario(["architecture", "EX-9"], dir);
  assert.equal(erro.status, 2);
  assert.match(erro.stdout + erro.stderr, /Nada foi conferido/);
  assert.equal(binario(["architecture", "EX-1", "--ide"], dir).status, 2);
  assert.equal(binario(["architecture", "EX-1", "--fse", "2"], dir).status, 2);
});
