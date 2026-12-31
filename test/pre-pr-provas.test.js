// O /eng.pre-pr lê as provas e a verificação em vez de refazer o trabalho (#307), e lê as regras de rodada só quando
// a sessão já tem relatório. Guarda o texto (a prosa não tem teste de comportamento); só a busca no diff é executada.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const PRE_PR = "workflows/engineering/eng.pre-pr.md";
const REGRA = "rules-on-demand/engineering/eng.pre-pr-rules.md";
const RODADAS = "rules-on-demand/engineering/eng.pre-pr-rodadas-rules.md";
const TRANSICOES = "rules-on-demand/engineering/eng.transitions-rules.md";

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
