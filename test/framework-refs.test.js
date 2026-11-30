// Confere referências entre arquivos do framework que o test:comandos não cobre:
// caminhos $IDE/..., links relativos e a metadata.area de cada skill.
// Rode com: npm run test:filtro
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, normalize, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const rel = (p) => relative(root, p);

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : p.endsWith(".md") ? [p] : [];
  });
}

// assets/ guarda modelos de arquivos que ainda serão gerados: os links de lá apontam para o futuro.
const isAsset = (file) => file.split(sep).includes("assets");

// Placeholders de exemplo, não referências reais: {nome}, *, …, <x>, RFC-xxx, nome-da-skill.
// O xxx e o nome-d?- valem por segmento do caminho, para não esconder um nome real que os contenha.
const isPlaceholder = (path) =>
  /[{}*…<>]/.test(path) ||
  path.split("/").some((seg) => /(^|[-_.])x{3}([-_.]|$)/i.test(seg) || /^nome-d[aoe]-/i.test(seg));

// Blocos de código (inclusive recuados, em listas) trazem exemplos de comando; os links markdown
// de dentro deles não são navegáveis. O fechamento é uma linha só com as mesmas crases.
const withoutCode = (text) => text.replace(/^[ \t]*(`{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm, "");

// Arquivos gerados fora do framework (na raiz do workspace do usuário).
const GENERATED = ["CDD-MIND-MAP.md"];

test("caminhos $IDE/... citados no framework existem (inclusive em blocos de código)", () => {
  const folders = ["skills", "templates", "workflows", "rules", "rules-on-demand", "agents"];
  const broken = [];
  for (const folder of folders) {
    for (const file of walk(join(root, folder))) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(
        /\$IDE\/((?:skills|templates|workflows|rules|rules-on-demand|agents)\/[^\s`'")\]|,;]+)/g
      )) {
        // Pontuação e negrito colados no fim (`**$IDE/x.md**`) não fazem parte do caminho.
        const path = m[1].replace(/[.:*]+$/, "");
        if (isPlaceholder(path)) continue;
        if (!existsSync(join(root, path))) broken.push(`${rel(file)}: $IDE/${path}`);
      }
    }
  }
  assert.deepEqual(broken, [], `caminhos quebrados:\n${broken.join("\n")}`);
});

test("links relativos de skills, templates e workflows existem", () => {
  const files = ["skills", "templates", "workflows"]
    .flatMap((folder) => walk(join(root, folder)))
    .filter((file) => !isAsset(file));
  const broken = [];
  for (const file of files) {
    const text = withoutCode(readFileSync(file, "utf8"));
    for (const m of text.matchAll(/\]\(([^)#\s:$]+\.md)(?:#[^)]*)?\)/g)) {
      if (isPlaceholder(m[1]) || GENERATED.some((g) => m[1].endsWith(g))) continue;
      if (!existsSync(normalize(join(dirname(file), m[1])))) broken.push(`${rel(file)}: ${m[1]}`);
    }
  }
  assert.deepEqual(broken, [], `links quebrados:\n${broken.join("\n")}`);
});

// Os roteadores (SKILL.md) citam references/ entre crases, sem $IDE nem link markdown. Aceita `./` antes
// e subpastas; caminho colado a outro (skills/x/references/…) é de outro skill e fica de fora. Nomes com
// chaves ({a|b}) são exemplos e não casam.
test("references/….md citados em cada SKILL.md existem na pasta do skill", () => {
  const broken = [];
  let checked = 0;
  for (const name of readdirSync(join(root, "skills"))) {
    const file = join(root, "skills", name, "SKILL.md");
    if (!existsSync(file)) continue;
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/(?<![\w/.-])(?:\.\/)?references\/(?:[\w.-]+\/)*[\w.-]+\.md/g)) {
      checked++;
      if (!existsSync(join(root, "skills", name, m[0])))
        broken.push(`skills/${name}/SKILL.md: ${m[0]}`);
    }
  }
  assert.ok(checked > 0, "nenhuma citação de references/ encontrada: a regex parou de casar?");
  assert.deepEqual(broken, [], `references quebradas:\n${broken.join("\n")}`);
});

