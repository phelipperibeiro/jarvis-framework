// Testes do `jarvis lessons` (#309): regras da lição, arquivo e comando.
// Rode com: npm run test:filtro
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  LessonError,
  addLesson,
  checkSignal,
  checkText,
  expiredLessons,
  filterLessons,
  findSimilar,
  lessonStatus,
  parseAreas,
  penalizeLesson,
} from "../bin/lib/lessons/lessons.js";
import { readLessons, writeLessons } from "../bin/lib/lessons/store.js";

const SINAIS = [
  "teste_fraco",
  "criterio_impreciso",
  "criterio_sem_teste",
  "desvio_arq",
  "prova_vermelha",
  "lacuna_pre_pr",
];

const temporarias = [];
after(() => temporarias.forEach((d) => rmSync(d, { recursive: true, force: true })));

function pastaTemporaria() {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-lessons-"));
  temporarias.push(dir);
  return dir;
}

const origem = (task, outros = {}) => ({
  task,
  place: "verification.md#A1",
  signal: "teste_fraco",
  date: "2027-01-01",
  ...outros,
});

const penalidade = (task) => ({ task, reason: "não se aplicava", date: "2027-01-02" });

const licao = (id, text, outros = {}) => ({
  id,
  text,
  areas: ["geral"],
  sources: [origem("301")],
  penalties: [],
  ...outros,
});

const entrada = (text, task, outros = {}) => ({
  text,
  areas: ["geral"],
  source: origem(task),
  ...outros,
});

// --- Regras da lição ------------------------------------------------------------------------

test("lessons: sinal fora da lista é recusado com os seis válidos", () => {
  for (const sinal of SINAIS) assert.equal(checkSignal(sinal), sinal);
  for (const errado of ["opiniao", "TESTE_FRACO", ""]) {
    assert.throws(
      () => checkSignal(errado),
      (err) => err instanceof LessonError && SINAIS.every((s) => err.message.includes(s)),
      errado
    );
  }
});

test("lessons: texto com 200 caracteres passa; com 201 ou duas linhas, não", () => {
  assert.equal(checkText("é".repeat(200), "o texto"), "é".repeat(200));
  assert.equal(checkText("  uma frase \n", "o texto"), "uma frase");
  assert.throws(() => checkText("a".repeat(201), "o texto"), /201 caracteres.*até 200/);
  for (const quebra of ["\n", "\r\n", "\r"]) {
    assert.throws(() => checkText(`uma${quebra}duas`, "o texto"), /mais de uma linha.*até 200/);
  }
});

test("lessons: área fora da lista é recusada; repetida, com espaço ou maiúscula, é aceita", () => {
  assert.deepEqual(parseAreas("backend, QA,backend"), ["backend", "qa"]);
  assert.throws(() => parseAreas("backend,mobile"), /"mobile".*backend, frontend, qa, .*geral/);
  assert.throws(() => parseAreas("backend,"), LessonError);
});

test("lessons: metade das palavras em comum é parecida, até 5, da mais próxima à menos", () => {
  // Quatro palavras que contam: "conferir", "lista", "documentos" e "cópias".
  const texto = "Conferir a lista dos documentos com cópias";
  const metade = licao("L-001", "Conferir lista antes da entrega final do relatório");
  const menos = licao("L-002", "Conferir nome da branch antes do envio final");
  const todas = licao("L-003", "CONFERIR as COPIAS, na lista de documentos");
  assert.deepEqual(
    findSimilar([metade, menos, todas], texto).map((l) => l.id),
    ["L-003", "L-001"]
  );

  const so = licao("L-004", "Para o da com um");
  assert.deepEqual(findSimilar([so], texto), [], "artigo e preposição não contam");
  assert.deepEqual(findSimilar([so], "De para com"), []);

  const muitas = Array.from({ length: 7 }, (_, i) => licao(`L-00${i + 1}`, texto));
  assert.equal(findSimilar(muitas, texto).length, 5);
});

test("lessons: a semelhança é medida pela lição mais curta, nos dois sentidos", () => {
  const curta = "Buscar todas cópias";
  const longa = "Buscar cópias da lista em cada guia, regra, workflow, template e teste do projeto";
  assert.equal(findSimilar([licao("L-001", longa)], curta).length, 1);
  assert.equal(findSimilar([licao("L-001", curta)], longa).length, 1);
});

