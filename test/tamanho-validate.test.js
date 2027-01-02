// Testes do `jarvis eng-global-validate` por tamanho da tarefa (#311): marcas do template, documento curto e passos.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { runProofs } from "../bin/commands/proofs.js";
import { runValidate } from "../bin/commands/validate.js";
import { readLines } from "../bin/lib/proofs/plan-reader.js";
import { validateArchitecture } from "../bin/lib/validate/architecture.js";
import { STEP_RULES, validateSteps } from "../bin/lib/validate/steps.js";
import { heading, requiredHeadings } from "../bin/lib/validate/template.js";
import {
  ARQUITETURA,
  MODELO_ARQUITETURA,
  SESSAO,
  avisos,
  erros,
  linhaDe,
  repoRoot,
  trocar,
  workspace,
} from "./validate-helpers.js";

const CURTO = readFileSync(
  join(repoRoot, "test/fixtures/validate/architecture-pequeno.md"),
  "utf8"
);
const SEM_MARCAS = MODELO_ARQUITETURA.replace(/^<!-- tamanho: .* -->$/gm, "");
const template = MODELO_ARQUITETURA;
const estragar = (de, para) => trocar(CURTO, de, para);
const titulos = (tamanho) => requiredHeadings(MODELO_ARQUITETURA, tamanho).map((h) => h.title);

/** Tira do documento uma seção inteira, pelo começo do título. */
function semSecao(texto, titulo) {
  const linhas = texto.split("\n");
  const i = linhas.findIndex((l) => `${l} `.startsWith(`${titulo} `));
  assert.notEqual(i, -1, titulo);
  const nivel = heading(linhas[i]).level;
  const fim = linhas.slice(i + 1).findIndex((l) => heading(l)?.level <= nivel);
  linhas.splice(i, fim === -1 ? linhas.length : fim + 1);
  return linhas.join("\n");
}

const pequena = (arquivos = {}) =>
  workspace({
    "api/LEIA.md": "x",
    [`${SESSAO}/plan.md`]: null,
    [`${SESSAO}/architecture.md`]: CURTO,
    [`${SESSAO}/context.md`]: "tamanho: pequeno\n",
    ...arquivos,
  });

/** Roda o comando e devolve o código e o que ele mostrou. */
function rodar(documento, dir) {
  const linhas = [];
  const r = runValidate({ _: [documento, "EX-1"] }, dir, { log: (l) => linhas.push(l) });
  return { ...r, saida: linhas.join("\n") };
}

// --- Marcas do template ---------------------------------------------------------------------

test("tamanho: o template marca a partir de que tamanho cada seção é exigida", () => {
  assert.deepEqual(titulos("pequeno"), [
    "1. Visão Geral",
    "1.1 Contexto",
    "1.3 Escopo",
    "1.4 Critérios de aceite",
    "2.5 Premissas e Passe Crítico",
  ]);
  const grande = titulos("grande");
  const medio = titulos("médio");
  assert.deepEqual(
    grande.filter((t) => !medio.includes(t)),
    [
      "2.4 Padrões e Convenções a Seguir",
      "3. Decisões Arquiteturais",
      "4. Dependências",
      "4.1 Dependências Internas",
      "4.2 Dependências Externas",
      "4.3 Dependências de Outras Tasks",
      "6.2 Performance",
      "6.3 Escalabilidade",
      "6.4 Observabilidade",
      "7. Diagrama de Arquitetura",
      "9. Referências",
      "10. Próximos Passos",
      "Histórico de Revisões",
    ]
  );
  // Sem tamanho, vale o caminho completo, com ou sem as marcas.
  const nomes = (modelo) => requiredHeadings(modelo).map((h) => h.title);
  assert.deepEqual(nomes(MODELO_ARQUITETURA), grande);
  assert.deepEqual(nomes(SEM_MARCAS), grande);
  // A marca fica logo abaixo de um título e só usa os dois valores que mudam algo.
  const linhas = readLines(MODELO_ARQUITETURA).lines.filter((l) => l.text.trim());
  linhas.forEach(({ text, number }, i) => {
    if (!text.startsWith("<!-- tamanho:")) return;
    assert.match(text, /^<!-- tamanho: (médio|grande) -->$/, `linha ${number}`);
    assert.ok(heading(linhas[i - 1].text), `linha ${number} não está abaixo de um título`);
  });
});

// --- architecture.md por tamanho ------------------------------------------------------------

