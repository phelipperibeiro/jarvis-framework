// Confere a consistência do critério de parada e da rodada incremental do /eng.pre-pr (#191, #195): o mesmo
// valor escrito em mais de um arquivo (rótulos da variante B e da pergunta do teto, teto de rodadas por urgência) e a numeração
// dos gates citada em três lugares do workflow. Confere também as perguntas de transição do eng.pr e do eng.work que outros
// comandos e guias repetem (#255, #268): a pergunta de merge, a oferta de documentação e as escolhas do início.
// Confere também o teste no navegador do fim do /eng.work (#275): o template do roteiro, a oferta da Fase 6.2 e o uso no /eng.pre-pr.
// Guarda só o texto (a prosa não tem teste de comportamento).
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(join(root, file), "utf8");

const PRE_PR = "workflows/engineering/eng.pre-pr.md";
const PRE_PR_RULES = "rules-on-demand/engineering/eng.pre-pr-rules.md";
const PRE_PR_RODADAS = "rules-on-demand/engineering/eng.pre-pr-rodadas-rules.md";
const TRANSITIONS = "rules-on-demand/engineering/eng.transitions-rules.md";
const CONTEXT_DETECT = "skills/jarvis-context-detect/SKILL.md";
const GUIA_PRE_PR = "docs/engenharia/eng.pre-pr.md";
const WORK = "workflows/engineering/eng.work.md";
const GUIA_PR = "docs/engenharia/eng.pr.md";
const GUIA_WORK = "docs/engenharia/eng.work.md";

// A mensagem de falha diz que o valor é guardado de propósito: mudar num arquivo pede mudar nos outros e no teste.
const DE_PROPOSITO =
  "O critério de parada do pre-pr é guardado de propósito (#191): ao mudá-lo, atualize os outros arquivos e test/pre-pr-criterio.test.js junto.";

