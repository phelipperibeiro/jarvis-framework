/**
 * @fileoverview A página de decisões de um produto no Central docs (`{squad}/{produto}/decisoes.md`,
 * #298): lê as entradas e junta as novas. Só trabalha com texto; quem lê e grava é o adaptador.
 *
 * A sessão traz só as decisões novas, como `## DEC-NOVA — {título}`, e a numeração acontece na
 * hora de gravar. Assim, a decisão que outra entrega publicou nesse meio-tempo não se perde nem
 * tem o número repetido. Formato: `templates/engineering/central-decisions-template.md`.
 * @module docs/decision-log
 */

/** @constant {string} Nome do arquivo na pasta do produto */
export const DECISION_LOG_FILE = "decisoes.md";

/** @constant {ReadonlyArray<string>} Campos que toda entrada precisa ter */
export const DECISION_FIELDS = Object.freeze([
  "Decisão",
  "Motivo",
  "O que se perde",
  "Escopo",
  "Data",
  "Card",
  "Status",
]);

const NEW_ID = "DEC-NOVA";
const HEADING = /^## (DEC-NOVA|DEC-\d{3,}) [—–-] (\S.*)$/;
// Título de outro nível é texto livre, salvo o que começa por "DEC-": é uma decisão mal escrita.
const SECTION = /^##(\s|$)|^\s*#+\s*DEC-/i;
const FIELD = /^- \*\*([^*:]+):\*\*(.*)$/;
const FENCE = /^\s*(`{3,}|~{3,})/;
const SUPERSEDES = /^DEC-\d{3,}(\s*,\s*DEC-\d{3,})*$/;
const STATUS = /^(ativa|substituída por DEC-\d{3,})$/;
const ACTIVE = "ativa";

/**
 * Lê as entradas de uma página de decisões (publicada ou da sessão).
 * Fora de um bloco de código, todo `## ` e todo título que começa por `DEC-` precisam ser uma
 * entrada, e todo campo precisa estar dentro de uma; texto livre dentro dela é aceito.
 * @param {string} text
 * @returns {{ entries: Array<{ id: string, title: string, line: number, start: number, end: number, fields: Record<string, string>, statusIndex: number }>, problems: string[] }}
 *   `line` conta a partir de 1; `start`, `end` (exclusivo) e `statusIndex` são índices das linhas.
 */
export function parseDecisions(text) {
  const lines = text.split("\n");
  const entries = [];
  const problems = [];
  let current = null;
  let broken = false; // dentro de um título já recusado: os campos dele não viram outro problema
  let fence = null; // { mark, line } do bloco de código aberto

  // O frontmatter não é corpo: um comentário dele ("# DEC-NOVA…") não é título.
  const bodyStart = lines[0].trimEnd() === "---" ? lines.findIndex((l, i) => i > 0 && l.trimEnd() === "---") + 1 : 0;

  lines.forEach((raw, i) => {
    if (i < bodyStart) return;
    const line = raw.trimEnd();
    const mark = line.match(FENCE)?.[1];
    if (fence) {
      // Fecha com o mesmo caractere, com ao menos o mesmo tamanho e sem mais nada na linha.
      if (mark && mark.startsWith(fence.mark) && line.trim() === mark) fence = null;
      return;
    }
    if (mark) {
      fence = { mark, line: i + 1 };
      return;
    }

    if (SECTION.test(line)) {
      if (current) current.end = i;
      current = null;
      const heading = line.match(HEADING);
      broken = !heading;
      if (!heading) {
        problems.push(`linha ${i + 1}: "${line}" não segue "## DEC-NNN — título"`);
        return;
      }
      current = {
        id: heading[1],
        title: heading[2].trim(),
        line: i + 1,
        start: i,
        end: lines.length,
        fields: {},
        statusIndex: -1,
      };
      entries.push(current);
      return;
    }

    const field = line.match(FIELD);
    if (!field) return;
    const name = field[1].trim();
    if (!current) {
      if (!broken && DECISION_FIELDS.includes(name)) {
        problems.push(`linha ${i + 1}: campo "${name}" fora de uma decisão (falta o título "## DEC-NNN — título")`);
      }
      return;
    }
    if (name in current.fields) {
      problems.push(`linha ${i + 1}: ${label(current)} repete o campo "${name}"`);
      return;
    }
    current.fields[name] = field[2].trim();
    if (name === "Status") current.statusIndex = i;
  });

  if (fence) problems.push(`linha ${fence.line}: bloco de código aberto e não fechado`);

  const seen = new Map();
  for (const entry of entries) {
    for (const name of DECISION_FIELDS) {
      if (!entry.fields[name]) problems.push(`linha ${entry.line}: ${label(entry)} está sem o campo "${name}"`);
    }
    const status = entry.fields.Status;
    if (status && !STATUS.test(status)) {
      problems.push(
        `linha ${entry.statusIndex + 1}: ${label(entry)} tem o status "${status}" (use "ativa" ou "substituída por DEC-NNN")`
      );
    }
    if (entry.id === NEW_ID) continue;
    if (seen.has(entry.id)) {
      problems.push(`linha ${entry.line}: ${entry.id} repetido (já está na linha ${seen.get(entry.id)})`);
    } else {
      seen.set(entry.id, entry.line);
    }
  }

  return { entries, problems };
}

/**
 * Junta as decisões novas à página publicada: numera a partir do maior número, acrescenta no fim
 * e troca só o Status das substituídas. Decisão já publicada (mesmo Card e mesmo título) não entra
 * de novo; sem nenhuma nova, o texto volta idêntico.
 * @param {string | null} page - Página publicada; `null` quando ela ainda não existe
 * @param {string} incoming - Arquivo da sessão, com as entradas `DEC-NOVA`
 * @returns {{ text: string, decisions: Array<{ id: string, title: string, added: boolean }>, superseded: string[] }}
 *   `decisions` segue a ordem do arquivo da sessão; `added: false` = já estava na página
 * @throws {Error} página ou arquivo fora do formato, ou substituição inválida; a mensagem traz todos os problemas
 */
export function mergeDecisions(page, incoming) {
  const current = page === null ? { entries: [], problems: [] } : parseDecisions(page);
  // Na página publicada, toda decisão já tem número: DEC-NOVA ali viraria DEC-NaN na conta abaixo.
  for (const entry of current.entries.filter((e) => e.id === NEW_ID)) {
    current.problems.push(
      `linha ${entry.line}: ${label(entry)} está sem número na página publicada (troque ${NEW_ID} pelo DEC-NNN dela; quem numera é o CLI)`
    );
  }
  failIf(current.problems, "A página de decisões publicada precisa de correção");

  const session = parseDecisions(incoming);
  const problems = [...session.problems];
  if (session.entries.length === 0 && problems.length === 0) {
    problems.push(`nenhuma decisão no arquivo (esperado "## ${NEW_ID} — título")`);
  }

  // A conferência de "já publicada" vem antes da substituição: publicar de novo o mesmo arquivo
  // não pode acusar a decisão antiga como já substituída.
  const published = new Map(current.entries.map((e) => [identity(e), e.id]));
  const byId = new Map(current.entries.map((e) => [e.id, e]));
  const supersededBy = new Map();
  const seen = new Set();
  const decisions = [];
  const blocks = [];
  const sessionLines = incoming.split("\n");
  let last = current.entries.reduce((max, e) => Math.max(max, Number(e.id.slice(4))), 0);

  for (const entry of session.entries) {
    if (entry.id !== NEW_ID) {
      problems.push(`linha ${entry.line}: ${label(entry)} já traz número (use ${NEW_ID}; quem numera é o CLI)`);
      continue;
    }
    const key = identity(entry);
    if (seen.has(key)) {
      problems.push(`linha ${entry.line}: ${label(entry)} aparece duas vezes no arquivo`);
      continue;
    }
    seen.add(key);
    if (published.has(key)) {
      decisions.push({ id: published.get(key), title: entry.title, added: false });
      continue;
    }

    const id = `DEC-${String(++last).padStart(3, "0")}`;
    if (STATUS.test(entry.fields.Status ?? "") && entry.fields.Status !== ACTIVE) {
      problems.push(`linha ${entry.statusIndex + 1}: ${label(entry)} é nova e precisa do status "${ACTIVE}"`);
    }
    for (const oldId of readSupersedes(entry, problems)) {
      const old = byId.get(oldId);
      if (!old) {
        problems.push(`linha ${entry.line}: ${label(entry)} substitui ${oldId}, que não existe na página`);
      } else if (old.fields.Status !== ACTIVE || supersededBy.has(oldId)) {
        const now = supersededBy.has(oldId) ? "por outra decisão deste arquivo" : `(status: ${old.fields.Status})`;
        problems.push(`linha ${entry.line}: ${label(entry)} substitui ${oldId}, que já foi substituída ${now}`);
      } else {
        supersededBy.set(oldId, id);
      }
    }

    const body = sessionLines.slice(entry.start + 1, entry.end).join("\n").trimEnd();
    blocks.push(`## ${id} — ${entry.title}\n${body}`);
    decisions.push({ id, title: entry.title, added: true });
  }
  failIf(problems, "As decisões novas precisam de correção");

  if (blocks.length === 0) return { text: page, decisions, superseded: [] };

  let base;
  if (page === null) {
    base = sessionLines.slice(0, session.entries[0].start).join("\n");
  } else {
    const lines = page.split("\n");
    for (const [oldId, id] of supersededBy) {
      const i = byId.get(oldId).statusIndex;
      lines[i] = lines[i].replace(ACTIVE, `substituída por ${id}`);
    }
    base = withUpdatedAt(lines.join("\n"), incoming);
  }
  // Só a sobra em branco do fim sai; a última linha mantém a quebra que já tinha.
  const head = base.replace(/(\r?\n)\s*$/, "$1");
  const text = `${head}${head.endsWith("\n") ? "" : "\n"}\n${blocks.join("\n\n")}\n`;
  return { text, decisions, superseded: [...supersededBy.keys()] };
}

/** @returns {string} A entrada como a pessoa a reconhece: com o número, ou só o título quando é nova */
function label(entry) {
  return entry.id === NEW_ID ? `"${entry.title}"` : `${entry.id} "${entry.title}"`;
}

/** @returns {string} Card e título, sem diferença de espaço nem de maiúscula */
function identity(entry) {
  const clean = (value) => (value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  return `${clean(entry.fields.Card)}|${clean(entry.title)}`;
}

/** @returns {string[]} Números do campo opcional "Substitui" (separados por vírgula), sem repetição */
function readSupersedes(entry, problems) {
  const value = entry.fields.Substitui;
  if (!value) return [];
  if (!SUPERSEDES.test(value)) {
    problems.push(
      `linha ${entry.line}: ${label(entry)} tem "Substitui: ${value}" (use DEC-NNN, separados por vírgula, ou apague a linha)`
    );
    return [];
  }
  return [...new Set(value.split(",").map((id) => id.trim()))];
}

/** Copia o `updated_at` do frontmatter do arquivo da sessão para o da página. */
function withUpdatedAt(page, incoming) {
  const pattern = /^(---[ \t]*\r?\n(?:(?!---)[^\n]*\n)*?updated_at:[ \t]*)([^\r\n]*)/;
  const date = incoming.match(pattern)?.[2].trim();
  return date ? page.replace(pattern, (_, before) => `${before}${date}`) : page;
}

function failIf(problems, title) {
  if (problems.length > 0) throw new Error(`${title}:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
}