test("lessons: uma tarefa deixa candidata; duas tarefas diferentes confirmam", () => {
  const primeira = addLesson([], entrada("Buscar todas as cópias", "301"));
  assert.equal(primeira.kind, "created");
  assert.equal(primeira.lesson.id, "L-001");
  assert.equal(lessonStatus(primeira.lesson), "candidata");

  // Texto igual sem contar caixa nem acento: é a mesma, sem pergunta. As áreas se somam.
  const segunda = addLesson(
    primeira.lessons,
    entrada("buscar todas as COPIAS", "302", { areas: ["backend"] })
  );
  assert.equal(segunda.kind, "updated");
  assert.equal(segunda.lessons.length, 1);
  assert.equal(lessonStatus(segunda.lesson), "confirmada");
  assert.deepEqual(segunda.lesson.areas, ["geral", "backend"]);
  assert.equal(segunda.lesson.text, "Buscar todas as cópias");
});

test("lessons: a mesma tarefa de novo continua contando uma", () => {
  const texto = "Buscar todas as cópias";
  let { lessons } = addLesson([], entrada(texto, "TASK-1"));
  const outroLugar = origem("task-1", { place: "gate-checklist.md#2", date: "2027-01-05" });
  ({ lessons } = addLesson(lessons, entrada(texto, "task-1", { source: outroLugar })));
  assert.equal(lessons[0].sources.length, 2);
  assert.equal(lessonStatus(lessons[0]), "candidata");

  const repetida = origem("TASK-1", { date: "2027-01-09" });
  ({ lessons } = addLesson(lessons, entrada(texto, "TASK-1", { source: repetida })));
  assert.equal(lessons[0].sources.length, 2, "a mesma origem não é duplicada");
  assert.equal(lessons[0].sources.at(-1).date, "2027-01-09");
  assert.equal(lessonStatus(lessons[0]), "candidata");
});

test("lessons: parecida volta sem mudar a lista; a resposta junta ou cria com número novo", () => {
  const lista = [
    licao("L-002", "Buscar todas as cópias da lista"),
    licao("L-007", "Medir antes de otimizar"),
  ];
  const nova = entrada("Buscar todas as cópias do texto", "302");
  const pergunta = addLesson(lista, nova);
  assert.equal(pergunta.kind, "similar");
  assert.equal(pergunta.lessons, lista);
  assert.deepEqual(
    pergunta.similar.map((l) => l.id),
    ["L-002"]
  );

  const mesma = addLesson(lista, nova, { same: "l-002" });
  assert.equal(mesma.lesson.id, "L-002");
  assert.equal(lessonStatus(mesma.lesson), "confirmada");
  assert.equal(mesma.lesson.text, "Buscar todas as cópias da lista");

  assert.equal(addLesson(lista, nova, { isNew: true }).lesson.id, "L-008");
  assert.throws(() => addLesson(lista, nova, { same: "L-099" }), /não encontrada: "L-099"/);
});

test("lessons: penalidade de duas tarefas suspende, mesmo com origem nova", () => {
  const texto = "Buscar todas as cópias";
  const lista = [licao("L-001", texto, { sources: [origem("301"), origem("302")] })];
  const uma = penalizeLesson(lista, "L-001", penalidade("TASK-9"));
  assert.equal(lessonStatus(uma.lesson), "confirmada");

  const repetida = penalizeLesson(uma.lessons, "L-001", penalidade("task-9"));
  assert.equal(repetida.changed, false);
  assert.equal(lessonStatus(repetida.lesson), "confirmada");

  const duas = penalizeLesson(uma.lessons, "L-001", penalidade("310"));
  assert.equal(lessonStatus(duas.lesson), "suspensa");
  assert.equal(
    lessonStatus({ ...duas.lesson, sources: [...duas.lesson.sources, origem("311")] }),
    "suspensa"
  );
  assert.deepEqual(filterLessons(duas.lessons, { confirmed: true }), []);

  for (const [texto2, resposta] of [
    [texto, {}],
    [texto, { isNew: true }],
    ["Outra frase qualquer", { same: "L-001" }],
  ]) {
    const volta = addLesson(duas.lessons, entrada(texto2, "311"), resposta);
    assert.equal(volta.kind, "suspended");
    assert.equal(volta.lessons, duas.lessons);
  }
  assert.throws(() => penalizeLesson(lista, "L-099", penalidade("310")), LessonError);
});

test("lessons: o filtro por área traz as da área e as gerais", () => {
  const duas = [origem("301"), origem("302")];
  const lista = [
    licao("L-001", "um", { areas: ["backend", "qa"], sources: duas }),
    licao("L-002", "dois", { areas: ["geral"], sources: duas }),
    licao("L-003", "três", { areas: ["frontend"], sources: duas }),
    licao("L-004", "quatro", { areas: ["backend"] }),
  ];
  const ids = (filtro) => filterLessons(lista, filtro).map((l) => l.id);
  assert.deepEqual(ids({ confirmed: true, areas: ["backend"] }), ["L-001", "L-002"]);
  assert.deepEqual(ids({ confirmed: true, areas: ["geral"] }), ["L-002"]);
  assert.deepEqual(ids({ areas: ["backend"] }), ["L-001", "L-002", "L-004"]);
  assert.deepEqual(ids({ confirmed: true }), ["L-001", "L-002", "L-003"]);
  assert.equal(ids({}).length, 4);
});

