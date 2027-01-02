// O `jarvis eng-global-validate` no fluxo (#303): quando o eng.start e o eng.plan o rodam, o limite de rodadas,
// o aviso sem o comando e o guia. Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { repoRoot } from "./validate-helpers.js";

const ler = (arquivo) => readFileSync(join(repoRoot, arquivo), "utf8");
const trecho = (arquivo, de, ate) => {
  const texto = ler(arquivo);
  const inicio = texto.indexOf(de);
  const fim = texto.indexOf(ate, inicio + de.length);
  assert.ok(inicio !== -1 && fim !== -1, `${arquivo}: sem "${de}" ou "${ate}"`);
  return texto.slice(inicio, fim);
};
const exige = (onde, texto, frases) => {
  for (const frase of frases) assert.match(texto, frase, `${onde} sem ${frase}`);
};

const START = "workflows/engineering/eng.start.md";
const PLAN = "workflows/engineering/eng.plan.md";
const REGRA = "rules-on-demand/engineering/eng.start-rules.md";
const GUIA = "docs/comandos.md";

const noStart = () => trecho(START, "### 4.4 Passe Crítico", "## Fase 5");
const noPlan = () => trecho(PLAN, "### Fase 4: Validação", "## Saída Esperada");
const regra = () => trecho(REGRA, "### Conferência de forma", "## Interação com Usuário");
const guia = () =>
  trecho(GUIA, "### Forma dos documentos: `jarvis eng-global-validate`", "**Overlay de empresa:**");

test("validate no fluxo: eng.start e eng.plan rodam depois do passe crítico e antes de apresentar", () => {
  const start = noStart();
  const chamada = start.indexOf("`jarvis eng-global-validate architecture {TASK_MANAGER_KEY}`");
  assert.ok(chamada > start.indexOf("**Cobertura do card:**"), START);
  assert.ok(chamada < start.indexOf("Só então siga para a Fase 5"), START);

  const plan = noPlan();
  const noPlano = plan.indexOf("`jarvis eng-global-validate plan {TASK_MANAGER_KEY}`");
  assert.ok(noPlano > plan.indexOf("**Passe crítico**"), PLAN);
  assert.ok(noPlano < plan.indexOf("**Apresentar** o plano"), PLAN);
  assert.match(plan, /refaça o passe crítico no que mudou e a conferência de forma/);

  for (const [onde, texto] of [
    [START, start],
    [PLAN, plan],
  ]) {
    exige(onde, texto, [
      /corrija o que ele apontar/,
      /"Conferência de forma" de `[^`]*eng\.start-rules\.md`/,
    ]);
  }
  exige(REGRA, regra(), [/depois do passe crítico.*antes de apresentá-lo/]);
  // Os dois comandos são só de planejamento: a regra que proíbe comandos precisa liberar este.
  assert.match(ler(REGRA), /Comandos de leitura \([^)]*`jarvis eng-global-validate`/);
  assert.match(
    ler("rules-on-demand/engineering/eng.plan-rules.md"),
    /`jarvis eng-global-validate plan` só lê e é permitido/
  );
});

test("validate no fluxo: sem o comando, avisa e segue com a conferência do agente", () => {
  for (const [onde, texto] of [
    [START, noStart()],
    [PLAN, noPlan()],
  ]) {
    exige(onde, texto, [
      /Se `eng-global-validate` não aparece em `jarvis --help`, avise em uma linha e siga com a conferência/,
    ]);
  }
  exige(REGRA, regra(), [
    /\*\*Sem o comando:\*\* mostre o aviso uma vez e siga/,
    /^ℹ️ O jarvis instalado não conferiu/m,
  ]);
});

test("validate no fluxo: depois de três rodadas, apresenta com o que sobrou", () => {
  for (const [onde, texto] of [
    [START, noStart()],
    [PLAN, noPlan()],
  ]) {
    exige(onde, texto, [/em até três rodadas/, /o que sobrar é mostrado com o (documento|plano)/]);
  }
  exige(REGRA, regra(), [
    /\*\*Depois de três rodadas\*\*, pare de corrigir e apresente o documento com a lista/,
  ]);
});

test("validate no fluxo: corrigir nunca é inventar o valor que falta", () => {
  exige(REGRA, regra(), [
    /Corrigir é completar, nunca inventar/,
    /só a pessoa tem vira questão na seção 8/,
    /Se o texto está certo e o comando se enganou, não o mude/,
  ]);
  exige(START, noStart(), [/valor que só a pessoa tem vira questão na seção 8/]);
  exige(PLAN, noPlan(), [/O que só a pessoa sabe vira questão/]);
});

test("validate no fluxo: o guia explica o comando e as três saídas", () => {
  exige(GUIA, guia(), [
    /jarvis eng-global-validate architecture TASK-123/,
    /jarvis eng-global-validate plan TASK-123/,
    /^\| 0 \| .+ \| .+ \|$/m,
    /^\| 1 \| .+ \| .+ \|$/m,
    /^\| 2 \| .+ \| .+ \|$/m,
    /não grava nada e não roda as provas/,
  ]);
  for (const saida of ["0", "1", "2"]) {
    assert.match(regra(), new RegExp(`^\\| ${saida} \\| .+ \\| .+ \\|$`, "m"), REGRA);
  }
  for (const arquivo of [
    "docs/engenharia/eng.start.md",
    "docs/engenharia/eng.plan.md",
    "docs/estrutura/bin.md",
  ]) {
    assert.match(
      ler(arquivo),
      /comandos\.md#forma-dos-documentos-jarvis-eng-global-validate/,
      arquivo
    );
  }
});
