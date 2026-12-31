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
