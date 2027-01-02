/**
 * @fileoverview Regras de forma do `architecture.md` (#303). Recebe textos e devolve problemas: não
 * abre arquivo, não escreve e não julga o conteúdo. Os formatos são os de `eng.start-rules.md`
 * ("Critérios de aceite", "Nove assuntos" e "Cobertura do card").
 * @module validate/architecture
 */

import { codeSpans, isStepsHeading, readLines } from "../proofs/plan-reader.js";
import {
  checkPlaceholders,
  hasSizeMarks,
  heading,
  lastLine,
  normalize,
  problemList,
  requiredHeadings,
  section,
  templateLineTest,
} from "./template.js";

/** Regra → nível padrão. `warning` nunca reprova. */
export const ARCHITECTURE_RULES = Object.freeze({
  "bloco-aberto": "error",
  "secao-ausente": "error",
  "sobra-do-template": "error",
  "chave-fora-de-codigo": "warning",
  "criterios-ausentes": "error",
  "criterio-sem-numero": "error",
  "criterio-repetido": "error",
  "criterio-formato": "error",
  "criterio-substituto": "error",
  "assuntos-ausentes": "error",
  "assunto-dispensa": "error",
  "assunto-em-branco": "error",
  "assunto-resposta": "error",
  "assunto-sem-link": "error",
  "assunto-sem-motivo": "error",
  "assunto-criterio": "error",
  "assunto-questao": "error",
  "assunto-esquecido": "error",
  "cobertura-ausente": "error",
  "cobertura-formato": "error",
  "cobertura-conta": "error",
  "cobertura-lista": "error",
});

// Em qualquer nível: o `eng.rpa.robot` e o `eng.debug` não fixam o nível do título (#333).
const isCriteriaSection = ({ title }) => normalize(title).endsWith("criterios de aceite");
const isTopicsSection = ({ level, title }) => level === 3 && /nove assuntos/i.test(title);
const isQuestionsSection = ({ level, title }) =>
  level === 2 && /quest(ão|ões) em aberto/i.test(title);

/** Sem o negrito: `**Cobertura do card**:` e `**QUANDO** …` valem como o texto simples. */
const plain = (text) => text.replace(/\*\*|__/g, "");

const COVERAGE_LABEL_RE = /^[\s>]*Cobertura do card:/i;
const COVERAGE_RE =
  /(\d+) requisitos?, (\d+) em critérios?, (\d+) fora do escopo, (\d+) em quest(?:ão|ões)/i;
const ITEM_RE = /^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?(.*)$/;

/** Espaços antes do texto. Item de lista com menos de 2 a mais que o primeiro é irmão dele. */
const indentOf = (line) => line.match(/^\s*/)[0].replace(/\t/g, "    ").length;
/** Subitem que é um critério (`- **CA-09** — …`), e não o detalhe do critério de cima. */
const NESTED_CRITERION_RE = /^(?:~~)?CA-\d+\s*(?:\[[^\]]*\])?(?:\([^)]*\))?\s*[—–:-]/;

const FORMATS = [/^QUANDO\s.*\sENTÃO\s.*\sDEVEM?\s+\S/, /^SE\s.*\sENTÃO\s.*\sDEVEM?\s+\S/];
const WHILE_RE = /^ENQUANTO\s.*\sDEVEM?\s+\S/;
const ALWAYS_RE = /\sDEVEM?\s+\S/;

function hasValidFormat(text) {
  if ([...FORMATS, WHILE_RE].some((re) => re.test(text))) return true;
  return !/^(quando|se|enquanto)\s/i.test(text) && ALWAYS_RE.test(text);
}

/**
 * Critérios da seção 1.4, com os riscados marcados.
 * @param {string} text - Conteúdo do `architecture.md`
 * @returns {{ found: boolean, line: number|null, anyId: boolean,
 *   items: Array<{ id: string|null, text: string, line: number, struck: boolean, replacedBy: string|null }> }}
 *   `anyId`: o documento cita algum `CA-NN`; sem nenhum, ele é anterior aos critérios numerados
 */
