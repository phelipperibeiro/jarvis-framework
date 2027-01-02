// Testes do `jarvis eng-global-proofs` (#304): leitor do plan.md, execução das provas, relatório e comando.
// Rode com: npm run test:filtro
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { runProofs } from "../bin/commands/proofs.js";
import { codeSpans, parsePlan, selectProofs } from "../bin/lib/proofs/plan-reader.js";
import { MAX_LINE, TAIL_LINES, runCommand } from "../bin/lib/proofs/run-command.js";
import { executeProofs, showsTestRan } from "../bin/lib/proofs/run-proofs.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const APROVADO = '2026-12-31 por ana.souza: "Aprovar e implementar agora"';

// O `node --test` avisa os filhos por esta variável, e o que eles imprimem muda.
const ENV = { ...process.env };
delete ENV.NODE_TEST_CONTEXT;

const temporarias = [];
after(() => temporarias.forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Workspace temporário com as pastas pedidas. */
function workspace(...pastas) {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-proofs-"));
  temporarias.push(dir);
  for (const p of pastas) mkdirSync(join(dir, p), { recursive: true });
  return dir;
}

/** Um plan.md com uma tarefa por item de `tarefas` (`{ "1.1": ["- CA-01: `x`"] }`). */
function plano({ aprovado = APROVADO, blocos, tarefas }) {
  const cabecalho = blocos ?? [
    "**Comandos de `app`** (rodar em `app/`):",
    "- Run unit: `npm test` (`package.json`)",
    "- Build: `npm run lint`; `npm run tipos` (`package.json`)",
  ];
  const corpo = [];
  let fase = null;
  for (const [id, provas] of Object.entries(tarefas)) {
    const f = id.split(".")[0];
    if (f !== fase) corpo.push(`## FASE ${f}: Fase ${f} [Não Iniciada ⏳]`, "");
    fase = f;
    corpo.push(`### ${id} Tarefa ${id} [Não Iniciada ⏳]`, "", "**Critérios:** CA-01", "");
    if (provas) corpo.push("**Prova:**", ...provas, "");
  }
  const linhas = ["# Plano", "", ...cabecalho.map((l) => `> ${l}`), ">"];
  if (aprovado !== null) linhas.push(`> **Aprovado em:** ${aprovado}`);
  return [...linhas, "", "## Resumo", "", "Texto.", "", ...corpo].join("\n");
}

const DOIS_REPOS = [
  "**Comandos de `api`** (rodar em `api/`):",
  "- Run unit: `npm test` (`package.json`)",
  "- Build: nenhum",
  ">".slice(1),
  "**Comandos de `web`** (rodar em `web/`):",
  "- Run unit: `npx vitest run` (informado pelo usuário)",
  "- Run e2e: `npx playwright test` (`package.json`)",
  "- Build: `npm run build` (`package.json`)",
];

const mensagens = (p) => p.errors.map((e) => `${e.line}: ${e.message}`).join("\n");

// --- Leitor do plano ------------------------------------------------------------------------

test("proofs: plano sem aprovação gravada é recusado", () => {
  const status = (aprovado) =>
    parsePlan(plano({ aprovado, tarefas: { 1.1: ["- `x`"] } })).approval.status;
  assert.equal(status(APROVADO), "approved");
  for (const v of [
    null,
    "— (aguardando aprovação)",
    '{AAAA-MM-DD} por {nome}: "{resposta}"',
    '2026-12-31 por {nome}: "Aprovar"',
    "2026-12-31",
    "✅ Aprovado",
  ]) {
    assert.equal(status(v), "missing", String(v));
  }
});

test("proofs: a aprovação do Advisor passa com aviso", () => {
  const p = parsePlan(
    plano({
      aprovado: "sem aprovação explícita (autonomia alta, Advisor)",
      tarefas: { 1.1: ["- `x`"] },
    })
  );
  assert.equal(p.approval.status, "advisor");
});

test("proofs: o cabeçalho separa Run, Build e origem", () => {
  const p = parsePlan(plano({ blocos: DOIS_REPOS, tarefas: { 1.1: ["- manual: olhar"] } }));
  assert.equal(mensagens(p), "");
  assert.deepEqual(
    p.repos.map((r) => [r.name, r.folder, [...r.runs], r.build]),
    [
      ["api", "api/", [["unit", "npm test"]], []],
      [
        "web",
        "web/",
        [
          ["unit", "npx vitest run"],
          ["e2e", "npx playwright test"],
        ],
        ["npm run build"],
      ],
    ]
  );
  const semTestes = parsePlan(
    plano({
      blocos: ["**Comandos de `app`** (rodar em `.`):", "- Run: nenhum (conferência manual)"],
      tarefas: { 1.1: ["- manual: olhar"] },
    })
  );
  assert.equal(mensagens(semTestes), "");
  assert.equal(semTestes.repos[0].runs.size, 0);
});

test("proofs: os três formatos de prova, com e sem critério", () => {
  const p = parsePlan(
    plano({
      tarefas: {
        1.1: [
          "- CA-01: `run unit | cobrança > falha suspende a conta`",
          "- CA-02, CA-03: `! git grep x | grep y`",
          "- CA-04: manual: abrir a fatura (a conferir)",
          "- CA-05: `manual: abrir o carrinho` (a conferir)",
          "- ~~CA-06: `run unit | antigo`~~",
          "- ``echo `date` `` _(nota)_",
        ],
      },
    })
  );
  assert.equal(mensagens(p), "");
  assert.deepEqual(
    p.proofs.map((x) => [x.type, x.criteria, x.command ?? x.text, x.test]),
    [
      ["run", ["CA-01"], "npm test", "cobrança > falha suspende a conta"],
      ["command", ["CA-02", "CA-03"], "! git grep x | grep y", undefined],
      ["manual", ["CA-04"], "manual: abrir a fatura (a conferir)", undefined],
      ["manual", ["CA-05"], "manual: abrir o carrinho (a conferir)", undefined],
      ["command", [], "echo `date`", undefined],
    ]
  );
});

test("proofs: --fase e --tarefa filtram as provas", () => {
  const p = parsePlan(
    plano({
      tarefas: { 1.1: ["- `a`"], "1.T": ["- `b`"], 2.1: ["- `c`"], 11.1: ["- `d`"], 3.1: null },
    })
  );
  const comandos = (f) => selectProofs(p, f).proofs.map((x) => x.command);
  assert.deepEqual(comandos(), ["a", "b", "c", "d"]);
  assert.deepEqual(comandos({ phase: "1" }), ["a", "b"]);
  assert.deepEqual(comandos({ task: "1.t" }), ["b"]);
  assert.match(selectProofs(p, { phase: "3" }).error, /fase 3 não tem prova/);
  assert.match(selectProofs(p, { task: "3.1" }).error, /tarefa 3\.1 não tem prova/);
});

test("proofs: erro de formato, Run ou fase inexistente aponta a linha", () => {
  const erros = (prova, blocos) => {
    const texto = plano({ blocos, tarefas: { 1.1: [prova] } });
    const p = parsePlan(texto);
    const linha = texto.split("\n").indexOf(prova) + 1;
    assert.equal(p.errors.length, 1, `${prova}: ${mensagens(p)}`);
    assert.equal(p.errors[0].line, linha);
    return p.errors[0].message;
  };
  assert.match(erros("- CA-01: rodar os testes"), /formato de prova desconhecido/);
  assert.match(erros("- conferir com `npm test`"), /formato de prova desconhecido/);
  assert.match(erros("texto solto"), /fora do formato/);
  assert.match(erros("- `run unit`"), /sem o nome do Run ou do teste/);
  assert.match(erros("- `run unit | {nome do teste}`"), /sem o nome do Run ou do teste/);
  assert.match(erros("- `{comando}`"), /texto do template/);
  assert.match(erros("- manual:"), /sem dizer o que conferir/);
  assert.match(erros("- `run e2e | abre`"), /o Run "e2e" não existe/);
  assert.match(erros("- `run unit | abre`", DOIS_REPOS), /mais de um repositório tem o Run "unit"/);
  assert.match(erros("- `run api: e2e | abre`", DOIS_REPOS), /não existe no cabeçalho de "api"/);
  assert.match(erros("- `git status`", DOIS_REPOS), /em que repositório rodar/);
  assert.match(erros("- `npm test`", ["Sem bloco"]), /não tem o bloco/);
  const p = parsePlan(plano({ tarefas: { 1.1: ["- `a`"] } }));
  assert.match(selectProofs(p, { phase: "9" }).error, /fase 9 não existe/);
  assert.match(selectProofs(p, { task: "1.9" }).error, /tarefa 1\.9 não existe/);
});

test("proofs: prova que o leitor não entende nunca some em silêncio", () => {
  const recusa = (provas, erro, linha) => {
    const texto = plano({ tarefas: { 1.1: ["- `true`", ...provas], 2.1: ["- `true`"] } });
    const p = parsePlan(texto);
    assert.match(mensagens(p), erro, provas.join(" / "));
    if (linha) assert.equal(p.errors[0].line, texto.split("\n").indexOf(linha) + 1);
  };
  recusa(["- `true` e `false`"], /mais de uma prova na mesma linha/, "- `true` e `false`");
  recusa(["  e `false`"], /mais de uma prova na mesma linha/);
  recusa(["- ~~CA-01: `x`~~ CA-09: `false`"], /prova riscada junto/);
  recusa(["**Obs:** nota", "- CA-02: `false`"], /lista depois da Prova/, "- CA-02: `false`");
  recusa(["", "**Prova**:", "- `false`"], /campo de prova fora do formato/, "**Prova**:");
  recusa(["", "### Tarefa 1.2", "", "**Prova:**", "- `false`"], /fora de uma tarefa/);
  recusa(["", "```", "sem fim"], /bloco de código aberto/, "```");

  const sub = parsePlan(plano({ tarefas: { 1.1: ["- CA-01: `true`", "  - CA-02: `false`"] } }));
  assert.equal(mensagens(sub), "");
  assert.deepEqual(
    sub.proofs.map((x) => x.command),
    ["true", "false"],
    "o sub-item é outra prova"
  );

  const cabecalho = (linhas) =>
    mensagens(parsePlan(plano({ blocos: linhas, tarefas: { 1.1: ["- manual: olhar"] } })));
  const bloco = "**Comandos de `app`** (rodar em `app/`):";
  assert.match(cabecalho([bloco, "- build: `x`"]), /não é Run nem Build/);
  assert.match(cabecalho([bloco, "- Lint: `x`"]), /não é Run nem Build/);
  assert.match(cabecalho([bloco, "- Run unit: `x`", "nota", "- Build: `y`"]), /fora de um bloco/);
});

test("proofs: plano sem Prova é recusado", () => {
  const p = parsePlan(plano({ tarefas: { 1.1: null } }));
  assert.match(mensagens(p), /nenhuma tarefa do plano tem o campo Prova/);
  // O "Prova:" explicativo do cabeçalho e o que está em bloco de código não contam.
  const falso = `${plano({ tarefas: { 1.1: null } })}\n\`\`\`\n**Prova:**\n- \`x\`\n\`\`\`\n`;
  assert.match(
    mensagens(parsePlan(falso.replace("# Plano", "# Plano\n\n> **Prova:** texto"))),
    /nenhuma tarefa/
  );
});

test("proofs: o leitor entende o formato do plan-template e dois repositórios", () => {
  const p = parsePlan(
    plano({
      blocos: DOIS_REPOS,
      tarefas: {
        1.1: [
          "- `run api: unit | cria`",
          "- `run e2e | abre`",
          "- `web: git status`",
          "- `npm run build`",
        ],
      },
    })
  );
  assert.equal(mensagens(p), "");
  assert.deepEqual(
    p.proofs.map((x) => [x.repo.name, x.command]),
    [
      ["api", "npm test"],
      ["web", "npx playwright test"],
      ["web", "git status"],
      ["web", "npm run build"],
    ]
  );

  // O template real, preenchido como o /eng.plan preenche.
  const template = readFileSync(join(repoRoot, "templates/engineering/plan-template.md"), "utf8");
  const preenchido = template
    .replace("— (aguardando aprovação)", APROVADO)
    .replaceAll("`{repo}`", "`app`")
    .replaceAll("`{pasta}`", "`app/`")
    .replace("Run {nome}: `{comando}`", "Run unit: `npm test`")
    .replace("Run {outro nome}: `{comando}`", "Run e2e: `npm run e2e`")
    .replace("`{build}`; `{tipos}`; `{lint}`", "`npm run build`; `npm run lint`")
    .replaceAll("run {nome} | {nome do teste}", "run unit | cria a conta")
    .replaceAll("{CA-01}", "CA-01")
    .replaceAll("{CA-03}", "CA-03")
    .replaceAll("{CA-NN}", "CA-01")
    .replaceAll("- CA-03: `{comando}`", "- CA-03: `npm run lint`")
    .replaceAll("`{comando do Run {nome} do cabeçalho}`", "`npm test`");
  const t = parsePlan(preenchido);
  assert.equal(mensagens(t), "");
  assert.equal(t.approval.status, "approved");
  assert.deepEqual(t.phases, ["1", "2", "3"]);
  assert.ok(t.tasks.length >= 8 && t.tasks.every((x) => x.hasProof));
  assert.deepEqual(t.repos[0].build, ["npm run build", "npm run lint"]);
  assert.equal(parsePlan(template).approval.status, "missing");
  assert.ok(parsePlan(template).errors.length > 0, "o template sem preencher não é executável");
});

test("proofs: codeSpans separa crases simples, duplas e o que está entre parênteses", () => {
  assert.deepEqual(
    codeSpans("`a`; ``b ` c`` (`origem`) `sem fim").map((s) => [s.text, s.inParens]),
    [
      ["a", false],
      ["b ` c", false],
      ["origem", true],
    ]
  );
});

// --- Execução -------------------------------------------------------------------------------

const TOKEN = "abcdefghij0123456789KLMN";

/** Lê o plano montado e executa as provas num workspace com a pasta `app/`. */
async function executar({ runs = {}, build = "nenhum", tarefas, arquivos = {}, timeout }) {
  const root = workspace("app");
  for (const [nome, texto] of Object.entries(arquivos))
    writeFileSync(join(root, "app", nome), texto);
  const blocos = [
    "**Comandos de `app`** (rodar em `app/`):",
    ...Object.entries(runs).map(([nome, c]) => `- Run ${nome}: \`${c}\` (\`package.json\`)`),
    `- Build: ${build}`,
  ];
  const p = parsePlan(plano({ blocos, tarefas }));
  assert.equal(mensagens(p), "");
  const saida = await executeProofs(p.proofs, { root, timeout, env: ENV });
  return { root, ...saida, rotulos: saida.results.map((r) => r.label) };
}

test(
  "proofs: --timeout encerra o comando e os filhos dele",
  { skip: process.platform === "win32" },
  async () => {
    const r = await executar({
      runs: {
        unit: "(trap '' TERM; exec sleep 60 >/dev/null 2>&1) & echo $! > filho.pid; echo começou; wait",
      },
      tarefas: { 1.1: ["- CA-08: `run unit | começou`"] },
      timeout: 0.5,
    });
    assert.equal(r.code, 1);
    assert.deepEqual(r.rotulos, ["falhou (tempo esgotado)"]);
    const pid = Number(readFileSync(join(r.root, "app/filho.pid"), "utf8"));
    // O sistema leva um instante para recolher o processo encerrado.
    const vivo = () => {
      try {
        return process.kill(pid, 0);
      } catch {
        return false;
      }
    };
    for (let i = 0; i < 100 && vivo(); i++) await new Promise((ok) => setTimeout(ok, 50));
    assert.ok(!vivo(), "o filho continuou rodando");
  }
);

test(
  "proofs: comando que saiu com 0 antes do timeout não é dado como tempo esgotado",
  { skip: process.platform === "win32" },
  async () => {
    // O --timeout vence nos 2 s em que o comando, já encerrado, espera o filho soltar a saída.
    const r = await runCommand("(sleep 5 &) ; echo feito; exit 0", {
      cwd: workspace(),
      timeout: 1,
    });
    assert.deepEqual([r.code, r.timedOut, r.tail], [0, false, ["feito"]]);
    const prova = await executar({
      runs: { unit: "(sleep 5 &) ; echo '✓ cria a conta'" },
      tarefas: { 1.1: ["- CA-10: `run unit | cria a conta`"] },
      timeout: 1,
    });
    assert.deepEqual([prova.code, prova.rotulos], [0, ["passou"]]);
  }
);

test(
  "proofs: filho em segundo plano não segura o comando que já saiu",
  { skip: process.platform === "win32" },
  async () => {
    const r = await runCommand("sleep 60 & echo pronto", { cwd: workspace() });
    assert.deepEqual([r.code, r.tail], [0, ["pronto"]]);
    assert.ok(r.ms < 20000, String(r.ms));
  }
);

test("proofs: cores saem antes da busca e da gravação", async () => {
  const r = await executar({
    runs: { unit: "printf '\\033[32m✓\\033[0m cria \\033[1ma conta\\033[0m\\r\\n'" },
    tarefas: { 1.1: ["- `run unit | cria a conta`"] },
  });
  assert.deepEqual(r.rotulos, ["passou"]);
  assert.deepEqual(r.executions[0].result.tail, ["✓ cria a conta"]);
});

test("proofs: linha com segredo vira aviso, inclusive a chave privada inteira", async () => {
  const chave = [
    "-----BEGIN RSA PRIVATE KEY-----",
    "MIIabc",
    "MIIdef",
    "-----END RSA PRIVATE KEY-----",
  ];
  const cwd = workspace();
  const nome = `✓ usa o token=${TOKEN}`;
  writeFileSync(join(cwd, "saida.txt"), ["antes", nome, ...chave, "depois"].join("\n"));
  const vistas = [];
  const r = await runCommand("cat saida.txt", { cwd, onLine: (l) => vistas.push(l) });
  assert.deepEqual(r.tail, [
    "antes",
    '[linha removida: chave "token"]',
    "[linha removida: chave privada (PEM)]",
    "depois",
  ]);
  assert.ok(vistas.includes(nome), "a busca do nome vê a linha antes da troca");
});

test("proofs: a saída guarda só o fim, com a linha cortada", async () => {
  const cwd = workspace();
  const linhas = Array.from({ length: 100 }, (_, i) => `linha ${i + 1}`);
  writeFileSync(join(cwd, "saida.txt"), [...linhas, "x".repeat(2000), "", ""].join("\n"));
  const { tail } = await runCommand("cat saida.txt; echo erro >&2; exit 3", { cwd });
  assert.ok(tail.length <= TAIL_LINES);
  assert.ok(tail.includes("erro"), "a saída de erro também entra");
  assert.ok(tail.includes(`${"x".repeat(MAX_LINE)}…`));
  assert.ok(!tail.includes("linha 50"));
});

test("proofs: tudo verde sai com 0", async () => {
  const r = await executar({
    runs: { unit: "echo '✓ cria a conta'" },
    tarefas: { 1.1: ["- CA-01: `run unit | cria a conta`", "- CA-02: `true`"] },
  });
  assert.equal(r.code, 0);
  assert.deepEqual(r.rotulos, ["passou", "passou (só código de saída)"]);
});

test("proofs: prova vermelha sai com 1 e diz a tarefa e o critério", async () => {
  const r = await executar({
    runs: { unit: "echo '✓ cria a conta'; exit 4" },
    tarefas: { 1.1: ["- CA-01: `run unit | cria a conta`"], 1.2: ["- CA-02: `true`"] },
  });
  assert.equal(r.code, 1);
  assert.deepEqual(r.rotulos, ["falhou (código 4)", "passou (só código de saída)"]);
  const { proof } = r.results.find((x) => x.status === "failed");
  assert.deepEqual([proof.task, proof.criteria], ["1.1", ["CA-01"]]);
});

test('proofs: nome ausente ou pulado é "nenhum teste rodou"', async () => {
  const r = await executar({
    runs: { unit: "echo 'ok 1 - cria # SKIP'; echo '# Subtest: apaga'; echo 'ok 2 - edita'" },
    tarefas: {
      1.1: [
        "- `run unit | cria`",
        "- `run unit | apaga`",
        "- `run unit | edita`",
        "- `run unit | some`",
      ],
    },
  });
  assert.equal(r.code, 1);
  const nada = "nenhum teste rodou";
  assert.deepEqual(r.rotulos, [nada, nada, "passou", nada]);
});

test("proofs: linha de cada ferramenta que conta e que não conta", () => {
  const conta = [
    "ok 1 - cria a conta",
    "✔ cria a conta (0.5ms)",
    "  ✓ todo list > cria a conta 3ms",
    "ok 3 - todo list > cria a conta",
    "src/todo.test.js > cria a conta",
    "--- PASS: cria a conta (0.00s)",
    "tests/test_a.py::cria a conta PASSED [ 50%]",
    "test cria a conta ... ok",
    "[gw0] [ 50%] PASSED tests/a.py::cria a conta",
  ];
  const naoConta = [
    "ok 1 - cria a conta # SKIP sem banco",
    "not ok 1 - cria a conta # TODO",
    "﹣ cria a conta (0.1ms) # SKIP",
    "  ○ skipped cria a conta",
    "  ✎ todo cria a conta",
    " ↓ a.test.js > cria a conta [skipped]",
    "    - cria a conta",
    "--- SKIP: cria a conta (0.00s)",
    "tests/test_a.py::cria a conta SKIPPED (sem banco) [ 50%]",
    "test cria a conta ... ignored",
    "[gw0] [ 50%] SKIPPED tests/a.py::cria a conta",
    "  cria a conta (PENDING: Not yet implemented)",
    "  Skipped cria a conta [1 ms]",
    "=== RUN   cria a conta",
    "# Subtest: cria a conta",
    "> node --test --test-name-pattern 'cria a conta'",
    "ok 1 - outra",
    // É outro teste, de nome mais longo (#333).
    "ok 1 - cria a conta pending de aprovação",
  ];
  for (const l of conta) assert.ok(showsTestRan(l, "cria a conta"), l);
  for (const l of naoConta) assert.ok(!showsTestRan(l, "cria a conta"), l);
  assert.ok(showsTestRan("ok 1 - tarefa a pular (skip) e \\#269", "tarefa a pular (skip) e #269"));
});

test("proofs: nome dentro de outro nome, em linha de log ou em título de grupo não conta", async () => {
  const nome = "cancela a assinatura";
  const naoConta = [
    "ok 1 - não cancela a assinatura inativa",
    "ok 1 - não cancela a assinatura",
    "ok 1 - cancela a assinatura inativa",
    "✓ não cancela a assinatura (0.5ms)",
    "info: cancela a assinatura",
    "No tests found matching cancela a assinatura",
    "INFO - cancela a assinatura",
    "[info] > cancela a assinatura",
    "info > cancela a assinatura",
    "Assinatura > cancela a assinatura",
    "Running test cancela a assinatura",
    "Running test cancela a assinatura ...",
    "Running test cancela a assinatura [worker 1]",
    "INFO Starting test cancela a assinatura (3 s timeout)",
    "+ npm test cancela a assinatura",
    // Sozinho na linha é o título de um grupo (Mocha, Jest).
    "  cancela a assinatura",
    "cancela a assinatura",
    "cancela a assinatura (legado)",
    "test_x (a.T) ... skipped 'motivo'".replace("test_x", nome),
    "tests/a.py::cancela a assinatura::caso PASSED",
  ];
  const conta = [
    "ok 1 - cancela a assinatura",
    "ok 1 cancela a assinatura",
    "ok 1 - cancela a assinatura # time=1.2ms",
    "    ✓ cancela a assinatura (3 ms)",
    "  ✓  1 [chromium] › a.spec.ts:3:1 › cancela a assinatura (1.2s)",
    "Assinatura > cancela a assinatura PASSED",
    // Depois de `>`, sem sinal depois do nome, vale a marca no começo ou o arquivo de teste antes.
    "src/assinatura.test.js > cancela a assinatura",
    "ok 3 - Assinatura > cancela a assinatura",
    "  Passed cancela a assinatura [1 ms]",
    "  ✓  1 [chromium] › a.spec.ts:3:1 › cancela a assinatura (1.2m)",
    "cancela a assinatura (3 ms)",
    // unittest -v; com docstring, o "... ok" sai na linha seguinte.
    "cancela a assinatura (test_a.TestA) ... ok",
    "cancela a assinatura (test_a.TestA)",
    // Basta uma ocorrência inteira na linha.
    "ok 2 - não cancela a assinatura > cancela a assinatura",
  ];
  for (const l of naoConta) assert.ok(!showsTestRan(l, nome), l);
  for (const l of conta) assert.ok(showsTestRan(l, nome), l);

  // Título de grupo não é o teste; parâmetro colado ao nome é.
  assert.ok(!showsTestRan("  ✓ todo list > cria a conta 3ms", "todo list"));
  assert.ok(!showsTestRan("ok 3 - todo list > cria a conta", "todo list"));
  assert.ok(!showsTestRan("tests/a.py::TestConta::test_x PASSED", "TestConta"));
  assert.ok(showsTestRan("tests/a.py::test_x[caso] PASSED [ 50%]", "test_x"));
  assert.ok(!showsTestRan("tests/a.py::test_xy PASSED", "test_x"));
  assert.ok(showsTestRan("test_soma (test_a.TestA) ... ok", "test_soma"));
  assert.ok(showsTestRan("test cancela a assinatura ... ok", nome));

  // O nome da prova é o completo que a ferramenta imprime: com ele, Gradle e .NET contam.
  const gradle = "MinhaClasseTest > somaValores() PASSED";
  assert.ok(showsTestRan(gradle, "somaValores()"));
  assert.ok(!showsTestRan(gradle, "somaValores"));
  const dotnet = "  Passed Loja.Testes.CarrinhoTests.SomaValores [1 ms]";
  assert.ok(showsTestRan(dotnet, "Loja.Testes.CarrinhoTests.SomaValores"));
  assert.ok(!showsTestRan(dotnet, "SomaValores"));

  const r = await executar({
    runs: { unit: "echo 'ok 1 - não cancela a assinatura inativa'" },
    tarefas: { 1.1: [`- CA-01: \`run unit | ${nome}\``] },
  });
  assert.equal(r.code, 1);
  assert.deepEqual(r.rotulos, ["nenhum teste rodou"]);
});

test("proofs: manual aparece e não conta", async () => {
  const r = await executar({ tarefas: { 1.1: ["- CA-04: manual: abrir a fatura", "- `true`"] } });
  assert.equal(r.code, 0);
  assert.deepEqual(r.rotulos, ["manual", "passou (só código de saída)"]);
  const vermelho = await executar({ tarefas: { 1.1: ["- manual: abrir", "- `false`"] } });
  assert.equal(vermelho.code, 1);
  assert.equal(vermelho.results[0].status, "manual");
});

test("proofs: o mesmo comando roda uma vez só", async () => {
  const r = await executar({
    runs: { unit: "echo x >> vezes; echo '✓ a'; echo '✓ b'" },
    build: "`echo y >> vezes`",
    tarefas: { 1.1: ["- `run unit | a`", "- `run unit | b`"], 1.2: ["- `echo y >> vezes`"] },
  });
  assert.equal(r.code, 0);
  assert.equal(readFileSync(join(r.root, "app/vezes"), "utf8"), "x\ny\n");
  assert.deepEqual(
    r.executions.map((e) => [e.proofs.length, e.build]),
    [
      [2, false],
      [1, true],
    ]
  );
});

test("proofs: os comandos rodam um de cada vez", async () => {
  const passo = (n) => `echo ${n} >> ordem; sleep 0.2; echo ${n} >> ordem`;
  const r = await executar({
    build: `\`${passo("c")}\``,
    tarefas: { 1.1: [`- \`${passo("a")}; false\``, `- \`${passo("b")}\``] },
  });
  assert.equal(readFileSync(join(r.root, "app/ordem"), "utf8").replaceAll("\n", ""), "aabbcc");
  assert.equal(r.code, 1, "a primeira falhou e as outras rodaram");
});

test("proofs: os comandos do Build rodam e a falha deles sai com 1", async () => {
  const r = await executar({
    build: "`true`; `echo quebrou; exit 2` (`package.json`)",
    tarefas: { 1.1: ["- `echo ok`"] },
  });
  assert.equal(r.code, 1);
  assert.deepEqual(r.rotulos, ["passou (só código de saída)"]);
  assert.deepEqual(
    r.executions.filter((e) => e.build).map((e) => [e.command, e.label]),
    [
      ["true", "passou"],
      ["echo quebrou; exit 2", "falhou (código 2)"],
    ]
  );
});

test("proofs: saída real do node --test, com pulado e filtro errado", async () => {
  const arquivos = {
    "a.test.js": `const { test } = require("node:test");
test("cria a conta (#12)", () => {});
test("apaga a conta", { skip: true }, () => {});
test("conta em breve", { todo: true }, () => {});`,
  };
  const r = await executar({
    arquivos,
    runs: {
      unit: "node --test a.test.js",
      filtro: "node --test --test-name-pattern=nada a.test.js",
    },
    tarefas: {
      1.1: [
        "- `run unit | cria a conta (#12)`",
        "- `run unit | apaga a conta`",
        "- `run unit | conta em breve`",
      ],
      1.2: ["- `run filtro | cria a conta (#12)`"],
    },
  });
  const nada = "nenhum teste rodou";
  assert.deepEqual(
    r.rotulos,
    ["passou", nada, nada, nada],
    r.executions.map((e) => e.result.tail.join("\n")).join("\n\n")
  );
  assert.equal(r.code, 1);
});

// --- Relatório e comando --------------------------------------------------------------------

const git = (cwd, ...args) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], {
    cwd,
    encoding: "utf8",
  });

