import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DECISION_FIELDS, mergeDecisions, parseDecisions } from "../bin/lib/docs/decision-log.js";
import { validateFrontmatter } from "../bin/lib/docs/validate-frontmatter.js";

const TEMPLATE = new URL("../templates/engineering/central-decisions-template.md", import.meta.url);

/** Uma entrada completa; `over` troca ou, com `null`, tira um campo. */
function entry(id, title, over = {}) {
  const fields = {
    Decisão: `decidiu ${title}`,
    Motivo: "motivo",
    "O que se perde": "custo",
    Escopo: "checkout",
    Data: "2027-01-01",
    Card: "#298",
    Status: "ativa",
    ...over,
  };
  const lines = Object.entries(fields)
    .filter(([, value]) => value !== null)
    .map(([name, value]) => `- **${name}:** ${value}`);
  return `## ${id} — ${title}\n\n${lines.join("\n")}\n`;
}

function doc(updatedAt, ...entries) {
  return `---\nid: DECISOES-loja\nname: Decisões de Loja\nupdated_at: ${updatedAt}\n---\n\n# Decisões de Loja\n\n${entries.join("\n")}`;
}

const session = (...entries) => doc("2027-01-02", ...entries);
const page = (...entries) => doc("2026-12-01", ...entries);

test("decisões: o template traz os sete campos e é aceito pela leitura", () => {
  assert.deepEqual(DECISION_FIELDS, [
    "Decisão",
    "Motivo",
    "O que se perde",
    "Escopo",
    "Data",
    "Card",
    "Status",
  ]);
  const template = readFileSync(TEMPLATE, "utf-8");
  const { entries, problems } = parseDecisions(template);
  assert.deepEqual(problems, []);
  assert.equal(entries.length, 1);
  assert.deepEqual(Object.keys(entries[0].fields), [...DECISION_FIELDS]);

  const merged = mergeDecisions(null, template);
  assert.match(merged.text, /^## DEC-001 — /m);
  assert.deepEqual(parseDecisions(merged.text).problems, []);
});

test("decisões: o frontmatter exige id, name e updated_at", () => {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-decisoes-"));
  try {
    const file = join(dir, "decisoes.md");
    writeFileSync(file, session(entry("DEC-NOVA", "A")));
    assert.equal(validateFrontmatter(file, "decision-log").id, "DECISOES-loja");
    writeFileSync(file, "---\nlabels: decisao\n---\n");
    assert.throws(
      () => validateFrontmatter(file, "decision-log"),
      /- id\n.*- name\n.*- updated_at/
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("decisões: a nova recebe o maior número mais 1, e a primeira é DEC-001", () => {
  const first = mergeDecisions(null, session(entry("DEC-NOVA", "A"), entry("DEC-NOVA", "B")));
  assert.deepEqual(first.decisions, [
    { id: "DEC-001", title: "A", added: true },
    { id: "DEC-002", title: "B", added: true },
  ]);
  assert.equal(first.text, session(entry("DEC-001", "A"), entry("DEC-002", "B")));

  // Buraco na numeração e ordem trocada: conta o maior número, e não a quantidade nem o último.
  const current = page(entry("DEC-007", "A"), entry("DEC-002", "B"));
  const next = mergeDecisions(current, session(entry("DEC-NOVA", "C")));
  assert.equal(next.decisions[0].id, "DEC-008");
  assert.equal(
    next.text,
    doc("2027-01-02", entry("DEC-007", "A"), entry("DEC-002", "B"), entry("DEC-008", "C"))
  );

  const thousand = mergeDecisions(page(entry("DEC-999", "A")), session(entry("DEC-NOVA", "B")));
  assert.equal(thousand.decisions[0].id, "DEC-1000");
});

test("decisões: substituir troca só o status da antiga", () => {
  // "ativa" também no texto da decisão: só a linha do Status pode mudar.
  const old = (status) => entry("DEC-001", "A", { Decisão: "fila ativa", Status: status });
  const fresh = (id) => entry(id, "C", { Substitui: "DEC-001, DEC-002" });
  const current = page(old("ativa"), entry("DEC-002", "B"), entry("DEC-003", "D"));
  const merged = mergeDecisions(current, session(fresh("DEC-NOVA")));
  assert.deepEqual(merged.superseded, ["DEC-001", "DEC-002"]);
  assert.equal(
    merged.text,
    doc(
      "2027-01-02",
      old("substituída por DEC-004"),
      entry("DEC-002", "B", { Status: "substituída por DEC-004" }),
      entry("DEC-003", "D"),
      fresh("DEC-004")
    )
  );
});

test("decisões: juntar de novo devolve a mesma página", () => {
  const incoming = session(entry("DEC-NOVA", "B", { Substitui: "DEC-001" }));
  const once = mergeDecisions(page(entry("DEC-001", "A")), incoming);
  const later = incoming.replace("2027-01-02", "2027-03-03");
  const twice = mergeDecisions(once.text, later);
  assert.equal(twice.text, once.text);
  assert.deepEqual(twice.decisions, [{ id: "DEC-002", title: "B", added: false }]);
  assert.deepEqual(twice.superseded, []);

  // Maiúscula e espaço a mais no título não fazem dela outra decisão.
  const respelled = mergeDecisions(once.text, session(entry("DEC-NOVA", "b ")));
  assert.equal(respelled.text, once.text);

  // Mesmo título em outro card é outra decisão.
  const other = mergeDecisions(once.text, session(entry("DEC-NOVA", "B", { Card: "#299" })));
  assert.deepEqual(other.decisions, [{ id: "DEC-003", title: "B", added: true }]);
});

test("decisões: entrada nova sem um campo é recusada com o título e o campo", () => {
  for (const field of DECISION_FIELDS) {
    for (const value of [null, ""]) {
      assert.throws(
        () => mergeDecisions(null, session(entry("DEC-NOVA", "Usar fila", { [field]: value }))),
        (error) => error.message.includes(`"Usar fila" está sem o campo "${field}"`),
        `${field}: ${value}`
      );
    }
  }
});

test("decisões: substituir número inexistente ou já substituído é recusado", () => {
  const current = page(
    entry("DEC-001", "A"),
    entry("DEC-002", "B", { Status: "substituída por DEC-001" })
  );
  const replacing = (title, ids) => entry("DEC-NOVA", title, { Substitui: ids });
  const merge =
    (...entries) =>
    () =>
      mergeDecisions(current, session(...entries));
  assert.throws(merge(replacing("C", "DEC-009")), /"C" substitui DEC-009, que não existe/);
  assert.throws(merge(replacing("C", "DEC-002")), /"C" substitui DEC-002, que já foi substituída/);
  assert.throws(
    merge(replacing("C", "DEC-001"), replacing("D", "DEC-001")),
    /"D" substitui DEC-001, que já foi substituída/
  );
  assert.throws(merge(replacing("C", "a antiga")), /"C" tem "Substitui: a antiga"/);
});

test("decisões: página com número repetido ou entrada fora do formato é recusada com a linha", () => {
  const incoming = session(entry("DEC-NOVA", "Z"));
  const lineOf = (text, part) => text.split("\n").findLastIndex((l) => l.includes(part)) + 1;
  const cases = [
    [page(entry("DEC-001", "A"), entry("DEC-001", "B")), "DEC-001 — B", "DEC-001 repetido"],
    [page(entry("DEC-1", "A")), "## DEC-1", "não segue"],
    [page("## Observações\n"), "## Observações", "não segue"],
    [page(`#${entry("DEC-001", "A")}`), "### DEC-001", "não segue"],
    [
      page(entry("DEC-005", "A").replace("## ", "##"), entry("DEC-001", "C")),
      "##DEC-005",
      "não segue",
    ],
    [page(entry("DEC-001", "A"), `#${entry("DEC-002", "B")}`), "### DEC-002", "não segue"],
    [page(entry("DEC-001", "A").replace("## ", " ## ")), " ## DEC-001", "não segue"],
    [
      page(entry("DEC-001", "A").replace(/^## .*$/m, "**DEC-001 — A**")),
      "**Decisão:**",
      'campo "Decisão" fora de uma decisão',
    ],
    [page(entry("DEC-001", "A", { Motivo: null })), "## DEC-001", 'sem o campo "Motivo"'],
    [page(entry("DEC-001", "A", { Status: "talvez" })), "Status", 'status "talvez"'],
    [page(`${entry("DEC-001", "A")}- **Motivo:** outro\n`), "outro", 'repete o campo "Motivo"'],
    [page(`${entry("DEC-001", "A")}\n\`\`\`js\n`), "```js", "não fechado"],
  ];
  for (const [text, at, message] of cases) {
    assert.throws(
      () => mergeDecisions(text, incoming),
      (error) =>
        error.message.includes(`linha ${lineOf(text, at)}: `) && error.message.includes(message),
      message
    );
  }
});

test("decision-log: DEC-NOVA na página publicada recusa o lote, com a linha", () => {
  const incoming = session(entry("DEC-NOVA", "Z"));
  const lineOf = (text) => text.split("\n").findIndex((l) => l.startsWith("## DEC-NOVA")) + 1;
  for (const text of [
    page(entry("DEC-002", "A"), entry("DEC-NOVA", "Copiada")),
    page(entry("DEC-NOVA", "Copiada")),
  ]) {
    assert.throws(
      () => mergeDecisions(text, incoming),
      (error) =>
        error.message.includes(
          `linha ${lineOf(text)}: "Copiada" está sem número na página publicada`
        ) &&
        error.message.includes("troque DEC-NOVA pelo DEC-NNN dela") &&
        !error.message.includes("NaN")
    );
  }
  // Na sessão, DEC-NOVA continua sendo o certo, e a numeração segue do maior número.
  const merged = mergeDecisions(page(entry("DEC-002", "A")), incoming);
  assert.deepEqual(merged.decisions, [{ id: "DEC-003", title: "Z", added: true }]);
});

test("decisões: arquivo da sessão vazio, com número à mão, repetido ou já substituído é recusado", () => {
  const merge =
    (...entries) =>
    () =>
      mergeDecisions(null, session(...entries));
  assert.throws(merge(), /nenhuma decisão no arquivo/);
  assert.throws(merge(entry("DEC-004", "A")), /DEC-004 "A" já traz número/);
  // Sem a recusa, a decisão do título errado se perderia e a outra seria publicada com sucesso.
  assert.throws(
    merge(`#${entry("DEC-NOVA", "X")}`, entry("DEC-NOVA", "Y")),
    /"### DEC-NOVA — X" não segue/
  );
  assert.throws(merge(entry("DEC-NOVA", "A"), entry("DEC-NOVA", "A")), /"A" aparece duas vezes/);
  assert.throws(
    merge(entry("DEC-NOVA", "A", { Status: "substituída por DEC-001" })),
    /precisa do status "ativa"/
  );
});

test("decisões: subtítulo e item em negrito dentro da entrada são texto livre", () => {
  const withText = `${entry("DEC-001", "A")}\n### Contexto\n\n- **Observação:** ver o card\n`;
  const merged = mergeDecisions(page(withText), session(entry("DEC-NOVA", "B")));
  assert.equal(merged.decisions[0].id, "DEC-002");
  assert.ok(merged.text.includes(withText));
});

test("decisões: bloco de código e fim de linha do Windows não atrapalham a leitura", () => {
  const withCode = `${entry("DEC-001", "A")}\n\`\`\`md\n## DEC-001 — exemplo\n\`\`\`\n`;
  const merged = mergeDecisions(page(withCode), session(entry("DEC-NOVA", "B")));
  assert.equal(merged.decisions[0].id, "DEC-002");

  const windows = page(entry("DEC-001", "A")).replace(/\n/g, "\r\n");
  const next = mergeDecisions(windows, session(entry("DEC-NOVA", "B", { Substitui: "DEC-001" })));
  assert.match(next.text, /^- \*\*Status:\*\* substituída por DEC-002\r\n/m);
  assert.match(next.text, /^updated_at: 2027-01-02\r\n/m);
});
