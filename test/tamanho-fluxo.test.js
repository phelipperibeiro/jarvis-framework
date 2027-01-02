// O tamanho da tarefa no fluxo (#311): detecção, eng.start e eng.plan, e quem lê os passos no lugar
// do plan.md. Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readSize } from "../bin/lib/core/task-document.js";
import { MAX_STEPS } from "../bin/lib/validate/steps.js";
import { requiredHeadings } from "../bin/lib/validate/template.js";
import { MODELO_ARQUITETURA, repoRoot } from "./validate-helpers.js";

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
const linha = (texto, comeco) => {
  const achada = texto.split("\n").find((l) => l.startsWith(comeco));
  assert.ok(achada, `sem a linha "${comeco}"`);
  return achada;
};

const DETECCAO = "skills/jarvis-context-detect/SKILL.md";
const PERFIL = "skills/jarvis-context-detect/assets/context-profile-template.md";
const START = "workflows/engineering/eng.start.md";
const PLAN = "workflows/engineering/eng.plan.md";
const REGRA = "rules-on-demand/engineering/eng.start-rules.md";
const TRANSICOES = "rules-on-demand/engineering/eng.transitions-rules.md";
const WORK = "workflows/engineering/eng.work.md";
const GATE = "rules-on-demand/engineering/eng.gate0-rules.md";
const PRE_PR = "workflows/engineering/eng.pre-pr.md";
const PR = "workflows/engineering/eng.pr.md";
const RETOMADA = "templates/warm-up-retomada-template.md";
const GUIA = "docs/engenharia/README.md";

const tamanho = () => trecho(DETECCAO, "### 5. Tamanho da Tarefa", "## Geração do CONTEXT_PROFILE");
const sugestao = () => trecho(START, "### 3.5 Tamanho da Tarefa", "## Fase 4");
const aprovacao = () => trecho(START, "### 5.2 Iteração", "### 5.3");
const documento = () => trecho(REGRA, "### Documento por tamanho", "### Critérios de Qualidade");
const pequena = () => trecho(WORK, "### Tarefa `pequeno`:", "### Se houver bloqueio técnico");
const plano = () => trecho(PLAN, "**Por `tamanho`**", "#### 0.3");

// --- Detecção -------------------------------------------------------------------------------