/** Workspace completo: ENV.md, sessão da tarefa 42 com o plano, e um repositório git por pasta. */
function montar({ blocos, tarefas, aprovado, repos = ["app"], texto }) {
  const root = workspace(".claude", ".jarvis/sessions/eng/42", ...repos);
  writeFileSync(
    join(root, ".claude/ENV.md"),
    "WORKSPACE=teste\nIDE=claude\nSESSIONS_DIR=.jarvis/sessions\n"
  );
  const sessao = join(root, ".jarvis/sessions/eng/42");
  const plan = texto ?? plano({ blocos, tarefas, ...(aprovado === undefined ? {} : { aprovado }) });
  writeFileSync(join(sessao, "plan.md"), plan);
  for (const r of repos) {
    git(join(root, r), "init", "-q");
    writeFileSync(join(root, r, "a.txt"), "a");
    git(join(root, r), "add", "a.txt");
    git(join(root, r), "commit", "-q", "-m", "inicio");
  }
  const relatorio = join(sessao, "proofs.md");
  const rodar = async (flags = {}) => {
    const linhas = [];
    const r = await runProofs({ _: ["42"], env: join(root, ".claude/ENV.md"), ...flags }, root, {
      log: (l) => linhas.push(l),
      env: ENV,
    });
    return { ...r, terminal: linhas.join("\n") };
  };
  return { root, relatorio, rodar, ler: () => readFileSync(relatorio, "utf8") };
}

