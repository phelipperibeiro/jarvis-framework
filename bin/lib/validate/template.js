/**
 * @fileoverview O template em uso e o que dele vale como regra para um documento (#303): os títulos
 * obrigatórios e as linhas com texto entre chaves, que não podem sobrar. Assim uma empresa com
 * template próprio é conferida pelo dela, e uma seção nova no template não exige mudar o comando.
 * @module validate/template
 */

import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readCompanyProfile } from "../core/company-profile.js";
import { codeSpans, readLines } from "../proofs/plan-reader.js";

const PACKAGE_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PLACEHOLDER_RE = /\{[^{}]+\}/;

/**
 * @typedef {Object} Problem
 * @property {string} rule - Identificador da regra
 * @property {number} line
 * @property {string} message
 * @property {string} fix - O que fazer
 * @property {"error"|"warning"} level
 * @property {string} [file] - Documento da linha, quando não é o conferido
 */

/**
 * Acumula os problemas de um documento. Regra fora da lista é erro de programação: é a lista que
 * garante um teste para cada regra.
 * @param {Readonly<Record<string, "error"|"warning">>} rules - Regra → nível padrão
 */
export function problemList(rules) {
  const problems = [];
  const add = (rule, line, message, fix, { level = rules[rule], file } = {}) => {
    if (!rules[rule]) throw new Error(`regra desconhecida: ${rule}`);
    problems.push({ rule, line, message, fix, level, ...(file && { file }) });
  };
  return { problems, add };
}

/**
 * Acha o template: overlay da empresa, depois o instalado na IDE, depois o do pacote.
 * @param {string} name - `architecture-template.md`
 * @param {string} envPath - `ENV.md` do workspace
 * @returns {{ path: string, text: string, warnings: string[] }}
 */
export function resolveTemplate(name, envPath) {
  const ideDir = dirname(envPath);
  const warnings = [];
  const file = join("templates", "engineering", name);
  const candidates = [];
  // ENV.md solto na raiz (legado): não há pasta da IDE, e `templates/` ali seria do projeto.
  if (basename(ideDir).startsWith(".")) {
    const envText = existsSync(envPath) ? readFileSync(envPath, "utf8") : undefined;
    const { profile, warning } = readCompanyProfile(envText);
    if (warning?.startsWith("⚠️")) warnings.push(warning.replace(/^⚠️\s*/, ""));
    candidates.push(join(ideDir, "overlays", profile, file), join(ideDir, file));
  }
  let path = candidates.find((p) => existsSync(p));
  if (!path) {
    path = join(PACKAGE_ROOT, file);
    warnings.push(`${file} não está instalado na pasta da IDE: conferindo pelo template do pacote`);
  }
  // O fork do overlay ganha um frontmatter que não faz parte do documento.
  const text = readFileSync(path, "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
  return { path, text, warnings };
}

/** Texto para comparar: sem caixa, acento, ênfase nem espaço repetido. */
export const normalize = (text) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

const squeeze = (text) => text.normalize("NFC").replace(/\s+/g, " ").trim();

/** Número da última linha com texto, para o problema que não tem linha própria. */
export const lastLine = (lines) => lines.findLast(({ text }) => text.trim())?.number ?? 1;

/** Linha de título: `{ level, title }`, ou `null`. */
export function heading(line) {
  const m = line.match(/^(#{1,6})\s+(.*?)\s*#*$/);
  return m ? { level: m[1].length, title: m[2] } : null;
}

/** `<!-- tamanho: grande -->` abaixo de um título: a partir de que tamanho a seção é exigida (#311). */
const SIZE_MARK_RE = /^<!--\s*tamanho:\s*(\p{L}+)\s*-->$/iu;
const SIZES = ["pequeno", "medio", "grande"];

/** O template diz a partir de que tamanho cada seção é exigida? Um fork antigo pode não dizer. */
export const hasSizeMarks = (templateText) =>
  readLines(templateText).lines.some(({ text }) => SIZE_MARK_RE.test(text.trim()));

/**
 * Títulos `##` e `###` obrigatórios: sem chaves (nome livre), sem "(se aplicável)" e, pela marca de
 * tamanho, exigidos no tamanho pedido. A marca vale só para o título dela, não para os de dentro.
 * @param {string} templateText
 * @param {import("../core/task-document.js").TaskSize} [size]
 * @returns {Array<{ level: number, title: string, from: string }>} `from`: tamanho da marca
 */
export function requiredHeadings(templateText, size = "grande") {
  const lines = readLines(templateText).lines.filter(({ text }) => text.trim());
  return lines
    .map(({ text }, i) => {
      const mark = lines[i + 1]?.text.trim().match(SIZE_MARK_RE)?.[1];
      const from = normalize(mark ?? "pequeno");
      return { ...heading(text), from: SIZES.includes(from) ? from : "pequeno" };
    })
    .filter((h) => h.level === 2 || h.level === 3)
    .filter(({ title }) => !PLACEHOLDER_RE.test(title) && !/\(se aplicável\)/i.test(title))
    .filter(({ from }) => SIZES.indexOf(from) <= SIZES.indexOf(normalize(size)));
}

/**
 * Linhas de uma seção, sem o título, até o próximo título do mesmo nível ou acima.
 * @param {Array<{ text: string, number: number }>} lines
 * @param {(h: { level: number, title: string }) => boolean} matches
 * @returns {{ line: number, lines: Array<{ text: string, number: number }> }|null}
 */
export function section(lines, matches) {
  const start = lines.findIndex(({ text }) => {
    const h = heading(text);
    return h && matches(h);
  });
  if (start === -1) return null;
  const { level } = heading(lines[start].text);
  const length = lines.slice(start + 1).findIndex(({ text }) => heading(text)?.level <= level);
  return {
    line: lines[start].number,
    lines: lines.slice(start + 1, length === -1 ? undefined : start + 1 + length),
  };
}

/** A linha sem os trechos de código. */
export function withoutCode(line) {
  let out = "";
  let at = 0;
  for (const { start, end } of codeSpans(line)) {
    out += line.slice(at, start);
    at = end;
  }
  return out + line.slice(at);
}

/** Linhas do template que outro comando preenche depois: ficam como estão quando o plano é criado. */
const FILLED_LATER_RE = /preenchid[oa] pelo `eng\.|durante a execução/i;

/** Teste de "esta linha, com chaves, é igual à do template". */
export function templateLineTest(templateText) {
  const left = new Set(
    readLines(templateText)
      .lines.map(({ text }) => squeeze(text))
      .filter((t) => PLACEHOLDER_RE.test(t))
  );
  return (text) => left.has(squeeze(text));
}

/**
 * Texto do template que sobrou. Linha igual é erro; outra chave fora de código é só aviso, porque
 * documento bom também usa chaves ("Restam {n} achados").
 */
export function checkPlaceholders(lines, isTemplateLine, add) {
  for (const { text, number } of lines) {
    if (isTemplateLine(text)) {
      if (FILLED_LATER_RE.test(text)) continue;
      add(
        "sobra-do-template",
        number,
        `linha igual à do template, com ${text.match(PLACEHOLDER_RE)[0]}`,
        "preencha ou apague a linha"
      );
      continue;
    }
    const left = withoutCode(text).match(PLACEHOLDER_RE);
    if (left) {
      add(
        "chave-fora-de-codigo",
        number,
        `texto entre chaves fora de código: ${left[0]}`,
        "preencha, ou ponha entre crases se for proposital"
      );
    }
  }
}
