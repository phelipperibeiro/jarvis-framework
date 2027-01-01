// Modelo por papel (#299): a regra com o critério, o `model:` de cada agente e os comandos que o passam adiante.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildIndex } from "../bin/lib/flow-map/index.js";
import { extractFrontmatterBlock, parseFrontmatter } from "../bin/lib/utils/frontmatter.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const REGRA = "rules-on-demand/engineering/eng.models-rules.md";
const FAMILIAS = ["opus", "sonnet", "haiku"];
const NUNCA_HAIKU = ["eng.qa.test-verifier", "eng.dev-code-reviewer"];

// Decidido na Q1 da #299. Mudar um modelo é mudar o arquivo do agente e esta tabela, de propósito.
const MODELOS = {
  "eng.advisor.agent": undefined,
  "eng.agent": "opus",
  "eng.bug-hunter": "sonnet",
  "eng.dev-code-reviewer": "opus",
  "eng.docs-consolidator.agent": "opus",
  "eng.docs-writer": "sonnet",
  "eng.frontend.agent": "sonnet",
  "eng.qa.test-architect": "sonnet",
  "eng.qa.test-planner": "sonnet",
  "eng.qa.test-verifier": "opus",
  "eng.qa.testing-engineer": "sonnet",
  "eng.rpa.agent": "opus",
  "eng.ux-designer.agent": "sonnet",
  "prod.discovery-interviewer": "sonnet",
  "prod.pm-checker": "sonnet",
};

const agentes = (raiz) =>
  [...buildIndex(raiz).items.values()].filter((item) => item.type === "agent");

// Os problemas de modelo dos agentes de uma raiz, um texto por problema.
function problemas(raiz) {
  return agentes(raiz).flatMap(({ name, path }) => {
    const texto = readFileSync(join(raiz, path), "utf8");
    const { model } = parseFrontmatter(texto);
    if (model === undefined) {
      return texto
        .split("\n")
        .some((l) => l.includes("não declara `model:`") && /\b(porque|por isso)\b/i.test(l))
        ? []
        : [`${path}: sem model: e sem a frase que diz o motivo. Critério: ${REGRA}`];
    }
    if (!FAMILIAS.includes(model)) {
      return [`${path}: model: ${model} não é uma família (${FAMILIAS.join(", ")}). ${REGRA}`];
    }
    if (model === "haiku" && NUNCA_HAIKU.includes(name)) {
      return [`${path}: revisor ou verificador não usa haiku. ${REGRA}`];
    }
    return [];
  });
}