const APP = [
  "**Comandos de `app`** (rodar em `app/`):",
  "- Run unit: `echo '✓ cria a conta'` (`package.json`)",
  "- Build: `echo lint` (`package.json`)",
];

test("proofs: o relatório traz commit, mudança pendente, provas e fim da saída", async () => {
  const w = montar({
    blocos: APP,
    tarefas: {
      1.1: ["- CA-01: `run unit | cria a conta`", "- CA-02: `echo a | cat; exit 5`"],
      2.1: ["- CA-03: manual: abrir a fatura"],
    },
  });
  const limpo = await w.rodar({ fase: "2" });
  assert.equal(limpo.code, 0);
  assert.match(w.ler(), /\*\*Escopo:\*\* fase 2/);

  writeFileSync(join(w.root, "app/novo.txt"), "x");
  const { code } = await w.rodar();
  assert.equal(code, 1);
  const texto = w.ler();
  const commit = git(join(w.root, "app"), "rev-parse", "HEAD").trim();
  for (const trecho of [
    "**Escopo:** plano inteiro",
    "**Resultado:** ❌ provas: 1 passou, 1 falhou; 1 manual; comandos do projeto: 1 passou, 0 falharam",
    `- **Commit:** \`${commit}\``,
    "- **Mudança sem commit:** 1 arquivo: `novo.txt`",
    "| 1.1 | CA-01 | `run unit \\| cria a conta` | ✅ passou |",
    "| 1.1 | CA-02 | `echo a \\| cat; exit 5` | ❌ falhou (código 5) |",
    "| `echo lint` | ✅ passou |",
    "```text\n✓ cria a conta\n```",
    "| 2.1 | CA-03 | manual: abrir a fatura | 👤 manual |",
  ]) {
    assert.ok(texto.includes(trecho), `${trecho}\n---\n${texto}`);
  }
  assert.ok(!texto.includes("fase 2"), "a execução anterior foi substituída");

  git(join(w.root, "app"), "add", "novo.txt");
  git(join(w.root, "app"), "commit", "-q", "-m", "novo");
  await w.rodar({ tarefa: "1.1" });
  assert.match(w.ler(), /Escopo:\*\* tarefa 1\.1[\s\S]*Mudança sem commit:\*\* nenhuma/);
});

