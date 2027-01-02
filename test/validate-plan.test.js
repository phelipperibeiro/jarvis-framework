// Testes do `jarvis eng-global-validate plan` (#303): campos do leitor, regras do plan.md e comando.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { runValidate } from "../bin/commands/validate.js";
import { parsePlan } from "../bin/lib/proofs/plan-reader.js";
import { readCriteriaSection } from "../bin/lib/validate/architecture.js";
import { PLAN_RULES, validatePlan } from "../bin/lib/validate/plan.js";
import {
  ARQUITETURA,
  MODELO_ARQUITETURA,
  MODELO_PLANO,
  PLANO,
  SESSAO,
  avisos,
  erros,
  linhaDe,
  repoRoot,
  semNumeros,
  trocar,
  workspace,
} from "./validate-helpers.js";

// --- Leitor do plano ------------------------------------------------------------------------

test("validate: o leitor do plano devolve os critérios de cada tarefa", () => {
  const { tasks } = parsePlan(
    [
      "# Plano",
      "## FASE 1: A",
      "### 1.1 Um",
      "**Critérios:** CA-01, CA-03",
      "### 1.2 Dois",
      "**Critérios:** nenhum (preparação: prepara o CA-01)",
      "### 1.3 Três",
      "**Critérios:** ~~CA-02~~ CA-09",
      "### 1.T Testes",
      "```",
      "**Critérios:** CA-77",
      "```",
    ].join("\n")
  );
  assert.deepEqual(
    tasks.map((t) => [t.id, t.criteria && [t.criteria.ids, t.criteria.line]]),
    [
      ["1.1", [["CA-01", "CA-03"], 4]],
      ["1.2", [[], 6]],
      ["1.3", [["CA-09"], 8]],
      ["1.T", null],
    ]
  );
  const emDuas = parsePlan(
    "# P\n## FASE 1: A\n### 1.1 Um\n**Critérios:** CA-01,\nCA-05\n\nCA-09\n"
  );
  assert.deepEqual(emDuas.tasks[0].criteria.ids, ["CA-01", "CA-05"]);
  assert.equal(tasks[1].criteria.text, "nenhum (preparação: prepara o CA-01)");
});

test("validate: o leitor do plano devolve as fases exigidas em cada forma de escrever", () => {
  const exigidas = (texto) =>
    parsePlan(`# P\n## FASE 9: X\n> ⚠️ **Dependência**: ${texto}\n`).dependencies.map(
      (d) => d.requires
    );
  for (const [texto, esperado] of [
    ["Requer FASE 1 completada", ["1"]],
    ["Requer a FASE 7 completada", ["7"]],
    ["Requer FASES 1 e 2 completadas", ["1", "2"]],
    ["Requer FASES 1, 2 e 4 completadas", ["1", "2", "4"]],
    ["Requer FASES 1 a 3 completadas", ["1", "2", "3"]],
    ["Requer FASES 1–3 completadas", ["1", "2", "3"]],
    ["Requer FASE 2 e FASE 3 completadas", ["2", "3"]],
    ["Requer FASE 3 completada (nomes da FASE 8)", ["3"]],
    ["Requer FASE 7 completada. Depois vem a FASE 9", ["7"]],
    ["Requer a tarefa 1.2 e a FASE 4", ["4"]],
    ["FASE 4 completada", ["4"]],
  ]) {
    assert.deepEqual(exigidas(texto), [esperado], texto);
  }
  assert.deepEqual(exigidas("nenhuma de código (pode ir em paralelo às Fases 1–3)"), []);
  const { dependencies, phaseTitles } = parsePlan(
    "# P\n## FASE 1: A\n## FASE 2: B\n> **Dependência**: Requer FASE 1\n"
  );
  assert.deepEqual(dependencies, [{ phase: "2", line: 4, requires: ["1"] }]);
  assert.deepEqual(phaseTitles, [
    { id: "1", line: 2 },
    { id: "2", line: 3 },
  ]);
});

// --- Regras do plano ------------------------------------------------------------------------

