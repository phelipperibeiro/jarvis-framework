// Guarda o uso do `jarvis eng-global-proofs` no fluxo (#304): eng.work, regras, consolidado de links e guias.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const DE_PROPOSITO =
  "O uso do jarvis eng-global-proofs é guardado de propósito (#304): ao mudar o texto, atualize workflow, regras, guias e este teste juntos.";
const WORK = "workflows/engineering/eng.work.md";

/** Trecho entre dois textos do arquivo; os dois precisam existir, nesta ordem. */
function entre(arquivo, inicio, fim) {
  const texto = read(arquivo);
  const de = texto.indexOf(inicio);
  assert.notEqual(de, -1, `${arquivo} sem "${inicio}". ${DE_PROPOSITO}`);
  const ate = texto.indexOf(fim, de + inicio.length);
  assert.notEqual(ate, -1, `${arquivo} sem "${fim}" depois de "${inicio}". ${DE_PROPOSITO}`);
  return texto.slice(de, ate);
}

function exige(onde, texto, frases) {
  for (const frase of frases) assert.match(texto, frase, `${onde} sem ${frase}. ${DE_PROPOSITO}`);
}

const validacoes = () => entre(WORK, "### 3.2 Executar Validações Locais", "### 3.3 ");
const final = () =>
  entre(WORK, "### 6.2 Se Todas as Fases Foram Concluídas", "## Regras Importantes");

test("eng.work: roda jarvis eng-global-proofs da fase ou da tarefa antes do commit", () => {
  exige(`${WORK} (3.2)`, validacoes(), [
    /Troque no `plan\.md` o nome previsto.*\*\*antes\*\* de rodar/,
    /`jarvis eng-global-proofs \{TASK_MANAGER_KEY\} --fase \{N\}`; com \*\*Tarefa a tarefa\*\*, `jarvis eng-global-proofs \{TASK_MANAGER_KEY\} --tarefa \{N\.n\}`/,
    /Nunca commite com saída diferente de 0/,
    /\| 0 \|.*\| Siga \|\n.*\| 1 \|.*\*\*Pare\*\*.*\n.*\| 2 \| Nada rodou.*peça a aprovação que falta \(Gate 0\.4\)/,
    /rode o `Run` de repositório tocado que nenhuma prova da fase usa e, no repositório tocado que só tem prova `manual:`, também o `Build`/,
    /comando sozinho que roda testes, confira no fim da saída, no `proofs\.md`, que ao menos um rodou/,
  ]);
  exige(`${WORK} (3.3.3)`, entre(WORK, "#### 3.3.3 Revalidar", "## Fase 4"), [
    /Se a 3\.3 criou ou mudou algum arquivo, rode de novo os comandos da 3\.2 \(com o `jarvis eng-global-proofs`, a mesma chamada\)/,
  ]);
  exige(`${WORK} (5.3)`, entre(WORK, "### 5.3 Commit", "## Fase 6"), [
    /o commit só sai depois de uma execução com saída 0, e código alterado depois dela pede outra/,
  ]);
  exige("eng.work-rules.md", read("rules-on-demand/engineering/eng.work-rules.md"), [
    /quem escreve é o `jarvis eng-global-proofs`/,
    /com o comando `jarvis eng-global-proofs`, saída 0 na última execução/,
  ]);
});

test("eng.work: o plano inteiro roda depois das ofertas e antes do Depois do work", () => {
  const texto = final();
  const ordem = [
    "**Oferta de teste no navegador (opcional",
    "**Oferta de Documentação (opcional",
    "**Provas do plano inteiro (só com o comando",
    "siga a escolha **Depois do work**:",
  ].map((t) => texto.indexOf(t));
  assert.ok(
    ordem[0] >= 0 && ordem.every((p, i) => i === 0 || p > ordem[i - 1]),
    `${ordem}. ${DE_PROPOSITO}`
  );
  exige(`${WORK} (6.2)`, texto, [
    /as "Provas do plano inteiro", a "Verificação independente" e a escolha "Depois do work"/,
    /rode `jarvis eng-global-proofs \{TASK_MANAGER_KEY\}`, sem `--fase` nem `--tarefa`/,
    /\*\*Saída 1: pare\*\*.*em \*\*commit próprio\*\*, e o comando roda de novo\. Só siga.*com saída 0/,
    /\*\*Sem o comando:\*\* não há esta execução; siga/,
  ]);
});