test("proofs: um bloco por repositório tocado", async () => {
  const blocos = ["api", "web", "infra"].flatMap((r) => [
    `**Comandos de \`${r}\`** (rodar em \`${r}/\`):`,
    `- Build: \`echo build-${r}\` (\`package.json\`)`,
  ]);
  const w = montar({
    blocos,
    repos: ["api", "web", "infra"],
    tarefas: { 1.1: ["- `api: pwd`", "- `web: pwd`"] },
  });
  assert.equal((await w.rodar()).code, 0);
  const titulos = w
    .ler()
    .split("\n")
    .filter((l) => l.startsWith("## "));
  assert.deepEqual(titulos, ["## `api` (em `api/`)", "## `web` (em `web/`)"]);
  assert.match(w.ler(), /\/api\n[\s\S]*build-api[\s\S]*\/web\n[\s\S]*build-web/);
  assert.ok(!w.ler().includes("build-infra"), "repositório sem prova selecionada não roda");
});

test("proofs: segredo no comando não vai para o relatório", async () => {
  const w = montar({
    blocos: [...APP.slice(0, 2), `- Build: \`echo password=${TOKEN}\``],
    tarefas: { 1.1: [`- \`API_TOKEN=${TOKEN} env\``] },
  });
  const { code, terminal } = await w.rodar();
  assert.equal(code, 0);
  assert.ok(!w.ler().includes(TOKEN) && !terminal.includes(TOKEN));
  assert.match(w.ler(), /linha removida: chave "token"[\s\S]*linha removida: chave "password"/);
  const seco = await w.rodar({ dryRun: true });
  assert.ok(!seco.terminal.includes(TOKEN));
});

