// Guarda a verificação independente (#306): no fim do eng.work, quem não escreveu o código julga se cada teste
// falharia com o critério falso. O texto mora no agente, no template e na Fase 6.2 do eng.work; os guias apontam.
// Guarda o texto (a prosa não tem teste de comportamento); o comportamento foi ensaiado fora do repositório.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "A verificação independente é guardada de propósito (#306): ao mudar o texto, atualize agente, template, workflow, transições, guias e este teste juntos.";

const AGENTE = "agents/engineering/qa/eng.qa.test-verifier.md";
const TEMPLATE = "templates/engineering/verification-template.md";
const WORK = "workflows/engineering/eng.work.md";
const TRANSICOES = "rules-on-demand/engineering/eng.transitions-rules.md";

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

const pedido = () => entre(AGENTE, "## Pedido 1: verificação", "## Pedido 2: reconferência");

const passo = () =>
  entre(WORK, "**Verificação independente (", "siga a escolha **Depois do work**:");

test("verificador: pergunta se o teste falharia com o critério falso e cita arquivo e linha", () => {
  exige(AGENTE, read(AGENTE), [
    /\*\*este teste falharia se o critério fosse falso\?\*\*/,
    /cita a asserção que decide, com `arquivo:linha`/,
    /Todo `Não` vira achado, com o arquivo e a linha/,
    /Prova que é um comando.*ele falharia se o critério fosse falso\?/,
    /Na dúvida, `Não`/,
  ]);
});

test("verificador: tenta dois exemplos novos e só executa o que é local", () => {
  const secao = entre(AGENTE, "### 2. Dois exemplos novos", "### 3. ");
  exige(`${AGENTE} (exemplos)`, secao, [
    /ao menos dois exemplos por entrega, que nem as provas nem os testes citam/,
    /pasta temporária fora do repositório/,
    /rede, banco, credencial/,
    /`executado`.*`lido`/s,
    /Resultado errado vira achado/,
  ]);
  for (const arquivo of [AGENTE, TEMPLATE])
    exige(arquivo, read(arquivo), [/^\| Exemplo \| Esperado \| Obtido \| Como \|$/m]);
});

