// Testes do `jarvis eng-global-commit-check` (#297): regras da mensagem, convenção do projeto, comando, hook e
// os textos do framework que o chamam. Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CONVENTIONAL_TYPES,
  checkMessage,
  cleanMessageFile,
  keyFromBranch,
} from "../bin/lib/commit/message.js";
import { parseConvention } from "../bin/lib/commit/convention.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ler = (caminho) => readFileSync(join(ROOT, caminho), "utf8");

const mensagens = (problemas) => problemas.map((p) => p.message);
const passa = (texto, regras) => assert.deepEqual(checkMessage(texto, regras), [], texto);

// --- Regras da mensagem ---------------------------------------------------------------------

test("commit-check: comentários e linha de corte do arquivo não são conferidos", () => {
  const arquivo = [
    "",
    "feat(cli): criar comando",
    "# Please enter the commit message",
    "",
    "Refs: 297",
    "# ------------------------ >8 ------------------------",
    "diff --git a/x b/x",
    "+Generated with Claude Code",
  ].join("\n");
  const regras = { key: "297", refs: true, noToolMarks: true };
  const limpo = cleanMessageFile(arquivo);
  assert.equal(limpo, "\nfeat(cli): criar comando\n\n\nRefs: 297");
  passa(limpo, regras);
  // Sem a limpeza, o diff do `git commit -v` reprovaria.
  assert.equal(checkMessage(arquivo, regras).length, 1);
  assert.equal(cleanMessageFile("fix: a\n; nota\n# título", ";"), "fix: a\n\n# título");
});

test("commit-check: tipo ausente ou desconhecido lista os tipos aceitos", () => {
  for (const texto of [
    "ajustes gerais",
    "feature(cli): criar",
    "297 criar comando",
    "Feat: criar",
  ]) {
    const [problema, ...resto] = checkMessage(texto);
    assert.deepEqual(resto, [], texto);
    assert.equal(problema.line, 1);
    assert.match(problema.message, /tipo/);
    for (const tipo of CONVENTIONAL_TYPES) assert.ok(problema.fix.includes(tipo), tipo);
  }
});

test("commit-check: sem descrição mostra o formato esperado", () => {
  for (const texto of ["feat(cli):", "feat:   ", "fix", "297 feat(cli)!:"]) {
    const [problema, ...resto] = checkMessage(texto);
    assert.deepEqual(resto, [], texto);
    assert.match(problema.message, /não tem descrição/, texto);
    assert.match(problema.fix, /tipo\(escopo\): descrição/);
  }
  assert.match(checkMessage("feat(cli) criar")[0].message, /não segue o formato/);
  assert.match(checkMessage("feat:criar")[0].message, /falta o espaço/);
  assert.match(checkMessage(" \n")[0].message, /vazia/);
});

test("commit-check: sem o Refs exigido mostra a linha a acrescentar", () => {
  const regras = { key: "297", refs: true };
  const [falta] = checkMessage("feat: criar\n\n- corpo", regras);
  assert.match(falta.message, /falta a linha Refs/);
  assert.match(falta.fix, /"Refs: 297"/);
  assert.equal(checkMessage("feat: criar\n\nRefs:", regras).length, 1);
  const [outra] = checkMessage("feat: criar\n\nRefs: 298", regras);
  assert.equal(outra.line, 3);
  assert.match(outra.message, /outra tarefa: "298"/);
  for (const refs of [
    "Refs: 297",
    "Refs: #297",
    "Refs: 298, 297",
    "Refs: o/r#297",
    "Refs: 297.",
    "Refs: [#297]",
    "Refs: https://github.com/o/r/issues/297",
  ]) {
    passa(`feat: criar\n\n${refs}`, regras);
  }
  for (const refs of ["Refs: TASK-297", "Refs: 2975"]) {
    assert.equal(checkMessage(`feat: criar\n\n${refs}`, regras).length, 1, refs);
  }
  passa("feat: criar\n\nRefs: task-12", { key: "TASK-12", refs: true });
});

test("commit-check: assunto com e sem a chave no início é aceito", () => {
  for (const chave of ["", "297 ", "#297 ", "297: ", "TASK-123 "]) {
    passa(`${chave}feat(cli): criar comando`);
    passa(`${chave}fix!: corrigir saída`);
  }
  passa("F-042 feat: criar", { key: "f-042" });
  passa("cliente-agosto feat: criar", { key: "cliente-agosto" });
  assert.equal(checkMessage("cliente-agosto feat: criar").length, 1);
});