test("proofs: a saída com crases e barras não quebra o relatório", async () => {
  const w = montar({ blocos: APP, tarefas: { 1.1: ["- ``printf '```\\nx\\n' # `a` ``"] } });
  assert.equal((await w.rodar()).code, 0);
  assert.match(w.ler(), /````text\n```\nx\n````/);
  assert.match(w.ler(), /\| ```` printf .* `a` ```` \|/);
});

test("proofs: --dry-run lista os comandos sem rodar nem gravar", async () => {
  const tarefas = { 1.1: ["- `run unit | cria a conta`", "- `touch rodou`", "- manual: olhar"] };
  for (const aprovado of [undefined, "— (aguardando aprovação)"]) {
    const w = montar({ blocos: APP, tarefas, aprovado });
    const { code, terminal } = await w.rodar({ dryRun: true });
    assert.equal(code, 0);
    for (const c of [
      "app/ $ echo '✓ cria a conta'",
      "app/ $ touch rodou",
      "app/ $ echo lint",
      "manual: olhar",
    ]) {
      assert.ok(terminal.includes(c), terminal);
    }
    assert.equal(/Sem a aprovação gravada/.test(terminal), aprovado !== undefined);
    assert.ok(!existsSync(w.relatorio) && !existsSync(join(w.root, "app/rodou")));
  }
});

test("proofs: sem aprovação sai com 2 e nada roda", async () => {
  const tarefas = { 1.1: ["- `touch rodou`"] };
  const w = montar({ blocos: APP, tarefas, aprovado: "— (aguardando aprovação)" });
  writeFileSync(w.relatorio, "anterior");
  const { code, error } = await w.rodar();
  assert.equal(code, 2);
  assert.match(error, /não tem a aprovação gravada/);
  assert.ok(!existsSync(join(w.root, "app/rodou")));
  assert.equal(w.ler(), "anterior");

  const advisor = montar({
    blocos: APP,
    tarefas,
    aprovado: "sem aprovação explícita (autonomia alta, Advisor)",
  });
  const r = await advisor.rodar();
  assert.equal(r.code, 0);
  assert.match(r.terminal, /sem aprovação explícita/);
  assert.match(advisor.ler(), /sem aprovação explícita \(Advisor\)/);
});

test("proofs: plano só com provas riscadas sai com 2 e não grava o proofs.md", async () => {
  const riscada = "- ~~CA-01: `run unit | cria a conta`~~ → substituído por CA-09";
  const w = montar({ blocos: APP, tarefas: { 1.1: [riscada], 1.2: [riscada] } });
  const { code, error } = await w.rodar();
  assert.equal(code, 2);
  assert.match(error, /todas as provas do plano estão riscadas/);
  assert.ok(!existsSync(w.relatorio));
  const lido = parsePlan(plano({ blocos: APP, tarefas: { 1.1: [riscada] } }));
  assert.equal(mensagens(lido), "");
  assert.match(selectProofs(lido).error, /riscadas/);

  // Com uma prova de pé, a riscada não atrapalha; só com manuais, o comando segue saindo com 0.
  const mista = montar({ blocos: APP, tarefas: { 1.1: [riscada, "- CA-09: `true`"] } });
  assert.equal((await mista.rodar()).code, 0);
  const manual = montar({ blocos: APP, tarefas: { 1.1: ["- CA-01: manual: abrir a tela"] } });
  assert.equal((await manual.rodar()).code, 0);
});

test("proofs: plano com número repetido sai com 2", async () => {
  const texto = plano({ blocos: APP, tarefas: { 1.1: ["- CA-01: `true`"] } });
  const tarefa = [
    "### 1.1 De novo [Não Iniciada ⏳]",
    "",
    "**Prova:**",
    "- CA-01: `touch rodou`",
    "",
  ];
  const w = montar({ texto: [texto, ...tarefa].join("\n") });
  const { code, error } = await w.rodar();
  assert.equal(code, 2);
  assert.match(error, /linha \d+: duas tarefas com o número 1\.1/);
  assert.ok(!existsSync(join(w.root, "app/rodou")));
  assert.ok(!existsSync(w.relatorio));

  const fase = montar({ texto: [texto, "## FASE 1: De novo [Não Iniciada ⏳]", ""].join("\n") });
  assert.match((await fase.rodar()).error, /linha \d+: duas fases com o número 1/);
});

test("proofs: erro inesperado sai com 2, sem dizer que nada rodou", async () => {
  // As provas passam, mas o relatório não pode ser gravado: proofs.md é uma pasta.
  const w = montar({ blocos: APP, tarefas: { 1.1: ["- CA-01: `run unit | cria a conta`"] } });
  mkdirSync(w.relatorio);
  const { code, error } = await w.rodar();
  assert.equal(code, 2);
  assert.match(error, /^erro inesperado: .*EISDIR/);

  const cli = spawnSync(
    process.execPath,
    [
      join(repoRoot, "bin/jarvis.js"),
      "eng-global-proofs",
      "42",
      "--env",
      join(w.root, ".claude/ENV.md"),
    ],
    { cwd: w.root, env: ENV, encoding: "utf8" }
  );
  assert.equal(cli.status, 2, cli.stderr);
  assert.match(cli.stderr, /❌ erro inesperado: .*EISDIR/);
  assert.doesNotMatch(cli.stdout + cli.stderr, /Nada foi executado|\n\s+at /);
});

test("proofs: chave, plano ou opção inválida sai com 2", async () => {
  const w = montar({ blocos: APP, tarefas: { 1.1: ["- `touch rodou`"], 2.1: null } });
  const casos = [
    [{ _: [] }, /falta a chave/],
    [{ _: ["../42"] }, /chave inválida/],
    [{ _: [".."] }, /chave inválida/],
    [{ _: ["99"] }, /plan\.md não encontrado/],
    [{ _: ["42", "--fse", "1"] }, /argumento desconhecido: --fse 1/],
    [{ fase: "1", tarefa: "1.1" }, /não as duas/],
    [{ fase: "x" }, /--fase inválida/],
    [{ fase: "9" }, /fase 9 não existe/],
    [{ fase: "2" }, /fase 2 não tem prova/],
    [{ tarefa: "1" }, /--tarefa inválida/],
    [{ tarefa: "1.7" }, /tarefa 1\.7 não existe/],
    [{ timeout: "0" }, /--timeout inválido/],
    [{ timeout: "abc" }, /--timeout inválido/],
    [{ timeout: "9999999999" }, /--timeout inválido/],
    [{ env: join(w.root, "nada.md") }, /ENV\.md não encontrado/],
  ];
  for (const [flags, erro] of casos) {
    const r = await w.rodar(flags);
    assert.equal(r.code, 2, JSON.stringify(flags));
    assert.match(r.error, erro);
  }
  const plan = async (opcoes) => {
    const r = await montar({ blocos: APP, tarefas: { 1.1: ["- `true`"] }, ...opcoes }).rodar();
    assert.equal(r.code, 2);
    return r.error;
  };
  assert.match(
    await plan({ tarefas: { 1.1: ["- `true`", "- rodar tudo"] } }),
    /linha \d+: formato/
  );
  assert.match(await plan({ tarefas: { 1.1: null } }), /campo Prova/);
  const bloco = (pasta) => ({ blocos: [`**Comandos de \`app\`** (rodar em \`${pasta}\`):`] });
  assert.match(await plan(bloco("sumiu/")), /linha 3: a pasta "sumiu\/" de "app" não existe/);
  assert.match(await plan(bloco("../")), /fora do workspace/);
  assert.ok(!existsSync(join(w.root, "app/rodou")) && !existsSync(w.relatorio));
  // A chave do card vem em maiúsculas ou com "#"; a pasta da sessão é minúscula.
  assert.equal((await w.rodar({ _: ["#42"], tarefa: "1.1" })).code, 0);
});