test("verificador: não tem ferramenta de escrita e o pedido não leva a conversa nem os comentários", () => {
  const ferramentas = read(AGENTE)
    .match(/^tools: (.*)$/m)?.[1]
    .split(/,\s*/);
  assert.deepEqual(ferramentas, ["Read", "Glob", "Grep", "Bash"], DE_PROPOSITO);
  exige(`${AGENTE} (pedido)`, pedido(), [
    /CRITÉRIOS \(copiados sem mudança\)/,
    /PROVAS \(copiadas sem mudança\)/,
    /PROOFS: \{caminho do proofs\.md/,
    /BASE E COMMIT:/,
    /TIPO: /,
  ]);
  // Campo a mais no pedido (um resumo, uma justificativa) levaria ao verificador a visão de quem escreveu.
  const linhas = pedido().split("```")[1].trim().split("\n").filter(Boolean);
  assert.deepEqual(
    linhas.map(
      (l) =>
        l.match(
          /^(Siga|TIPO|BASE E COMMIT|PROOFS|CRITÉRIOS|PROVAS|\{as linhas CA-NN|\{o número)/
        )?.[1] ?? l
    ),
    [
      "Siga",
      "TIPO",
      "BASE E COMMIT",
      "PROOFS",
      "CRITÉRIOS",
      "{as linhas CA-NN",
      "PROVAS",
      "{o número",
    ],
    DE_PROPOSITO
  );
  exige(AGENTE, read(AGENTE), [
    /Não abra o `plan\.md`, o `architecture\.md`, outro arquivo da sessão nem as mensagens de commit/,
    /Não altere nada no repositório/,
  ]);
});

test("verificador: hotfix julga só o teste que reproduz o defeito", () => {
  exige(AGENTE, read(AGENTE), [
    /`hotfix`.*só o teste que reproduz o defeito.*`Não julgado`.*"não julgado \(hotfix\)".*sem exemplos novos/,
  ]);
});

test("verification-template: uma linha por critério e quatro valores em Sustenta", () => {
  exige(TEMPLATE, read(TEMPLATE), [
    /\| Critério \| Prova \| Teste \| Sustenta\? \| Por quê \|/,
    /Uma linha para cada `CA-NN` não riscado, mesmo com várias provas/,
    /`Sim`, `Não`, `Manual` ou `Não julgado`/,
  ]);
});

test("verification-template: achado termina com o commit ou aberto", () => {
  exige(TEMPLATE, read(TEMPLATE), [
    /\| Nº \| Critério \| Onde \| O que passaria errado \| Fechado em \|/,
    /`Fechado em`: o commit da correção.*ou `aberto`/,
  ]);
});

test("verification-template: só provas manuais diz que não há o que julgar", () => {
  exige(TEMPLATE, read(TEMPLATE), [
    /Não há o que julgar: todas as provas são manuais\. Critérios sem teste: \{CA-NN/,
  ]);
});

test("verification-template: o cabeçalho diz quem verificou, o commit e os abertos", () => {
  exige(TEMPLATE, read(TEMPLATE), [
    /^> \*\*Feita por:\*\* \{subagente sem a conversa \| quem escreveu o código\}/m,
    /^> \*\*Commit verificado:\*\* `\{repo\}@\{sha\}`/m,
    /^> \*\*Achados abertos:\*\* \{n\}/m,
  ]);
});

test("verificador: a resposta usa as mesmas colunas e valores do template", () => {
  const cabecalhos = (arquivo) =>
    read(arquivo)
      .split("\n")
      .filter((l, i, todas) => /^\|/.test(l) && /^\| ?-/.test(todas[i + 1] ?? ""));
  const doTemplate = cabecalhos(TEMPLATE);
  assert.equal(doTemplate.length, 4, `${TEMPLATE} deveria ter quatro tabelas. ${DE_PROPOSITO}`);
  assert.deepEqual(cabecalhos(AGENTE), doTemplate, DE_PROPOSITO);
  for (const valor of ["`Sim`", "`Não`", "`Manual`", "`Não julgado`"])
    assert.ok(read(AGENTE).includes(valor), `${AGENTE} sem ${valor}. ${DE_PROPOSITO}`);
});

test("eng.work: a verificação vem depois das provas do plano inteiro e antes do Depois do work", () => {
  const texto = read(WORK);
  const ordem = [
    "**Provas do plano inteiro (só com o comando",
    "**Verificação independente (",
    "siga a escolha **Depois do work**:",
  ].map((t) => texto.indexOf(t));
  assert.ok(
    ordem[0] >= 0 && ordem[1] > ordem[0] && ordem[2] > ordem[1],
    `${ordem}. ${DE_PROPOSITO}`
  );
  exige(WORK, passo(), [
    /\{TASK_MANAGER_KEY\}\/verification\.md`, pelo `\$IDE\/templates\/engineering\/verification-template\.md`/,
  ]);
  assert.match(
    texto,
    /\| Fase 6 › 6\.2 Verificação independente \| `eng\.qa\.test-verifier` \(agente\) \|/
  );
});

test("eng.work: o pedido copia critérios e provas e nunca usa fork", () => {
  exige(WORK, passo(), [
    /Copie os critérios e as provas sem reescrever nem resumir/,
    /subagente novo, nunca `fork`/,
    /nada da conversa, dos comentários das fases nem da sua opinião/,
  ]);
});

test("eng.work: compara o commit e o git status antes e depois do verificador", () => {
  exige(WORK, passo(), [
    /`git rev-parse HEAD` e `git status --porcelain`, em cada repositório.*antes de abrir o subagente e de novo quando ele terminar/,
    /Mudou: \*\*pare\*\* e mostre o que mudou/,
  ]);
});

test("eng.work: só provas manuais não abre subagente", () => {
  exige(WORK, passo(), [/Só provas `manual:`.*não abra subagente.*"não há o que julgar"/]);
});

test("eng.work: passa o tipo hotfix ao verificador", () => {
  exige(WORK, passo(), [/`tipo` do `context\.md`.*`hotfix`.*só o teste que reproduz o defeito/]);
});

test("eng.work: sem Prova ou sem CA-NN avisa e segue", () => {
  exige(WORK, passo(), [
    /Sem `Prova:` no plano ou sem `CA-NN` no `architecture\.md`.*mostre o aviso abaixo e siga/,
    /ℹ️ Sem provas ou sem critérios numerados: a verificação independente não roda\./,
  ]);
});

test("eng.work: IDE sem subagente registra quem escreveu o código", () => {
  exige(WORK, passo(), [
    /IDE sem subagente.*"Feita por: quem escreveu o código" e o alerta do template.*mostre o Pedido 1 pronto para colar numa sessão nova/,
  ]);
  exige(TEMPLATE, read(TEMPLATE), [
    /^> ⚠️ \*\*Atenção:\*\* verificação feita por quem escreveu o código/m,
  ]);
});

test("eng.work: uma passada de correção, em commit próprio, com proofs em 0", () => {
  exige(WORK, passo(), [
    /abra o arquivo e a linha do achado/,
    /Discordou: ele fica `aberto`, com o motivo/,
    /\*\*uma passada só\*\*/,
    /\*\*commit próprio\*\*.*só com o `jarvis eng-global-proofs \{TASK_MANAGER_KEY\}` do plano inteiro em 0/,
  ]);
});

test("eng.work: o verificador reconfere só os achados, uma vez", () => {
  exige(WORK, passo(), [
    /Pedido 2.*uma vez só, com os achados corrigidos/,
    /quem fecha o achado é o verificador, não quem corrigiu/,
    /`Fechado em` recebe o commit.*ou `aberto`/,
  ]);
});

test("eng.work: achado aberto pergunta antes do eng.pr, com as opções da tabela de transições", () => {
  exige(WORK, passo(), [
    /Sobrou achado `aberto` e o próximo passo é o `\/eng\.pr`.*liste cada um.*pergunte/,
    /Nos outros casos, só liste/,
  ]);
});

test("eng.work: a análise por fase não chama o test-planner e o verificador lista o que ficou sem teste", () => {
  assert.ok(
    !read(WORK).includes("test-planner"),
    `${WORK} ainda cita o test-planner. ${DE_PROPOSITO}`
  );
  const analise = entre(WORK, "#### 3.3.1 Identificar Gaps de Teste", "#### 3.3.2 ");
  exige(`${WORK} (3.3.1)`, analise, [
    /Compare você mesmo o diff da fase.*com a tabela "Camadas e testes" do `plan\.md`/,
    /sem subagente e sem relatório/,
  ]);
  exige(AGENTE, entre(AGENTE, "### 3. Comportamento novo sem teste", "### Conforme o tipo"), [
    /liste o que a entrega criou ou mudou e nenhum teste exercita/,
  ]);
});

test("verificação: perguntas e opções iguais no eng.work e nas transições", () => {
  const linhas = read(TRANSICOES)
    .split("\n")
    .filter((l) => l.startsWith("| `eng.work` |") && l.includes("verificação"));
  assert.equal(
    linhas.length,
    2,
    `${TRANSICOES} deveria ter duas linhas da verificação. ${DE_PROPOSITO}`
  );
  for (const linha of linhas) {
    const [, , , pergunta, opcoes] = linha.split("|").map((c) => c.trim());
    assert.ok(
      passo().includes(`**${pergunta}**`),
      `${WORK} sem a pergunta ${pergunta}. ${DE_PROPOSITO}`
    );
    for (const opcao of opcoes.split(" · "))
      assert.ok(passo().includes(`**${opcao}**`), `${WORK} sem a opção ${opcao}. ${DE_PROPOSITO}`);
  }
});

test("verification.md entra no consolidado de links, na retomada e no histórico", () => {
  for (const arquivo of [
    TRANSICOES,
    WORK,
    "workflows/engineering/eng.spec-consolidate.md",
    "rules-on-demand/warm-up-resume-rules.md",
    "docs/engenharia/README.md",
  ])
    assert.match(
      read(arquivo),
      /`teste-manual\.md`[^`]*(?:`eng\.work`[^`]*)?`verification\.md`/,
      `${arquivo}. ${DE_PROPOSITO}`
    );
  const coleta = entre(
    "workflows/engineering/eng.spec-consolidate.md",
    "**Todos os outros arquivos da sessão**",
    "Ficam de fora"
  );
  assert.ok(coleta.includes("`verification.md`"), `Coleta do histórico. ${DE_PROPOSITO}`);
});

test("o guia explica a verificação e o achado aberto", () => {
  const guia = read("docs/engenharia/eng.work.md");
  exige("docs/engenharia/eng.work.md", guia, [
    /quem não escreveu o código julga se cada teste falharia com o critério falso/,
    /`verification\.md`/,
    /Achado que continua aberto.*antes do `\/eng\.pr`/,
    /A verificação não roda quando/,
  ]);
  const opcoes = read(TRANSICOES)
    .split("\n")
    .filter((l) => l.startsWith("| `eng.work` |") && l.includes("verificação"))
    .map((l) => l.split("|")[4].trim());
  for (const linha of opcoes)
    assert.ok(guia.includes(linha), `O guia não traz "${linha}". ${DE_PROPOSITO}`);
});

test("o agente e o template novos estão nos índices", () => {
  for (const arquivo of ["agents/AGENTS.md", "agents/README.md", "docs/estrutura/agents.md"])
    assert.ok(read(arquivo).includes("eng.qa.test-verifier.md"), `${arquivo}. ${DE_PROPOSITO}`);
  for (const arquivo of ["templates/AGENTS.md", "docs/estrutura/templates.md"])
    assert.ok(read(arquivo).includes("verification-template.md"), `${arquivo}. ${DE_PROPOSITO}`);
});

test("verificador: a reconferência responde só pelos achados, com a asserção que decide", () => {
  exige(
    `${AGENTE} (pedido 2)`,
    entre(AGENTE, "## Pedido 2: reconferência", "## Skills Disponíveis"),
    [
      /`\{Nº\}: fechado` ou `\{Nº\}: aberto`, com a asserção \(`arquivo:linha`\) que decide/,
      /Não procure achado novo/,
    ]
  );
});