// Uma raiz temporária com um agente só.
function problemasDe(arquivo, texto) {
  const raiz = mkdtempSync(join(tmpdir(), "jarvis-modelos-"));
  try {
    mkdirSync(join(raiz, "agents"));
    writeFileSync(join(raiz, "agents", arquivo), texto);
    return problemas(raiz);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
}

test("modelos: a regra traz os três níveis, o desempate e cabe em 60 linhas", () => {
  const regra = read(REGRA);
  const niveis = {
    haiku: /Trabalho mecânico, com resultado que se confere na hora.*\| Nenhum agente hoje \|/,
    sonnet: /outra etapa ou a pessoa ainda confere \| Escrever testes, apontar lacunas/,
    opus: /Dá a última palavra, decide o rumo.*\| Julgar se o teste prova o critério, revisar código/,
  };
  for (const familia of FAMILIAS) {
    const linha = regra.split("\n").find((l) => l.trim().startsWith(`| \`${familia}\` |`));
    assert.match(linha ?? "", niveis[familia], familia);
  }
  assert.match(regra, /Na dúvida entre dois níveis, o mais forte/);
  assert.match(regra, /Quem revisa código ou julga teste nunca usa `haiku`/);
  assert.ok(regra.trimEnd().split("\n").length <= 60);
});

test("modelos: a regra diz o que fazer quando a IDE não deixa escolher", () => {
  assert.match(
    read(REGRA),
    /A IDE não deixa escolher, ou não aceita o valor:\*\* abra no modelo da sessão, sem erro e sem perguntar/
  );
});

test("modelos: agents/AGENTS.md aponta para a regra", () => {
  assert.match(
    read("agents/AGENTS.md"),
    /^1\. \*\*Cabecalho\*\*.*`model:`.*eng\.models-rules\.md/m
  );
});

test("modelos: todo agente declara a família ou diz por que não declara", () => {
  assert.ok(agentes(root).length > 0);
  assert.deepEqual(problemas(root), []);
});

test("modelos: cada agente tem o modelo decidido na Q1 da #299", () => {
  const atuais = Object.fromEntries(
    agentes(root).map(({ name, path }) => [name, parseFrontmatter(read(path)).model])
  );
  assert.deepEqual(atuais, MODELOS);
});

test("modelos: o verificador e o revisor de código não podem usar haiku", () => {
  for (const nome of NUNCA_HAIKU) {
    const achados = problemasDe(`${nome}.md`, "---\nmodel: haiku\n---\n");
    assert.equal(achados.length, 1, nome);
    assert.match(achados[0], /não usa haiku/);
  }
  assert.deepEqual(problemasDe("outro.md", "---\nmodel: haiku\n---\n"), []);
});

test("modelos: agente sem model nem justificativa é acusado com o arquivo e a regra", () => {
  const achados = problemasDe("novo.md", "---\nname: novo\n---\n\n# Novo\n");
  assert.equal(achados.length, 1);
  assert.ok(achados[0].includes("agents/novo.md") && achados[0].includes(REGRA), achados[0]);
  const comMotivo =
    "---\nname: novo\n---\n\nRecebe de quem chama; por isso não declara `model:`.\n";
  assert.deepEqual(problemasDe("novo.md", comMotivo), []);
  const semMotivo = "---\nname: novo\n---\n\nEste arquivo não declara `model:`.\n";
  assert.equal(problemasDe("novo.md", semMotivo).length, 1);
});

test("modelos: versão no lugar da família é acusada", () => {
  const achados = problemasDe("novo.md", "---\nmodel: claude-opus-5\n---\n");
  assert.equal(achados.length, 1);
  assert.match(achados[0], /claude-opus-5 não é uma família/);
});

test("modelos: eng.work e eng.pre-pr mandam passar o modelo do arquivo do agente", () => {
  const verificacao = read("workflows/engineering/eng.work.md")
    .split("\n")
    .find((l) => l.startsWith("3. **Abra um subagente novo, nunca `fork`**"));
  const gates = read("workflows/engineering/eng.pre-pr.md").split("## Gates (revisão)")[1];
  for (const texto of [verificacao, gates.trimStart().split("\n")[0]]) {
    assert.match(
      texto,
      /com o `model:` do arquivo d.*rules-on-demand\/engineering\/eng\.models-rules\.md/
    );
  }
});

test("modelos: nenhum workflow declara model, e o lote segue no modelo da sessão", () => {
  const workflows = readdirSync(join(root, "workflows"), { recursive: true })
    .filter((p) => p.endsWith(".md") && !["README.md", "AGENTS.md"].includes(basename(p)))
    .filter((p) => /^model:/m.test(extractFrontmatterBlock(read(join("workflows", p))) ?? ""));
  assert.deepEqual(workflows, []);
  assert.match(
    read(REGRA),
    /\| Subagente sem arquivo de agente, como o lote do `eng\.work` \| O da sessão \|/
  );
});

test("modelos: --por-agente está em docs/comandos.md e em docs/estrutura/bin.md", () => {
  const guia = read("docs/comandos.md").split(/^### /m);
  const secao = guia.find((s) => s.startsWith("Modelo e tamanho de cada agente"));
  assert.match(secao, /^jarvis tokens --por-agente --json/m);
  assert.match(secao, /É um teto/);
  assert.match(secao, /rules-on-demand\/engineering\/eng\.models-rules\.md/);
  assert.match(read("docs/estrutura/bin.md"), /^\| `jarvis tokens` \|.*`--por-agente`/m);
});

test("modelos: nenhuma etapa é pulada ou barrada por causa do modelo", () => {
  const proibido = read(REGRA).split("### Proibido")[1];
  assert.match(proibido, /^- Pular, barrar ou mudar uma etapa por causa do modelo\.$/m);
  // Fora do frontmatter, só a escolha do modelo do Advisor (eng.start) cita uma família.
  const citam = readdirSync(join(root, "workflows"), { recursive: true })
    .filter((p) => p.endsWith(".md"))
    .flatMap((p) => {
      const texto = read(join("workflows", p));
      return texto
        .replace(extractFrontmatterBlock(texto) ?? "", "")
        .split("\n")
        .filter((l) => /\b(haiku|sonnet|opus)\b/i.test(l) && !l.includes("`ADVISOR_MODELS`"))
        .map((l) => `${p}: ${l}`);
    });
  assert.deepEqual(citam, []);
});