export function readCriteriaSection(text) {
  const { lines } = readLines(text.normalize("NFC"));
  // Um título de outro nível que termina igual (o do documento, um subtítulo) não toma o lugar da 1.4.
  const found =
    section(lines, (h) => h.level === 3 && isCriteriaSection(h)) ??
    section(lines, isCriteriaSection);
  const items = [];
  const bodies = [];
  let open = false;
  for (const { text: line, number } of found?.lines ?? []) {
    const item = line.trimStart().match(ITEM_RE)?.[1];
    const isCriterion = indentOf(line) < 2 || NESTED_CRITERION_RE.test(plain(item ?? ""));
    const body = isCriterion ? item : undefined;
    if (body !== undefined) bodies.push({ body: plain(body), number });
    // Critério comprido quebrado em duas linhas; sublista, citação e tabela são outra coisa.
    else if (open && /^\s*[^\s*+>|-]/.test(line)) bodies.at(-1).body += ` ${plain(line.trim())}`;
    open = body !== undefined || (open && line.trim() !== "");
  }
  for (const { body, number } of bodies) {
    const struck = body.startsWith("~~");
    const id = body.match(/^(?:~~)?(CA-\d+)\b/)?.[1] ?? null;
    items.push({
      id,
      struck,
      line: number,
      text: body.replace(/^(?:~~)?CA-\d+\s*(?:\[[^\]]*\])?(?:\([^)]*\))?\s*[—–:-]*\s*/, ""),
      replacedBy: struck ? (body.match(/~~.*?substituíd[oa] por (CA-\d+)/)?.[1] ?? null) : null,
    });
  }
  return {
    found: Boolean(found),
    line: found?.line ?? null,
    anyId: lines.some((l) => /\bCA-\d+/.test(l.text)),
    items,
  };
}

/** Divide por um separador, sem cortar dentro de código, de parênteses ou de colchetes. */
function splitOutside(text, separator) {
  const spans = codeSpans(text);
  const parts = [""];
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const span = spans.find((s) => s.start === i);
    if (span) {
      parts[parts.length - 1] += text.slice(span.start, span.end);
      i = span.end - 1;
      continue;
    }
    if ("([".includes(text[i])) depth++;
    else if (")]".includes(text[i])) depth = Math.max(0, depth - 1);
    if (text[i] === separator && depth === 0) parts.push("");
    else parts[parts.length - 1] += text[i];
  }
  return parts.map((p) => p.trim());
}

/** Células de cada linha de dados da primeira tabela; a coluna da resposta vem do cabeçalho. */
function readTopicTable(lines) {
  const cells = (text) =>
    text
      .trim()
      .replace(/^\||\|$/g, "")
      .split(/(?<!\\)\|/)
      .map((c) => c.trim());
  const rows = lines.filter(({ text }) => /^\s*\|/.test(text));
  if (rows.length < 2) return [];
  const answer = cells(rows[0].text).findIndex((c) => normalize(c) === "resposta");
  return rows
    .slice(1)
    .filter(({ text }) => !/^[\s|:-]+$/.test(text))
    .map(({ text, number }) => {
      const row = cells(text);
      return { topic: row[0], answer: row.at(answer) ?? "", line: number, text };
    });
}

function checkCriteria(criteria, old, add) {
  const missing = old ? { level: "warning" } : {};
  if (!criteria.found) return;
  if (criteria.items.length === 0) {
    add(
      "criterios-ausentes",
      criteria.line,
      "nenhum critério de aceite na seção",
      "escreva um por linha, com número CA-NN e um dos quatro formatos",
      missing
    );
  }
  const live = new Set(criteria.items.filter((c) => !c.struck && c.id).map((c) => c.id));
  const seen = new Map();
  for (const { id, text, line, struck, replacedBy } of criteria.items) {
    if (!id) {
      add(
        "criterio-sem-numero",
        line,
        "critério de aceite sem número",
        "comece com **CA-NN** — e o próximo número livre",
        missing
      );
      continue;
    }
    if (seen.has(id)) {
      add(
        "criterio-repetido",
        line,
        `${id} repetido (já usado na linha ${seen.get(id)})`,
        "use o próximo número livre"
      );
    } else seen.set(id, line);
    if (struck) {
      if (replacedBy && !live.has(replacedBy) && !criteria.items.some((c) => c.id === replacedBy)) {
        add(
          "criterio-substituto",
          line,
          `${id} diz ter sido substituído por ${replacedBy}, que não existe`,
          `escreva o ${replacedBy} ou corrija o número`
        );
      }
      continue;
    }
    if (!hasValidFormat(text)) {
      add(
        "criterio-formato",
        line,
        `${id} fora dos quatro formatos`,
        'use "QUANDO … ENTÃO … DEVE …", "SE … ENTÃO … DEVE …", "ENQUANTO … DEVE …" ou "O sistema DEVE …"'
      );
    }
  }
}

