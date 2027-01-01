// Perguntar só decisões e guardar ideias adiadas (#296): o que o eng.start lê e pergunta, os status das questões,
// o destino do que não está no plano no eng.work e o que chega ao PR e ao Central docs.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parsePlan } from "../bin/lib/proofs/plan-reader.js";
import { validateArchitecture } from "../bin/lib/validate/architecture.js";
import { validatePlan } from "../bin/lib/validate/plan.js";
import { validateSteps } from "../bin/lib/validate/steps.js";
import { ARQUITETURA as ARQUITETURA_OK, PLANO as PLANO_OK, erros } from "./validate-helpers.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const DE_PROPOSITO =
  "As perguntas, os status e as ideias adiadas são guardados de propósito (#296): ao mudar o texto, atualize regra, workflow, template, guia e este teste juntos.";

const START = "workflows/engineering/eng.start.md";
const REGRA = "rules-on-demand/engineering/eng.start-rules.md";
const ARQUITETURA = "templates/engineering/architecture-template.md";
const PLANO = "templates/engineering/plan-template.md";
const GUIA_START = "docs/engenharia/eng.start.md";
const WORK = "workflows/engineering/eng.work.md";
const REGRA_WORK = "rules-on-demand/engineering/eng.work-rules.md";
const TRANSICOES = "rules-on-demand/engineering/eng.transitions-rules.md";
const EPLAN = "workflows/engineering/eng.plan.md";
const GUIA_WORK = "docs/engenharia/eng.work.md";
const PRE_PR = "workflows/engineering/eng.pre-pr.md";
const PR = "workflows/engineering/eng.pr.md";
const CONSOLIDAR = "workflows/engineering/eng.spec-consolidate.md";
const CONSOLIDADOR = "agents/engineering/eng.docs-consolidator.agent.md";
const PAGINA = "templates/engineering/central-feature-template.md";

const IDEIAS = `## Ideias adiadas

| Ideia | Tipo | Surgiu em | Por que ficou fora |
| ----- | ---- | --------- | ------------------ |
| Validar o CEP no cadastro | melhoria | 1.2 | o plano só trata o cupom |
`;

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

const fatoOuDecisao = () => secao(REGRA, "Fato ou decisão");
const status = () => secao(REGRA, "Status das questões");
const decisoes = () => secao(START, "2.5 Decisões da Pessoa");

const foraDoPlano = () => secao(REGRA_WORK, "Fora do plano");