test("commit-check: marca de IA só reprova com human-generated", () => {
  const marcas = [
    "Co-Authored-By: Claude <noreply@anthropic.com>",
    "co-authored-by: Claude Opus 4.5 <x@exemplo.com>",
    "Co-authored-by: Copilot <175728472+Copilot@users.noreply.github.com>",
    "Co-authored-by: Cursor <cursoragent@cursor.com>",
    "🤖 Generated with [Claude Code](https://claude.com/claude-code)",
    "Gerado com Claude Code",
    "Sessão: https://claude.ai/code/session_1",
  ];
  for (const marca of marcas) {
    const texto = `feat: criar\n\n${marca}`;
    passa(texto);
    const [problema, ...resto] = checkMessage(texto, { noToolMarks: true });
    assert.deepEqual(resto, [], marca);
    assert.equal(problema.line, 3);
    assert.ok(problema.message.includes(marca), marca);
  }
  for (const legitimo of [
    "Co-Authored-By: Claude Dupont <claude@dupont.fr>",
    "Co-Authored-By: Claude <claude@dupont.fr>",
    "Co-Authored-By: Devin Silva <devin@exemplo.com>",
    "- corrigir o eng.advisor e a pasta .claude",
    "- ler os arquivos gerados pelo init do Codex",
    "- criado com cursor de paginação",
    "Gerado por engano no cursor do banco",
    "Created by the codex parser on import.",
    "Guia: https://github.com/features/copilot",
    "Co-authored-by: Kiro <kiro.tanaka@empresa.com>",
  ]) {
    passa(`feat(claude): criar\n\n${legitimo}`, { noToolMarks: true });
  }
});

test("commit-check: merge, revert, fixup, squash e amend não são conferidos", () => {
  const regras = { key: "297", refs: true, noToolMarks: true };
  for (const texto of [
    "Merge branch 'main' into x",
    'Revert "feat: criar"',
    'Reapply "feat: criar"',
    "fixup! feat: criar",
    "squash! qualquer",
    "amend! qualquer",
  ]) {
    passa(texto, regras);
  }
  assert.ok(checkMessage("Mergear a main", regras).length);
});

test("commit-check: sem chave na branch e sem --key o Refs não é exigido", () => {
  for (const [branch, chave] of [
    ["feature/297-commit-check", "297"],
    ["297-commit-check", "297"],
    ["feature/TASK-123-titulo", "TASK-123"],
    ["TASK-123", "TASK-123"],
    ["main", null],
    ["", null],
    ["fix-404-pagina", null],
    ["feature/corrigir-erro-500", null],
    ["release/9.2.0", null],
    ["release/2027-01-01", null],
    ["chore/2027-01-01-limpeza", null],
    ["chore/UTF-8-support", null],
    ["feature/SHA-256-checksums", null],
  ]) {
    assert.equal(keyFromBranch(branch), chave, branch);
  }
  passa("feat: criar", { key: null, refs: true });
});

// --- Convenção do projeto -------------------------------------------------------------------

test("commit-check: o CONTRIBUTING deste repositório vira convenção com 11 tipos e sem Refs", () => {
  const { kind, file, types, refs } = parseConvention(ler("CONTRIBUTING.md"), "CONTRIBUTING.md");
  assert.deepEqual([kind, file, refs], ["project", "CONTRIBUTING.md", false]);
  assert.deepEqual([...types].sort(), [...CONVENTIONAL_TYPES].sort());
});

test("commit-check: a convenção reconhecida traz os tipos e as partes do projeto", () => {
  const convencao = (...linhas) => parseConvention(linhas.join("\n"), "AGENTS.md");
  const modelo = parseConvention(ler("templates/engineering/AGENTS-template.md"), "AGENTS.md");
  assert.deepEqual([modelo.kind, modelo.refs], ["project", true]);

  const tabela = convencao(
    "## Commits",
    "`<type>: <description>`",
    "| Tipo | Uso |",
    "| --- | --- |",
    "| `feature` | novo |",
    "| `bugfix` | correção |"
  );
  assert.deepEqual([tabela.types, tabela.refs], [["feature", "bugfix"], false]);
  assert.equal(checkMessage("feat: criar", tabela).length, 1);
  passa("feature: criar", tabela);

  const lista = convencao("# Commits", "Conventional Commits", "- `feat`: novo", "- `docs`: guia");
  assert.deepEqual(lista.types, ["feat", "docs"]);
  const linha = convencao(
    "# Commits",
    "`{tipo}({escopo}): {descrição}`",
    "Tipos: feat, fix e wip."
  );
  assert.deepEqual(linha.types, ["feat", "fix", "wip"]);
  const solta = convencao(
    "- **Commits**: Conventional Commits (`type(scope): text`) with Refs field"
  );
  assert.deepEqual([solta.kind, solta.refs], ["project", true]);
  assert.equal(solta.types, CONVENTIONAL_TYPES);
});