test("proofs: o CLI sai com 0, 1 e 2 e grava o proofs.md", () => {
  const w = montar({
    blocos: APP,
    tarefas: { 1.1: ["- CA-01: `run unit | cria a conta`"], 2.1: ["- CA-02: `run unit | outra`"] },
  });
  // De dentro do repositório: o ENV.md do workspace é achado subindo as pastas.
  const cli = (...args) =>
    spawnSync(process.execPath, [join(repoRoot, "bin/jarvis.js"), "eng-global-proofs", ...args], {
      cwd: join(w.root, "app"),
      env: { ...ENV, IDE: "", JARVIS_ENV_FILE: "" },
      encoding: "utf8",
    });
  const verde = cli("42", "--fase", "1", "--timeout", "30");
  assert.equal(verde.status, 0, verde.stdout + verde.stderr);
  assert.match(w.ler(), /Escopo:\*\* fase 1/);

  const vermelho = cli("42");
  assert.equal(vermelho.status, 1);
  assert.match(vermelho.stdout, /nenhum teste rodou.* · 2\.1 CA-02 · run unit \| outra/);
  assert.match(w.ler(), /\| 2\.1 \| CA-02 \| .* \| ❌ nenhum teste rodou \|/);

  assert.match(
    vermelho.stdout,
    /app\/ \$ echo '✓ cria a conta'\n\S* {2}✓ cria a conta/,
    "mostra o fim da saída"
  );

  const antes = w.ler();
  const seco = cli("42", "--tarefa", "1.1", "--dry-run");
  assert.equal(seco.status, 0);
  assert.match(seco.stdout, /tarefa 1\.1\); nada foi executado/);
  assert.equal(w.ler(), antes, "o --dry-run não grava");
  for (const args of [["99"], ["42", "--fse", "1"], ["42", "--fase"], []]) {
    const r = cli(...args);
    assert.equal(r.status, 2, `${args}: ${r.stdout}${r.stderr}`);
  }
  assert.equal(w.ler(), antes);
  assert.equal(cli("--help").status, 0);
});
