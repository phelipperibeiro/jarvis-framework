/**
 * @fileoverview Regras da mensagem de commit do `jarvis commit-check` (#297). Só texto: quem lê o
 * arquivo, a branch e o `ENV.md` é o comando, e quem lê a convenção do projeto é o `convention.js`.
 * @module commit/message
 */

/**
 * @typedef {{ line: number, message: string, fix: string }} CommitProblem
 */

/** Tipos aceitos quando o projeto não lista os dele. */
export const CONVENTIONAL_TYPES = Object.freeze([
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
]);

const FORMAT = "tipo(escopo): descrição";
const SCISSORS = "------------------------ >8 ------------------------";

/** Mensagens que o git escreve, ou que somem no autosquash. */
const AUTOMATIC = /^(?:Merge |Revert "|(?:fixup|squash|amend)! )/;

const TASK_KEY = "(?:\\d+|[A-Z][A-Z0-9]*-\\d+)";
const SUBJECT = /^([^\s():!]+)(?:\([^()]+\))?!?:(.*)$/;

const TOOL =
  "(?:claude|anthropic|copilot|cursor|codex|chatgpt|openai|gpt-\\d|gemini|windsurf|opencode|kiro|devin)";
const TOOL_EMAIL =
  /(?:noreply@(?:anthropic|openai)\.com|cursoragent@cursor\.com|copilot@users\.noreply\.github\.com)$/i;
// "Claude" e "Devin" também são nomes de gente: sozinhos, só contam com e-mail de ferramenta ou sem e-mail.
const TOOL_NAME =
  /^(?:claude (?:code|opus|sonnet|haiku|fable|\d).*|(?:github )?copilot.*|cursor(?: agent)?|(?:openai )?codex.*|chatgpt.*|gpt-\d.*|gemini(?: (?:cli|code|pro|flash|\d).*)?|windsurf|opencode|kiro|devin ai.*)$/i;
const PERSON_OR_TOOL = /^(?:claude|devin)$/i;
const GENERATED = new RegExp(
  `^[^\\p{L}]*(?:co-)?(?:generated|created|gerado|criado) (?:with|by|using|com|por|pelo|pela)\\b.*\\b${TOOL}\\b`,
  "iu"
);
const TOOL_LINK =
  /https?:\/\/(?:www\.)?(?:claude\.(?:com\/claude-code|ai\/code)|chatgpt\.com\/codex|openai\.com\/codex|github\.com\/features\/copilot)\b/i;

/**
 * Tira do arquivo o que o git também tira: o que vem da linha de corte (`git commit -v`) em diante e
 * as linhas de comentário. As linhas tiradas ficam vazias, para o número da linha continuar certo.
 * @param {string} text
 * @param {string} [commentChar]
 * @returns {string}
 */
export function cleanMessageFile(text, commentChar = "#") {
  const lines = text.split(/\r?\n/);
  const cut = lines.findIndex((line) => line === `${commentChar} ${SCISSORS}`);
  return (cut < 0 ? lines : lines.slice(0, cut))
    .map((line) => (line.startsWith(commentChar) ? "" : line))
    .join("\n");
}

/**
 * Chave da tarefa no começo do último trecho da branch (`feature/297-titulo`, `TASK-123-titulo`).
 * Chave minúscula não é deduzida: `fix-404-pagina` viraria a tarefa `fix-404`.
 * @param {string} branch
 * @returns {string | null}
 */
export function keyFromBranch(branch) {
  const last = String(branch).split("/").pop();
  return last.match(new RegExp(`^(${TASK_KEY})(?=$|[-_])`))?.[1] ?? null;
}

function isToolCoAuthor(line) {
  const value = line.match(/^\s*co-authored-by:\s*(.*)$/i)?.[1];
  if (value === undefined) return false;
  const [, name, email = ""] = value.match(/^([^<]*)(?:<([^>]*)>)?/);
  if (TOOL_EMAIL.test(email.trim()) || TOOL_NAME.test(name.trim())) return true;
  return PERSON_OR_TOOL.test(name.trim()) && !email.trim();
}

/** Só o que a ferramenta escreve sozinha; menção a IA no texto é revista no `eng.pr`. */
const isToolMark = (line) => isToolCoAuthor(line) || GENERATED.test(line) || TOOL_LINK.test(line);

/** Tira a chave do início do assunto: a da tarefa, seja qual for a forma, ou uma no formato comum. */
function withoutKey(subject, key) {
  if (key) {
    const start = subject.replace(/^#/, "");
    const rest = start.slice(key.length);
    if (start.toLowerCase().startsWith(key.toLowerCase()) && /^:?\s/.test(rest)) {
      return rest.replace(/^:?\s+/, "");
    }
  }
  return subject.replace(new RegExp(`^#?${TASK_KEY}:?\\s+`), "");
}

function checkSubject(subject, line, { types, key }) {
  const accepted = `tipos aceitos: ${types.join(", ")}`;
  const text = withoutKey(subject, key);
  const match = text.match(SUBJECT);
  if (!match) {
    const first = text.match(/^[^\s():!]+/)?.[0];
    if (types.includes(first)) {
      const bare = text.trim() === first;
      return [
        {
          line,
          message: bare
            ? "o assunto não tem descrição"
            : `o assunto não segue o formato: "${subject}"`,
          fix: `escreva como ${FORMAT}`,
        },
      ];
    }
    return [
      {
        line,
        message: `o assunto não começa com um tipo: "${subject}"`,
        fix: `escreva como ${FORMAT}; ${accepted}`,
      },
    ];
  }
  const problems = [];
  const [, type, description] = match;
  if (!types.includes(type)) {
    problems.push({ line, message: `tipo desconhecido: "${type}"`, fix: accepted });
  }
  if (!description.trim()) {
    problems.push({
      line,
      message: "o assunto não tem descrição",
      fix: `escreva como ${FORMAT}`,
    });
  } else if (!/^\s/.test(description)) {
    problems.push({
      line,
      message: "falta o espaço depois dos dois-pontos",
      fix: `escreva como ${FORMAT}`,
    });
  }
  return problems;
}

function checkRefs(lines, subjectIndex, key) {
  const refs = lines
    .map((text, index) => ({ value: text.match(/^Refs:(.*)$/i)?.[1].trim(), line: index + 1 }))
    .filter((ref, index) => index > subjectIndex && ref.value);
  const keys = refs.flatMap((ref) => ref.value.split(/[\s,;]+/));
  if (keys.some((k) => k.replace(/^#/, "").toLowerCase() === key.toLowerCase())) return [];
  if (!refs.length) {
    return [
      { line: lines.length, message: "falta a linha Refs:", fix: `acrescente "Refs: ${key}"` },
    ];
  }
  return [
    {
      line: refs[0].line,
      message: `Refs: aponta para outra tarefa: "${refs[0].value}"`,
      fix: `use "Refs: ${key}"`,
    },
  ];
}

/**
 * @param {string} message - Já sem os comentários do git, quando vem de arquivo
 * @param {{
 *   types?: readonly string[] | null,
 *   key?: string | null,
 *   refs?: boolean,
 *   noToolMarks?: boolean,
 * }} [rules] - `types` nulo: convenção não entendida, o assunto não é conferido; `refs`: exige a linha
 *   `Refs:` da `key`; `noToolMarks`: `ARTIFACT_STYLE=human-generated`
 * @returns {CommitProblem[]}
 */
export function checkMessage(
  message,
  { types = CONVENTIONAL_TYPES, key = null, refs = false, noToolMarks = false } = {}
) {
  const lines = message.trimEnd().split(/\r?\n/);
  const subjectIndex = lines.findIndex((line) => line.trim());
  if (subjectIndex < 0) {
    return [{ line: 1, message: "a mensagem está vazia", fix: `escreva como ${FORMAT}` }];
  }
  const subject = lines[subjectIndex].trim();
  if (AUTOMATIC.test(subject)) return [];

  const problems = types ? checkSubject(subject, subjectIndex + 1, { types, key }) : [];
  if (noToolMarks) {
    lines.forEach((text, index) => {
      if (!isToolMark(text)) return;
      problems.push({
        line: index + 1,
        message: `marca de ferramenta de IA: "${text.trim()}"`,
        fix: "apague a linha (ARTIFACT_STYLE=human-generated)",
      });
    });
  }
  if (refs && key) problems.push(...checkRefs(lines, subjectIndex, key));
  return problems;
}