test("commit-check: convenção não entendida não reprova e diz o arquivo", () => {
  for (const texto of [
    "## Commits\nUse uma frase curta no imperativo.",
    "## Commits\n`:emoji: type(scope): description`",
    "## Commits\nNão usamos Conventional Commits.",
    "- Mensagem de commit: `[PROJETO] texto`",
  ]) {
    const convencao = parseConvention(texto, "CONTRIBUTING.md");
    assert.deepEqual([convencao.kind, convencao.file], ["unknown", "CONTRIBUTING.md"], texto);
    passa("qualquer texto", convencao);
  }
  // Comentário dentro de bloco de código não é título.
  assert.equal(parseConvention("# Uso\n```bash\n# commit das mudanças\n```", "AGENTS.md"), null);
});

test("commit-check: na dúvida sobre os tipos do projeto, não recusa", () => {
  const CC = "## Commits\nWe use Conventional Commits.\n\n";
  for (const texto of [
    "with types such as: feat, fix.",
    "Os tipos mais comuns são: `feat`, `fix`.",
    "Example types: feat, fix",
    "| Type | Release |\n| --- | --- |\n| feat | minor |\n| fix | patch |\n\nOther types do not release.",
    "- `feat`: a\n- `fix`: b\n\nAlso allowed:\n- `docs`: c\n- `chore`: d",
    "Allowed types and scopes: cli, core",
    "Branch types: feature, bugfix, hotfix",
    "Scopes:\n- `fix`\n- `cli`",
    "Branch prefixes:\n- `bugfix`\n- `hotfix`",
  ]) {
    const convencao = parseConvention(CC + texto, "CONTRIBUTING.md");
    assert.equal(convencao.kind, "project", texto);
    passa("feat(cli): add", convencao);
    passa("docs: add", convencao);
  }
});

test("commit-check: convenção só citada, opcional ou de formato próprio não é exigida", () => {
  for (const texto of [
    "## Commits\nWe use gitmoji instead of Conventional Commits.",
    "## Commits\nConventional Commits are appreciated but optional.",
    "## Commits\nWe used to follow Conventional Commits but\nno longer do.",
    "## Commits\nConventional Commits is not required.",
    "- Padrão de commit: `[PROJ] texto`",
    "- Commit style: `[PROJ] text`",
    "Commit messages\n---------------\nBe brief.",
  ]) {
    assert.equal(parseConvention(texto, "AGENTS.md")?.kind, "unknown", texto);
  }
  for (const texto of [
    "You may add `Refs: #123`.",
    "Add a `Refs:` footer when there is a related issue.",
    "Rodapé `Refs: 123` quando houver tarefa.",
    "```\nfeat: x\n\nRefs: #1\n```",
  ]) {
    const convencao = parseConvention(`## Commits\nConventional Commits.\n\n${texto}`, "AGENTS.md");
    assert.deepEqual([convencao.kind, convencao.refs], ["project", false], texto);
  }
});

// --- As duas juntas -------------------------------------------------------------------------

test("commit-check: commits reais do eng.work passam com a convenção do projeto", () => {
  const { types, refs } = parseConvention(ler("CONTRIBUTING.md"), "CONTRIBUTING.md");
  for (const assunto of [
    "298 feat(docs): acrescentar decisões à página do produto ao publicar",
    "299 test(agents): corrigir achados da verificação",
    "chore(release): bump versão para 9.2.0",
  ]) {
    passa(`${assunto}\n\n- corpo\n\nCritérios: CA-01\nRefs: 298`, { types, refs, key: "297" });
  }
  assert.deepEqual(mensagens(checkMessage("update", { types, refs })), [
    'o assunto não começa com um tipo: "update"',
  ]);
});

// --- Comando --------------------------------------------------------------------------------

const BIN = join(ROOT, "bin/jarvis.js");

/** Ambiente sem o que desviaria o git ou o ENV.md para fora da pasta de teste. */
function ambiente(extra = {}) {
  const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_SYSTEM: "/dev/null" };
  for (const nome of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "IDE", "JARVIS_ENV_FILE"]) {
    delete env[nome];
  }
  return { ...env, ...extra };
}