// Trecho entre o título `de` e o próximo título do mesmo nível (ou o fim do arquivo). A mensagem diz qual decisão
// o título guarda (padrão: o critério de parada do pre-pr).
function secao(texto, titulo, mensagem = DE_PROPOSITO) {
  const linhas = texto.split("\n");
  const inicio = linhas.findIndex((l) => l === titulo);
  assert.notEqual(inicio, -1, `seção não encontrada: ${titulo}. ${mensagem}`);
  const nivel = titulo.match(/^#+/)[0];
  const fim = linhas.findIndex(
    (l, i) => i > inicio && new RegExp(`^#{1,${nivel.length}} `).test(l)
  );
  return linhas.slice(inicio, fim === -1 ? undefined : fim).join("\n");
}

test("os rótulos da variante B na tabela de transições são os mesmos do fechamento", () => {
  const linha = read(TRANSITIONS)
    .split("\n")
    .find((l) => l.startsWith("| `eng.pre-pr` |") && l.includes("Variante B"));
  assert.ok(linha, `${TRANSITIONS} sem a linha da variante B do eng.pre-pr. ${DE_PROPOSITO}`);
  const celulas = linha.split("|").map((c) => c.trim());
  const rotulos = celulas[celulas.length - 2]
    .split(" · ")
    .map((r) => r.replace(/\s*\(como hoje\)$/, "").trim());
  assert.equal(
    rotulos.length,
    4,
    `${TRANSITIONS}: a variante B deveria ter 4 opções. ${DE_PROPOSITO}`
  );
  // Só o trecho da variante B: "Só gerar o relatório" também é opção da variante A.
  const fechamento = secao(read(PRE_PR_RULES), "## Fechamento");
  const inicio = fechamento.indexOf("**Variante B.**");
  assert.notEqual(inicio, -1, `${PRE_PR_RULES}: o Fechamento sem "**Variante B.**". ${DE_PROPOSITO}`);
  const fim = fechamento.indexOf("   Grave as decisões", inicio);
  const varianteB = fechamento.slice(inicio, fim === -1 ? undefined : fim);
  const opcoes = varianteB.split("\n").filter((l) => /^ {3}- \*\*/.test(l));
  assert.equal(
    opcoes.length,
    rotulos.length,
    `${PRE_PR_RULES}: a variante B tem ${opcoes.length} opções, a tabela de transições tem ${rotulos.length}. ${DE_PROPOSITO}`
  );
  // Mesma ordem nos dois arquivos: a ordem é decisão de produto (#191 e #259: Aceitar, depois Corrigir e seguir).
  rotulos.forEach((rotulo, i) => {
    assert.ok(
      opcoes[i].includes(`**${rotulo}`),
      `${PRE_PR_RULES}: a ${i + 1}ª opção da variante B deveria ser "${rotulo}", como na tabela de transições. ${DE_PROPOSITO}`
    );
  });
});

test("os rótulos da pergunta do teto na tabela de transições são os mesmos do fechamento", () => {
  const linha = read(TRANSITIONS)
    .split("\n")
    .find((l) => l.startsWith("| `eng.pre-pr` |") && l.includes("Teto de rodadas atingido"));
  assert.ok(linha, `${TRANSITIONS} sem a linha da pergunta do teto do eng.pre-pr. ${DE_PROPOSITO}`);
  const celulas = linha.split("|").map((c) => c.trim());
  const rotulos = celulas[celulas.length - 2]
    .split(" · ")
    .map((r) => r.replace(/\s*\(como hoje\)$/, "").trim());
  assert.equal(
    rotulos.length,
    3,
    `${TRANSITIONS}: a pergunta do teto deveria ter 3 opções. ${DE_PROPOSITO}`
  );
  // Só o bloco da pergunta do teto: os rótulos das variantes A e B ficam de fora.
  const fechamento = secao(read(PRE_PR_RULES), "## Fechamento");
  const inicio = fechamento.indexOf("**Pergunta do teto.**");
  assert.notEqual(inicio, -1, `${PRE_PR_RULES}: o Fechamento sem "**Pergunta do teto.**". ${DE_PROPOSITO}`);
  const fim = fechamento.indexOf("   Grave a escolha", inicio);
  const bloco = fechamento.slice(inicio, fim === -1 ? undefined : fim);
  const opcoes = bloco.split("\n").filter((l) => /^ {3}- \*\*/.test(l));
  assert.equal(
    opcoes.length,
    rotulos.length,
    `${PRE_PR_RULES}: a pergunta do teto tem ${opcoes.length} opções, a tabela de transições tem ${rotulos.length}. ${DE_PROPOSITO}`
  );
  for (const rotulo of rotulos) {
    assert.ok(
      opcoes.some((l) => l.includes(`**${rotulo}`)),
      `${PRE_PR_RULES}: a pergunta do teto não tem a opção "${rotulo}" da tabela de transições. ${DE_PROPOSITO}`
    );
  }
  const pergunta = "Teto de {T} rodadas da urgência `{u}` atingido. Como seguir?";
  for (const arquivo of [PRE_PR_RULES, TRANSITIONS]) {
    assert.ok(
      read(arquivo).includes(pergunta),
      `${arquivo} sem a pergunta do teto "${pergunta}". ${DE_PROPOSITO}`
    );
  }
});

test("a variante B tem os rótulos de cada caso e a condição dela é a mesma na rule e nas transições", () => {
  const fechamento = secao(read(PRE_PR_RULES), "## Fechamento");
  for (const rotulo of [
    "Aceitar as 🟡 e as ⚪ e seguir para o PR",
    "Aceitar as ⚪ e decidir as 🟡 uma a uma",
    "Decidir as 🟡 uma a uma",
    "Corrigir as 🟡 e as ⚪ e seguir para o PR",
    "Corrigir as 🟡 e seguir para o PR",
  ]) {
    assert.ok(
      fechamento.includes(rotulo),
      `${PRE_PR_RULES}: a variante B sem o rótulo "${rotulo}". ${DE_PROPOSITO}`
    );
  }
  for (const arquivo of [PRE_PR_RULES, TRANSITIONS]) {
    assert.ok(
      read(arquivo).includes("com o critério de parada atingido"),
      `${arquivo}: a condição da variante B sem "com o critério de parada atingido". ${DE_PROPOSITO}`
    );
  }
});

test('o modelo do relatório e a regra das rodadas usam o "(item N)" que a rodada incremental lê', () => {
  assert.match(
    read(PRE_PR),
    /^\| 1 \| \{o que falta ou está errado\} \(item \{N\}\) \|/m,
    `${PRE_PR}: a linha do modelo da tabela de lacunas sem "(item {N})". ${DE_PROPOSITO}`
  );
  assert.ok(
    read(PRE_PR_RODADAS).includes("(não reavaliada nesta rodada) (item N)"),
    `${PRE_PR_RODADAS}: a cópia das pendentes sem o formato "(não reavaliada nesta rodada) (item N)". ${DE_PROPOSITO}`
  );
  assert.ok(
    read(PRE_PR).includes("(item N)"),
    `${PRE_PR} sem "(item N)". ${DE_PROPOSITO}`
  );
});

test("a opção \"Corrigir … e seguir para o PR\" (#259): linha do PR Brief, rule, guia e o atalho pelo /eng.work", () => {
  const prePr = read(PRE_PR);
  const regra = read(PRE_PR_RULES);
  // A linha do modelo do PR Brief, gravada antes do /eng.work: "Mandadas corrigir" vale mesmo se ele parar.
  assert.match(
    prePr,
    /^- Mandadas corrigir depois da rodada \{N\}, sem nova rodada do pre-pr: \{lista\}/m,
    `${PRE_PR}: o modelo do PR Brief sem a linha "Mandadas corrigir … sem nova rodada do pre-pr". ${DE_PROPOSITO}`
  );
  // A rule e o guia citam a opção.
  assert.ok(
    read(PRE_PR_RULES).includes("Corrigir … e seguir para o PR"),
    `${PRE_PR_RULES} sem a opção "Corrigir … e seguir para o PR". ${DE_PROPOSITO}`
  );
  for (const rotulo of ["Corrigir as ⚪ e seguir para o PR", "Corrigir as 🟡 e as ⚪ e seguir para o PR"]) {
    assert.ok(read(GUIA_PRE_PR).includes(rotulo), `${GUIA_PRE_PR} sem "${rotulo}". ${DE_PROPOSITO}`);
  }
  // O atalho depende de rótulos do /eng.work: a opção "Rodar o /eng.pr" do "Depois do work" e a retomada, que troca só essa escolha.
  const work = read(WORK);
  const depois = work.split("\n").find((l) => l.startsWith("| **Depois do work** |"));
  assert.ok(depois, `${WORK} sem a linha "Depois do work" da 1.3. ${DE_PROPOSITO}`);
  assert.ok(
    depois.includes("**Rodar o `/eng.pr`**"),
    `${WORK}: o "Depois do work" sem a opção "Rodar o \`/eng.pr\`", que o atalho do pre-pr cita. ${DE_PROPOSITO}`
  );
  assert.ok(
    work.includes("troca só aquela, no cabeçalho, e mantém as outras"),
    `${WORK}: a retomada não troca o "Depois do work" pela instrução do pre-pr. ${DE_PROPOSITO}`
  );
  assert.ok(
    regra.includes("troca a escolha gravada no \"Depois do work\" por \"Rodar o `/eng.pr`\" e mantém as outras, sem perguntar"),
    `${PRE_PR_RULES}: a opção nova sem dizer que o /eng.work troca o "Depois do work" para "Rodar o \`/eng.pr\`". ${DE_PROPOSITO}`
  );
});

test("os textos de decisão da variante B estão na rule", () => {
  for (const texto of [
    "👍 Aceitar: aceito no fechamento da rodada {N}",
    "👍 Aceitar: teto de rodadas atingido na rodada {N}",
    "sem nova rodada do pre-pr",
  ]) {
    assert.ok(read(PRE_PR_RULES).includes(texto), `${PRE_PR_RULES} sem "${texto}". ${DE_PROPOSITO}`);
  }
});

test("o registro da escolha no teto e das rodadas além do teto é o mesmo no workflow e na rule", () => {
  for (const texto of ["escolha no teto:", "além do teto, por decisão da pessoa"]) {
    for (const arquivo of [PRE_PR, PRE_PR_RULES]) {
      assert.ok(read(arquivo).includes(texto), `${arquivo} sem "${texto}". ${DE_PROPOSITO}`);
    }
  }
  // O PR Brief e o Resumo do modelo registram as duas coisas.
  const modelo = read(PRE_PR);
  assert.match(
    modelo,
    /^Critério de parada: .*escolha no teto: .*além do teto, por decisão da pessoa/m,
    `${PRE_PR}: a linha do Resumo sem a escolha no teto e as rodadas além do teto. ${DE_PROPOSITO}`
  );
  assert.match(
    modelo,
    /^- Rodadas do pre-pr: .*além do teto, por decisão da pessoa/m,
    `${PRE_PR}: o PR Brief sem as rodadas além do teto. ${DE_PROPOSITO}`
  );
});

test("cada área da tabela da rodada incremental é uma área do modelo do relatório", () => {
  const texto = read(PRE_PR);
  const modelo = texto.match(/^### \{Área: (.+)\}$/m);
  assert.ok(modelo, `${PRE_PR}: o modelo sem "### {Área: …}". ${DE_PROPOSITO}`);
  const areas = new Set(modelo[1].split(" | ").map((a) => a.trim()));
  const linhas = secao(read(PRE_PR_RODADAS), "### Rodada incremental")
    .split("\n")
    .filter((l) => /^\s*\| [^|]*\(\d+\) \|/.test(l));
  assert.ok(linhas.length > 0, `${PRE_PR_RODADAS}: a tabela da rodada incremental sumiu. ${DE_PROPOSITO}`);
  for (const linha of linhas) {
    const area = linha.split("|")[2].trim();
    assert.ok(
      areas.has(area),
      `${PRE_PR_RODADAS}: a área "${area}" da rodada incremental não está no modelo do relatório. ${DE_PROPOSITO}`
    );
  }
});

test("o teto de rodadas por urgência é o mesmo na rule e no guia, com as urgências do context.md", () => {
  const daRule = read(PRE_PR_RULES).match(/`alta` (\d+) · `normal` (\d+) · `baixa` (\d+)/);
  const doGuia = read(GUIA_PRE_PR).match(/alta (\d+), normal (\d+), baixa (\d+)/);
  assert.ok(
    daRule,
    `${PRE_PR_RULES} sem o teto "\`alta\` N · \`normal\` N · \`baixa\` N". ${DE_PROPOSITO}`
  );
  assert.ok(doGuia, `${GUIA_PRE_PR} sem o teto "alta N, normal N, baixa N". ${DE_PROPOSITO}`);
  assert.deepEqual(
    doGuia.slice(1),
    daRule.slice(1),
    `teto diferente entre a rule e o guia. ${DE_PROPOSITO}`
  );
  // O teto é lido do campo `urgencia` do context.md, gerado pelo jarvis-context-detect.
  assert.match(
    read(CONTEXT_DETECT),
    /urgencia: \[alta\|normal\|baixa\]/,
    `${CONTEXT_DETECT}: o campo urgencia mudou de valores; o teto do pre-pr depende deles. ${DE_PROPOSITO}`
  );
});

test("a numeração dos gates é a mesma na lista, na tabela de chamadas e na tabela da rodada incremental", () => {
  const texto = read(PRE_PR);
  const lista = secao(texto, "## Gates (revisão)")
    .split("\n")
    .map((l) => l.match(/^(\d+)\. /))
    .filter(Boolean)
    .map((m) => Number(m[1]));
  const esperado = lista.map((_, i) => i + 1);
  assert.deepEqual(
    lista,
    esperado,
    `${PRE_PR}: a lista de gates não vai de 1 a N em ordem. ${DE_PROPOSITO}`
  );

  const chamadas = [...texto.matchAll(/^\| Gates › item (\d+) \|/gm)].map((m) => Number(m[1]));
  assert.deepEqual(
    [...chamadas].sort((a, b) => a - b),
    esperado,
    `${PRE_PR}: a tabela de chamadas não cita cada gate da lista uma vez ("Gates › item N"). ${DE_PROPOSITO}`
  );

  const incremental = secao(read(PRE_PR_RODADAS), "### Rodada incremental")
    .split("\n")
    .filter((l) => /^\s*\| [^|]*\((\d+)\) \|/.test(l))
    .map((l) => Number(l.match(/\((\d+)\) \|/)[1]));
  assert.deepEqual(
    [...incremental].sort((a, b) => a - b),
    esperado,
    `${PRE_PR_RODADAS}: a tabela da rodada incremental não cobre cada gate da lista uma vez ("Gate (N)"). ${DE_PROPOSITO}`
  );
});

// A pergunta de merge do fim do eng.pr (#255, #268): o --force (o caminho mais usado) em primeiro, o "como hoje"
// presente e o "rodo depois" por último, mostrando os dois comandos.
const MERGE_FORCE =
  "As opções da pergunta de merge do eng.pr são guardadas de propósito (#255, #268): ao mudá-las, atualize a eng.transitions-rules.md, o workflows/engineering/eng.pr.md, o guia docs/engenharia/eng.pr.md e este teste junto.";
const RODO_DEPOIS = "Sim, mas rodo o `/eng.spec-consolidate` depois";

test("a pergunta de merge do eng.pr tem o --force primeiro e o \"rodo depois\" por último, com os mesmos rótulos no workflow (#255, #268)", () => {
  const linha = read(TRANSITIONS)
    .split("\n")
    .find((l) => l.startsWith("| `eng.pr` | Fim |") && l.includes("aprovado e mergeado"));
  assert.ok(linha, `${TRANSITIONS} sem a linha da pergunta de merge do eng.pr. ${MERGE_FORCE}`);
  const celulas = linha.split("|").map((c) => c.trim());
  const opcoes = celulas[celulas.length - 2].split(" · ").map((o) => o.trim());
  assert.equal(opcoes.length, 4, `${TRANSITIONS}: a pergunta de merge deveria ter 4 opções. ${MERGE_FORCE}`);
  assert.match(opcoes[0], /--force/, `a primeira opção da pergunta de merge deve ser a do --force. ${MERGE_FORCE}`);
  assert.equal(
    opcoes[1],
    "Ainda não (como hoje)",
    `a segunda opção da pergunta de merge deve ser "Ainda não (como hoje)", o fluxo de quem não escolhe. ${MERGE_FORCE}`
  );
  assert.equal(opcoes[3], RODO_DEPOIS, `a última opção da pergunta de merge deve ser "${RODO_DEPOIS}". ${MERGE_FORCE}`);
  // No workflow, as 4 opções aparecem como `**{opção}:**`, na mesma ordem da tabela.
  const workflow = read("workflows/engineering/eng.pr.md");
  const posicoes = opcoes.map((opcao) => {
    const i = workflow.indexOf(`**${opcao}:**`);
    assert.ok(i >= 0, `workflows/engineering/eng.pr.md sem a opção "${opcao}" da tabela. ${MERGE_FORCE}`);
    return i;
  });
  assert.deepEqual(
    [...posicoes].sort((x, y) => x - y),
    posicoes,
    `workflows/engineering/eng.pr.md: as opções da pergunta de merge estão fora da ordem da tabela. ${MERGE_FORCE}`
  );
  // O "rodo depois" mostra os dois comandos, para a pessoa copiar o que vai usar (Q1 da #268).
  const rodoDepois = workflow.split("\n").find((l) => l.includes(`**${RODO_DEPOIS}:**`));
  for (const comando of ["`/eng.spec-consolidate {TASK_MANAGER_KEY}`", "`/eng.spec-consolidate {TASK_MANAGER_KEY} --force`"]) {
    assert.ok(
      rodoDepois.includes(comando),
      `workflows/engineering/eng.pr.md: a opção "${RODO_DEPOIS}" sem o comando ${comando}. ${MERGE_FORCE}`
    );
  }
  // O guia do /eng.pr lista as 4 opções como `**{opção}**`, na mesma ordem da tabela.
  const guia = read(GUIA_PR);
  const noGuia = opcoes.map((opcao) => {
    const i = guia.indexOf(`**${opcao}**`);
    assert.ok(i >= 0, `${GUIA_PR} sem a opção "**${opcao}**" da pergunta de merge. ${MERGE_FORCE}`);
    return i;
  });
  assert.deepEqual(
    [...noGuia].sort((x, y) => x - y),
    noGuia,
    `${GUIA_PR}: as opções da pergunta de merge estão fora da ordem da tabela. ${MERGE_FORCE}`
  );
});

// A oferta de documentação do fim do eng.work (#268): o "Sim" é a primeira opção e o padrão, e a oferta nem é feita
// quando o diff já altera o guia de uso do repositório.
const OFERTA_DOCS =
  "A oferta de documentação do eng.work é guardada de propósito (#268): ao mudá-la, atualize a eng.transitions-rules.md, o workflows/engineering/eng.work.md, o guia docs/engenharia/eng.work.md e este teste junto.";

test("a oferta de documentação do eng.work tem o \"Sim\" primeiro e só aparece quando o diff não altera o guia (#268)", () => {
  const linha = read(TRANSITIONS)
    .split("\n")
    .find((l) => l.startsWith("| `eng.work` | Fim (Fase 6.2") && l.includes("documentação do projeto"));
  assert.ok(linha, `${TRANSITIONS} sem a linha da oferta de documentação do eng.work. ${OFERTA_DOCS}`);
  const celulas = linha.split("|").map((c) => c.trim());
  const opcoes = celulas[celulas.length - 2].split(" · ").map((o) => o.trim());
  assert.deepEqual(
    opcoes,
    ["Sim, gerar ou atualizar agora", "Não, seguir sem atualizar (como hoje)"],
    `${TRANSITIONS}: a oferta de documentação deveria ter o "Sim" primeiro e o "Não" depois. ${OFERTA_DOCS}`
  );
  // No workflow, as opções aparecem como `**{opção}**`, na mesma ordem, e o "Sim" é o padrão.
  const work = read(WORK);
  const sim = work.indexOf("**Sim, gerar ou atualizar agora** (padrão)");
  const nao = work.indexOf("**Não, seguir sem atualizar (como hoje)**");
  assert.ok(sim >= 0, `${WORK} sem "**Sim, gerar ou atualizar agora** (padrão)". ${OFERTA_DOCS}`);
  assert.ok(nao > sim, `${WORK}: o "Não, seguir sem atualizar (como hoje)" deveria vir depois do "Sim". ${OFERTA_DOCS}`);
  // A regra de não fazer a oferta, a base remota da conferência (a local pode estar atrás e trazer outros PRs)
  // e a linha que substitui a oferta na mensagem final.
  for (const trecho of [
    "o `CHANGELOG` sozinho não conta",
    "git fetch origin {Branch base}",
    "origin/{Branch base}...HEAD",
    "📚 Documentação: já atualizada nesta entrega",
  ]) {
    assert.ok(work.includes(trecho), `${WORK} sem "${trecho}" (regra de não fazer a oferta). ${OFERTA_DOCS}`);
  }
  // A regra 1 da tabela de transições ("a opção padrão mantém o fluxo atual") registra a exceção da oferta.
  assert.ok(
    read(TRANSITIONS).includes("Exceção: na oferta de documentação do `eng.work`"),
    `${TRANSITIONS}: a regra 1 sem a exceção da oferta de documentação (o padrão é o Sim). ${OFERTA_DOCS}`
  );
  // O guia do /eng.work diz o mesmo: o Sim como padrão e a regra de não fazer a oferta.
  const guia = read(GUIA_WORK);
  for (const trecho of ["**Sim** como padrão", "o `CHANGELOG` sozinho não conta"]) {
    assert.ok(guia.includes(trecho), `${GUIA_WORK} sem "${trecho}" (oferta de documentação). ${OFERTA_DOCS}`);
  }
});

// As escolhas do início do eng.work (#268): "Execução das fases" tem 4 opções (a quarta, em lotes, é da #310) e
// "Commits" tem 3, com as de
// "tarefa a tarefa" no meio e o padrão (como hoje) em primeiro, iguais na tabela, no workflow e no plan-template.
const ESCOLHAS_INICIO =
  "As escolhas do início do eng.work são guardadas de propósito (#268): ao mudá-las, atualize a eng.transitions-rules.md, o workflows/engineering/eng.work.md (Fase 1.3 e o ciclo por tarefa), a eng.work-rules.md, o guia docs/engenharia/eng.work.md, o templates/engineering/plan-template.md e este teste junto.";

test("as escolhas do início do eng.work oferecem tarefa a tarefa e um por tarefa, na mesma ordem na tabela e no workflow (#268)", () => {
  const transicoes = read(TRANSITIONS).split("\n");
  const work = read(WORK).split("\n");
  const guia = read(GUIA_WORK).split("\n");
  const perguntas = [
    {
      tabela: "| `eng.work` | Início | Execução |",
      workflow: "| **Execução das fases** |",
      noGuia: "| Execução |",
      rotulos: ["Fase a fase, com aprovação (como hoje)", "Tarefa a tarefa, com aprovação", "Todas de uma vez", "Todas de uma vez, em lotes ({K} lotes)"],
    },
    {
      tabela: "| `eng.work` | Início | Commits |",
      workflow: "| **Commits** |",
      noGuia: "| Commits |",
      rotulos: ["Um por fase (como hoje)", "Um por tarefa", "Um commit só ao final"],
    },
    {
      // Na tabela e no guia, o "Fluxo normal" continua com a explicação dentro do parêntese.
      tabela: "| `eng.work` | Início | Depois do work |",
      workflow: "| **Depois do work** |",
      noGuia: "| Depois do work |",
      rotulos: ["Rodar o `/eng.pre-pr`", "Rodar o `/eng.pr`", "Fluxo normal (como hoje"],
      noWorkflow: ["Rodar o `/eng.pre-pr`", "Rodar o `/eng.pr`", "Fluxo normal (como hoje)"],
    },
  ];
  for (const { tabela, workflow, noGuia, rotulos, noWorkflow = rotulos } of perguntas) {
    const linha = transicoes.find((l) => l.startsWith(tabela));
    assert.ok(linha, `${TRANSITIONS} sem a linha "${tabela}". ${ESCOLHAS_INICIO}`);
    const celulas = linha.split("|").map((c) => c.trim());
    const opcoes = celulas[celulas.length - 2].split(" · ").map((o) => o.trim());
    assert.equal(opcoes.length, rotulos.length, `${TRANSITIONS}: "${tabela}" deveria ter ${rotulos.length} opções. ${ESCOLHAS_INICIO}`);
    // "Todas de uma vez" traz o parêntese do limite na tabela: a opção começa pelo rótulo.
    rotulos.forEach((rotulo, i) =>
      assert.ok(opcoes[i].startsWith(rotulo), `${TRANSITIONS}: a opção ${i + 1} de "${tabela}" deveria ser "${rotulo}". ${ESCOLHAS_INICIO}`)
    );
    // Na Fase 1.3 do workflow, cada rótulo aparece como `**{rótulo}**`, na mesma ordem.
    const linhaWork = work.find((l) => l.startsWith(workflow));
    assert.ok(linhaWork, `${WORK} sem a linha "${workflow}" da Fase 1.3. ${ESCOLHAS_INICIO}`);
    const posicoes = noWorkflow.map((rotulo) => {
      const i = linhaWork.indexOf(`**${rotulo}**`);
      assert.ok(i >= 0, `${WORK}: "${workflow}" sem a opção "**${rotulo}**". ${ESCOLHAS_INICIO}`);
      return i;
    });
    assert.deepEqual(
      [...posicoes].sort((x, y) => x - y),
      posicoes,
      `${WORK}: as opções de "${workflow}" estão fora da ordem da tabela. ${ESCOLHAS_INICIO}`
    );
    // No guia do /eng.work, a linha da pergunta traz os mesmos rótulos, na mesma ordem.
    const linhaGuia = guia.find((l) => l.startsWith(noGuia));
    assert.ok(linhaGuia, `${GUIA_WORK} sem a linha "${noGuia}". ${ESCOLHAS_INICIO}`);
    const noTextoGuia = rotulos.map((rotulo) => {
      const i = linhaGuia.indexOf(rotulo);
      assert.ok(i >= 0, `${GUIA_WORK}: "${noGuia}" sem a opção "${rotulo}". ${ESCOLHAS_INICIO}`);
      return i;
    });
    assert.deepEqual(
      [...noTextoGuia].sort((x, y) => x - y),
      noTextoGuia,
      `${GUIA_WORK}: as opções de "${noGuia}" estão fora da ordem da tabela. ${ESCOLHAS_INICIO}`
    );
  }
  // O ciclo por tarefa: a retomada (1.2, que remete ao fim da 1.3) e as pausas (2.2 e 6.1) citam "Tarefa a tarefa";
  // a 1.3 cita a {fase}.T; o commit (5.3), "Um por tarefa".
  const textoWork = work.join("\n");
  const ciclo = [
    ["### 1.2 Identificar Fase Atual", "Tarefa a tarefa"],
    ["### 1.3 Escolhas do início (`eng.transitions-rules.md`)", "{fase}.T"],
    ["### 2.2 Aguardar Aprovação", "Tarefa a tarefa"],
    ["### 5.3 Commit da Fase ou da Tarefa (GitFlow)", "Um por tarefa"],
    ["### 6.1 Se Houver Mais Fases", "Tarefa a tarefa"],
  ];
  for (const [titulo, opcao] of ciclo) {
    assert.ok(
      secao(textoWork, titulo, ESCOLHAS_INICIO).includes(opcao),
      `${WORK}: a seção "${titulo}" não cita "${opcao}" (ciclo por tarefa). ${ESCOLHAS_INICIO}`
    );
  }
  // A tabela "Quando sai o commit" da 1.3: as três formas de commit nas colunas e uma linha por execução.
  const escolhas = secao(textoWork, "### 1.3 Escolhas do início (`eng.transitions-rules.md`)", ESCOLHAS_INICIO)
    .split("\n")
    .map((l) => l.trim());
  assert.ok(
    escolhas.includes("| Execução | Um por fase | Um por tarefa | Um commit só ao final |"),
    `${WORK}: a 1.3 sem o cabeçalho da tabela "Quando sai o commit" (Execução × Um por fase, Um por tarefa, Um commit só ao final). ${ESCOLHAS_INICIO}`
  );
  for (const execucao of ["Fase a fase", "Tarefa a tarefa", "Todas de uma vez"]) {
    assert.ok(
      escolhas.some((l) => l.startsWith(`| ${execucao} |`)),
      `${WORK}: a tabela "Quando sai o commit" da 1.3 sem a linha "${execucao}". ${ESCOLHAS_INICIO}`
    );
  }
  // O guia do /eng.work explica quando sai o commit em cada forma de commit (a lista resume a tabela da 1.3).
  const textoGuia = guia.join("\n");
  for (const trecho of ["Quando sai o commit", "**Um por fase:**", "**Um por tarefa:**", "**Um commit só ao final:**"]) {
    assert.ok(textoGuia.includes(trecho), `${GUIA_WORK} sem "${trecho}" (quando sai o commit). ${ESCOLHAS_INICIO}`);
  }
  // O cabeçalho do plan-template grava os valores novos.
  const cabecalho = read("templates/engineering/plan-template.md")
    .split("\n")
    .find((l) => l.startsWith("> **Execução:**"));
  assert.ok(cabecalho, `templates/engineering/plan-template.md sem o cabeçalho "Execução:". ${ESCOLHAS_INICIO}`);
  // "rodar /eng.pr" com limite: o texto também aparece dentro de "rodar /eng.pre-pr".
  for (const valor of [/tarefa a tarefa/, /um por tarefa/, /rodar \/eng\.pre-pr/, /rodar \/eng\.pr(?!e)/, /fluxo normal/]) {
    assert.match(cabecalho, valor, `templates/engineering/plan-template.md: o cabeçalho sem ${valor}. ${ESCOLHAS_INICIO}`);
  }
  // A regra do eng.work cita as opções novas (ela governa o agente).
  const regra = read("rules-on-demand/engineering/eng.work-rules.md");
  for (const rotulo of ["Tarefa a tarefa", "Um por tarefa"]) {
    assert.ok(regra.includes(rotulo), `rules-on-demand/engineering/eng.work-rules.md sem "${rotulo}". ${ESCOLHAS_INICIO}`);
  }
});

// O teste no navegador do fim do /eng.work (#275) é guardado de propósito: o template, a oferta da 6.2 e o pre-pr
// repetem os mesmos rótulos.
const TESTE_NAVEGADOR =
  "O teste no navegador é guardado de propósito (#275): ao mudá-lo, atualize o template, o eng.work, o eng.pre-pr, os guias e test/pre-pr-criterio.test.js junto.";
const TEMPLATE_TESTE = "templates/engineering/teste-manual-template.md";

test("teste no navegador: o template tem ambiente, cenários com resultado e evidência, e limpeza com confirmação", () => {
  const texto = read(TEMPLATE_TESTE);
  for (const titulo of [
    "## Ambiente",
    "## Cenários",
    "## Limpeza",
    "## Falhas e próximos passos",
  ]) {
    assert.ok(
      texto.includes(`\n${titulo}\n`),
      `${TEMPLATE_TESTE} sem a seção "${titulo}". ${TESTE_NAVEGADOR}`
    );
  }
  for (const resultado of ["✅ Passou", "⚠️ Passou com ressalva", "❌ Falhou"]) {
    assert.ok(
      texto.includes(resultado),
      `${TEMPLATE_TESTE} sem o resultado "${resultado}". ${TESTE_NAVEGADOR}`
    );
  }
  assert.ok(
    texto.includes("**Evidência:**"),
    `${TEMPLATE_TESTE} sem a evidência do cenário. ${TESTE_NAVEGADOR}`
  );
  assert.ok(
    texto.includes("banco não conferido"),
    `${TEMPLATE_TESTE} sem "banco não conferido". ${TESTE_NAVEGADOR}`
  );
  const limpeza = texto.split("\n## Limpeza\n")[1].split("\n## ")[0];
  assert.match(
    limpeza,
    /A aprovação do roteiro não vale para a limpeza/,
    `${TEMPLATE_TESTE}: a limpeza sem a confirmação própria antes de apagar. ${TESTE_NAVEGADOR}`
  );
  assert.match(
    texto,
    /Nenhuma senha neste arquivo/,
    `${TEMPLATE_TESTE} sem a trava de senha. ${TESTE_NAVEGADOR}`
  );
});

const SIM_TESTE = "Sim, montar os cenários e testar no navegador";
const NAO_TESTE = "Não, seguir sem testar (como hoje)";

test("teste no navegador: a oferta do eng.work vem antes da de documentação, só com frontend, iguais na regra, no workflow e no guia", () => {
  const transicoes = read(TRANSITIONS);
  const linhas = transicoes.split("\n").filter((l) => l.startsWith("| `eng.work` | Fim (Fase 6.2"));
  const linha = linhas.find((l) => l.includes("no navegador"));
  assert.ok(
    linha,
    `${TRANSITIONS} sem a linha da oferta de teste no navegador. ${TESTE_NAVEGADOR}`
  );
  assert.ok(
    linhas.indexOf(linha) < linhas.findIndex((l) => l.includes("documentação do projeto")),
    `${TRANSITIONS}: a oferta de teste deveria vir antes da de documentação. ${TESTE_NAVEGADOR}`
  );
  const celulas = linha.split("|").map((c) => c.trim());
  assert.deepEqual(
    celulas[celulas.length - 2].split(" · ").map((o) => o.trim()),
    [SIM_TESTE, NAO_TESTE],
    `${TRANSITIONS}: a oferta de teste com o "Sim" primeiro e o "como hoje" por último. ${TESTE_NAVEGADOR}`
  );
  assert.match(
    celulas[2],
    /frontend/,
    `${TRANSITIONS}: a oferta de teste sem a condição de frontend. ${TESTE_NAVEGADOR}`
  );
  // Regra 5: o teste-manual.md entra no consolidado de links depois do plan.md e do proofs.md.
  assert.ok(
    /`plan\.md`, `proofs\.md`[^`]*(`[^`]+`[^`]*){0,2}, `teste-manual\.md`/.test(transicoes),
    `${TRANSITIONS}: a regra 5 sem o teste-manual.md depois do plan.md. ${TESTE_NAVEGADOR}`
  );

  // No workflow: a oferta antes da de documentação, com os mesmos rótulos e as travas.
  const work = read(WORK);
  const oferta = work.indexOf("**Oferta de teste no navegador");
  const docs = work.indexOf("**Oferta de Documentação");
  assert.ok(
    oferta >= 0 && oferta < docs,
    `${WORK}: a oferta de teste deveria vir antes da de documentação. ${TESTE_NAVEGADOR}`
  );
  const trecho = work.slice(oferta, docs);
  const sim = trecho.indexOf(`**${SIM_TESTE}**`);
  const nao = trecho.indexOf(`**${NAO_TESTE}**`);
  assert.ok(
    sim >= 0 && nao > sim,
    `${WORK}: os rótulos da oferta de teste fora da ordem da tabela. ${TESTE_NAVEGADOR}`
  );
  for (const ext of [
    ".vue",
    ".svelte",
    ".jsx",
    ".tsx",
    ".css",
    ".scss",
    ".sass",
    ".less",
    ".html",
  ]) {
    assert.ok(
      trecho.includes(`\`${ext}\``),
      `${WORK}: a condição de frontend sem ${ext}. ${TESTE_NAVEGADOR}`
    );
  }
  for (const travado of [
    "`.ts` e `.js` sozinhos não contam",
    "teste-manual-template.md",
    "pare e pergunte antes de abrir",
    "a aprovação do roteiro não vale para a limpeza",
    '"Corrigir agora?"',
    "não conta no `MAX_AI_EXECUTION_PERCENTAGE`",
  ]) {
    assert.ok(
      trecho.includes(travado),
      `${WORK}: a oferta de teste sem "${travado}". ${TESTE_NAVEGADOR}`
    );
  }
  // O padrão é o "Não" (a ordem põe o Sim primeiro só por ser a ação).
  assert.ok(
    trecho.includes(`**${NAO_TESTE}** (o padrão quando o usuário não escolhe)`),
    `${WORK}: a oferta de teste sem o "Não" como padrão. ${TESTE_NAVEGADOR}`
  );
  assert.doesNotMatch(
    trecho,
    /\*\*Sim, montar[^\n]*\(padrão\)/,
    `${WORK}: o "Sim" da oferta de teste não pode ser o padrão. ${TESTE_NAVEGADOR}`
  );
  // A condição também vale pela área, e o diff tem fonte (a mesma base da oferta de documentação).
  for (const fonte of [
    "área frontend está no `architecture.md` ou no `plan.md`",
    "origin/{Branch base}...HEAD",
  ]) {
    assert.ok(
      trecho.includes(fonte),
      `${WORK}: a condição de frontend sem "${fonte}". ${TESTE_NAVEGADOR}`
    );
  }
  // Os outros lugares que repetem o consolidado de links da regra 5 e a lista da retomada também citam o arquivo.
  for (const arquivo of [
    "workflows/engineering/eng.spec-consolidate.md",
    "rules-on-demand/warm-up-resume-rules.md",
  ]) {
    assert.ok(
      /`plan\.md`, `proofs\.md`[^`]*, `teste-manual\.md`/.test(read(arquivo)),
      `${arquivo} sem o teste-manual.md depois do plan.md. ${TESTE_NAVEGADOR}`
    );
  }
  // A tabela de skills tem a linha que o flow-map lê como MCP.
  assert.ok(
    work.includes("| Fase 6 › 6.2 Oferta de teste no navegador | `playwright` (MCP"),
    `${WORK}: a tabela de skills sem a linha do Playwright. ${TESTE_NAVEGADOR}`
  );

  // O guia do /eng.work repete os rótulos.
  const guia = read(GUIA_WORK);
  assert.ok(
    guia.includes(`| Teste no navegador (só com frontend) | ${SIM_TESTE} · ${NAO_TESTE} |`),
    `${GUIA_WORK}: a tabela do fim sem a oferta de teste com os mesmos rótulos. ${TESTE_NAVEGADOR}`
  );
});

test("teste no navegador: o eng.pre-pr usa o teste-manual.md nos itens 5 a 7 e aponta 🟡 com a condição de frontend do eng.work", () => {
  const preprLinhas = read(PRE_PR).split("\n");
  const item = (n) => preprLinhas.find((l) => l.startsWith(`${n}. `));
  for (const n of [5, 6, 7]) {
    assert.match(
      item(n) ?? "",
      /teste-manual\.md/,
      `${PRE_PR}: o item ${n} dos gates sem o teste-manual.md. ${TESTE_NAVEGADOR}`
    );
  }
  const seis = item(6);
  assert.ok(
    seis.includes('🟡 "mudança de frontend sem teste no navegador"'),
    `${PRE_PR}: o item 6 sem a lacuna 🟡 "mudança de frontend sem teste no navegador". ${TESTE_NAVEGADOR}`
  );
  // A condição de frontend é a mesma da oferta do eng.work: as mesmas extensões e pastas, e .ts/.js só pela área.
  const work = read(WORK);
  const oferta = work.slice(
    work.indexOf("**Oferta de teste no navegador"),
    work.indexOf("**Oferta de Documentação")
  );
  const condicao = [".vue", ".svelte", ".jsx", ".tsx", ".css", ".scss", ".sass", ".less", ".html"]
    .map((ext) => `\`${ext}\``)
    .concat(["`components/`", "`pages/`", "`views/`", "`layouts/`"]);
  for (const trecho of condicao) {
    assert.ok(
      oferta.includes(trecho),
      `${WORK}: a condição de frontend sem ${trecho}. ${TESTE_NAVEGADOR}`
    );
    assert.ok(
      seis.includes(trecho),
      `${PRE_PR}: o item 6 sem ${trecho} (condição do eng.work). ${TESTE_NAVEGADOR}`
    );
  }
  assert.ok(
    seis.includes("`.ts` e `.js` só pela área"),
    `${PRE_PR}: o item 6 sem ".ts e .js só pela área". ${TESTE_NAVEGADOR}`
  );
  // O que cada item faz com o arquivo, e não só o nome dele.
  assert.ok(
    item(5).includes("cenário ❌ sem correção vira lacuna"),
    `${PRE_PR}: o item 5 sem "cenário ❌ sem correção vira lacuna". ${TESTE_NAVEGADOR}`
  );
  for (const trecho of [
    "sem `teste-manual.md` com cenários executados",
    "Refutação:",
    "área frontend no `architecture.md` ou no `plan.md`",
    "área Interface e UX",
  ]) {
    assert.ok(seis.includes(trecho), `${PRE_PR}: o item 6 sem "${trecho}". ${TESTE_NAVEGADOR}`);
  }
  assert.ok(
    preprLinhas.some((l) => l.startsWith("### {Área:") && l.includes("Interface e UX")),
    `${PRE_PR}: "Interface e UX" deveria ser uma das áreas do relatório. ${TESTE_NAVEGADOR}`
  );
  assert.ok(
    item(7).includes(".playwright-mcp/"),
    `${PRE_PR}: o item 7 sem a evidência em .playwright-mcp/. ${TESTE_NAVEGADOR}`
  );
  // O guia do pre-pr cita a lacuna e aponta o guia dos testes no navegador.
  const guia = read(GUIA_PRE_PR);
  for (const trecho of [
    "mudança de frontend sem teste no navegador",
    "../testes-no-navegador.md",
  ]) {
    assert.ok(guia.includes(trecho), `${GUIA_PRE_PR} sem "${trecho}". ${TESTE_NAVEGADOR}`);
  }
});

// Correções da rodada 1 do pre-pr da #275: a lacuna "sem teste no navegador" pode fechar, o cenário ❌ tem severidade,
// a 6.2 reimprime o bloco e as listas de arquivos da sessão citam o teste-manual.md.
test("teste no navegador: a lacuna pode fechar na rodada 2, o cenário ❌ tem severidade e as listas da sessão citam o teste-manual.md", () => {
  const prepr = [read(PRE_PR), read(PRE_PR_RODADAS)].join("\n").split("\n");
  const linha = (inicio) => prepr.find((l) => l.startsWith(inicio)) ?? "";
  // O item 6 também roda quando o roteiro da sessão mudou (ele fica fora do diff), na tabela da rodada e na de chamadas.
  for (const inicio of ["  | Interface (6) |", "| Gates › item 6 |"]) {
    assert.match(
      linha(inicio),
      /teste-manual\.md.*mais novo que o relatório da rodada anterior/,
      `${PRE_PR}: "${inicio}" sem o gatilho do teste-manual.md. ${TESTE_NAVEGADOR}`
    );
  }
  assert.match(
    linha("5. "),
    /lacuna 🟡/,
    `${PRE_PR}: o item 5 sem a severidade do cenário ❌. ${TESTE_NAVEGADOR}`
  );
  assert.match(
    read(GUIA_PRE_PR),
    /teste-manual\.md.* mais novo que o relatório anterior/,
    `${GUIA_PRE_PR} sem o gatilho da rodada seguinte. ${TESTE_NAVEGADOR}`
  );
  // A 6.2 do eng.work reimprime o bloco de arquivos da sessão depois do teste.
  const work = read(WORK);
  const oferta = work.slice(
    work.indexOf("**Oferta de teste no navegador"),
    work.indexOf("**Oferta de Documentação")
  );
  assert.ok(
    oferta.includes("reimprima o bloco"),
    `${WORK}: a oferta de teste sem a reimpressão do bloco. ${TESTE_NAVEGADOR}`
  );
  // As listas dos arquivos da sessão citam o teste-manual.md (a regra 5 e quem a repete).
  for (const arquivo of [
    "rules-on-demand/engineering/eng.transitions-rules.md",
    "docs/engenharia/README.md",
    "workflows/engineering/eng.spec-consolidate.md",
    "rules-on-demand/warm-up-resume-rules.md",
  ]) {
    assert.ok(
      read(arquivo).includes("teste-manual.md"),
      `${arquivo} sem o teste-manual.md na lista da sessão. ${TESTE_NAVEGADOR}`
    );
  }
});

test("teste no navegador: o Playwright aparece nas listas de MCP do init (#275)", () => {
  for (const arquivo of [
    "skills/jarvis-init/assets/setup-guide.md",
    "skills/jarvis-init/assets/onboarding-checklist.md",
    "docs/estrutura/skills.md",
    "README.md",
    "docs/visao-geral.md",
  ]) {
    assert.match(
      read(arquivo),
      /Playwright/,
      `${arquivo} sem o Playwright na lista de MCPs do init. ${TESTE_NAVEGADOR}`
    );
  }
  // O mcp-configs.md avisa que o JSON é reformatado quando recebe o servidor novo.
  assert.match(
    read("skills/jarvis-init/assets/mcp-configs.md"),
    /regravados por inteiro/,
    `mcp-configs.md sem o aviso de que o JSON é regravado. ${TESTE_NAVEGADOR}`
  );
});

// Correções da rodada 2 do pre-pr da #275: o gatilho do teste-manual.md vale para os itens 5 e 6, com o diff vazio e com a medida.
test("teste no navegador: o teste-manual.md mais novo faz os itens 5 e 6 rodarem, mesmo com o diff vazio, pela data de modificação", () => {
  const prepr = [read(PRE_PR), read(PRE_PR_RODADAS)].join("\n").split("\n");
  const linha = (inicio) => prepr.find((l) => l.startsWith(inicio)) ?? "";
  for (const inicio of [
    "| Gates › item 5 |",
    "  | Testes automatizados (5) |",
    "| Gates › item 6 |",
    "  | Interface (6) |",
  ]) {
    assert.match(
      linha(inicio),
      /teste-manual\.md.*mais novo que o relatório da rodada anterior/,
      `${PRE_PR}: "${inicio}" sem o gatilho do teste-manual.md. ${TESTE_NAVEGADOR}`
    );
  }
  const vazio = linha("- **Sem nenhum arquivo no diff incremental:**");
  assert.match(
    vazio,
    /salvo os itens 5 e 6/,
    `${PRE_PR}: a regra do diff vazio sem a exceção dos itens 5 e 6. ${TESTE_NAVEGADOR}`
  );
  assert.match(
    vazio,
    /data de modificação/,
    `${PRE_PR}: o "mais novo" sem a medida. ${TESTE_NAVEGADOR}`
  );
  assert.match(
    read(GUIA_PRE_PR),
    /data de modificação do arquivo\), mesmo sem commit novo/,
    `${GUIA_PRE_PR} sem o gatilho com a medida. ${TESTE_NAVEGADOR}`
  );
});

// Escopo da revisão da rodada 2 em diante (#217): os agentes dos itens 1, 2, 3 e 9 revisam só o diff incremental.
const ESCOPO = "Ver o escopo da revisão na rodada incremental (#217).";

test("rodada incremental: o workflow restringe a revisão ao diff e diz o que passar aos agentes", () => {
  const rodada = secao(read(PRE_PR_RODADAS), "### Rodada incremental").split("\n");
  const linha = (inicio) => rodada.find((l) => l.startsWith(inicio)) ?? "";
  const escopo = linha("- **Escopo da revisão (itens 1, 2, 3 e 9):**");
  for (const trecho of [
    /revisa só o diff incremental/,
    /sem revisar a branch de novo/,
    /pode ler qualquer arquivo/,
    /`Commit:` da rodada anterior/,
    /lacunas pendentes do item/,
    /revisa só o diff incremental e as lacunas pendentes do item dele/,
    /os arquivos do diff incremental/,
    /com `🔧 Corrigir` ou sem decisão/,
    /o de cada repositório/,
    /sem o item, as da área/,
  ]) {
    assert.match(escopo, trecho, `${PRE_PR}: escopo da revisão sem ${trecho}. ${ESCOPO}`);
  }
  const inteira = linha("- **Branch inteira (itens 1, 2, 3 e 9):**");
  for (const trecho of [
    /todos os gates rodam/,
    /merge-base --is-ancestor/,
    /e o agente revisa a branch toda, quando: todos os gates rodam/,
    /git log --merges/,
    /nunca rodou na sessão, ou falhou ou não respondeu na rodada anterior/,
    /; ou a pessoa pede/,
    /lacunas pendentes continuam indo junto/,
    /não passe o `Commit:` anterior/,
    /HEAD` falha/,
    /falhou ou não respondeu na rodada anterior roda nesta mesmo sem arquivo no escopo dele/,
  ]) {
    assert.match(inteira, trecho, `${PRE_PR}: exceção da branch inteira sem ${trecho}. ${ESCOPO}`);
  }
  assert.match(
    linha("- **Sem resposta do agente:**"),
    /não foi reavaliada.*`continua` entra na tabela da área, com a decisão herdada/,
    `${PRE_PR}: lacuna sem resposta do agente precisa seguir pendente. ${ESCOPO}`
  );
  assert.match(linha("- **Sem nenhum arquivo no diff incremental:**"), /e o item 1 quando um documento de referência mudou.*O gate que falhou ou não respondeu na rodada anterior também roda/, `${PRE_PR}: diff vazio sem o item 1. ${ESCOPO}`);
  assert.match(linha("- **Documento de referência alterado (item 1):**"), /mais novo \(data de modificação\).*item 1 roda.*e além do recorte confere só o documento alterado contra a branch \(passe o caminho dele\).*no agente único, vai junto.*borda aceita/, `${PRE_PR}: documento alterado. ${ESCOPO}`);
  assert.match(escopo, /vai sem `Commit:` e é revisado contra a branch base/, `${PRE_PR}: repositório novo. ${ESCOPO}`);
  const RODADAS = [
    /não respondeu sobre ela; então sumir não prova correção/,
    /copie a linha anterior, atualize o Onde/,
    /respondeu sobre ela: "Sem resposta do agente"/,
    /ela não passa pelo passe crítico/,
    /O gate que falhou ou não respondeu na rodada anterior roda mesmo sem arquivo no escopo dele/,
    /o motivo é "\(o gate falhou ou não respondeu\)"/,
    /\| qualquer arquivo, ou um documento de referência alterado \|/,
    /só quando o agente a recebeu e respondeu `corrigida`\)/,
    /também \*\*o que\*\* ele revisa\. Os demais itens revisam como na rodada 1\./,
  ];
  const WORKFLOW = [
    /Uma linha por item de gate que rodaria: rodou na branch inteira \| no recorte \| no agente único \| pulado \| falhou ou não respondeu/,
    /qualquer arquivo, ou se um documento de referência mudou/,
    /em diff pequeno, um só subagente faz os itens 1, 2, 3 e 9/,
    /o que a "Rodada incremental" manda passar/,
  ];
  for (const [arquivo, trechos] of [[PRE_PR_RODADAS, RODADAS], [PRE_PR, WORKFLOW]]) {
    for (const trecho of trechos) assert.match(read(arquivo), trecho, `${arquivo}: sem ${trecho}. ${ESCOPO}`);
  }
});

test("rodada incremental: rule e guia não voltam a mandar os 4 agentes revisarem a branch inteira", () => {
  for (const arquivo of [PRE_PR, PRE_PR_RODADAS])
    assert.doesNotMatch(read(arquivo), /continua revisando a branch inteira/, `${arquivo}. ${ESCOPO}`);
  assert.match(
    read(PRE_PR_RULES),
    /itens 1, 2, 3 e 9 revisam só esse diff e as lacunas pendentes do item deles; as exceções, e o agente único para diff pequeno, estão na mesma seção/,
    `${PRE_PR_RULES}. ${ESCOPO}`
  );
  for (const trecho of [
    /olham só o que mudou/,
    /sem resposta, ela continua pendente/,
    /saiu do histórico \(rebase, por exemplo\), quando houve um merge desde ele, quando o revisor ainda não rodou ou falhou na rodada anterior, ou quando você pede/,
    /documento de referência mudou depois do último relatório, o de alinhamento roda e confere também esse documento/,
    /Eles voltam a revisar a branch inteira quando todos os revisores rodam de novo/,
    /falhou na rodada anterior roda mesmo que nada do que ele lê tenha mudado/,
    /Os demais revisores revisam a branch inteira/,
  ]) {
    assert.match(read(GUIA_PRE_PR), trecho, `${GUIA_PRE_PR}: sem ${trecho}. ${ESCOPO}`);
  }
});

test("rodada incremental: rule copia a pendente sem resposta e o pm-checker confere o documento alterado", () => {
  assert.match(read(PRE_PR_RODADAS), /ou rodou e não respondeu sobre ela/, `${PRE_PR_RODADAS}. ${ESCOPO}`);
  assert.match(
    read("agents/product/prod.pm-checker.md"),
    /documento de referência alterado, confira também esse documento contra a branch/,
    `agents/product/prod.pm-checker.md. ${ESCOPO}`
  );
});

test("rodada incremental: os 4 agentes revisam só o recorte e respondem sobre cada lacuna recebida", () => {
  const agentes = {
    "agents/product/prod.pm-checker.md": 1,
    "agents/engineering/eng.dev-code-reviewer.md": 2,
    "agents/engineering/qa/eng.qa.test-planner.md": 3,
    "agents/engineering/eng.docs-writer.md": 9,
  };
  for (const [arquivo, item] of Object.entries(agentes)) {
    const texto = secao(read(arquivo), "## Quando chamado pelo `/eng.pre-pr`", ESCOPO);
    for (const trecho of [
      /`git diff \{Commit da rodada anterior\}`/,
      /não rastreados/,
      /sem revisar a branch de novo/,
      /revise só o que mudou desde ele/,
      /no que veio sem `Commit:`, use `git diff \{BRANCH_BASE\}\.\.\.HEAD`/,
      /no lugar do diff contra a base/,
      /Você pode ler e buscar qualquer arquivo/,
      /no modo workspace, em cada repositório/,
      /com a evidência/,
      /responda do mesmo jeito sobre as lacunas que vierem/,
      new RegExp(`lacuna recebida \\(do item ${item}, ou sem item, em relatório antigo\\), responda \`continua\` ou \`corrigida\``),
      /Sem o `Commit:` no pedido, revise a branch inteira/,
    ]) {
      assert.match(texto, trecho, `${arquivo}: sem ${trecho}. ${ESCOPO}`);
    }
  }
});

test("rodada incremental: agente único só em diff pequeno, sem tirar gate nem item do relatório", () => {
  const linha = secao(read(PRE_PR_RODADAS), "### Rodada incremental")
    .split("\n")
    .find((l) => l.startsWith("- **Agente único em diff pequeno:**"));
  assert.ok(linha, `${PRE_PR_RODADAS}: sem a regra do agente único. ${ESCOPO}`);
  for (const trecho of [
    /sem cair na branch inteira/,
    /até 10 arquivos e 300 linhas/,
    /só de testes \(inclusive fixtures e snapshots\) e texto \(`\.md`, `\.mdx`, `\.txt`\), contando juntos todos os repositórios/,
    /mais as dos arquivos não rastreados/,
    /invoque \*\*um só\*\* subagente no lugar deles/,
    /Passe a ele os caminhos dos arquivos de agente/,
    /e o mesmo que cada um receberia/,
    /senão o do `prod\.pm-checker`/,
    /não respondeu não conta como rodado/,
    /dois ou mais dos itens 1, 2, 3 e 9 rodariam/,
    /para ler e seguir cada um/,
    /modelo do `eng\.dev-code-reviewer` se o item 2 estiver entre eles/,
    /lacunas de cada item com o "\(item N\)"/,
    /responde sobre as pendentes de todos/,
    /cada um desses itens rodou/,
    /Sem como escolher o modelo ou abrir esse subagente, ou na dúvida sobre o limite, invoque um agente por item/,
  ]) {
    assert.match(linha, trecho, `${PRE_PR_RODADAS}: agente único sem ${trecho}. ${ESCOPO}`);
  }
  assert.match(
    read(GUIA_PRE_PR),
    /até 10 arquivos e 300 linhas, só de testes e texto\), um único revisor faz o papel dos que rodariam entre esses quatro, se forem dois ou mais/,
    `${GUIA_PRE_PR}: sem o agente único. ${ESCOPO}`
  );
});