test("todo skill tem metadata.area reconhecida (eng.skills-rules.md)", () => {
  const rule = readFileSync(join(root, "rules", "engineering", "eng.skills-rules.md"), "utf8");
  const line = rule.match(/\*\*Áreas reconhecidas:\*\*(.+)/);
  assert.ok(line, "eng.skills-rules.md perdeu a linha **Áreas reconhecidas:**");
  const areas = new Set([...line[1].matchAll(/`([a-z]+)`/g)].map((m) => m[1]));

  const wrong = [];
  for (const name of readdirSync(join(root, "skills"))) {
    const file = join(root, "skills", name, "SKILL.md");
    if (!existsSync(file)) continue;
    const frontmatter = readFileSync(file, "utf8").match(/^---\s*\n([\s\S]*?)\n---/)?.[1] ?? "";
    // Aceita os dois formatos de YAML: bloco (metadata:\n  area: x) e inline (metadata: {area: x}).
    const area =
      frontmatter.match(/^metadata:\s*\n(?:[ \t]+.*\n)*?[ \t]+area:\s*["']?([\w-]+)/m)?.[1] ??
      frontmatter.match(/^metadata:\s*\{[^}]*\barea:\s*["']?([\w-]+)/m)?.[1];
    if (!areas.has(area)) wrong.push(`${name}: area=${area ?? "(vazia)"}`);
  }
  assert.deepEqual(wrong, [], `skills sem área reconhecida:\n${wrong.join("\n")}`);
});

// O core só tem bases e skills globais (#219): especialização é sempre do projeto, criada com o
// /jarvis-create-specialization e registrada em {ÁREA}_SPECIALIZATIONS. Nas 6 áreas com lista, o
// único skill do core é a base `eng-{área}`, e nenhum skill do core declara metadata.stack.
test("o core não tem especialização: só bases e skills globais (#219)", () => {
  const AREAS_COM_LISTA = ["backend", "frontend", "qa", "data", "automation", "platform"];
  const wrong = [];
  for (const name of readdirSync(join(root, "skills"))) {
    const file = join(root, "skills", name, "SKILL.md");
    if (!existsSync(file)) continue;
    const frontmatter = readFileSync(file, "utf8").match(/^---\s*\n([\s\S]*?)\n---/)?.[1] ?? "";
    const meta = (key) =>
      frontmatter.match(
        new RegExp(`^metadata:\\s*\\n(?:[ \\t]+.*\\n)*?[ \\t]+${key}:\\s*["']?([\\w-]+)`, "m")
      )?.[1] ??
      frontmatter.match(new RegExp(`^metadata:\\s*\\{[^}]*\\b${key}:\\s*["']?([\\w-]+)`, "m"))?.[1];
    const area = meta("area");
    const stack = meta("stack");
    if (stack) wrong.push(`${name}: metadata.stack=${stack}`);
    else if (AREAS_COM_LISTA.includes(area) && name !== `eng-${area}`) {
      wrong.push(`${name}: area=${area}, mas não é a base eng-${area}`);
    }
  }
  assert.deepEqual(
    wrong,
    [],
    `o core só tem bases e skills globais; especialização é do projeto (#219):\n${wrong.join("\n")}`
  );
});

// O Central docs trocou CENTRAL_DOCS_REPO por CENTRAL_DOCS_STORAGE + CENTRAL_DOCS_LOCATION.
// Só a migração do /jarvis-init (Upgrade C, assets/upgrade.md) cita a variável antiga (#193).
test("o framework não cita CENTRAL_DOCS_REPO fora da migração do jarvis-init", () => {
  const allowed = [
    join("skills", "jarvis-init", "SKILL.md"),
    join("skills", "jarvis-init", "assets", "upgrade.md"),
  ];
  const folders = ["skills", "templates", "workflows", "rules", "rules-on-demand", "agents"];
  const found = folders
    .flatMap((folder) => walk(join(root, folder)))
    .filter((file) => !allowed.includes(rel(file)))
    .filter((file) => readFileSync(file, "utf8").includes("CENTRAL_DOCS_REPO"))
    .map(rel);
  assert.deepEqual(found, [], `CENTRAL_DOCS_REPO citado em:\n${found.join("\n")}`);
});