/** As quatro respostas aceitas, numa célula que pode juntar várias separadas por `;`. */
function checkAnswer({ topic, answer, line }, { live, known, questions }, add) {
  if (!/[\p{L}\p{N}]/u.test(answer)) {
    add(
      "assunto-em-branco",
      line,
      `"${topic}" sem resposta`,
      "responda com CA-NN, já coberto por {link}, não se aplica: {motivo} ou a questão da seção 8"
    );
    return;
  }
  const ids = [...new Set(answer.match(/\bCA-\d+/g) ?? [])];
  // A questão pode ser citada só pela âncora do link: [prazo](#q1--prazo).
  const asked = [
    ...new Set([...answer.matchAll(/\bQ(\d+)\b|#q(\d+)/g)].map((m) => `Q${m[1] ?? m[2]}`)),
  ];
  const covered = /já cobert[oa]/i.test(answer);
  const notApplicable = /não se aplica/i.test(answer);
  if (!ids.length && !asked.length && !covered && !notApplicable) {
    add(
      "assunto-resposta",
      line,
      `a resposta de "${topic}" não é uma das quatro aceitas`,
      "use CA-NN, já coberto por {link}, não se aplica: {motivo} ou a questão da seção 8"
    );
  }
  // Seção 1.4 sem nenhum critério já foi apontada: repetir em cada citação seria o mesmo defeito.
  for (const id of known.size ? ids.filter((x) => !live.has(x)) : []) {
    add(
      "assunto-criterio",
      line,
      `"${topic}" cita ${id}, que ${known.has(id) ? "foi substituído" : "não existe na seção 1.4"}`,
      "escreva o critério ou corrija o número"
    );
  }
  for (const id of asked.filter((x) => !questions.has(x))) {
    add(
      "assunto-questao",
      line,
      `"${topic}" cita ${id}, que não existe na seção 8`,
      "abra a questão ou corrija o número"
    );
  }
  for (const part of splitOutside(plain(answer), ";")) {
    if (/já cobert[oa]/i.test(part) && !/\]\([^)\s]+/.test(part)) {
      add(
        "assunto-sem-link",
        line,
        `"${topic}" diz "já coberto" sem o link do código`,
        "aponte o arquivo e a linha que resolvem"
      );
    }
    // Junto de outra resposta, "não se aplica" no meio de uma frase é só texto.
    const alone = !/\bCA-\d+|\bQ\d+\b|#q\d+|já cobert/i.test(part);
    const claims = alone ? /não se aplica/i : /(?:^|:\s*)não se aplica/i;
    if (claims.test(part) && !/não se aplica\s*:\s*\S.*\p{L}/iu.test(part)) {
      add(
        "assunto-sem-motivo",
        line,
        `"${topic}" diz "não se aplica" sem o motivo`,
        "escreva não se aplica: e um motivo que cite algo da tarefa"
      );
    }
  }
}

/** Texto sem o que está entre parênteses: assunto citado no motivo de outro não foi respondido. */
function withoutParens(text) {
  let out = text;
  for (let next; (next = out.replace(/\([^()]*\)/g, "")) !== out;) out = next;
  return out;
}

/** A frase "Fora desta tarefa:", inclusive quebrada em linhas ou seguida de uma lista. */
function readLeftOut(lines) {
  const start = lines.findIndex(({ text }) => /^\W*Fora desta tarefa:/i.test(plain(text)));
  if (start === -1) return null;
  let text = plain(lines[start].text).replace(/^\W*Fora desta tarefa:/i, "");
  let blank = false;
  for (const { text: line } of lines.slice(start + 1)) {
    const item = line.match(ITEM_RE)?.[1];
    if (!line.trim()) blank = true;
    else if (item !== undefined) text += `; ${plain(item)}`;
    else if (blank) break;
    else text += ` ${plain(line.trim())}`;
  }
  return { text, number: lines[start].number };
}

function checkTopics(lines, { template, rigor, criteria, old, isTemplateLine }, add) {
  const found = section(lines, isTopicsSection);
  const expected = section(readLines(template).lines, isTopicsSection);
  if (!found || !expected) return; // seção ausente já foi apontada; template sem a tabela não cobra
  const topics = readTopicTable(expected.lines).map((r) => r.topic);

  const dispensed = found.lines.find(({ text }) => /^\W*Dispensada:/i.test(text));
  if (dispensed) {
    const reason = normalize(dispensed.text);
    const documentation = reason.includes("tarefa so de documentacao");
    if (!documentation && !(reason.includes("rigor minimo") && rigor === "mínimo")) {
      add(
        "assunto-dispensa",
        dispensed.number,
        `dispensa não aceita no rigor ${rigor}`,
        "preencha a tabela; só tarefa de documentação ou rigor mínimo a dispensam"
      );
    }
    return;
  }

  const rows = readTopicTable(found.lines);
  const outside = readLeftOut(found.lines);
  if (rows.length === 0 && (!outside || rigor !== "padrão")) {
    add(
      "assuntos-ausentes",
      found.line,
      "a tabela dos nove assuntos está vazia",
      rigor === "mínimo"
        ? "escreva Dispensada: rigor mínimo."
        : "responda aos assuntos ou diga por que a tabela foi dispensada",
      old ? { level: "warning" } : {}
    );
    return;
  }

  const questions = new Set();
  for (const { text } of section(lines, isQuestionsSection)?.lines ?? []) {
    const id = text.match(/^(?:#{3,}\s+|\|\s*)\**(Q\d+)\b/)?.[1];
    if (id) questions.add(id);
  }
  const known = new Set(criteria.items.map((c) => c.id));
  const live = new Set(criteria.items.filter((c) => !c.struck).map((c) => c.id));
  for (const row of rows.filter((r) => !isTemplateLine(r.text))) {
    checkAnswer(row, { live, known, questions }, add);
  }
  if (rigor === "mínimo") return;

  const answered = new Set(rows.map((r) => normalize(r.topic)));
  const leftOut = rigor === "padrão" && outside ? splitOutside(outside.text, ";") : [];
  const named = leftOut.map((part) => ({ part, names: normalize(withoutParens(part)) }));
  for (const topic of topics.filter((t) => !answered.has(normalize(t)))) {
    const part = named.find(({ names }) => names.includes(normalize(topic)))?.part;
    if (!part) {
      add(
        "assunto-esquecido",
        outside?.number ?? found.line,
        `o assunto "${topic}" não foi respondido`,
        rigor === "alto"
          ? "acrescente a linha: no rigor alto entram as nove"
          : 'acrescente a linha ou cite o assunto em "Fora desta tarefa:", com o motivo'
      );
    } else if (!/\([^)]*\p{L}[^)]*\)|[:—–]\s*\p{L}|\bporque\b/u.test(part)) {
      add(
        "assunto-sem-motivo",
        outside.number,
        `"${topic}" ficou fora da tarefa sem o motivo`,
        "escreva o motivo entre parênteses"
      );
    }
  }
}

function checkCoverage(lines, { template, old, isTemplateLine }, add) {
  if (!readLines(template).lines.some(({ text }) => COVERAGE_LABEL_RE.test(plain(text)))) return;
  const index = lines.findIndex(({ text }) => COVERAGE_LABEL_RE.test(plain(text)));
  if (index === -1) {
    const passe = section(lines, ({ title }) => /passe crítico/i.test(title));
    add(
      "cobertura-ausente",
      passe?.line ?? lastLine(lines),
      'falta a linha "Cobertura do card:"',
      "releia o card e escreva a conta no fim da seção 2.5",
      old ? { level: "warning" } : {}
    );
    return;
  }
  const { text, number } = lines[index];
  if (isTemplateLine(text)) return;
  const numbers = plain(text).match(COVERAGE_RE)?.slice(1).map(Number);
  if (!numbers) {
    add(
      "cobertura-formato",
      number,
      "linha da cobertura fora do formato",
      "use: N requisitos, K em critérios, M fora do escopo, Q em questões"
    );
    return;
  }
  const [total, inCriteria, outOfScope, asked] = numbers;
  const sum = inCriteria + outOfScope + asked;
  if (total !== sum) {
    add(
      "cobertura-conta",
      number,
      `a cobertura não fecha: ${total} requisitos, mas ${inCriteria} + ${outOfScope} + ${asked} = ${sum}`,
      "releia o card e dê um destino a cada requisito"
    );
  }
  let listed = 0;
  let base = null;
  for (const { text } of lines.slice(index + 1)) {
    // A cobertura pode estar numa citação, como o rótulo dela.
    const line = text.replace(/^\s*>\s?/, "");
    if (!line.trim()) continue;
    const isItem = ITEM_RE.test(line.trimStart());
    if (isItem) base ??= indentOf(line);
    // Subitem e continuação não contam nem encerram a lista.
    if (isItem ? indentOf(line) >= base + 2 : /^\s/.test(line)) continue;
    if (!isItem) {
      const label = plain(line).trim();
      const isDelivery = /^\W*Instruções de entrega/i.test(label);
      // "Instruções de entrega:" sem texto na linha abre a lista da entrega: daqui em diante, os
      // itens são dela, e a lista da cobertura tem de ter vindo antes, como no template.
      if (isDelivery && label.endsWith(":")) break;
      // A linha que apresenta a lista e as instruções escritas numa linha só podem vir antes dela.
      if (listed === 0 && (isDelivery || label.endsWith(":"))) continue;
      break;
    }
    listed++;
  }
  if (listed !== outOfScope + asked) {
    add(
      "cobertura-lista",
      number,
      `a lista da cobertura tem ${listed} itens, mas a conta diz ${outOfScope + asked} (${outOfScope} fora do escopo + ${asked} em questões)`,
      "liste, um por linha, só os requisitos que não viraram critério, antes de Instruções de entrega"
    );
  }
}

function checkHeadings(lines, { template, rigor, old, size }, add) {
  const key = ({ level, title }) => `${level} ${normalize(title)}`;
  const present = new Map();
  for (const { text, number } of lines) {
    const h = heading(text);
    if (h && !present.has(key(h))) present.set(key(h), number);
  }
  const required = requiredHeadings(template, size);
  if (size !== "grande" && !hasSizeMarks(template)) {
    // Template de antes dos tamanhos: não dá para saber o que é opcional. Critério nunca é.
    const absent = required.filter((h) => !present.has(key(h)));
    const optional = absent.filter((h) => !isCriteriaSection(h));
    if (optional.length) {
      add(
        "secao-ausente",
        lastLine(lines),
        `o template em uso não diz o que o tamanho ${size} exige, e faltam ${optional.length} seções dele: ${optional.map((h) => h.title).join("; ")}`,
        "confira se alguma faz falta e acrescente as marcas de tamanho ao template",
        { level: "warning" }
      );
    }
    for (const h of absent.filter(isCriteriaSection)) {
      add(
        "secao-ausente",
        lastLine(lines),
        `falta a seção "### ${h.title}"`,
        "acrescente-a no documento"
      );
    }
    return;
  }
  // Documento que nasceu curto e virou médio: a pessoa já o aprovou sem essas seções.
  const grown = size === "médio" && lines.some(({ text }) => isStepsHeading(text));
  for (const [i, h] of required.entries()) {
    if (present.has(key(h))) continue;
    // Seção que falta não tem linha: vale a da próxima seção que existe.
    const next = required.slice(i + 1).find((x) => present.has(key(x)));
    const isNew = isCriteriaSection(h) || isTopicsSection(h);
    const light = h.level === 3 && rigor === "mínimo" && !isCriteriaSection(h);
    add(
      "secao-ausente",
      next ? present.get(key(next)) : lastLine(lines),
      `falta a seção "${"#".repeat(h.level)} ${h.title}"`,
      next ? "acrescente-a antes desta linha" : "acrescente-a no fim do documento",
      light || (old && isNew) || (grown && h.from === "medio") ? { level: "warning" } : {}
    );
  }
}

/** Valor de `rigor` do `context.md`; sem ele, ou fora dos três, `padrão`. */
export function readRigor(contextText = "") {
  const value = contextText.normalize("NFC").match(/^[\s>*-]*rigor\**:\**\s*([\p{L}]+)/imu)?.[1];
  return { minimo: "mínimo", alto: "alto" }[normalize(value ?? "")] ?? "padrão";
}

/**
 * @param {string} raw - Conteúdo do `architecture.md`
 * @param {{ template: string, rigor?: "mínimo"|"padrão"|"alto",
 *   size?: import("../core/task-document.js").TaskSize }} options
 * @returns {import("./template.js").Problem[]}
 */
export function validateArchitecture(raw, { template, rigor = "padrão", size = "grande" }) {
  const { problems, add } = problemList(ARCHITECTURE_RULES);
  const text = raw.normalize("NFC");
  const { lines, openFence } = readLines(text);
  const criteria = readCriteriaSection(text);
  const isTemplateLine = templateLineTest(template);
  // O tamanho pequeno é mais novo que os critérios numerados: não há documento antigo para tolerar.
  const old = !criteria.anyId && size !== "pequeno";
  const context = { template, rigor, criteria, old, isTemplateLine, size };

  if (openFence) {
    add("bloco-aberto", openFence, "bloco de código aberto e não fechado", "feche o bloco");
  }
  checkHeadings(lines, context, add);
  checkPlaceholders(lines, isTemplateLine, add);
  checkCriteria(
    { ...criteria, items: criteria.items.filter((c) => !isTemplateLine(lineAt(lines, c.line))) },
    old,
    add
  );
  if (size !== "pequeno") checkTopics(lines, context, add);
  checkCoverage(lines, context, add);
  return problems;
}

const lineAt = (lines, number) => lines.find((l) => l.number === number).text;
