// Guarda a aprovação gravada no documento (#295): a regra nas transições, a linha nos templates,
// a exigência no Gate 0.4 e quem a grava em cada comando.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "A aprovação gravada é guardada de propósito (#295): ao mudar o texto, atualize regras, workflows, templates, guias e este teste juntos.";

const TRANSICOES = "rules-on-demand/engineering/eng.transitions-rules.md";
const ARQUITETURA = "templates/engineering/architecture-template.md";
const PLANO = "templates/engineering/plan-template.md";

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

const regra = () => secao(TRANSICOES, "Aprovação gravada");
const AGUARDANDO = "> **Aprovado em:** — (aguardando aprovação)";
const cabecalho = (arquivo) => read(arquivo).split("\n---\n")[0];

test("transições: a resposta é gravada no mesmo turno, com nome, data e resposta", () => {
  exige(TRANSICOES, secao(TRANSICOES, "Obrigatório"), [
    /3\. \*\*A resposta é a aprovação, e é gravada na hora\.\*\*.*No mesmo turno, e antes de chamar o próximo comando, grave a resposta/,
  ]);
  exige(`${TRANSICOES} (Aprovação gravada)`, regra(), [
    /\| A pessoa aprovou \| `> \*\*Aprovado em:\*\* \{AAAA-MM-DD\} por \{nome\}: "\{resposta\}"` \|/,
    /tal como foi dado.*vira `\[removido\]`/,
    /Só nasce de uma resposta da pessoa\.\*\* Nunca grave.*por dedução, por silêncio ou porque o `Status:`/,
    /"Ajustar…" e "Parar aqui para revisar" não gravam/,
    /Não é o Sim da regra de ouro: push, PR, comentário e publicação continuam perguntando/,
  ]);
});

test("transições: Advisor com autonomia alta grava que não houve aprovação explícita", () => {
  exige(`${TRANSICOES} (Aprovação gravada)`, regra(), [
    /\| Advisor com autonomia `alta`, sem pergunta à pessoa \| `> \*\*Aprovado em:\*\* sem aprovação explícita \(autonomia alta, Advisor\)` \|/,
    /Questão nova decidida pelo Advisor.*com autonomia `alta`, a linha antiga dá lugar à terceira forma, sem pergunta; com `média` ou `baixa`, valem os três passos/,
  ]);
});

test("transições: documento aprovado que muda perde a linha e pede de novo", () => {
  exige(`${TRANSICOES} (Aprovação gravada)`, regra(), [
    /\| `architecture\.md` \| Escopo, critérios de aceite, componentes, decisões e questões em aberto \|/,
    /\| `plan\.md` \| Criar, tirar ou reordenar fase ou tarefa; mudar o que, onde ou como fazer/,
    /1\. Pare, mesmo com "Todas de uma vez"/,
    /2\. Faça \*\*uma pergunta só\*\*: \*\*"Aprovar a mudança em \{documentos\}\?"\*\*/,
    /3\. Com a aprovação, mude o texto e troque a linha antiga pela nova.*Sem ela, nada muda e a linha antiga fica/,
  ]);
});

test("transições: status, comentários e escolhas não contam como mudança", () => {
  const linha = regra().split("\n").find((l) => l.startsWith("| `plan.md` |"));
  const naoConta = linha.split("|")[3];
  exige(`${TRANSICOES} (Não conta)`, naoConta, [
    /Status, comentários de fase/,
    /`Execução:`, `Commits:`, `Depois do work:`/,
    /nome real do teste/,
    /variante detalhada do `Run`/,
    /`\(a conferir\)`/,
  ]);
});

test("transições: o nome é o USER até o @", () => {
  exige(`${TRANSICOES} (Aprovação gravada)`, regra(), [
    /`\{nome\}`:\*\* o `USER` do `ENV\.md` até o `@` \(sem `@`, inteiro\)\. Nunca o e-mail/,
  ]);
});

test("templates: architecture e plan nascem aguardando aprovação", () => {
  for (const arquivo of [ARQUITETURA, PLANO]) {
    const linhas = cabecalho(arquivo).split("\n").filter((l) => l.startsWith("> **Aprovado em:**"));
    assert.equal(linhas.length, 1, `${arquivo}: a linha "Aprovado em:" tem de aparecer uma vez. ${DE_PROPOSITO}`);
    assert.doesNotMatch(linhas[0], /[{}]/, `${arquivo}: a linha não pode nascer com texto entre chaves. ${DE_PROPOSITO}`);
    exige(arquivo, cabecalho(arquivo), [/eng\.transitions-rules\.md`, "Aprovação gravada"/]);
  }
});

test("os templates usam a forma da linha definida nas transições", () => {
  assert.ok(regra().includes(`\`${AGUARDANDO}\``), `${TRANSICOES} sem a forma "aguardando". ${DE_PROPOSITO}`);
  for (const arquivo of [ARQUITETURA, PLANO]) {
    const linha = cabecalho(arquivo).split("\n").find((l) => l.startsWith("> **Aprovado em:**"));
    assert.equal(linha.trimEnd(), AGUARDANDO, `${arquivo}. ${DE_PROPOSITO}`);
  }
});