test("lessons: com 45 dias a candidata fica; com 46, sai; confirmada e suspensa ficam", () => {
  const antiga = origem("301", { date: "2027-01-01" });
  const lista = [
    licao("L-001", "candidata", { sources: [antiga] }),
    licao("L-002", "confirmada", { sources: [antiga, { ...antiga, task: "302" }] }),
    licao("L-003", "suspensa", {
      sources: [antiga],
      penalties: [penalidade("303"), penalidade("304")],
    }),
    licao("L-004", "renovada", {
      sources: [origem("301", { date: "2027-01-02" }), { ...antiga, place: "outro.md" }],
    }),
  ];
  const ids = (hoje) => expiredLessons(lista, hoje).map((l) => l.id);
  assert.deepEqual(ids("2027-02-15"), []); // 45 dias depois de 01/01
  assert.deepEqual(ids("2027-02-16"), ["L-001"]); // 46; a L-004 conta da última origem
  assert.deepEqual(ids("2027-02-17"), ["L-001", "L-004"]);
});

// --- Arquivo --------------------------------------------------------------------------------

test("lessons: ler sem o arquivo devolve vazio e não cria nada", () => {
  const dir = pastaTemporaria();
  assert.deepEqual(readLessons(join(dir, "sub", "lessons.json")), []);
  assert.deepEqual(readdirSync(dir), []);
});

test("lessons: JSON inválido, versão desconhecida ou formato errado são erro", () => {
  const path = join(pastaTemporaria(), "lessons.json");
  const com = (lessons) => JSON.stringify({ version: 1, lessons });
  const casos = [
    ["", /não é um JSON válido/],
    ['{"version": 1,', /não é um JSON válido/],
    ['{"version": 2, "lessons": []}', /versão/],
    ['{"version": "1", "lessons": []}', /versão/],
    ['{"lessons": []}', /formato/],
    ["null", /formato/],
    ["[]", /formato/],
    ['{"version": 1}', /formato/],
    [com([null]), /item 1/],
    [com([licao("L-001", "boa"), licao("L-002", "sem origem", { sources: undefined })]), /item 2/],
    [com([licao("L-001", "origem vazia", { sources: [] })]), /item 1/],
    [com([licao("L-001", "data", { sources: [origem("301", { date: "ontem" })] })]), /item 1/],
    [com([licao("1", "número")]), /item 1/],
  ];
  for (const [conteudo, motivo] of casos) {
    writeFileSync(path, conteudo);
    assert.throws(
      () => readLessons(path),
      (err) => err instanceof LessonError && motivo.test(err.message) && err.message.includes(path),
      conteudo
    );
    assert.equal(readFileSync(path, "utf8"), conteudo);
  }
});

test("lessons: falha ao trocar o nome mantém o arquivo anterior e não deixa temporário", () => {
  const dir = pastaTemporaria();
  const path = join(dir, "lessons.json");
  writeLessons(path, [licao("L-001", "a primeira")]);
  const antes = readFileSync(path, "utf8");

  let temporario;
  const rename = (de, para) => {
    temporario = de;
    assert.equal(para, path);
    assert.ok(existsSync(de), "o conteúdo novo está num temporário da mesma pasta");
    assert.equal(readFileSync(path, "utf8"), antes);
    throw Object.assign(new Error("sem espaço"), { code: "ENOSPC" });
  };
  assert.throws(
    () => writeLessons(path, [licao("L-002", "a segunda")], { rename }),
    (err) => err instanceof LessonError && /ENOSPC/.test(err.message)
  );
  assert.equal(join(temporario, ".."), dir);
  assert.equal(readFileSync(path, "utf8"), antes);
  assert.deepEqual(readdirSync(dir), ["lessons.json"]);
});

test("lessons: a confirmação sobrevive à gravação sem gravar o status", () => {
  const path = join(pastaTemporaria(), "sessions", "lessons.json");
  const texto = "Buscar todas as cópias";
  writeLessons(path, addLesson(readLessons(path), entrada(texto, "301")).lessons);
  writeLessons(path, addLesson(readLessons(path), entrada(texto, "302")).lessons);

  const [lida] = readLessons(path);
  assert.equal(lessonStatus(lida), "confirmada");
  const json = readFileSync(path, "utf8");
  assert.equal(JSON.parse(json).version, 1);
  assert.doesNotMatch(json, /status|confirmada|candidata/);
});
