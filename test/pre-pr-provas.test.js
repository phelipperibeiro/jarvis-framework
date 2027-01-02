// O /eng.pre-pr lê as provas e a verificação em vez de refazer o trabalho (#307), e lê as regras de rodada só quando
// a sessão já tem relatório. Guarda o texto (a prosa não tem teste de comportamento); só a busca no diff é executada.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildReport } from "../bin/lib/proofs/report.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const PRE_PR = "workflows/engineering/eng.pre-pr.md";
const REGRA = "rules-on-demand/engineering/eng.pre-pr-rules.md";
const RODADAS = "rules-on-demand/engineering/eng.pre-pr-rodadas-rules.md";
const TRANSICOES = "rules-on-demand/engineering/eng.transitions-rules.md";

const REVISOR = "agents/engineering/eng.dev-code-reviewer.md";
const PLANEJADOR = "agents/engineering/qa/eng.qa.test-planner.md";
const GUIA = "docs/engenharia/eng.pre-pr.md";
const VERIFICATION = "templates/engineering/verification-template.md";

const DE_PROPOSITO =
  "Guardado de propósito (#307): ao mudar o texto, atualize workflow, regras, agentes, guia e este teste juntos.";

// Trecho de um título até o próximo do mesmo nível ou acima. Dentro de um bloco de código, "# …" não é título.
function secao(arquivo, titulo) {
  const linhas = read(arquivo).split("\n");
  let codigo = false;
  const niveis = linhas.map((l) => {
    if (/^\s*```/.test(l)) codigo = !codigo;
    return codigo ? 0 : (l.match(/^(#+) /)?.[1].length ?? 0);
  });
  const inicio = linhas.findIndex((l, i) => niveis[i] && l.replace(/^#+ /, "") === titulo);
  assert.notEqual(inicio, -1, `${arquivo} sem a seção "${titulo}". ${DE_PROPOSITO}`);
  const fim = niveis.findIndex((n, i) => i > inicio && n && n <= niveis[inicio]);
  return linhas.slice(inicio, fim === -1 ? undefined : fim).join("\n");
}

function exige(onde, texto, frases) {
  for (const frase of frases) assert.match(texto, frase, `${onde} sem ${frase}. ${DE_PROPOSITO}`);
}

test("separação: sem relatório na sessão, o eng.pre-pr não manda ler as rodadas", () => {
  const rodadas = secao(PRE_PR, "Rodadas");
  exige(PRE_PR, rodadas, [
    /Antes dos gates, veja se há algum `gate-checklist\*\.md`/,
    /\*\*Não há:\*\* é a primeira rodada\..*`Rodada: 1`/,
    /\*\*Há:\*\* leia `\$IDE\/rules-on-demand\/engineering\/eng\.pre-pr-rodadas-rules\.md`/,
  ]);
  const naoHa = rodadas.split("\n").find((l) => l.startsWith("- **Não há:**"));
  assert.doesNotMatch(naoHa, /eng\.pre-pr-rodadas-rules/, `${PRE_PR}: a rodada 1 lê o arquivo das rodadas. ${DE_PROPOSITO}`);
  const texto = read(PRE_PR);
  assert.equal(texto.split("eng.pre-pr-rodadas-rules.md").length - 1, 1, `${PRE_PR}: um lugar só manda ler. ${DE_PROPOSITO}`);
  assert.ok(texto.indexOf("\n## Rodadas\n") < texto.indexOf("\n## Gates (revisão)\n"), `${PRE_PR}: vem antes dos gates. ${DE_PROPOSITO}`);
});

// Uma frase que só existe em cada bloco movido: ela mora no arquivo novo, e em nenhum dos outros.
function soEm(dono, outros, frases) {
  for (const frase of frases) {
    assert.ok(read(dono).includes(frase), `${dono} sem "${frase}". ${DE_PROPOSITO}`);
    for (const outro of outros) assert.ok(!read(outro).includes(frase), `${outro} repete "${frase}". ${DE_PROPOSITO}`);
  }
}

test("separação: as regras de rodada têm uma fonte só", () => {
  soEm(RODADAS, [PRE_PR, REGRA], [
    "seja `M` o número do arquivo renomeado",
    "**Diff incremental:**",
    "**Agente único em diff pequeno:**",
    "**Pendentes não reavaliadas continuam pendentes:**",
    "**Corrigido em:**",
  ]);
  for (const titulo of ["Rodadas", "Rodada incremental", "Resolução da rodada anterior"]) secao(RODADAS, titulo);
});

test("separação: o fechamento tem uma fonte só, e o workflow e as transições apontam para ela", () => {
  soEm(REGRA, [PRE_PR, RODADAS], [
    "**Teto de rodadas**",
    "**Pergunta do teto.**",
    "**Variante A.**",
    "**Variante B.**",
    "**Não gravam:**",
  ]);
  exige(PRE_PR, secao(PRE_PR, "Fechamento"), [/Siga a seção "Fechamento" de `\$IDE\/rules-on-demand\/engineering\/eng\.pre-pr-rules\.md`/]);
  assert.ok(read(TRANSICOES).includes('ver o "Fechamento" da `eng.pre-pr-rules.md`'), `${TRANSICOES} aponta para outro lugar. ${DE_PROPOSITO}`);
  assert.equal(read(REGRA).match(/`alta` \d+ · `normal` \d+ · `baixa` \d+/g).length, 1, `${REGRA} repete o teto. ${DE_PROPOSITO}`);
});

// ---- Provas (item 5) ----------------------------------------------------------------------------------------

const provas = () => secao(PRE_PR, "Provas (item 5)");
const gate = (n) => secao(PRE_PR, "Gates (revisão)").split("\n").find((l) => l.startsWith(`${n}. `)) ?? "";

test("provas: proofs.md do plano inteiro no commit atual dispensa rodar, e nenhum agente roda a suíte", () => {
  exige(PRE_PR, provas(), [
    /está em dia\*\* quando o `Escopo:` é `plano inteiro` e, em cada repositório, o `Commit:` é o `HEAD` e a linha "Mudança sem commit" diz `nenhuma`\. Use o resultado gravado e não rode nada/,
    /\*\*A todo agente dos gates\*\*, passe o caminho do `proofs\.md` e a frase "não rode a suíte/,
  ]);
  exige(`${PRE_PR} (item 5)`, gate(5), [/o do `proofs\.md`, quando ele vale.*sem rodar de novo; senão, use a base \[eng-qa\]/]);
  assert.match(secao(PRE_PR, "Gates (revisão)"), /mais o que a "Conferência mecânica" manda passar/, DE_PROPOSITO);
  for (const agente of [REVISOR, PLANEJADOR])
    exige(agente, secao(agente, "Quando chamado pelo `/eng.pre-pr`"), [/[Nn]ão rode a suíte: o resultado está nele/]);
});

test("provas: outro commit, escopo parcial ou mudança sem commit refaz uma vez, antes dos gates", () => {
  exige(PRE_PR, provas(), [
    /\*\*Não está em dia, ou não existe:\*\* rode `jarvis eng-global-proofs \{TASK_MANAGER_KEY\}` uma vez nesta rodada/,
    /O que acabou de rodar vale, mesmo com mudança sem commit.*avise em uma linha quais arquivos/,
    /\*\*Fora das provas:\*\* se nenhuma prova usa o `Run` de um repositório tocado, rode-o uma vez; se ele só tem prova `manual:`, rode também o `Build`/,
  ]);
  const texto = read(PRE_PR);
  assert.ok(
    texto.indexOf("\n## Conferência mecânica\n") < texto.indexOf("\n## Gates (revisão)\n"),
    `${PRE_PR}: a conferência vem antes dos gates. ${DE_PROPOSITO}`
  );
});

const lacunasDasProvas = () => provas().split("\n").find((l) => l.startsWith("- **Lacunas**")) ?? "";

test("provas: critério sem prova é lacuna importante do item 5", () => {
  exige(PRE_PR, lacunasDasProvas(), [
    /na área Testes e com "\(item 5\)"/,
    /`CA-NN` não riscado do `architecture\.md` que não aparece em nenhuma prova é 🟡/,
    /prova `manual:` marcada `\(a conferir\)` no plano é 🟡/,
  ]);
});

test("provas: prova ou Build com falha é lacuna bloqueadora, e a revisão continua", () => {
  exige(PRE_PR, lacunasDasProvas(), [/prova ou comando de `Build` que falhou é 🔴, e a revisão continua/]);
});

test("provas: sem proofs.md nem Prova os itens 3 e 5 rodam como hoje", () => {
  exige(PRE_PR, provas(), [/Sem `Prova:` no plano, com ou sem `proofs\.md`, os itens 3 e 5 rodam por inteiro, sem aviso/]);
});

test("provas: sem o comando ou com saída 2 avisa e roda o item 5 como hoje", () => {
  exige(PRE_PR, provas(), [
    /`eng-global-proofs` não aparece em `jarvis --help`\) \*\*ou com saída 2:\*\* mostre o aviso abaixo e rode o item 5 por inteiro/,
    /Plano sem aprovação não é aprovado aqui/,
    /ℹ️ Provas não conferidas pelo jarvis eng-global-proofs/,
  ]);
});

// ---- Verificação (item 3) -----------------------------------------------------------------------------------

const verificacao = () => secao(PRE_PR, "Verificação (item 3)");

test("verificação: sem Prova no plano o item 3 não é dispensado", () => {
  exige(PRE_PR, verificacao(), [/atende a tudo isto/, /e o plano tem `Prova:` que não seja `manual:`/]);
});

test("verificação: em dia e cobrindo a entrega dispensa o test-planner e registra nas Evidências", () => {
  exige(PRE_PR, verificacao(), [
    /O `eng\.qa\.test-planner` não é chamado quando o `verification\.md`/,
    /o "Commit verificado" é o `HEAD`, ou um ancestral dele \(`git merge-base --is-ancestor \{verificado\} HEAD`\) e todo commit de `git rev-list \{verificado\}\.\.HEAD` está citado em "Fechado em"/,
    /as Evidências dizem `dispensado \(verification\.md\)`/,
  ]);
  exige(`${PRE_PR} (item 3)`, gate(3), [/\*\*Se a "Conferência mecânica" não o dispensou\*\*, invoque/]);
  exige(`${PRE_PR} (Modelo)`, secao(PRE_PR, "Relatório: `gate-checklist.md` (obrigatório)"), [
    /\| dispensado \(verification\.md\), só no item 3\. Provas \(item 5\): lido do proofs\.md \| refeito nesta rodada/,
  ]);
});

test("verificação: achado aberto vira lacuna importante do item 3, sem nova busca", () => {
  exige(PRE_PR, verificacao(), [
    /sem nova busca, na área Testes e com "\(item 3\)": cada achado `aberto` é 🟡, com o motivo gravado \(inclusive "discordo"\)/,
  ]);
});

test("verificação: comportamento sem teste que não virou achado é lacuna menor do item 3", () => {
  exige(PRE_PR, verificacao(), [/cada linha de "Comportamento novo sem teste" que não virou achado é ⚪, salvo a que um teste criado depois já cobre/]);
});

test("verificação: ausente, desatualizada, hotfix, só manual ou feita pelo autor roda o item 3 como hoje", () => {
  exige(PRE_PR, verificacao(), [
    /Qualquer outro commit, mesmo só de documentação, o desatualiza/,
    /\*\*Não há mudança sem commit:\*\* `git status --porcelain` vazio em cada repositório/,
    /a seção "Comportamento novo sem teste" existe \(com linhas ou "Nenhum"\)/,
    /"Feita por" é `subagente sem a conversa`/,
    /o `tipo` do `context\.md` não é `hotfix`/,
    /Se faltar qualquer uma, ou se a pessoa pedir, o item 3 roda\./,
  ]);
});

test("verificação: item dispensado conta como rodado na rodada seguinte e no critério de parada", () => {
  exige(PRE_PR, verificacao(), [
    /\*\*conta como rodado\*\* no `Commit:` deste relatório/,
    /que o `verification\.md` não responde continua pendente/,
  ]);
  const inteira = secao(RODADAS, "Rodada incremental").split("\n").find((l) => l.startsWith("- **Branch inteira")) ?? "";
  exige(RODADAS, inteira, [/O item 3 dispensado pelo `verification\.md`.*conta como rodado.*na rodada seguinte, ele recebe só o recorte/]);
  exige(REGRA, secao(REGRA, "Fechamento"), [/itens 2 e 3, rodaram nesta rodada; o item 3 dispensado pelo `verification\.md` conta como rodado/]);
});

test("conferência: os rótulos lidos existem no relatório do proofs e no verification-template", () => {
  const relatorio = buildReport({
    key: "1",
    scope: "plano inteiro",
    date: new Date(),
    advisor: false,
    run: { code: 0, results: [], executions: [{ repo: { name: "r", folder: "r/" }, cwd: "/r", command: "x", build: true, ok: true, label: "passou", result: { tail: [] } }] },
    git: new Map([["/r", { commit: "abc", changes: [] }]]),
  });
  exige("proofs.md", relatorio, [/\*\*Escopo:\*\* plano inteiro/, /\*\*Commit:\*\* `abc`/, /\*\*Mudança sem commit:\*\* nenhuma/]);
  assert.match(read("bin/commands/proofs.js"), /"plano inteiro"/, `bin/commands/proofs.js mudou o escopo. ${DE_PROPOSITO}`);
  exige(VERIFICATION, read(VERIFICATION), [
    /\*\*Feita por:\*\* \{subagente sem a conversa \|/,
    /\*\*Commit verificado:\*\*/,
    /^## Comportamento novo sem teste$/m,
    /\| Fechado em \|\n.*\n.*\| aberto\} \|/,
  ]);
});

// ---- Busca no diff e item 2 ---------------------------------------------------------------------------------

const busca = () => secao(PRE_PR, "Busca no diff");

// Os marcadores vêm em pedaços, para a busca do eng.pre-pr não achar este arquivo.
const M = {
  skip: "it.sk" + "ip(",
  only: "it.on" + "ly(",
  ts: "// @ts-" + "ignore",
  eslint: "// eslint-" + "disable-next-line",
  tls: "rejectUn" + "authorized: false",
  tlsJson: '"rejectUn' + 'authorized": false',
};

function rodaBusca() {
  const comando = busca().match(/```bash\n([\s\S]*?)```/)?.[1];
  assert.ok(comando, `${PRE_PR} sem o comando da busca. ${DE_PROPOSITO}`);
  const dir = mkdtempSync(join(tmpdir(), "busca-"));
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: dir, encoding: "utf8" });
  const grava = (nome, linhas) => writeFileSync(join(dir, nome), linhas.join("\n") + "\n");
  try {
    git("init", "-q", "-b", "base");
    grava("a.ts", ["um", `${M.ts} antigo`, "tres"]);
    git("add", "a.ts");
    git("commit", "-q", "-m", "base");
    git("checkout", "-q", "-b", "tarefa");
    const commitado = ["um", `${M.ts} antigo`, "tres", `${M.skip}'x')`, `const o = { ${M.tls} };`, `${M.ts} novo`];
    grava("a.ts", commitado);
    grava("guia.md", [`Nunca use ${M.skip}`]);
    grava("ação.js", ["ok", `${M.eslint} no-undef`]);
    git("add", "a.ts", "guia.md", "ação.js");
    git("commit", "-q", "-m", "tarefa");
    grava("a.ts", [...commitado, `${M.only}'y')`]);
    grava("novo arquivo.json", ["{", `  ${M.tlsJson}`, "}"]);
    grava("notas.txt", [M.ts]);
    return execFileSync("bash", ["-c", comando.replaceAll("{BRANCH_BASE}", "base")], { cwd: dir, encoding: "utf8" }).trim().split("\n");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const semBash = { skip: process.platform === "win32" };

test("busca: acha os marcadores só nas linhas novas, com arquivo e linha", semBash, () => {
  assert.deepEqual(rodaBusca(), [
    `a.ts:4:${M.skip}'x')`,
    `a.ts:5:const o = { ${M.tls} };`,
    `a.ts:6:${M.ts} novo`,
    `a.ts:7:${M.only}'y')`,
    `ação.js:2:${M.eslint} no-undef`,
    `novo arquivo.json:2:  ${M.tlsJson}`,
  ]);
});

test("busca: marcador que já existia na base e arquivo de texto ficam de fora", semBash, () => {
  const saida = rodaBusca().join("\n");
  assert.doesNotMatch(saida, /antigo|guia\.md|notas\.txt/);
});

test("busca: cada marcador tem a sua consequência", () => {
  exige(PRE_PR, busca(), [
    /\| `\.skip\(` e `\.only\(` \| Passe a lista ao item 2.*sem motivo, 🔴 "\(item 2\)"/,
    /\| `rejectUn\w+: false` \| Lacuna 🔴 na área Segurança; em arquivo de teste, 🟡 \|/,
    /\| `@ts-\w+` e `eslint-\w+` \| Lacuna ⚪.*só sem justificativa na própria linha ou na de cima \|/,
    /termina com "\(busca no diff\)".*reavaliada em toda rodada/,
    /Se um revisor apontar o mesmo marcador, fica só esta/,
  ]);
});

test("revisor: não aponta o que lint e tipos já conferiram nem roda a suíte", () => {
  exige(REVISOR, secao(REVISOR, "Quando chamado pelo `/eng.pre-pr`"), [
    /Não rode a suíte: o resultado está nele/,
    /Não aponte o que o lint e a checagem de tipos dele já conferiram/,
    /Confira o motivo de cada `\.skip\(` e `\.only\(` da lista recebida/,
  ]);
  exige(`${PRE_PR} (item 2)`, gate(2), [/Passe também os `\.skip\(` e `\.only\(` da "Busca no diff" e o resultado do `Build`/]);
});

test("guia: explica quando as provas e a verificação são aproveitadas e refeitas", () => {
  exige(GUIA, read(GUIA), [
    /\| `proofs\.md`[^|]*\| É do plano inteiro, do commit atual e sem mudança sem commit \| As provas são refeitas uma vez/,
    /\| `verification\.md`[^|]*\|[^|]*não viu a conversa, cobre a entrega inteira, não há mudança sem commit[^|]*só fecharam achados \| O revisor de cobertura de testes roda/,
    /hotfix e de plano só com provas manuais/,
    /cada achado que ficou aberto vira lacuna 🟡/,
    /menos completa: o revisor de cobertura procura mais lacunas.*peça ao comando "rode também o item 3"/,
    /\*\*Sem provas no plano\*\* \(sessão antiga\), os revisores rodam por inteiro/,
    /O que já existia na branch base não aparece/,
  ]);
});