/** Workspace temporário com um repositório na branch da tarefa, apagado ao fim do teste. */
function repositorio(t, { branch = "feature/297-commit-check", envs = {}, arquivos = {} } = {}) {
  const raiz = mkdtempSync(join(tmpdir(), "commit-check-"));
  t.after(() => rmSync(raiz, { recursive: true, force: true }));
  const repo = join(raiz, "repo");
  mkdirSync(repo);
  for (const [pasta, texto] of Object.entries(envs)) {
    mkdirSync(join(raiz, pasta));
    writeFileSync(join(raiz, pasta, "ENV.md"), texto);
  }
  for (const [nome, texto] of Object.entries(arquivos)) writeFileSync(join(repo, nome), texto);
  const git = (...args) =>
    execFileSync("git", args, { cwd: repo, encoding: "utf8", env: ambiente(), stdio: "pipe" });
  git("init", "-q", "-b", branch);
  git("config", "user.name", "Teste");
  git("config", "user.email", "teste@exemplo.com");
  return { raiz, repo, git };
}

const jarvis = (cwd, ...args) =>
  spawnSync(process.execPath, [BIN, "eng-global-commit-check", ...args], {
    cwd,
    encoding: "utf8",
    env: ambiente(),
  });

test("jarvis eng-global-commit-check: mensagem no padrão sai com 0 e sem saída de erro", (t) => {
  const { repo } = repositorio(t);
  const ok = jarvis(repo, "--message", "297 feat(cli): criar\n\nRefs: 297");
  assert.deepEqual([ok.status, ok.stderr], [0, ""]);
  assert.match(ok.stdout, /no padrão/);
  // Sem convenção no projeto vale a do Jarvis, que pede o Refs: da chave da branch.
  assert.equal(jarvis(repo, "--message", "feat: criar").status, 1);
});

test("jarvis eng-global-commit-check: a convenção do projeto dispensa o Refs, e o --key o exige", (t) => {
  const { repo, raiz } = repositorio(t, {
    arquivos: { "CONTRIBUTING.md": "# Commits\nConventional Commits\n- `feat`: novo\n" },
  });
  assert.equal(jarvis(repo, "--message", "feat: criar").status, 0);
  assert.equal(jarvis(repo, "--message", "docs: criar").status, 1);
  assert.equal(jarvis(repo, "--message", "feat: criar", "--key", "297").status, 1);
  // Fora do repositório, a regra do workspace não é lida.
  writeFileSync(join(raiz, "CONTRIBUTING.md"), "# Commits\nConventional Commits\n- `fix`: x\n");
  assert.equal(jarvis(raiz, "--message", "feat: criar").status, 0);
});

test("jarvis eng-global-commit-check: lê a mensagem do arquivo", (t) => {
  const { repo, git } = repositorio(t);
  const arquivo = join(repo, "MSG");
  writeFileSync(arquivo, "feat: criar\n\nRefs: 297\n# comentário\n");
  assert.equal(jarvis(repo, "MSG").status, 0);
  assert.equal(jarvis(repo, arquivo).status, 0);
  git("config", "core.commentChar", ";");
  writeFileSync(arquivo, "; comentário\nfeat: criar\n\nRefs: 297\n");
  assert.equal(jarvis(repo, "MSG").status, 0);
});

test("commit-check: commentChar auto não apaga o assunto que começa por #", (t) => {
  const TESOURA = "------------------------ >8 ------------------------";
  const mensagem = "#42 feat: segunda\n\nRefs: #42\n";
  // Com a tesoura, o caractere é o dela; sem ela, nada é tirado.
  assert.equal(
    cleanMessageFile(`${mensagem}; Please enter\n; ${TESOURA}\ndiff --git a/x b/x`, "auto"),
    `${mensagem}`
  );
  assert.equal(cleanMessageFile(`${mensagem}; Please enter`, "auto"), `${mensagem}; Please enter`);
  assert.equal(
    cleanMessageFile(`${mensagem}x ${TESOURA}\ndiff`, "auto"),
    `${mensagem}x ${TESOURA}\ndiff`
  );

  // O amend de verdade, com o hook instalado: o git escolhe outro caractere e mantém o assunto.
  const { raiz, repo, git } = repositorio(t, { branch: "feature/42-assinatura" });
  assert.equal(jarvis(repo, "--install-hook").status, 0);
  const PATH = caminho(raiz, ATUAL);
  git("config", "core.commentChar", "auto");
  assert.equal(commitar(repo, PATH, "#42 feat: segunda\n\nRefs: #42").status, 0);
  for (const extra of [[], ["-v"]]) {
    const amend = spawnSync("git", ["commit", "-q", "--allow-empty", "--amend", ...extra], {
      cwd: repo,
      encoding: "utf8",
      // Um editor que não muda nada: com ele, o git grava os comentários no arquivo da mensagem.
      env: ambiente({ PATH, GIT_EDITOR: `"${process.execPath}" -e ""` }),
    });
    assert.equal(amend.status, 0, amend.stderr);
  }
  assert.equal(git("log", "-1", "--format=%s").trim(), "#42 feat: segunda");
});