const conferir = (texto, architecture = ARQUITETURA) =>
  validatePlan(texto, { architecture, template: MODELO_PLANO });
const estragar = (de, para) => trocar(PLANO, de, para);

// Cada item estraga o exemplo correto num ponto: regra, trecho, troca e o trecho da linha apontada.
const ESTRAGOS = [
  ["plano-sem-tarefas", PLANO.slice(PLANO.indexOf("## FASE 1:")), "Fim.\n", "Fim."],
  ["formato-do-plano", "- `npm run lint`\n", "- rodar o lint\n", "- rodar o lint"],
  [
    "sobra-do-template",
    "Criar a coluna `status`.",
    "{Descrição clara da ação a ser realizada}",
    "{Descrição",
  ],
  ["chave-fora-de-codigo", "Criar a coluna `status`.", "Criar a coluna {status}.", "{status}"],
  [
    "tarefa-sem-criterios",
    "**Critérios:** nenhum (preparação: cria a coluna que a rota grava)\n",
    "",
    "### 1.1",
  ],
  [
    "criterios-formato",
    "nenhum (preparação: cria a coluna que a rota grava)",
    "nenhum",
    "**Critérios:** nenhum",
  ],
  [
    "criterio-inexistente",
    "**Critérios:** CA-01, CA-05",
    "**Critérios:** CA-01, CA-05, CA-08",
    "CA-08",
  ],
  ["tarefa-sem-prova", "**Prova:**\n- `npm run lint`\n", "", "### 1.1"],
  [
    "criterio-sem-prova",
    "- CA-05: `run unit | recusa a assinatura já cancelada`\n",
    "",
    "**Critérios:** CA-01, CA-05",
  ],
  ["criterio-sem-tarefa", "**Critérios:** CA-03, CA-04", "**Critérios:** CA-03", null],
  ["fase-sem-testes", "### 2.T Testes da Fase 2", "### 2.2 Testes", "## FASE 2:"],
  ["dependencia-invalida", "Requer FASE 1 completada", "Requer FASE 3 completada", "Requer FASE 3"],
];

test("validate plan: toda regra tem um exemplo estragado que ela reprova", () => {
  for (const [regra, de, para, trecho] of ESTRAGOS) {
    const texto = estragar(de, para);
    const achados = conferir(texto);
    const achado = achados.find((p) => p.rule === regra);
    assert.ok(achado, `${regra} não foi apontada: ${JSON.stringify(achados)}`);
    assert.deepEqual([...new Set(achados.map((p) => p.rule))], [regra], `${regra} veio com outra`);
    const esperada = trecho ? linhaDe(texto, trecho) : linhaDe(ARQUITETURA, "**CA-04**");
    assert.equal(achado.line, esperada, regra);
    assert.ok(achado.fix, regra);
    const dir = workspace({ [`${SESSAO}/plan.md`]: texto });
    const { code } = runValidate({ _: ["plan", "EX-1"] }, dir);
    assert.equal(code, PLAN_RULES[regra] === "error" ? 1 : 0, regra);
  }
  assert.deepEqual(ESTRAGOS.map(([r]) => r).sort(), Object.keys(PLAN_RULES).sort());
});

test("validate plan: tarefa sem Critérios, sem Prova ou com CA inexistente ou riscado é apontada", () => {
  const mensagens = (de, para) => conferir(estragar(de, para)).map((p) => p.message);
  assert.deepEqual(mensagens("**Critérios:** CA-01, CA-05", "**Critérios:** CA-01, CA-05, CA-02"), [
    "a tarefa 1.2 cita CA-02, que foi substituído no architecture.md",
  ]);
  // Só na prova: o critério da tarefa está certo, e o número da prova não existe.
  assert.deepEqual(
    mensagens(
      "- CA-01: `run unit | cancela a assinatura ativa`",
      "- CA-01, CA-77: `run unit | cancela a assinatura ativa`"
    ),
    ["a prova da tarefa 1.2 cita CA-77, que não existe no architecture.md"]
  );
  const regras = (campo, tarefa = "nenhum (preparação: cria a coluna que a rota grava)") =>
    erros(conferir(estragar(tarefa, campo)));
  assert.deepEqual(regras("nenhum (preparação: {o que prepara})"), ["criterios-formato"]);
  assert.deepEqual(regras("nenhum (confere a fase)"), ["criterios-formato"]);
  assert.deepEqual(regras("nenhum (Preparação: a coluna)"), []);
  // Prova que aponta para o critério do card, sem bold no campo, conta como campo ausente.
  assert.deepEqual(
    erros(conferir(estragar("**Critérios:** CA-01, CA-05", "Critérios: CA-01, CA-05"))),
    ["tarefa-sem-criterios", "criterio-sem-tarefa"]
  );
});

