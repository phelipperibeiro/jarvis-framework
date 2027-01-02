/**
 * @fileoverview Lê a convenção de commit que o projeto já documenta (#297). Reconhece poucas formas
 * e, na dúvida, devolve `unknown`: deixar passar com aviso é melhor que barrar quem está certo.
 * @module commit/convention
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CONVENTIONAL_TYPES } from "./message.js";

/** Na mesma ordem do passo 1 da skill `eng-global-branch`. */
export const CONVENTION_FILES = Object.freeze(["CONTRIBUTING.md", "AGENTS.md", "CLAUDE.md"]);

/**
 * @typedef {{
 *   kind: "project" | "default" | "unknown",
 *   file: string | null,
 *   types: readonly string[] | null,
 *   refs: boolean,
 * }} CommitConvention - `default`: nenhum arquivo fala de commit, vale o formato do Jarvis;
 *   `unknown`: o arquivo fala, mas o formato não foi entendido (`types` nulo)
 */

/** @type {CommitConvention} */
export const DEFAULT_CONVENTION = Object.freeze({
  kind: "default",
  file: null,
  types: CONVENTIONAL_TYPES,
  refs: true,
});

const LABEL =
  /^[\s*_-]*(?:formato d[aeo]s? )?(?:mensage(?:m|ns) de commit|commit messages?|commits?)(?: format)?[\s*_]*:/i;
const DENIED = /(?:\bnão\b|\bnot\b|n't\b|\bsem\b|\bwithout\b)[^.\n]{0,40}conventional commits/i;

const TYPE = "[<{[]?(?:type|tipo)[>}\\]]?";
const HAS_FORMAT = new RegExp(`(?<![\\w-])${TYPE}(?![\\p{L}])[^\\s:]*:`, "iu");
const KEY_PART =
  "(?:[<{[#]*[\\w-]*(?:key|chave|card|ticket|issue|task|n[uú]mero)[\\w-]*[>}\\]]*:?\\s+)?";
const FORMAT = new RegExp(
  `^${KEY_PART}${TYPE}(?:[[{<]?\\([^()]+\\)[\\]}>]?|\\[[^\\]]*(?:scope|escopo)[^\\]]*\\])?(?:\\[?!\\]?)?:\\s*[<{[]?\\p{L}.*$`,
  "iu"
);

const WORD = /^[a-z][a-z0-9-]*$/;

/** Marca o que está em bloco de código e o nível de cada título (fora dos blocos). */
function readLines(text) {
  let fenced = false;
  return text.split(/\r?\n/).map((raw) => {
    const fence = /^\s*(?:```|~~~)/.test(raw);
    if (fence) fenced = !fenced;
    const heading = !fence && !fenced && raw.match(/^(#{1,6})\s+(.*)$/);
    return {
      raw: fence ? "" : raw,
      fenced: fenced && !fence,
      level: heading ? heading[1].length : 0,
      title: heading ? heading[2] : "",
    };
  });
}

/** Seções com título de commit e, fora delas, o parágrafo da linha "Mensagem de commit: …". */
function commitRegions(lines) {
  const regions = [];
  for (let i = 0; i < lines.length; i++) {
    const { level, title, raw, fenced } = lines[i];
    let end = i + 1;
    if (level && /\bcommits?\b/i.test(title)) {
      while (end < lines.length && !(lines[end].level && lines[end].level <= level)) end++;
    } else if (!level && !fenced && LABEL.test(raw)) {
      while (end < lines.length && lines[end].raw.trim() && !lines[end].level) end++;
    } else {
      continue;
    }
    regions.push(lines.slice(i, end));
    i = end - 1;
  }
  return regions;
}

/** Candidatos a formato: a linha do bloco de código ou o trecho entre crases; sem eles, o texto. */
function formats(region) {
  return region
    .flatMap(({ raw, fenced }) => {
      if (fenced) return [raw.trim()];
      const spans = [...raw.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());
      return spans.length
        ? spans
        : [
            raw
              .replace(LABEL, "")
              .replace(/^[\s>*-]+/, "")
              .trim(),
          ];
    })
    .filter((text) => HAS_FORMAT.test(text));
}

const plain = (text) => text.replace(/[`*_]/g, "").trim();

/** Tipos da tabela "Tipo", da lista que tem `feat` ou `fix` e da linha "Tipos: a, b, c". */
function readTypes(region) {
  const types = new Set();
  let table = false;
  let list = [];
  const closeList = () => {
    if (list.some((t) => /^(?:feat|fix|feature|bugfix)$/.test(t)))
      list.forEach((t) => types.add(t));
    list = [];
  };
  for (const { raw, fenced } of region) {
    if (fenced) continue;
    const cell = raw.match(/^\s*\|([^|]*)\|/)?.[1];
    if (cell === undefined) table = false;
    else if (/^(?:type|tipo)s?$/i.test(plain(cell))) table = true;
    else if (table && WORD.test(plain(cell))) types.add(plain(cell));

    const item = raw.match(/^\s*[-*+]\s+(?:`|\*\*)+([a-z][a-z0-9-]*)(?:`|\*\*|:)+/)?.[1];
    if (item) list.push(item);
    else if (raw.trim()) closeList();

    const named = raw.match(/\b(?:types?|tipos?)\b[^:`]*:\s*(.+)$/i)?.[1];
    if (named) {
      const words = named
        .replace(/\([^)]*\)/g, "")
        .split(/,|\||\/|\s(?:e|ou|and|or)\s/)
        .map((part) => plain(part).replace(/\.+$/, ""));
      const valid = words.filter((w) => WORD.test(w));
      if (valid.length > 1) {
        valid.filter((w) => w !== "etc").forEach((w) => types.add(w));
        if (/\betc\b|\.\.\.|…/.test(named)) CONVENTIONAL_TYPES.forEach((w) => types.add(w));
      }
    }
  }
  closeList();
  return types.size ? [...types] : CONVENTIONAL_TYPES;
}

/**
 * @param {string} text - Conteúdo do documento
 * @param {string} file - Nome dele, para o aviso
 * @returns {CommitConvention | null} `null` quando o documento não fala de commit
 */
export function parseConvention(text, file) {
  const regions = commitRegions(readLines(text));
  if (!regions.length) return null;
  const unknown = { kind: "unknown", file, types: null, refs: false };
  for (const region of regions) {
    const body = region.map((line) => line.raw).join("\n");
    const found = formats(region);
    if (DENIED.test(body) || found.some((format) => !FORMAT.test(format))) return unknown;
    if (!found.length && !/conventional commits/i.test(body)) continue;
    const refs = region.some(
      ({ raw }) => /\bRefs\b/.test(raw) && !/\b(?:opcional|optional)\b/i.test(raw)
    );
    return { kind: "project", file, types: readTypes(region), refs };
  }
  return unknown;
}

/**
 * Convenção do repositório: a do primeiro documento que fala de commit. Só olha a raiz dele, nunca a
 * do workspace, que pode ter regra de outro projeto.
 * @param {string} repoRoot
 * @returns {CommitConvention}
 */
export function findConvention(repoRoot) {
  for (const file of CONVENTION_FILES) {
    const path = join(repoRoot, file);
    const convention = existsSync(path) && parseConvention(readFileSync(path, "utf8"), file);
    if (convention) return convention;
  }
  return DEFAULT_CONVENTION;
}
