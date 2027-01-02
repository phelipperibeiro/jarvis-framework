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
  /^[\s*_-]*(?:(?:formato|padrão|estilo) d[aeo]s? )?(?:mensage(?:m|ns) de commit|commit messages?|commits?)(?: (?:format|style))?[\s*_]*:/i;
// "Em vez de", "opcional", "recomendado": o projeto cita o Conventional Commits, mas não o exige.
const NOT_REQUIRED =
  /(?:\b(?:not?|without|instead|optional|appreciated|encouraged|recommended|prefer(?:red)?|used to|sem|em vez|ao invés|opcional|recomend\w*|prefer\w*)(?![\p{L}])|n't\b|(?<!\p{L})não(?!\p{L}))/iu;
const CONDITIONAL =
  /(?<!\p{L})(?:may|can|could|when|if|optional|opcional|quando|caso|se|pode|podem|houver)(?!\p{L})/iu;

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
  return text.split(/\r?\n/).map((raw, index, all) => {
    const fence = /^\s*(?:```|~~~)/.test(raw);
    if (fence) fenced = !fenced;
    const underline = /^[^\s|>*+-]/.test(raw) && all[index + 1]?.match(/^(=+|-{2,})\s*$/)?.[1];
    const heading =
      !fence &&
      !fenced &&
      (raw.match(/^(#{1,6})\s+(.*)$/) ||
        (underline && ["", underline[0] === "=" ? "#" : "##", raw]));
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

/** O rótulo fala de outra coisa: escopos ou nomes de branch. */
const OTHER_LIST = /scope|escopo|branch|prefix/i;
/** O rótulo dá exemplos, não a lista fechada. */
const OPEN_LIST =
  /such as|e\.g\.|example|exemplo|common|comu[mn]|used|usad[oa]s|includ|inclu[ie]|(?<!\p{L})como(?!\p{L})|\betc\b|\.\.\.|…/iu;
const MORE_TYPES = /\b(?:other|outros|demais) (?:types|tipos)\b/i;

/**
 * Tipos da tabela "Tipo", das listas (quando uma delas tem `feat` ou `fix`) e da linha "Tipos: a, b".
 * Lista que só dá exemplos se soma aos tipos do Conventional Commits.
 */
function readTypes(region) {
  const types = new Set();
  const items = [];
  let open = false;
  let table = false;
  let label = "";
  for (const { raw, fenced } of region) {
    if (fenced || !raw.trim()) continue;
    const cell = raw.match(/^\s*\|([^|]*)\|/)?.[1];
    if (cell === undefined) table = false;
    else if (/^(?:type|tipo)s?$/i.test(plain(cell))) table = !OTHER_LIST.test(label);
    else if (table && WORD.test(plain(cell))) {
      types.add(plain(cell));
      open ||= OPEN_LIST.test(label);
    }
    if (cell !== undefined) continue;

    const bullet = /^\s*[-*+]\s/.test(raw);
    const item = raw.match(/^\s*[-*+]\s+(?:`|\*\*)+([a-z][a-z0-9-]*)(?:`|\*\*|:)+/)?.[1];
    if (item && !OTHER_LIST.test(label)) {
      items.push(item);
      open ||= OPEN_LIST.test(label);
    }
    if (!bullet) label = raw;

    const named = raw.match(/^(.*\b(?:types?|tipos?)\b[^:`]*):\s*(.+)$/i);
    if (!named || OTHER_LIST.test(named[1])) continue;
    const words = named[2]
      .replace(/\([^)]*\)/g, "")
      .split(/,|\||\/|\s(?:e|ou|and|or)\s/)
      .map((part) => plain(part).replace(/\.+$/, ""))
      .filter((word) => WORD.test(word) && word !== "etc");
    if (words.length > 1) {
      words.forEach((word) => types.add(word));
      open ||= OPEN_LIST.test(raw);
    }
  }
  if (items.some((t) => /^(?:feat|fix|feature|bugfix)$/.test(t)))
    items.forEach((t) => types.add(t));
  if (!types.size) return CONVENTIONAL_TYPES;
  if (open || region.some(({ raw }) => MORE_TYPES.test(raw))) {
    CONVENTIONAL_TYPES.forEach((t) => types.add(t));
  }
  return [...types];
}

/** As frases do texto corrido: linha quebrada no meio da frase não a separa. */
const sentences = (body) => body.split(/\n\s*\n|\n(?=\s*[-*+#|]\s?)|[.!?](?=\s|$)/);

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
    const cited = sentences(body).filter((text) => /conventional\s+commits/i.test(text));
    if (cited.some((text) => NOT_REQUIRED.test(text))) return unknown;
    if (found.some((format) => !FORMAT.test(format))) return unknown;
    if (!found.length && !cited.length) continue;
    // Só a frase que pede a linha conta: num bloco de exemplo, não dá para saber se é obrigatória.
    const refs = region.some(
      ({ raw, fenced }) => !fenced && /\bRefs\b/.test(raw) && !CONDITIONAL.test(raw)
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