test("validate plan: Run que não está no cabeçalho é apontado na linha da prova", () => {
  const texto = estragar(
    "run unit | cancela a assinatura ativa",
    "run e2e | cancela a assinatura ativa"
  );
  const [achado, ...resto] = conferir(texto);
  assert.deepEqual(resto, []);
  assert.equal(achado.line, linhaDe(texto, "run e2e"));
  assert.match(achado.message, /Run "e2e" não existe no cabeçalho/);
  assert.match(achado.fix, /cabeçalho/);
});

test("validate plan: critério sem tarefa é apontado", () => {
  const novo = trocar(
    ARQUITETURA,
    "com `ja_cancelada`\n",
    "com `ja_cancelada`\n- [ ] **CA-06** — O sistema DEVE avisar por e-mail\n"
  );
  const [achado, ...resto] = conferir(PLANO, novo);
  assert.deepEqual(resto, []);
  assert.match(achado.message, /^CA-06 não aparece em nenhuma tarefa/);
  assert.equal(achado.file, "architecture.md");
  assert.equal(achado.line, linhaDe(novo, "CA-06"));
});

test("validate plan: dependência da própria fase, de fase posterior ou inexistente é apontada", () => {
  const mensagens = (texto) => conferir(texto).map((p) => p.message);
  const dep = (v) => estragar("Requer FASE 1 completada", v);
  assert.deepEqual(mensagens(dep("Requer FASE 2 completada")), [
    "a fase 2 depende da fase 2, que é ela mesma",
  ]);
  assert.deepEqual(mensagens(dep("Requer FASES 1 e 9 completadas")), [
    "a fase 2 depende da fase 9, que não existe",
  ]);
  // Parênteses no meio, ponto e vírgula, "da" e "+" não escondem o resto da lista.
  assert.deepEqual(mensagens(dep("Requer FASE 1 (rota) e FASE 2 completadas")), [
    "a fase 2 depende da fase 2, que é ela mesma",
  ]);
  for (const forma of [
    "Requer FASE 1 (rota) e FASE 9 completadas",
    "Requer FASE 1; FASE 9",
    "Requer FASE 1 e da FASE 9",
    "Requer FASE 1 + FASE 9",
  ]) {
    assert.deepEqual(mensagens(dep(forma)), ["a fase 2 depende da fase 9, que não existe"], forma);
  }
  for (const explicacao of [
    "Requer FASE 1 (a FASE 9 vem depois)",
    "Requer FASE 1; a FASE 9 pode rodar junto",
    "Requer FASE 1; FASE 9 pode rodar junto",
  ]) {
    assert.deepEqual(mensagens(dep(explicacao)), [], explicacao);
  }
  const posterior = estragar(
    "## FASE 1: Rota [Não Iniciada ⏳]\n",
    "## FASE 1: Rota\n\n> **Dependência**: Requer FASE 2\n"
  );
  assert.deepEqual(mensagens(posterior), ["a fase 1 depende da fase 2, que vem depois dela"]);
  assert.deepEqual(mensagens(dep("nenhuma (em paralelo à FASE 1)")), []);
});

test("validate plan: linha igual à do template é erro, outra chave é aviso", () => {
  const com = (linha) => conferir(estragar("Criar a coluna `status`.", linha));
  assert.deepEqual(erros(com("1. {Passo 1}")), ["sobra-do-template"]);
  assert.deepEqual(erros(com("> ⏱️ **Tempo estimado**: ~{X} minutos")), ["sobra-do-template"]);
  const outra = com("Restam {n} itens.");
  assert.deepEqual([erros(outra), avisos(outra)], [[], ["chave-fora-de-codigo"]]);
  assert.deepEqual(com("```\n1. {Passo 1}\n```"), []);
});

