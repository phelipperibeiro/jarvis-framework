// Guarda os critérios de aceite numerados (CA-NN) do architecture.md até o commit (#294): formato e valor
// concreto no eng.start, campo "Critérios:" no plan.md e linha "Critérios:" no commit do eng.work.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "Os critérios numerados são guardados de propósito (#294): ao mudar o texto, atualize template, regra, workflow, guia e este teste juntos.";

const REGRA = "rules-on-demand/engineering/eng.start-rules.md";
const ARCHITECTURE = "templates/engineering/architecture-template.md";
const START = "workflows/engineering/eng.start.md";
const GUIA_START = "docs/engenharia/eng.start.md";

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

const FORMATOS = [
  /QUANDO \{gatilho\}, ENTÃO o sistema DEVE \{resultado/,
  /SE \{problema\}, ENTÃO o sistema DEVE \{resultado/,
  /ENQUANTO \{estado\}, o sistema DEVE \{resultado/,
  /O sistema DEVE \{regra que vale sempre\}/,
];

test("architecture-template: a 1.4 traz os quatro formatos, numerados em sequência", () => {
  const texto = secao(ARCHITECTURE, "1.4 Critérios de aceite");
  exige(ARCHITECTURE, texto, [...FORMATOS, /RQT-n/, /eng\.start-rules\.md/]);
  const numeros = [...texto.matchAll(/^- \[ \] \*\*CA-(\d{2})\*\* — /gm)].map((m) => m[1]);
  assert.deepEqual(numeros, ["01", "02", "03", "04"], `${ARCHITECTURE}: numeração da 1.4. ${DE_PROPOSITO}`);
  assert.doesNotMatch(read(ARCHITECTURE), /Critérios de Sucesso/);
});

test("eng.start-rules: formatos, valor concreto, palavras vagas e casos especiais", () => {
  exige(REGRA, secao(REGRA, "Critérios de aceite"), [
    ...FORMATOS,
    /Um critério por linha, com número `CA-01`, `CA-02`/,
    /Palavra vaga é proibida/,
    /Valor concreto obrigatório.*código, mensagem, limite, campo/,
    /"rapidamente", "corretamente", "adequadamente"/,
    /O sistema DEVE continuar respondendo/,
    /questão em aberto na seção 8\. Nunca invente o número/,
    /link do `RQT-n`/,
  ]);
  exige(REGRA, secao(REGRA, "Checklist de Conclusão"), [/Critérios de aceite numerados \(`CA-NN`\)/]);
});

test("eng.start-rules: critério mudado depois da aprovação ganha número novo e o antigo fica riscado", () => {
  exige(REGRA, secao(REGRA, "Critérios de aceite"), [
    /Depois da aprovação, em qualquer comando \(`eng\.start`, `eng\.plan` ou `eng\.work`\) e só com o ok do usuário/,
    /próximo número livre; número nunca é reaproveitado/,
    /~~\*\*CA-02\*\* — \{texto antigo\}~~ → substituído por CA-09 em \{data\}: \{motivo\}/,
    /as tarefas que citavam o antigo passam a citar o novo/,
  ]);
});

test("eng.start: a 4.2 cita o RQT-n e o passe crítico (4.4) confere os critérios", () => {
  exige(`${START} (4.2)`, secao(START, "4.2 Preenchimento"), [/Critérios de aceite \(seção 1\.4\)/, /`CA-NN`/, /link do `RQT-n`/]);
  exige(`${START} (4.4)`, secao(START, "4.4 Passe Crítico"), [
    /Confira cada critério da seção 1\.4/,
    /palavra vaga, não tem valor concreto ou está fora dos quatro formatos é reescrito agora/,
    /não invente: abra uma questão na seção 8/,
  ]);
});

test("guia do eng.start: um exemplo vago e o bom correspondente para cada formato", () => {
  const texto = secao(GUIA_START, "Critérios de aceite");
  exige(GUIA_START, texto, [/❌ Vago \| ✅ Dá para conferir/]);
  const bons = [...texto.matchAll(/^\| [^|]+ \| \*\*CA-\d{2}\*\* — ([^|]+) \|$/gm)].map((m) => m[1]);
  for (const formato of [/^QUANDO .+, ENTÃO .+ DEVE /, /^SE .+, ENTÃO .+ DEVE /, /^ENQUANTO .+ DEVE /, /^O sistema DEVE /]) {
    assert.ok(bons.some((b) => formato.test(b)), `${GUIA_START}: nenhum exemplo bom com ${formato}. ${DE_PROPOSITO}`);
  }
  for (const b of bons) assert.doesNotMatch(b, /rapidamente|corretamente|adequadamente/, `${GUIA_START}: exemplo bom com palavra vaga`);
});

const PLANO = "templates/engineering/plan-template.md";
const PLAN = "workflows/engineering/eng.plan.md";
const REGRA_PLAN = "rules-on-demand/engineering/eng.plan-rules.md";
const AVISO = 'ℹ️ architecture.md sem critérios numerados (CA-NN): sigo como antes, sem a linha "Critérios".';

test("plan-template: toda tarefa, inclusive a X.T, tem o campo Critérios logo abaixo do título", () => {
  const tarefas = read(PLANO).split(/^(?=### )/m).filter((t) => /^### \d+\.(\d+|T) /.test(t));
  assert.ok(tarefas.length > 0, `${PLANO} sem tarefas`);
  for (const t of tarefas) {
    const [titulo, , campo] = t.split("\n");
    const esperado = /^### \d+\.T /.test(titulo)
      ? /^\*\*Critérios:\*\* \{os CA-NN que os testes desta tarefa cobrem\} \| nenhum \(confere a fase\)$/
      : /^\*\*Critérios:\*\* \{CA-01, CA-03\} \| nenhum \(preparação: \{o que prepara\}\)$/;
    assert.match(campo, esperado, `${PLANO}, "${titulo}". ${DE_PROPOSITO}`);
  }
});

test("eng.plan: lê os critérios, exige o campo, confere no passe crítico e avisa do documento antigo", () => {
  exige(`${PLAN} (Fase 1)`, secao(PLAN, "Fase 1: Leitura do Architecture"), [/Critérios de aceite \(seção 1\.4, `CA-NN`\)/]);
  assert.ok(secao(PLAN, "Fase 1: Leitura do Architecture").includes(AVISO), `${PLAN} sem o aviso. ${DE_PROPOSITO}`);
  exige(`${PLAN} (Fase 1)`, secao(PLAN, "Fase 1: Leitura do Architecture"), [/mostre o aviso abaixo e siga sem o campo `Critérios:`/]);
  exige(PLANO, read(PLANO), [/`architecture\.md` sem `CA-NN`: tire o campo de todas as tarefas/]);
  exige(`${PLAN} (Fase 3)`, secao(PLAN, "Fase 3: Criação do Plano"), [/\*\*Critérios\*\*: os `CA-NN`.*`nenhum \(preparação: .*na `X\.T`, os que os testes dela cobrem, ou `nenhum \(confere a fase\)`/]);
  exige(`${PLAN} (Fase 4)`, secao(PLAN, "Fase 4: Validação"), [
    /Passe crítico.*toda tarefa cita ao menos um `CA-NN` que existe no `architecture\.md` ou diz que é preparação ou que confere a fase \(não vale para `architecture\.md` sem `CA-NN`\)/,
    /"Mudança de critério" de `eng\.start-rules\.md`/,
  ]);
});

test("eng.plan-rules: o campo está no detalhe da tarefa e no checklist", () => {
  exige(REGRA_PLAN, secao(REGRA_PLAN, "Fase 4: Detalhamento de Tarefas"), [/\*\*Critérios\*\*: ao menos um `CA-NN`/]);
  exige(REGRA_PLAN, secao(REGRA_PLAN, "Checklist de Conclusão"), [/Toda tarefa cita ao menos um `CA-NN`.*\(não vale para `architecture\.md` sem `CA-NN`\)/]);
});

const WORK = "workflows/engineering/eng.work.md";
const REGRA_WORK = "rules-on-demand/engineering/eng.work-rules.md";

test("eng.work: o commit lista os critérios fechados, logo antes do Refs", () => {
  const texto = secao(WORK, "5.3 Commit da Fase ou da Tarefa");
  exige(`${WORK} (5.3)`, texto, [
    /\nCritérios: \{CA-NN fechados neste commit[^\n]*\}\nRefs: \{TASK_MANAGER_KEY\}"/,
    /\nCritérios: CA-01, CA-03\nRefs: TASK-123"/,
    /fecha quando termina a última tarefa numerada do `plan\.md` que o cita; a `\{fase\}\.T` só conta quando nenhuma tarefa numerada o cita/,
    /Commit que reúne várias tarefas lista os critérios fechados por todas elas/,
    /`architecture\.md` sem `CA-NN`, ou nenhum critério fechado: sem a linha/,
    /não gera commit: o critério vai no próximo commit/,
    /"Mudança de critério" de `\$IDE\/rules-on-demand\/engineering\/eng\.start-rules\.md`/,
  ]);
  exige(REGRA_WORK, read(REGRA_WORK), [/architecture\.md +→ LEITURA \(referência\); ESCRITA só para .*critério que mudou \(seção 1\.4\)/, /quando fecha critério de aceite, `Critérios:`/]);
  exige("docs/engenharia/eng.work.md", read("docs/engenharia/eng.work.md"), [
    /`Critérios: CA-01, CA-03`/,
    /última tarefa numerada que o cita/,
    /git log --all-match --grep="TASK-123" --grep="CA-01"/,
  ]);
});

test("eng.work: avisa do documento antigo com o mesmo texto do eng.plan", () => {
  const texto = secao(WORK, "1.1 Carregar Arquivos");
  assert.ok(texto.includes(AVISO), `${WORK} sem o aviso do ${PLAN}. ${DE_PROPOSITO}`);
  exige(`${WORK} (1.1)`, texto, [/mostre o aviso abaixo, uma vez, e siga sem a linha `Critérios:`/]);
});

test("os outros comandos que gravam architecture.md também pedem critérios numerados e apontam a regra", () => {
  const APONTA = /[Cc]ritérios de aceite.*`CA-NN`.*eng\.start-rules\.md/;
  exige("eng.debug", read("workflows/engineering/eng.debug.md"), [APONTA]);
  exige("caso-investigar", read("skills/eng-global-investigation/references/caso-investigar.md"), [APONTA]);
  const ROBO = "workflows/engineering/eng.rpa.robot.md";
  for (const fase of ["Fase N1.5", "Fase U2.5"]) exige(`${ROBO} (${fase})`, secao(ROBO, fase), [APONTA]);
});