test("commit-check: commentString e valor de mais de um caractere valem como prefixo", (t) => {
  assert.equal(cleanMessageFile("fix: a\n// nota\n# título", "//"), "fix: a\n\n# título");
  const { repo, git } = repositorio(t);
  const arquivo = join(repo, "MSG");
  writeFileSync(arquivo, "// comentário\nfeat: criar\n\nRefs: 297\n");
  git("config", "core.commentChar", "//");
  assert.equal(jarvis(repo, "MSG").status, 0);
  // Com as duas chaves, vale o core.commentString.
  git("config", "core.commentChar", ";");
  git("config", "core.commentString", "//");
  assert.equal(jarvis(repo, "MSG").status, 0);
  writeFileSync(arquivo, "; comentário\nfeat: criar\n\nRefs: 297\n");
  assert.equal(jarvis(repo, "MSG").status, 1);
});

test("jarvis eng-global-commit-check: convenção não entendida sai com 0 e avisa", (t) => {
  const { repo } = repositorio(t, { arquivos: { "AGENTS.md": "## Commits\nSeja breve.\n" } });
  const { status, stderr } = jarvis(repo, "--message", "qualquer texto");
  assert.equal(status, 0);
  assert.match(stderr, /não foi conferido.*AGENTS\.md/);
  assert.equal(jarvis(repo, "--message", "qualquer texto", "--key", "297").status, 1);
});

test("jarvis eng-global-commit-check: o ARTIFACT_STYLE vem do ENV.md", (t) => {
  const texto = "feat: criar\n\nRefs: 297\nCo-Authored-By: Claude <noreply@anthropic.com>";
  const humano = { ".claude": "ARTIFACT_STYLE=human-generated\n" };
  const { repo } = repositorio(t, { envs: humano });
  const { status, stderr } = jarvis(repo, "--message", texto);
  assert.equal(status, 1);
  assert.match(stderr, /linha 4: .*Co-Authored-By: Claude/);

  const ia = repositorio(t, { envs: { ".claude": "ARTIFACT_STYLE=ai-generated\n" } });
  assert.equal(jarvis(ia.repo, "--message", texto).status, 0);
  assert.equal(jarvis(repositorio(t).repo, "--message", texto).status, 0);

  // Com dois ENV.md, ignorar a marca em silêncio seria pior que não conferir.
  const duas = repositorio(t, { envs: { ...humano, ".cursor": "ARTIFACT_STYLE=ai-generated\n" } });
  const ambiguo = jarvis(duas.repo, "--message", texto);
  assert.equal(ambiguo.status, 2);
  assert.match(ambiguo.stderr, /--ide/);
  assert.equal(jarvis(duas.repo, "--message", texto, "--ide", "claude").status, 1);
  assert.equal(jarvis(duas.repo, "--message", texto, "--ide", "cursor").status, 0);
});

test("jarvis eng-global-commit-check: chamada errada sai com 2 e diz que nada foi conferido", (t) => {
  const { repo } = repositorio(t, { arquivos: { MSG: "feat: criar\n" } });
  for (const args of [
    [],
    ["nao-existe"],
    ["."],
    ["MSG", "--message", "feat: criar"],
    ["MSG", "outro"],
    ["MSG", "--mensagem"],
    ["MSG", "--key", "../x"],
    ["MSG", "--ide", "claude"],
  ]) {
    const { status, stderr } = jarvis(repo, ...args);
    assert.equal(status, 2, args.join(" "));
    assert.match(stderr, /Nada foi conferido/, args.join(" "));
  }
  assert.equal(jarvis(repo, "--message").status, 2);
});

test("jarvis eng-global-commit-check: mostra todos os problemas de uma vez e sai com 1", (t) => {
  const { repo } = repositorio(t);
  const { status, stdout, stderr } = jarvis(repo, "--message", "feature: criar");
  assert.deepEqual([status, stdout], [1, ""]);
  assert.match(stderr, /2 problemas/);
  assert.match(stderr, /linha 1: tipo desconhecido: "feature" → tipos aceitos: feat, fix/);
  assert.match(stderr, /linha 1: falta a linha Refs: → acrescente "Refs: 297"/);
});

// --- Hook -----------------------------------------------------------------------------------