test("tamanho no fluxo: a detecção define os três valores e o motivo", () => {
  const regra = tamanho();
  for (const valor of ["pequeno", "médio", "grande"]) linha(regra, `| \`${valor}\` |`);
  exige(DETECCAO, regra, [
    /grave `tamanho: a definir`/,
    /campo ausente e sessão sem `context\.md` valem como `grande`/,
    /\*\*Motivo:\*\* grave-o em uma linha, no campo `motivo_tamanho`/,
  ]);
  // O perfil gerado tem os dois campos, e o CLI lê o que a detecção grava.
  for (const arquivo of [DETECCAO, PERFIL]) {
    assert.match(ler(arquivo), /^ *tamanho: /m, arquivo);
    assert.match(ler(arquivo), /^ *motivo_tamanho: /m, arquivo);
  }
  assert.equal(readSize(ler(DETECCAO)), "grande");
  const gravado = ler(PERFIL).replace("{TAMANHO}", "pequeno (confirmado)");
  assert.equal(readSize(gravado), "pequeno");
  exige(START, sugestao(), [
    /"Tamanho da Tarefa" de `[^`]*jarvis-context-detect\/SKILL\.md` e grave-o no `context\.md`, com o `motivo_tamanho` em uma linha/,
  ]);
});

test("tamanho no fluxo: pequeno tem até 3 arquivos, sem contar teste, documentação e gerado", () => {
  const regra = tamanho();
  exige(DETECCAO, linha(regra, "| `pequeno` |"), [
    /até 3 arquivos/,
    new RegExp(`até ${MAX_STEPS} passos`),
    /não tem decisão difícil de reverter/,
    /o `rigor` não é `alto`/,
  ]);
  exige(DETECCAO, regra, [
    /Teste, documentação e arquivo gerado \([^)]*\) não contam/,
    /Em tarefa só de documentação, contam os de documentação/,
  ]);
});

test("tamanho no fluxo: tema sensível nunca é sugerido como pequeno", () => {
  const regra = tamanho();
  exige(DETECCAO, linha(regra, "- **Tema sensível:**"), [
    /autenticação ou permissão, dinheiro, dado pessoal ou migração de banco/,
    /O mínimo é `médio`, mesmo que a pessoa peça `pequeno`/,
  ]);
  exige(DETECCAO, linha(regra, "| `pequeno` |"), [/não toca tema sensível/]);
});

test("tamanho no fluxo: a escolha da pessoa é gravada e mantida", () => {
  exige(DETECCAO, tamanho(), [
    /vira `\{tamanho\} \(confirmado\)`/,
    /Uma nova detecção mantém o valor confirmado/,
  ]);
  const skill = ler(DETECCAO);
  exige(DETECCAO, skill, [
    /^- `tamanho`: pequeno, médio, grande$/m,
    /Ao detectar de novo, manter .*o `tamanho` confirmado/,
  ]);
  exige(START, sugestao(), [/Valor já `\(confirmado\)` é mantido/]);
  exige(START, aprovacao(), [
    /"Mudar o tamanho":.*grave-o com `\(confirmado\)`.*refaça o documento.*pergunte de novo/,
    /\*\*Aprovou:\*\* grave `\(confirmado\)` no `tamanho`/,
  ]);
});

// --- eng.start ------------------------------------------------------------------------------

test("tamanho no fluxo: eng.start mostra o tamanho e o motivo antes da aprovação", () => {
  const texto = ler(START);
  const ordem = [
    "### 3.5 Tamanho da Tarefa",
    "### 4.1 Criar Arquivo",
    "- **Tamanho:** `{tamanho}`, o motivo e o que vem depois",
    '**"Aprovar o architecture.md?"**',
  ].map((t) => texto.indexOf(t));
  assert.ok(!ordem.includes(-1), String(ordem));
  assert.deepEqual(
    ordem,
    [...ordem].sort((a, b) => a - b)
  );
  exige(START, trecho(START, "### 5.1", "### 5.2"), [/Aprovar o documento confirma o tamanho/]);
  for (const comeco of [
    "| `eng.start` | Fim, **sem Advisor**",
    "| `eng.start` | Fim, tarefa `pequeno`",
  ]) {
    assert.match(linha(ler(TRANSICOES), comeco), /Mudar o tamanho/);
  }
});

test("tamanho no fluxo: o documento curto tem só as partes do pequeno", () => {
  const regra = documento();
  const pequeno = linha(regra, "| `pequeno` |");
  // A regra cita toda seção que o template exige no pequeno; os títulos `##` só agrupam.
  for (const { level, title } of requiredHeadings(MODELO_ARQUITETURA, "pequeno")) {
    if (level === 3) assert.ok(pequeno.includes(title.split(" ")[0]), title);
  }
  // E só elas: nenhuma outra seção numerada aparece na linha.
  const exigidas = requiredHeadings(MODELO_ARQUITETURA, "pequeno")
    .filter(({ level }) => level === 3)
    .map(({ title }) => title.split(" ")[0]);
  const citadas = pequeno.split("|")[2].match(/\d+(\.\d+)?/g);
  assert.deepEqual(citadas.sort(), [...exigidas, "8"].sort());
  exige(REGRA, pequeno, [/"Passos"/, /A seção 8 só entra se houver questão/, /De 1 a 5 passos/]);
  exige(REGRA, linha(regra, "| `médio` |"), [/<!-- tamanho: grande -->/, /uma fase/]);
  exige(REGRA, regra, [/Os nove assuntos ficam dispensados/, /\*\*Critérios:\*\*.*\*\*Prova:\*\*/]);
  exige(START, trecho(START, "### 4.1", "### 4.3"), [
    /copie só as partes desse tamanho: "Documento por tamanho"/,
    /de 1 a 5 passos na seção "Passos", cada um com `\*\*Critérios:\*\*` e `\*\*Prova:\*\*`/,
    /Não coube em 5 passos: o tamanho é `médio`/,
  ]);
});

test("tamanho no fluxo: pequeno aprovado segue para o eng.work", () => {
  exige(START, aprovacao(), [
    /No `pequeno`, "seguir" chama o `\/eng\.work \{TASK_MANAGER_KEY\}`/,
    /não há `plan\.md`/,
  ]);
  const fim = linha(ler(TRANSICOES), "| `eng.start` | Fim, tarefa `pequeno`");
  assert.match(fim, /Aprovar e seguir para o `\/eng\.work`/);
  assert.doesNotMatch(fim, /eng\.plan/);
});

test("tamanho no fluxo: pequeno pede a aprovação mesmo com Advisor", () => {
  exige(START, aprovacao(), [
    /No `pequeno`, a pergunta é sempre feita\*\*, mesmo com Advisor e autonomia `alta`/,
  ]);
  exige(TRANSICOES, trecho(TRANSICOES, "**Com Advisor**, o `eng.start`", "### Recomendado"), [
    /Na tarefa `pequeno`, ela é obrigatória sempre/,
  ]);
});

test("tamanho no fluxo: pequeno em tema sensível é recusado com alternativa", () => {
  exige(START, sugestao(), [
    /não o use\. Explique em uma frase qual tema apareceu/,
    /\*\*Médio\*\* \/ \*\*Grande\*\* \/ \*\*O tema foi detectado por engano\*\*/,
  ]);
  exige(START, aprovacao(), [/Em tema sensível, `pequeno` segue a Fase 3\.5/]);
});

// --- eng.plan -------------------------------------------------------------------------------

test("tamanho no fluxo: médio tem plano de uma fase", () => {
  exige(PLAN, linha(plano(), "- **`médio`:**"), [
    /uma fase só, com a tarefa `1\.T`/,
    /Se não couber em cerca de 1 hora, avise e pergunte/,
  ]);
  exige(PLAN, plano(), [/- \*\*`grande`, ausente ou `a definir`:\*\*/]);
});

test("tamanho no fluxo: eng.plan numa tarefa pequena a torna média", () => {
  exige(PLAN, linha(plano(), "- **`pequeno`:**"), [
    /transforma a tarefa em média/,
    /cada passo vira uma tarefa, com os critérios, a prova e o status que tinha/,
    /grave `tamanho: médio \(confirmado\)` no `context\.md`/,
    /O `architecture\.md` aprovado não muda/,
  ]);
  exige(PLAN, ler("rules-on-demand/engineering/eng.plan-rules.md"), [
    /No `context\.md`, só o `tamanho` e o motivo dele/,
  ]);
});

// --- eng.work -------------------------------------------------------------------------------

test("tamanho no fluxo: eng.work executa os passos de uma vez, com um commit", () => {
  exige(WORK, pequena(), [
    /Os passos da seção "Passos" do `architecture\.md` são o plano/,
    /\*\*Sem as perguntas da 1\.3:\*\* os passos são feitos de uma vez, com um commit só no fim/,
    /max\(1, floor\(passos × MAX_AI_EXECUTION_PERCENTAGE \/ 100\)\)/,
    /espere a validação da pessoa/,
    /Com `plan\.md` na sessão, esta seção não se aplica/,
  ]);
  exige(WORK, trecho(WORK, "### 1.1", "### 1.2"), [/\*\*Tarefa `pequeno` sem `plan\.md`\*\*/]);
  exige("eng.work-rules.md", ler("rules-on-demand/engineering/eng.work-rules.md"), [
    /O limite de execução da `eng-rules\.md` conta os passos, com mínimo de um/,
  ]);
});

test("tamanho no fluxo: eng.work para quando a tarefa pequena cresce", () => {
  const regra = linha(pequena(), "5. **Ainda é pequena?**");
  exige(WORK, regra, [
    /de novo antes de cada commit/,
    /pela regra de "Tamanho da Tarefa" do skill `jarvis-context-detect`/,
    /\*\*Pare\*\* se passou de 3 arquivos, se falta um sexto passo ou se apareceu um tema sensível/,
    /não faça o commit, deixe o código como está/,
  ]);
  exige(WORK, pequena(), [/\*\*Rodar o `\/eng\.plan`\*\* \(recomendada\).*passa a `médio`/]);
  const opcoes = ["Rodar o `/eng.plan`", "Voltar ao tamanho aprovado", "Parar aqui"];
  for (const opcao of opcoes) assert.ok(pequena().includes(`- **${opcao}`), opcao);
  const transicao = linha(ler(TRANSICOES), "| `eng.work` | Antes do commit");
  assert.ok(transicao.includes(opcoes.join(" · ")), transicao);
});

// --- O resto do caminho ---------------------------------------------------------------------

test("tamanho no fluxo: prova, aprovação e regra de ouro valem nos três tamanhos", () => {
  exige(REGRA, linha(documento(), "- **O que não muda em nenhum tamanho:**"), [
    /uma prova por critério, a aprovação gravada e a pergunta antes de publicar/,
  ]);
  exige(WORK, pequena(), [
    /\*\*Aprovação:\*\* a do `architecture\.md` \(Gate 0\.4\)/,
    /rode `jarvis eng-global-proofs \{TASK_MANAGER_KEY\}`/,
    /inclusive as provas, a verificação independente e "Integridade dos testes"/,
  ]);
  // A falta do plan.md não pula a verificação independente da tarefa pequena.
  exige(WORK, ler(WORK), [/\(ou sem `plan\.md`, fora da tarefa `pequeno`\): mostre o aviso/]);
  // Nenhum dos textos do tamanho libera push, PR ou comentário.
  for (const texto of [tamanho(), sugestao(), documento(), plano(), pequena()]) {
    assert.doesNotMatch(texto, /git push|sem perguntar|publique/i);
  }
});

test("tamanho no fluxo: gate, retomada, pre-pr e pr leem os passos", () => {
  const gate = linha(ler(GATE), "| `eng.work` numa tarefa `pequeno`");
  assert.match(gate, /sem `plan\.md` \| `architecture\.md`, que traz os passos \|/);

  for (const arquivo of [PRE_PR, PR]) {
    exige(arquivo, linha(ler(arquivo), "**Tarefa `pequeno` sem `plan.md`**"), [
      /vale a seção "Passos" do `architecture\.md` \("Documento por tamanho"/,
      /a falta do `plan\.md` e das outras seções não é/,
    ]);
  }
  exige("eng-global-pr", ler("skills/eng-global-pr/SKILL.md"), [
    /tarefa `pequeno`.*sem `plan\.md`, eles estão no início da seção "Passos"/,
  ]);

  // Vale a primeira linha que bate: a da pequena precisa vir antes da geral.
  const retomada = ler(RETOMADA);
  const pequenas = retomada.indexOf("| tamanho pequeno no context.md, architecture.md aprovado");
  assert.ok(
    pequenas !== -1 && pequenas < retomada.indexOf("| architecture.md aprovado, sem plan.md |")
  );
  assert.match(
    retomada.slice(pequenas).split("\n")[0],
    /com passo pendente \| \/eng\.work \{KEY\} \|/
  );

  const prontas = linha(retomada, "| tamanho pequeno no context.md, sem plan.md, com todos");
  assert.match(prontas, /\| \/eng\.pre-pr \{KEY\}/);

  exige(TRANSICOES, linha(ler(TRANSICOES), "| Passos do `architecture.md` (tarefa `pequeno`)"), [
    /O mesmo que nas tarefas do `plan\.md` \| O mesmo que no `plan\.md` \|/,
  ]);
});

test("tamanho no fluxo: o guia explica os três tamanhos e como mudar a sugestão", () => {
  const guia = trecho(
    GUIA,
    "### Três tamanhos de tarefa",
    "**Arquivos da sessão sempre à vista.**"
  );
  assert.match(linha(guia, "| `pequeno` |"), /`eng\.start` → `eng\.work` \|$/);
  assert.match(
    linha(guia, "| `médio` |"),
    /uma fase.*`eng\.start` → `eng\.plan` → `eng\.work` \|$/
  );
  assert.match(
    linha(guia, "| `grande` |"),
    /`eng\.start` → `eng\.plan` → `eng\.work`, fase por fase/
  );
  exige(GUIA, guia, [/"Mudar o tamanho"/, /--override tamanho=médio/, /pelo menos `médio`/]);
});