test("validate plan: o que o eng.work preenche depois não é sobra", () => {
  const depois = MODELO_PLANO.split("\n").filter((l) =>
    /^> \*\*Execução:|^\{Espaço para anotar/.test(l)
  );
  assert.equal(new Set(depois).size, 2);
  const texto = estragar("> **Aprovado em:**", `${depois[0]}\n>\n> **Aprovado em:**`);
  assert.deepEqual(
    conferir(
      trocar(
        texto,
        "---\n\n## FASE 2",
        `### Comentários da Fase 1:\n\n${depois[1]}\n\n---\n\n## FASE 2`
      )
    ),
    []
  );
});

test("validate: toda nota do template com chaves diz para ser apagada ou tem valor a preencher", () => {
  // Nota mantida reprova como sobra: sem o aviso, quem segue o template à risca seria reprovado.
  for (const [nome, modelo] of [
    ["plan", MODELO_PLANO],
    ["architecture", MODELO_ARQUITETURA],
  ]) {
    const notas = modelo
      .split("\n")
      .filter((l) => /^> (?:\*\*(?:Prova|Marcação)|Links|Caminhos)/.test(l));
    assert.equal(notas.length, 2, nome);
    for (const nota of notas) assert.match(nota, /Apague esta nota ao preencher\.$/, nota);
  }
});

test("validate plan: o template sem preencher reprova", () => {
  const achados = conferir(MODELO_PLANO);
  assert.ok(erros(achados).filter((r) => r === "sobra-do-template").length > 40);
});

test("validate plan: fase sem a tarefa X.T é apontada", () => {
  const [achado] = conferir(estragar("### 2.T Testes da Fase 2", "### 2.2 Testes"));
  assert.equal(achado.message, "a fase 2 não tem a tarefa 2.T");
});

test("validate plan: critério citado sem prova na tarefa é apontado", () => {
  const [achado, ...resto] = conferir(
    estragar("- CA-05: `run unit | recusa", "- CA-01: `run unit | recusa")
  );
  assert.deepEqual(resto, []);
  assert.equal(achado.message, "a tarefa 1.2 cita CA-05, mas nenhuma prova dela o confere");
});

const SEM_CAMPOS = PLANO.replace(/^\*\*Critérios:\*\*.*\n\n/gm, "");
const ANTIGO = semNumeros(ARQUITETURA);

test("validate plan: sem CA-NN no architecture.md, campo novo que falta é aviso", () => {
  const semProva = SEM_CAMPOS.replace(/^\*\*Prova:\*\*\n(?:- .*\n)+/gm, "");
  const achados = conferir(semProva, ANTIGO);
  assert.deepEqual(erros(achados), []);
  assert.deepEqual([...new Set(avisos(achados))], ["tarefa-sem-criterios", "tarefa-sem-prova"]);
  assert.deepEqual(
    new Set(erros(conferir(semProva))),
    new Set(["tarefa-sem-criterios", "tarefa-sem-prova", "criterio-sem-tarefa"])
  );
});

test("validate plan: plano antigo ainda reprova prova fora do formato", () => {
  const plano = semNumeros(SEM_CAMPOS).replace(/critério: /g, "");
  assert.deepEqual(erros(conferir(plano, ANTIGO)), []);
  const ruim = trocar(plano, "- `npm run lint`\n", "- rodar o lint\n");
  assert.deepEqual(erros(conferir(ruim, ANTIGO)), ["formato-do-plano"]);
});

// --- Comando --------------------------------------------------------------------------------

test("validate plan: o exemplo completo sai com 0", () => {
  assert.deepEqual(conferir(PLANO), []);
  const linhas = [];
  const r = runValidate({ _: ["plan", "EX-1"] }, workspace(), { log: (l) => linhas.push(l) });
  assert.equal(r.code, 0);
  assert.match(linhas.join("\n"), /✅ plan\.md: nenhum problema/);
});

test("validate plan: sem o architecture.md, sai com 2", () => {
  const dir = workspace({ [`${SESSAO}/architecture.md`]: null });
  const r = runValidate({ _: ["plan", "EX-1"] }, dir);
  assert.equal(r.code, 2);
  assert.match(r.error, /^architecture\.md não encontrado/);
  const semPlano = workspace({ [`${SESSAO}/plan.md`]: null });
  assert.match(runValidate({ _: ["plan", "EX-1"] }, semPlano).error, /^plan\.md não encontrado/);
});

test("validate plan: o problema do outro documento sai por último e diz de onde é", () => {
  const texto = trocar(
    estragar("**Critérios:** CA-03, CA-04", "**Critérios:** CA-03"),
    "### 2.T Testes da Fase 2",
    "### 2.2 Testes"
  );
  const linhas = [];
  const dir = workspace({ [`${SESSAO}/plan.md`]: texto });
  runValidate({ _: ["plan", "EX-1"] }, dir, { log: (l) => linhas.push(l) });
  assert.match(linhas.at(-1), /linha \d+ do architecture\.md: CA-04/);
});

test("validate plan: tarefa ou fase com número repetido é erro, com a linha", () => {
  const conferir = (extra, mensagem) => {
    const texto = `${PLANO.trimEnd()}\n\n${extra.join("\n")}\n`;
    const problemas = validatePlan(texto, { architecture: ARQUITETURA, template: MODELO_PLANO });
    const achado = problemas.find((p) => mensagem.test(p.message));
    assert.ok(achado, problemas.map((p) => p.message).join("\n"));
    assert.deepEqual([achado.rule, achado.level], ["formato-do-plano", "error"]);
    assert.equal(achado.line, linhaDe(texto, extra[0]));
  };
  const tarefa = PLANO.match(/^### (\d+\.\d+) /m)[1];
  conferir(
    [
      `### ${tarefa} Tarefa repetida [Não Iniciada ⏳]`,
      "",
      "**Critérios:** CA-01",
      "",
      "**Prova:**",
      "- CA-01: `true`",
    ],
    new RegExp(`duas tarefas com o número ${tarefa.replace(".", "\\.")}`)
  );
  conferir(["## FASE 1: Fase repetida [Não Iniciada ⏳]"], /duas fases com o número 1/);
  assert.deepEqual(
    validatePlan(PLANO, { architecture: ARQUITETURA, template: MODELO_PLANO }).filter((p) =>
      /com o número/.test(p.message)
    ),
    []
  );

  const w = workspace({
    [`${SESSAO}/plan.md`]: `${PLANO.trimEnd()}\n\n## FASE 1: Fase repetida [Não Iniciada ⏳]\n`,
  });
  assert.equal(runValidate({ _: ["plan", "ex-1"] }, w).code, 1);
});

const TITULO_CRITERIOS = "### 1.4 Critérios de aceite";

test("validate plan: seção de critérios em título de nível 2 é reconhecida", () => {
  const validar = (architecture) => validatePlan(PLANO, { architecture, template: MODELO_PLANO });
  assert.deepEqual(validar(ARQUITETURA), []);
  for (const titulo of [
    "## Critérios de aceite",
    "# Critérios de Aceite",
    "#### 1.4 Critérios de aceite",
  ]) {
    assert.deepEqual(validar(trocar(ARQUITETURA, TITULO_CRITERIOS, titulo)), [], titulo);
  }

  // Título de outro nível que termina igual, antes da 1.4, não toma o lugar dela.
  const subtitulo = trocar(
    ARQUITETURA,
    TITULO_CRITERIOS,
    `#### Origem dos critérios de aceite\n\nDo card.\n\n${TITULO_CRITERIOS}`
  );
  assert.deepEqual(validar(subtitulo), []);
  const titulo = ARQUITETURA.replace(/^# .*$/m, "# Architecture: critérios de aceite");
  assert.deepEqual(validar(titulo), []);
  assert.equal(
    readCriteriaSection(titulo).items.length,
    readCriteriaSection(ARQUITETURA).items.length
  );

  // Com dois títulos que casam, vale o primeiro; um título parecido não é a seção.
  const dois = [
    "## Critérios de aceite",
    "- **CA-01** — O sistema DEVE a",
    "## Outros critérios de aceite",
    "- **CA-02** — O sistema DEVE b",
  ];
  assert.deepEqual(
    readCriteriaSection(dois.join("\n")).items.map((c) => c.id),
    ["CA-01"]
  );
  const parecido = "#### 6.5.5 Critérios de Aceite para Testes\n- [ ] **CA-01** — O sistema DEVE a";
  assert.equal(readCriteriaSection(parecido).found, false);
});

test("validate plan: sem a seção de critérios, um problema só", () => {
  const semSecao = trocar(ARQUITETURA, TITULO_CRITERIOS, "### 1.4 Metas");
  const problemas = validatePlan(PLANO, { architecture: semSecao, template: MODELO_PLANO });
  assert.deepEqual(erros(problemas), ["criterio-inexistente"]);
  assert.match(problemas[0].message, /o architecture\.md não tem a seção "Critérios de aceite"/);
  assert.equal(problemas[0].line, linhaDe(PLANO, "**Critérios:** CA-"));

  // O mesmo vale para o documento que não numerou critério nenhum.
  const semNenhum = validatePlan(PLANO, {
    architecture: "# A\n\n## Visão\n\ntexto\n",
    template: MODELO_PLANO,
  });
  assert.deepEqual(erros(semNenhum), ["criterio-inexistente"]);
  assert.match(semNenhum[0].message, /não tem a seção "Critérios de aceite"/);

  // Plano que não cita critério nenhum segue como documento antigo: sem esse erro.
  const SEM_SECAO = { architecture: "# A\n\n## Visão\n\ntexto\n", template: MODELO_PLANO };
  assert.ok(!erros(validatePlan(semNumeros(PLANO), SEM_SECAO)).includes("criterio-inexistente"));
  // A citação só na prova, ou só no campo Critérios, basta para o problema único.
  const soNaProva = PLANO.replace(
    /^\*\*Critérios:\*\*.*$/gm,
    "**Critérios:** nenhum (preparação: prepara a entrega)"
  );
  const soNoCampo = PLANO.replace(/^(\s*- (?:\[[ x]\] )?)CA-\d+(?:, CA-\d+)*: /gm, "$1");
  for (const plano of [soNaProva, soNoCampo]) {
    const inexistentes = erros(validatePlan(plano, SEM_SECAO)).filter(
      (r) => r === "criterio-inexistente"
    );
    assert.equal(inexistentes.length, 1);
  }

  const w = workspace({ [`${SESSAO}/architecture.md`]: semSecao });
  const linhas = [];
  const r = runValidate({ _: ["plan", "ex-1"] }, w, { log: (l) => linhas.push(l) });
  assert.equal(r.code, 1);
  assert.match(linhas.join("\n"), /1 problema\b/);
});

test("validate: erro inesperado sai com 2", () => {
  // O plan.md é uma pasta: o erro de leitura não é do documento.
  const w = workspace({ [`${SESSAO}/plan.md`]: null });
  mkdirSync(join(w, SESSAO, "plan.md"));
  const { code, error, unexpected } = runValidate({ _: ["plan", "ex-1"] }, w);
  assert.equal(code, 2);
  assert.match(error, /^erro inesperado: .*EISDIR/);
  assert.equal(unexpected, true);

  const cli = spawnSync(
    process.execPath,
    [join(repoRoot, "bin/jarvis.js"), "eng-global-validate", "plan", "ex-1"],
    {
      cwd: w,
      encoding: "utf8",
    }
  );
  assert.equal(cli.status, 2, cli.stderr);
  assert.match(cli.stderr, /❌ erro inesperado: .*EISDIR/);
  assert.doesNotMatch(cli.stdout + cli.stderr, /Nada foi conferido|\n\s+at /);
});