/** PATH só com o que o hook usa, e o `jarvis` que o teste escolher (nenhum, por padrão). */
function caminho(raiz, script) {
  const pasta = mkdtempSync(join(raiz, "bin-"));
  for (const nome of ["git", "grep"]) {
    const real = execFileSync("sh", ["-c", `command -v ${nome}`], { encoding: "utf8" }).trim();
    symlinkSync(real, join(pasta, nome));
  }
  if (script) {
    writeFileSync(join(pasta, "jarvis"), `#!/bin/sh\n${script}\n`);
    chmodSync(join(pasta, "jarvis"), 0o755);
  }
  return pasta;
}

const ATUAL = `exec "${process.execPath}" "${BIN}" "$@"`;
const NO_PADRAO = "feat: criar\n\nRefs: 297";

const commitar = (cwd, PATH, mensagem, ...args) =>
  spawnSync("git", ["commit", "-q", "--allow-empty", "-m", mensagem, ...args], {
    cwd,
    encoding: "utf8",
    env: ambiente({ PATH }),
  });

test("commit-check --install-hook: grava o hook executável e o git recusa a mensagem errada", (t) => {
  const { raiz, repo, git } = repositorio(t);
  const { status, stdout } = jarvis(repo, "--install-hook");
  const hook = join(repo, ".git/hooks/commit-msg");
  assert.equal(status, 0);
  assert.ok(stdout.includes(hook), stdout);
  assert.ok(statSync(hook).mode & 0o100);

  const PATH = caminho(raiz, ATUAL);
  const recusado = commitar(repo, PATH, "ajustes");
  assert.equal(recusado.status, 1);
  assert.match(recusado.stderr, /não começa com um tipo/);
  assert.equal(commitar(repo, PATH, NO_PADRAO).status, 0);
  assert.equal(commitar(repo, PATH, "ajustes", "--no-verify").status, 0);
  assert.equal(git("rev-list", "--count", "HEAD").trim(), "2");
});

test("commit-check --install-hook: o hook guarda a IDE da instalação", (t) => {
  const envs = {
    ".claude": "ARTIFACT_STYLE=human-generated\n",
    ".cursor": "ARTIFACT_STYLE=ai-generated\n",
  };
  const { raiz, repo } = repositorio(t, { envs });
  const semIde = jarvis(repo, "--install-hook");
  assert.equal(semIde.status, 2);
  assert.match(semIde.stderr, /--ide[^]*Nada foi gravado/);
  assert.equal(jarvis(repo, "--install-hook", "--ide", "x; rm").status, 2);
  assert.equal(jarvis(repo, "--install-hook", "--ide", "claude").status, 0);
  const marca = `${NO_PADRAO}\n\nGenerated with Claude Code`;
  assert.equal(commitar(repo, caminho(raiz, ATUAL), marca).status, 1);
});

test("commit-check --install-hook: hook existente fica idêntico e a linha é mostrada", (t) => {
  const { raiz, repo } = repositorio(t);
  const hook = join(repo, ".git/hooks/commit-msg");
  const meu = "#!/bin/sh -e\necho meu hook\n";
  mkdirSync(dirname(hook), { recursive: true });
  writeFileSync(hook, meu, { mode: 0o755 });
  const { status, stderr } = jarvis(repo, "--install-hook");
  assert.equal(status, 1);
  assert.match(stderr, /já existe um hook/);
  assert.equal(readFileSync(hook, "utf8"), meu);

  // A linha sugerida funciona dentro do hook da pessoa, mesmo com `sh -e`.
  const linha = stderr.split("\n").find((l) => l.trim().startsWith("if "));
  writeFileSync(hook, `${meu}${linha.trim()}\necho fim\n`);
  const PATH = caminho(raiz, ATUAL);
  assert.equal(commitar(repo, PATH, "ajustes").status, 1);
  assert.match(commitar(repo, PATH, NO_PADRAO).stderr, /fim/);
  for (const script of [
    "exit 1",
    "case $1 in --help) echo eng-global-commit-check;; *) exit 2;; esac",
  ]) {
    assert.match(commitar(repo, caminho(raiz, script), "ajustes").stderr, /fim/, script);
  }

  rmSync(hook);
  symlinkSync("nao-existe", hook);
  assert.equal(jarvis(repo, "--install-hook").status, 1, "link quebrado também é hook existente");
});

test("commit-check --install-hook: com core.hooksPath não grava", (t) => {
  const { raiz, repo, git } = repositorio(t);
  git("config", "core.hooksPath", ".husky");
  const { status, stderr } = jarvis(repo, "--install-hook");
  assert.equal(status, 1);
  assert.match(stderr, /core\.hooksPath=\.husky/);
  assert.match(stderr, /if jarvis --help/);
  assert.throws(() => statSync(join(repo, ".husky")));
  assert.throws(() => statSync(join(repo, ".git/hooks/commit-msg")));
  assert.match(jarvis(raiz, "--install-hook").stderr, /não é um repositório/);
  assert.equal(jarvis(repo, "--install-hook", "--message", "feat: x").status, 2);
  assert.equal(jarvis(repo, "MSG", "--install-hook").status, 2);
});