test("tamanho: no médio, seção só do grande pode faltar", () => {
  const doGrande = ["### 2.4", "## 3.", "## 4.", "### 6.2", "### 6.3", "### 6.4", "## 7.", "## 9."];
  const curto = doGrande.reduce(semSecao, ARQUITETURA);
  const dir = (texto, contexto) =>
    workspace({
      [`${SESSAO}/architecture.md`]: texto,
      [`${SESSAO}/context.md`]: contexto,
    });
  assert.equal(rodar("architecture", dir(curto, "tamanho: médio\n")).code, 0);
  for (const contexto of ["tamanho: grande\n", "rigor: padrão\n", null]) {
    const r = rodar("architecture", dir(curto, contexto));
    assert.equal(r.code, 1, String(contexto));
    assert.deepEqual([...new Set(erros(r.problems))], ["secao-ausente"]);
  }
  // O que o médio exige continua exigido.
  for (const titulo of ["### 1.2", "### 2.3", "## 5.", "### 6.0", "### 6.5", "## 8."]) {
    const sem = rodar("architecture", dir(semSecao(curto, titulo), "tamanho: médio\n"));
    assert.ok(erros(sem.problems).includes("secao-ausente"), titulo);
  }
});

test("tamanho: o documento curto completo sai com 0 em validate architecture", () => {
  const r = rodar("architecture", pequena());
  assert.equal(r.code, 0, r.saida);
  assert.deepEqual(r.problems, []);
  // O mesmo documento, sem o tamanho, é cobrado como sempre.
  assert.equal(rodar("architecture", pequena({ [`${SESSAO}/context.md`]: null })).code, 1);
  // Critério e cobertura são cobrados também no pequeno.
  const regras = (texto) =>
    erros(rodar("architecture", pequena({ [`${SESSAO}/architecture.md`]: texto })).problems);
  assert.ok(regras(semSecao(CURTO, "### 1.4")).includes("secao-ausente"));
  assert.deepEqual(regras(CURTO.replace(/^\*\*Cobertura do card.*$/m, "")), ["cobertura-ausente"]);
  assert.ok(regras(semSecao(CURTO, "## Passos")).includes("passos-ausentes"));
  // Documento sem nenhum CA-NN não é tratado como antigo: o tamanho é mais novo que os critérios.
  assert.ok(
    regras(CURTO.replace(/\*\*CA-\d+\*\* — |CA-\d+: |CA-\d+/g, "")).includes("criterio-sem-numero")
  );
});

test("tamanho: documento que nasceu curto e virou médio só recebe avisos do que falta", () => {
  const achados = validateArchitecture(CURTO, { template, size: "médio" });
  assert.deepEqual(erros(achados), []);
  assert.ok(avisos(achados).length > 5);
  assert.ok(erros(validateArchitecture(CURTO, { template, size: "grande" })).length > 5);
  const semEscopo = validateArchitecture(semSecao(CURTO, "### 1.3"), { template, size: "médio" });
  assert.deepEqual(erros(semEscopo), ["secao-ausente"]);
});

test("tamanho: template sem as marcas gera um aviso só, e critério continua obrigatório", () => {
  for (const size of ["pequeno", "médio"]) {
    const achados = validateArchitecture(CURTO, { template: SEM_MARCAS, size });
    assert.deepEqual(erros(achados), [], size);
    assert.deepEqual(avisos(achados), ["secao-ausente"], size);
    assert.match(achados[0].message, /não diz o que o tamanho .* exige, e faltam \d+ seções/);
    const sem = validateArchitecture(semSecao(CURTO, "### 1.4"), { template: SEM_MARCAS, size });
    assert.ok(erros(sem).includes("secao-ausente"), size);
  }
  assert.deepEqual(validateArchitecture(ARQUITETURA, { template: SEM_MARCAS, size: "médio" }), []);
});

// --- Passos ---------------------------------------------------------------------------------

const passo = (n) =>
  `\n### Passo ${n}: Mais um [Não Iniciada ⏳]\n\n**Critérios:** CA-02\n\n**Prova:**\n- CA-02: \`run unit | caso ${n}\`\n`;
const PROVA_1 = "- CA-01: `run unit | recusa o cupom vencido`";