test("eng.work: sem o comando eng-global-proofs, avisa e confere como antes", () => {
  const texto = validacoes();
  exige(`${WORK} (3.2)`, texto, [
    /Confira uma vez, no início do `eng\.work`, se `eng-global-proofs` aparece na saída de `jarvis --help`/,
    /Se `eng-global-proofs` não aparece, mostre o aviso abaixo, uma vez, e faça a conferência à mão/,
    /Sem `Prova:` no plano, ou sem `plan\.md`, ela também vale, sem este aviso/,
  ]);
  const aviso =
    "ℹ️ O jarvis instalado não tem o comando eng-global-proofs (atualize o CLI): confiro as provas lendo a saída, como antes.";
  assert.ok(texto.includes(aviso), `${WORK} sem o aviso. ${DE_PROPOSITO}`);
  const reserva = texto.slice(
    texto.indexOf("**Conferência à mão, sem o `jarvis eng-global-proofs`:**")
  );
  exige(`${WORK} (3.2, à mão)`, reserva, [
    /Rode os comandos do cabeçalho/,
    /\*\*Conferir as provas\*\*/,
  ]);
});

test("proofs.md entra no consolidado de links, na retomada e no histórico", () => {
  const CONSOLIDA = "workflows/engineering/eng.spec-consolidate.md";
  for (const arquivo of [
    "rules-on-demand/engineering/eng.transitions-rules.md",
    "rules-on-demand/warm-up-resume-rules.md",
    "docs/engenharia/README.md",
    CONSOLIDA,
  ]) {
    exige(arquivo, read(arquivo), [/`plan\.md`, `proofs\.md`/]);
  }
  exige(`${WORK} (6.2)`, final(), [
    /quando existirem, `proofs\.md` \(escopo e resultado da última execução\)/,
  ]);
  exige(CONSOLIDA, read(CONSOLIDA), [
    /Todos os outros arquivos da sessão\*\*.*`proofs\.md`/,
    /\| os demais, inclusive subpastas.*\| `history\/\{card\}\/\{caminho relativo\}` \|/,
  ]);
});

test("a regra da prova aceita o prefixo do repositório no comando sozinho", () => {
  const REGRA = "rules-on-demand/engineering/eng.plan-rules.md";
  exige(REGRA, entre(REGRA, "### Prova da tarefa", "### Fase 5"), [
    /\| `\{comando\}` \|.*com mais de um repositório, `\{repo\}: \{comando\}`; sem o prefixo, só se o comando é igual a um `Run` ou `Build` de um único repositório/,
    /Quem executa é o `jarvis eng-global-proofs`/,
  ]);
});

test("os guias explicam o jarvis eng-global-proofs e os códigos de saída", () => {
  const COMANDOS = "docs/comandos.md";
  const secao = entre(
    COMANDOS,
    "### Provas do plano: `jarvis eng-global-proofs`",
    "**Overlay de empresa:**"
  );
  exige(COMANDOS, secao, [
    /--fase 2/,
    /--tarefa 2\.1/,
    /--dry-run/,
    /--timeout 600/,
    /\| 0 \|.*\n\| 1 \|.*nenhum teste rodou.*\n\| 2 \| Nada rodou/,
    /O plano é a autorização/,
  ]);
  const ancora = "comandos.md#provas-do-plano-jarvis-eng-global-proofs";
  for (const guia of [
    "docs/engenharia/eng.work.md",
    "docs/engenharia/eng.plan.md",
    "docs/estrutura/bin.md",
  ]) {
    assert.ok(read(guia).includes(ancora), `${guia} sem o link para o comando. ${DE_PROPOSITO}`);
  }
  exige("AGENTS.md", read("AGENTS.md"), [
    /jarvis eng-global-proofs +<KEY>.*0 \(passou\), 1 \(falhou\) ou 2 \(nada rodou\)/,
  ]);
});