test("hook commit-msg: sem jarvis ou com jarvis antigo avisa e deixa passar", (t) => {
  const { raiz, repo } = repositorio(t);
  jarvis(repo, "--install-hook");
  // O jarvis 9.2.0 responde a comando desconhecido com a ajuda e saída 1.
  for (const script of [undefined, "echo ajuda; [ $1 = --help ]"]) {
    const { status, stderr } = commitar(repo, caminho(raiz, script), "ajustes");
    assert.equal(status, 0, script);
    assert.match(stderr, /não foi conferida/, script);
  }
});

test("hook commit-msg: saída 2 avisa e deixa passar", (t) => {
  const { raiz, repo } = repositorio(t);
  jarvis(repo, "--install-hook");
  const script = "case $1 in --help) echo eng-global-commit-check;; *) exit 2;; esac";
  const { status, stderr } = commitar(repo, caminho(raiz, script), "ajustes");
  assert.equal(status, 0);
  assert.match(stderr, /segue sem a mensagem conferida/);
});

test("hook commit-msg: merge, fixup e worktree com git real", (t) => {
  const { raiz, repo, git } = repositorio(t);
  const PATH = caminho(raiz, ATUAL);
  jarvis(repo, "--install-hook");
  assert.equal(commitar(repo, PATH, NO_PADRAO).status, 0);
  assert.equal(commitar(repo, PATH, "fixup! feat: criar").status, 0);

  // O hook instalado a partir do worktree vai para o repositório principal e lê a branch do worktree.
  rmSync(join(repo, ".git/hooks/commit-msg"));
  const outro = join(raiz, "outro");
  git("worktree", "add", "-q", "-b", "feature/300-outra", outro);
  const { status, stdout } = jarvis(outro, "--install-hook");
  assert.equal(status, 0);
  assert.match(stdout, /todos os worktrees/);
  assert.match(commitar(outro, PATH, NO_PADRAO).stderr, /"Refs: 300"/);
  assert.equal(commitar(outro, PATH, "feat: criar\n\nRefs: 300").status, 0);

  const merge = spawnSync("git", ["merge", "-q", "--no-ff", "--no-edit", "feature/300-outra"], {
    cwd: repo,
    encoding: "utf8",
    env: ambiente({ PATH }),
  });
  assert.equal(merge.status, 0, merge.stderr);
});