// Cada item estraga o documento curto num ponto: regra, texto estragado e o trecho da linha apontada.
const ESTRAGOS = [
  ["bloco-aberto", `${CURTO}\n\`\`\`\n`, "```"],
  ["passos-ausentes", CURTO.slice(0, CURTO.indexOf("### Passo 1")), "## Passos"],
  ["passos-demais", CURTO + [3, 4, 5, 6].map(passo).join(""), "### Passo 6"],
  ["formato-dos-passos", estragar("`run unit | recusa", "`run outro | recusa"), "run outro"],
  [
    "sobra-do-template",
    estragar(
      "Comparar a validade em `src/cupons/validar.ts`.",
      "{O que muda, onde e como, em até três frases}"
    ),
    "{O que muda",
  ],
  ["chave-fora-de-codigo", estragar("Comparar a", "Comparar {a}"), "Comparar {a}"],
  [
    "tarefa-sem-criterios",
    estragar("**Critérios:** CA-01\n", "**Critérios:** CA-01, CA-02\n").replace(
      "**Critérios:** CA-02\n",
      ""
    ),
    "### Passo 2",
    ["criterio-sem-prova"],
  ],
  [
    "criterios-formato",
    estragar("**Critérios:** CA-02", "**Critérios:** os do card"),
    "os do card",
    ["criterio-sem-tarefa"],
  ],
  [
    "criterio-inexistente",
    estragar("**Critérios:** CA-01", "**Critérios:** CA-01, CA-77"),
    "CA-77",
  ],
  ["tarefa-sem-prova", estragar(`**Prova:**\n${PROVA_1}\n`, ""), "### Passo 1"],
  ["criterio-sem-prova", estragar("- CA-01: `run", "- `run"), "**Critérios:** CA-01"],
  [
    "criterio-sem-tarefa",
    estragar("ficar igual\n", "ficar igual\n- [ ] **CA-03** — A recusa DEVE ficar no log\n"),
    "**CA-03**",
  ],
];

test("tamanho: toda regra dos passos tem um exemplo estragado que ela reprova", () => {
  for (const [regra, texto, trecho, junto = []] of ESTRAGOS) {
    const achados = validateSteps(texto, { template });
    const achado = achados.find((p) => p.rule === regra);
    assert.ok(achado, `${regra} não foi apontada: ${JSON.stringify(achados)}`);
    assert.deepEqual(
      [...new Set(achados.map((p) => p.rule))].sort(),
      [regra, ...junto].sort(),
      `${regra} veio com outra`
    );
    assert.equal(achado.line, linhaDe(texto, trecho), regra);
    assert.ok(achado.fix, regra);
    assert.doesNotMatch(achado.message, /tarefa 1\.|da fase/, regra);
    const dir = pequena({ [`${SESSAO}/architecture.md`]: texto });
    const esperado = STEP_RULES[regra] === "error" ? 1 : 0;
    assert.equal(rodar("plan", dir).code, esperado, regra);
    // Pelo architecture, o mesmo defeito aparece uma vez só.
    const inteiro = rodar("architecture", dir);
    assert.equal(inteiro.code, esperado, regra);
    const vezes = inteiro.problems.filter((p) => p.rule === regra && p.line === achado.line);
    assert.equal(vezes.length, 1, `${regra} repetida`);
  }
  assert.deepEqual(ESTRAGOS.map(([r]) => r).sort(), Object.keys(STEP_RULES).sort());
});

test("tamanho: passo sem critério ou prova, critério sem passo e sexto passo são apontados", () => {
  const mensagens = (regra) => {
    const [, texto] = ESTRAGOS.find(([r]) => r === regra);
    return validateSteps(texto, { template }).find((p) => p.rule === regra).message;
  };
  assert.equal(mensagens("tarefa-sem-criterios"), "o passo 2 não tem o campo **Critérios:**");
  assert.equal(mensagens("tarefa-sem-prova"), "o passo 1 não tem **Prova:**");
  assert.equal(mensagens("criterio-sem-tarefa"), "CA-03 não aparece em nenhum passo");
  assert.match(mensagens("passos-demais"), /até 5 passos, e esta tem 6/);
  assert.deepEqual(validateSteps(CURTO + [3, 4, 5].map(passo).join(""), { template }), []);
});

// --- validate plan --------------------------------------------------------------------------

test("tamanho: validate plan confere os passos e sai com 0 sem plan.md", () => {
  const r = rodar("plan", pequena());
  assert.equal(r.code, 0, r.saida);
  assert.match(r.saida, /passos do architecture\.md: nenhum problema/);
});

test("tamanho: sem plan.md e fora do pequeno, validate plan sai com 2", () => {
  for (const contexto of ["tamanho: médio\n", "tamanho: grande\n", "rigor: padrão\n", null]) {
    const r = rodar("plan", pequena({ [`${SESSAO}/context.md`]: contexto }));
    assert.equal(r.code, 2, String(contexto));
    assert.match(r.error, /plan\.md não encontrado/);
  }
});

test("tamanho: o documento curto aprovado no validate roda no proofs", async () => {
  const pronto = CURTO.replace("— (aguardando aprovação)", '2027-01-01 por ana.souza: "Aprovar"')
    .replace("Run unit: `npm test`", "Run unit: `echo ok 1 - recusa o cupom vencido`")
    .replace("`npm run lint`", "`true`")
    .replace("mantém o total quando o cupom é recusado`", "recusa o cupom vencido`");
  const dir = pequena({ [`${SESSAO}/architecture.md`]: pronto });
  assert.equal(rodar("architecture", dir).code, 0);
  assert.equal(rodar("plan", dir).code, 0);
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  assert.equal((await runProofs({ _: ["EX-1"] }, dir, { env })).code, 0);
});