test("fatos e decisões: a leitura rápida vem antes das perguntas", () => {
  const titulos = read(START).match(/^### [23]\.\d .+$/gm);
  const numeros = titulos.map((l) => l.match(/\d\.\d/)[0]);
  assert.deepEqual(numeros, [...new Set(numeros)].sort(), `${START}: fases 2 e 3 repetidas ou fora de ordem. ${DE_PROPOSITO}`);
  const leitura = titulos.indexOf("### 2.4 Leitura Rápida");
  assert.ok(leitura !== -1 && leitura < titulos.indexOf("### 2.5 Decisões da Pessoa"), DE_PROPOSITO);
  const texto = secao(START, "2.4 Leitura Rápida");
  exige(START, texto, [
    /Antes de qualquer pergunta sobre a tarefa, procure a resposta\./,
    /Leia o `ENV\.md`, o que a 2\.2 trouxe do Central docs e, no código, os arquivos que o card cita ou que uma busca pelos termos dele encontra\./,
    /\*\*Commit base:\*\* antes de ler o código/,
  ]);
  assert.equal(read(START).match(/\*\*Commit base:\*\*/g).length, 1, `${START}: o commit base é anotado uma vez, antes da primeira leitura. ${DE_PROPOSITO}`);
  exige(START, secao(START, "2.1 Coleta"), [/Leia o card pela CLI/, /Peça à pessoa só o que a CLI não leu/]);
});

test("fatos e decisões: não há número fixo de perguntas", () => {
  // Qualquer quantidade antes de "perguntas", em algarismo ou por extenso ("pelo menos 3", "no máximo cinco", "5 críticas").
  const quantidade = /(?<![\p{L}\d])(\d+|duas|dois|três|quatro|cinco|seis|sete|oito|nove|dez)( \p{L}+)? perguntas/iu;
  for (const arquivo of [START, REGRA, GUIA_START]) {
    // As nove perguntas da seção 6.0 são do documento, não à pessoa.
    const texto = read(arquivo).replace("A seção 6.0 do `architecture.md` faz nove perguntas", "");
    assert.doesNotMatch(texto, quantidade, `${arquivo} com quantidade de perguntas. ${DE_PROPOSITO}`);
  }
  exige(START, decisoes(), [/Não há número certo de perguntas/]);
  exige(REGRA, fatoOuDecisao(), [/Não há quantidade certa de perguntas: pode ser nenhuma\./]);
});

test("fatos e decisões: fato é escrito com link, sem pergunta", () => {
  exige(REGRA, fatoOuDecisao(), [
    /^\| \*\*Fato\*\* \| A resposta está no código, no `ENV\.md`, no card ou no Central docs \| Leia e escreva no documento, com o link\. Não pergunte, nem para confirmar \|$/m,
  ]);
  exige(START, decisoes(), [/pela seção "Fato ou decisão" de `eng\.start-rules\.md`/, /Os fatos que achou, cada um com o link/]);
});

test("fatos e decisões: só quatro assuntos viram pergunta, com sugestão e motivo", () => {
  exige(REGRA, fatoOuDecisao(), [
    /^\| \*\*Decisão\*\* \|.+\| Pergunte, com a sua sugestão e o motivo dela \|$/m,
    /\*\*Só quatro assuntos são decisão:\*\* escopo, prioridade, comportamento de produto e troca entre alternativas/,
    /Na dúvida entre fato e decisão\*\*, é decisão\./,
  ]);
  assert.doesNotMatch(read(REGRA), /Sempre pergunte sobre|sempre pergunte$/m, `${REGRA} manda perguntar sempre. ${DE_PROPOSITO}`);
});

test("fatos e decisões: sem decisão, o eng.start segue", () => {
  exige(START, decisoes(), [
    /^\*\*Nenhuma decisão muda o rumo\?\*\* Siga para a Fase 3 sem perguntar\. Não há número certo de perguntas: não invente uma\.$/m,
    /Mostre, em poucas linhas:\n\n1\. O que você entendeu da tarefa$/m,
  ]);
});

test("fatos e decisões: contradição entre código e card vira pergunta", () => {
  exige(REGRA, fatoOuDecisao(), [/\*\*O código e o card se contradizem:\*\* é decisão\. Mostre os dois lados, com o link de cada um, e pergunte qual vale\./]);
  exige(REGRA, fatoOuDecisao(), [/\*\*Defeito que já existia, e que o card não cita:\*\* é decisão de escopo\./, /\*\*Procurou e não achou:\*\* diga onde procurou e pergunte\. Não presuma\./]);
});

test("fatos e decisões: decisão respondida antes não é perguntada de novo", () => {
  exige(START, decisoes(), [
    /Pergunte agora só a decisão que muda o rumo da investigação\*\*/,
    /entra na seção 8 já respondida, com o status de "Status das questões", e não é perguntada de novo/,
    /As outras seguem o modo escolhido na Fase 0\.5/,
  ]);
});

test('fatos e decisões: "você decide" vira delegada, com a opção e o motivo', () => {
  exige(REGRA, status(), [
    /^\| `🤝 Delegada` \| A pessoa respondeu "você decide" \| ✅ "\(escolhida\)", demais ❌ \|.+o motivo em "Decisão adotada" \|$/m,
    /só nascem de uma resposta da pessoa\*\*, nunca do silêncio nem da aprovação do documento/,
  ]);
  exige(ARQUITETURA, secao(ARQUITETURA, "8. Questões em Aberto"), [/🤝 Delegada:.+a opção e o motivo/, /^\| Q1 \| \{.*🤝 Delegada.*\}/m]);
  exige(START, secao(START, "4.3 Questões em Aberto"), [/"Você decide" vira `🤝 Delegada`/]);
});

test("fatos e decisões: não querer decidir vira adiada, com a suposição escrita", () => {
  exige(REGRA, status(), [
    /^\| `⏸️ Adiada` \| A pessoa não quis decidir agora \| ✅ "\(assumida\)", demais 🔄 \|.+a suposição em "Decisão adotada" \|$/m,
    /A `⏸️ Adiada` não trava a tarefa:\*\* o trabalho segue com a suposição, e o PR a mostra/,
    /o critério que depende dela termina com `\(suposição da Qn\)`/,
    /Respondida depois da aprovação\*\*, ela conta como mudança do documento/,
  ]);
  exige(ARQUITETURA, secao(ARQUITETURA, "8. Questões em Aberto"), [/⏸️ Adiada:.+"Decisão adotada" traz a suposição/, /^\| Q1 \| \{.*⏸️ Adiada.*\}/m]);
  exige(PLANO, secao(PLANO, "Decisões Pendentes"), [/🤝 Delegada \\\| ⏸️ Adiada/, /adiada, a suposição \(⏸️\)/]);
  exige(START, secao(START, "4.3 Questões em Aberto"), [/"não quero decidir agora" vira `⏸️ Adiada`/]);
});

test("fatos e decisões: a decisão do Advisor continua Decidida", () => {
  exige(REGRA, status(), [
    /^\| `✅ Decidida` \| A pessoa escolheu uma opção, ou o Advisor decidiu \|/m,
    /A decisão do Advisor é `✅ Decidida`\*\*, nunca `🤝 Delegada`/,
  ]);
});

test("fatos e decisões: questão aberta é perguntada antes de gravar a aprovação", () => {
  const texto = secao(START, "5.2 Iteração");
  exige(START, texto, [
    /\*\*Questão ainda `🔄 Aberta`:\*\*.+pergunte cada uma antes de gravar a linha `Aprovado em:`/,
    /a opção assumida, a melhor alternativa, \*\*Você decide\*\* e \*\*Não quero decidir agora\*\*/,
    /Nenhuma resposta muda a opção assumida:\*\* escreva ou complete os critérios que só dependiam dela, grave a aprovação.+sem perguntar de novo/,
    /Alguma muda:\*\* ajuste o documento.+pergunta de aprovação de novo/,
    /Questão sem resposta:\*\* não grave a aprovação\. Silêncio não vira `⏸️ Adiada`/,
  ]);
  assert.ok(texto.indexOf("Questão ainda `🔄 Aberta`") < texto.indexOf("grave primeiro a linha"), DE_PROPOSITO);
});

test("fatos e decisões: o guia do eng.start explica as perguntas e os status", () => {
  exige(GUIA_START, secao(GUIA_START, "O que ele pergunta e o que ele lê"), [
    /Fato ele lê, decisão ele pergunta\./,
    /Não há número certo de perguntas\./,
    /^\| "Você decide" \| `🤝 Delegada` \|.+o motivo \|$/m,
    /^\| "Não quero decidir agora" \| `⏸️ Adiada` \|.+suposição.+PR \|$/m,
  ]);
});

test("ideias adiadas: o plano passa no validate com e sem a seção", () => {
  const opcoes = { architecture: ARQUITETURA_OK, template: read(PLANO) };
  const vazia = "## Ideias adiadas\n\nNenhuma.\n";
  const semSecao = PLANO_OK;
  assert.doesNotMatch(semSecao, /Ideias adiadas/, "o exemplo sem a seção não pode tê-la");
  for (const texto of [semSecao, `${semSecao}\n${vazia}`, `${semSecao}\n${IDEIAS}`]) {
    assert.deepEqual(erros(validatePlan(texto, opcoes)), [], texto.slice(-200));
    assert.equal(parsePlan(texto).tasks.length, parsePlan(semSecao).tasks.length, "a seção não pode virar tarefa");
  }
  const modelo = secao(PLANO, "Ideias adiadas");
  exige(PLANO, modelo, [/^Nenhuma\.$/m, /\| Ideia \| Tipo \| Surgiu em \| Por que ficou fora \|/, /`melhoria` ou `defeito`/]);
  assert.doesNotMatch(modelo, /\{/, `${PLANO}: a seção nasce válida, sem texto entre chaves. ${DE_PROPOSITO}`);
});

test("ideias adiadas: o documento curto passa no validate com a seção", () => {
  const curto = read("test/fixtures/validate/architecture-pequeno.md");
  const template = read(ARQUITETURA);
  const opcoes = { template, size: "pequeno" };
  const comIdeias = `${curto.trimEnd()}\n\n${IDEIAS}`;
  for (const texto of [curto, comIdeias]) {
    assert.deepEqual(erros(validateArchitecture(texto, opcoes)), []);
    assert.deepEqual(erros(validateSteps(texto, opcoes)), []);
  }
  // Documento grande, anterior à seção, continua válido.
  assert.deepEqual(erros(validateArchitecture(ARQUITETURA_OK, { template })), []);
  exige(ARQUITETURA, secao(ARQUITETURA, "Ideias adiadas (se aplicável)"), [/Só na tarefa pequena/, /^Nenhuma\.$/m]);
  exige(REGRA, secao(REGRA, "Documento por tamanho"), [/no `pequeno`, na seção "Ideias adiadas" do `architecture\.md`, depois dos passos/]);
  exige(EPLAN, read(EPLAN), [/As linhas de "Ideias adiadas" do `architecture\.md` vão para a mesma seção do `plan\.md`/, /os passos e as ideias dele deixam de valer/]);
  exige(WORK, secao(WORK, "Tarefa `pequeno`"), [/vão para "Ideias adiadas", depois dos passos/]);
});

test("ideias adiadas: o que ficou fora no eng.start já nasce na lista e não é perguntado de novo", () => {
  exige(REGRA_WORK, foraDoPlano(), [/O que a pessoa já deixou fora no `eng\.start`\*\* \(seção 8 ou "Não incluído"\) não é perguntado de novo/]);
  exige(EPLAN, secao(EPLAN, "Fase 3: Criação do Plano"), [/deixou para depois no `eng\.start`.+já entra em "Ideias adiadas", com a `Qn` em "Surgiu em"/]);
  exige(PLANO, secao(PLANO, "Ideias adiadas"), [/o que a pessoa deixou para depois no `eng\.start`/]);
});

test("ideias adiadas: melhoria vira uma linha e fica fora do commit", () => {
  exige(REGRA_WORK, foraDoPlano(), [
    /está no plano\? Se não está, não mexa no código\./,
    /^\| \*\*Melhoria:\*\* a tarefa fica pronta sem ela \| Escreva uma linha em "Ideias adiadas", na hora, e siga \|$/m,
    /Nenhum arquivo ou trecho da ideia entra no commit\.\*\* Se você já tinha começado a escrevê-la, tire o que escreveu, e só isso\./,
    /\*\*Sem `plan\.md` nem passos\*\* .+: a linha vai só na mensagem final\./,
  ]);
  exige(WORK, secao(WORK, "3.1 Implementar Código"), [/siga "Fora do plano" de `\$IDE\/rules-on-demand\/engineering\/eng\.work-rules\.md`/, /Melhoria vira uma linha em "Ideias adiadas" e fica fora do commit;/]);
  exige(WORK, secao(WORK, "6.2 Se Todas"), [/💡 Ideias adiadas/]);
  exige(REGRA_WORK, secao(REGRA_WORK, "Checklist de Conclusão de Fase"), [/Nada fora do plano no diff/]);
});

test("ideias adiadas: defeito antigo para em qualquer execução, com três destinos", () => {
  const texto = foraDoPlano();
  exige(REGRA_WORK, texto, [
    /^\| \*\*Defeito que já existia\*\*.+\| Pare e pergunte o destino \(abaixo\) \|$/m,
    /^\| \*\*Erro do código escrito nesta tarefa\*\* \| Corrija: faz parte dela \|$/m,
    /pergunte com `AskUserQuestion`, mesmo com "Todas de uma vez"/,
    /é o que não veio do código desta tarefa/,
    /A escolha é a aprovação dessa mudança/,
  ]);
  const opcoes = [...texto.matchAll(/^- \*\*(Registrar e seguir|Corrigir nesta tarefa|Parar aqui):\*\*/gm)].map((m) => m[1]);
  assert.deepEqual(opcoes, ["Registrar e seguir", "Corrigir nesta tarefa", "Parar aqui"], DE_PROPOSITO);
  exige(WORK, secao(WORK, "3.1 Implementar Código"), [/defeito que já existia para a execução e vai à pessoa na hora;/]);
  exige(WORK, secao(WORK, "1.3 Escolhas do início"), [/\*\*Em qualquer escolha\*\*.+um defeito que já existia \*\*param\*\*/]);
  exige(REGRA_WORK, secao(REGRA_WORK, "Pontos de Pausa"), [/Em qualquer escolha.+diante de um defeito que já existia/]);
  exige(TRANSICOES, read(TRANSICOES), [/a parada em questão nova em aberto ou em defeito que já existia/]);
});

test("ideias adiadas: o que a tarefa precisa para funcionar é questão em aberto", () => {
  exige(REGRA_WORK, foraDoPlano(), [
    /^\| \*\*Algo sem o qual a tarefa não funciona\*\*, seja melhoria ou defeito \| É questão em aberto, e não ideia adiada: pare e pergunte/m,
  ]);
  exige(WORK, secao(WORK, "3.1 Implementar Código"), [/; o que a tarefa precisa para funcionar é questão em aberto\.$/m]);
});

test("ideias adiadas: nenhuma issue é aberta pelo Jarvis", () => {
  exige(REGRA_WORK, foraDoPlano(), [/Nunca abra issue a partir de uma ideia adiada\./]);
  exige(WORK, secao(WORK, "⛔ NÃO FAÇA"), [/NÃO implemente o que não está no plano nem abra issue por isso/]);
});

test("ideias adiadas: anotar não pede nova aprovação", () => {
  const regra = secao(TRANSICOES, "Aprovação gravada").split("\n");
  for (const documento of ["architecture.md", "plan.md"]) {
    const [, , conta, naoConta] = regra.find((l) => l.startsWith(`| \`${documento}\` |`)).split("|");
    assert.match(naoConta, /inha em "Ideias adiadas"/, `${TRANSICOES}: ${documento}. ${DE_PROPOSITO}`);
    assert.doesNotMatch(conta, /Ideias adiadas/, `${TRANSICOES}: ${documento}. ${DE_PROPOSITO}`);
  }
  exige(REGRA_WORK, foraDoPlano(), [/Anotar não muda o que foi aprovado:\*\* a linha `Aprovado em:` fica como está/]);
});

test("ideias adiadas: o guia do eng.work explica as quatro situações", () => {
  exige(GUIA_WORK, secao(GUIA_WORK, "O que aparece no meio e não está no plano"), [
    /^\| Uma melhoria \|.+Nada dela entra no commit \|$/m,
    /^\| Um defeito que já existia \|.+Registrar e seguir.+Corrigir nesta tarefa.+Parar aqui/m,
    /^\| Algo sem o qual a tarefa não funciona \| Para e pergunta/m,
    /^\| Um erro do código que ele acabou de escrever \| Corrige \|$/m,
    /Ele não abre issue/,
  ]);
});

test("questões adiadas: o PR Brief lista cada uma com a suposição", () => {
  const brief = read(PRE_PR).split("\n## PR Brief\n")[1].split("```")[0];
  exige(PRE_PR, brief, [/^- Questões adiadas: \{Qn\}: \{questão\} — suposição adotada: \{suposição\} .*uma por questão `⏸️ Adiada` da seção 8.*sem nenhuma, omita a linha$/m]);
  exige("docs/engenharia/eng.pre-pr.md", read("docs/engenharia/eng.pre-pr.md"), [/\*\*questões adiadas\*\* do `architecture\.md`, cada uma com a suposição adotada/]);
});

test("questões adiadas: sem relatório, o eng.pr lê a seção 8", () => {
  exige(PR, secao(PR, "4.1 Gerar"), [
    /\*\*Sem o `gate-checklist\.md`\*\*, leia a seção 8 do `architecture\.md`.+`⏸️ Adiada`, liste cada uma na descrição: `Questões adiadas: \{Qn\}: \{questão\} — suposição adotada: \{suposição\}`/,
  ]);
  exige("docs/engenharia/eng.pr.md", read("docs/engenharia/eng.pr.md"), [/sem esse relatório, ele mesmo lista as questões adiadas/]);
});

test("ideias adiadas: a consolidação as leva à seção 9 e tira a implementada", () => {
  exige(CONSOLIDAR, secao(CONSOLIDAR, "Passo 5"), [/as 12 seções do template.+"Ideias adiadas" da sessão na seção 9 \(a que esta entrega implementou sai de lá\)/]);
  exige(CONSOLIDADOR, secao(CONSOLIDADOR, "Fontes"), [/`architecture\.md`.+na tarefa pequena, também "Ideias adiadas"/, /`plan\.md`.+"Ideias adiadas"/]);
  exige(CONSOLIDADOR, secao(CONSOLIDADOR, "O que você produz"), [/cada uma com o tipo e o card de origem/, /a que não é de nenhuma em especial fica na página principal desta entrega/, /tire a que esta entrega implementou, confirmada no código/]);
  exige(PAGINA, secao(PAGINA, "9. Fora do escopo"), [/\*\*Ideias adiadas:\*\* .*\{card de origem\}.*Tire a que já foi implementada/]);
  assert.equal(read(PAGINA).match(/^## \d+\. /gm).length, 12, `${PAGINA}: continuam 12 seções. ${DE_PROPOSITO}`);
});