test("hook commit-msg: assunto com #chave pelo -m é conferido como o git o grava", (t) => {
  const { raiz, repo, git } = repositorio(t);
  jarvis(repo, "--install-hook");
  const PATH = caminho(raiz, ATUAL);
  const { status, stderr } = commitar(repo, PATH, "#297 feat(cli): criar\n\nRefs: 297");
  assert.equal(status, 0, stderr);
  assert.match(git("log", "-1", "--format=%s"), /^#297 feat/);
  assert.equal(commitar(repo, PATH, "#297 criar\n\nRefs: 297").status, 1);
});

test("jarvis eng-global-commit-check: numa branch sem chave o Refs não é exigido", (t) => {
  const { repo } = repositorio(t, { branch: "main" });
  assert.equal(jarvis(repo, "--message", "feat: criar").status, 0);
});

test("jarvis eng-global-commit-check: erro inesperado sai com 2, para o hook não recusar o commit", (t) => {
  const { repo } = repositorio(t);
  mkdirSync(join(repo, "CONTRIBUTING.md"));
  const { status, stderr } = jarvis(repo, "--message", "feat: criar");
  assert.equal(status, 2);
  assert.match(stderr, /erro inesperado[^]*Nada foi conferido/);
});

// --- Textos do framework --------------------------------------------------------------------

const WORK = ler("workflows/engineering/eng.work.md");
const PR = ler("workflows/engineering/eng.pr.md");
const SKILL_PR = ler("skills/eng-global-pr/SKILL.md");
const INIT = ler("skills/jarvis-init/SKILL.md");
const CHAMADA =
  'jarvis eng-global-commit-check --message "{mensagem inteira}" --key {TASK_MANAGER_KEY}';

/** Da linha do título até o próximo título numerado do mesmo nível ou acima (`# x` é comentário de bash). */
function secao(texto, titulo) {
  const inicio = texto.indexOf(titulo);
  assert.ok(inicio >= 0, `seção não encontrada: ${titulo}`);
  const nivel = titulo.match(/^#+/)[0].length;
  const resto = texto.slice(inicio + titulo.length);
  const fim = resto.search(new RegExp(`^#{2,${nivel}} (?:Fase )?\\d`, "m"));
  return fim < 0 ? resto : resto.slice(0, fim);
}

test("eng.work: confere a mensagem antes de cada commit e só commita com saída 0", () => {
  const commit = secao(WORK, "### 5.3 Commit da Fase ou da Tarefa");
  assert.ok(commit.includes(CHAMADA));
  assert.match(commit, /\*\*Antes de cada commit, confira a mensagem\*\*/);
  assert.match(commit, /\*\*Saída 1:\*\*.*só commite com a saída 0/);
  assert.match(commit, /\*\*Saída 2:\*\*.*nada foi conferido/);
});

test("eng-global-pr: confere os dois commits que descreve", () => {
  const passo3 = secao(SKILL_PR, "### 3. Stage e Commit");
  assert.ok(passo3.includes(CHAMADA));
  assert.match(passo3, /\*\*Saída 1:\*\*.*só commite com a saída 0/);
  const passo7 = secao(SKILL_PR, "### 7. Processar Code Review");
  assert.match(
    passo7,
    /Antes do commit, confira a mensagem com o `jarvis eng-global-commit-check`/
  );
});

test("eng.work e eng-global-pr: sem o commit-check avisam uma vez e seguem", () => {
  for (const texto of [WORK, SKILL_PR]) {
    assert.match(
      texto,
      /`eng-global-commit-check` não aparece em `jarvis --help`:\*\* avise uma vez.*commite como sempre/
    );
    assert.match(texto, /sem número de controle, chame sem o `--key`/);
  }
});

test('jarvis-init: a oferta do hook começa por "Não instalar (como hoje)"', () => {
  const passo = secao(INIT, "### 9.6 Hook que confere a mensagem de commit");
  const opcoes = passo.split("\n").filter((l) => /^\s+- (?:Um repositório|Vários):/.test(l));
  assert.equal(opcoes.length, 2);
  for (const linha of opcoes) assert.match(linha, /: \*\*Não instalar \(como hoje\)\*\* \|/);
  assert.match(passo, /Sem resposta, vale \*\*Não instalar \(como hoje\)\*\*/);
  // Criação e Upgrade chegam ao passo.
  const upgrade = ler("skills/jarvis-init/assets/upgrade.md");
  assert.match(
    upgrade.split("\n").find((l) => l.startsWith("12. ")),
    /passo 9\.6 do `SKILL\.md`/
  );
  assert.match(INIT, /B e C terminam pelo .*em A e C, da pergunta do passo 9\.6/);
});

test("jarvis-init: o hook é gravado pelo CLI em cada repositório escolhido", () => {
  const passo = secao(INIT, "### 9.6 Hook que confere a mensagem de commit");
  assert.match(
    passo,
    /em cada repositório escolhido.*`jarvis eng-global-commit-check --install-hook --ide \{ide\}`/
  );
  assert.match(passo, /não escreva o arquivo à mão/);
  assert.match(passo, /core\.hooksPath/);
});

test("commit-check: todo exemplo de commit do framework passa na conferência", () => {
  const campos = { TASK_MANAGER_KEY: "TASK-123", tipo: "feat", escopo: "cli" };
  let vistos = 0;
  for (const texto of [WORK, PR, SKILL_PR]) {
    for (const [comando] of texto.matchAll(/^ *git commit(?: -m "[^"]*")+/gm)) {
      // Cada -m vira um parágrafo, como no git.
      const mensagem = [...comando.matchAll(/-m "([^"]*)"/g)]
        .map(([, parte]) => parte)
        .join("\n\n")
        .replace(/\{([^}]*)\}/g, (_, campo) => campos[campo] ?? "texto");
      passa(mensagem, { key: "TASK-123", refs: true, noToolMarks: true });
      vistos++;
    }
  }
  assert.equal(vistos, 8);
});

test("commit-check: o guia traz as três saídas e como instalar e remover o hook", () => {
  const guia = ler("docs/comandos.md")
    .split("### Mensagem de commit: `jarvis eng-global-commit-check`")[1]
    .split("\n### ")[0];
  for (const saida of [0, 1, 2]) assert.match(guia, new RegExp(`^\\| ${saida} \\|`, "m"));
  assert.match(guia, /jarvis eng-global-commit-check --install-hook/);
  assert.match(guia, /\*\*Remover:\*\* apague o arquivo `\.git\/hooks\/commit-msg`/);
  assert.match(guia, /--no-verify/);
});
