/**
 * @fileoverview Regras da mensagem de commit do `jarvis eng-global-commit-check` (#297). Só texto: quem lê o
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

/** Valor de `core.commentChar` com que o git escolhe o caractere a cada commit, e os que ele pode escolher. */
const AUTO = "auto";
const AUTO_CHARS = "#;@!$%^&|:";

/** Mensagens que o git escreve, ou que somem no autosquash. */
const AUTOMATIC = /^(?:Merge |(?:Revert|Reapply) "|(?:fixup|squash|amend)! )/;

const TASK_KEY = "(?:\\d+|[A-Z][A-Z0-9]*-\\d+)";
const NOT_A_TASK = /^(?:\d{4}-\d{2}(?!\d)|(?:UTF|SHA|ISO|RFC|CVE|HTTP|AES|MD|ES)-\d)/;
const SUBJECT = /^([^\s():!]+)(?:\([^()]+\))?!?:(.*)$/;

const TOOL =
  "(?:claude|anthropic|copilot|cursor|codex|chatgpt|openai|gpt-\\d|gemini|windsurf|opencode|kiro|devin)";
const TOOL_EMAIL =
  /(?:noreply@(?:anthropic|openai)\.com|cursoragent@cursor\.com|copilot@users\.noreply\.github\.com)$/i;
// "Claude", "Devin" e "Kiro" também são nomes de gente: sozinhos, só contam com e-mail de ferramenta ou sem e-mail.
const TOOL_NAME =
  /^(?:claude (?:code|opus|sonnet|haiku|fable|\d).*|(?:github )?copilot.*|cursor(?: agent)?|(?:openai )?codex.*|chatgpt.*|gpt-\d.*|gemini(?: (?:cli|code|pro|flash|\d).*)?|windsurf|opencode|devin ai.*)$/i;
const PERSON_OR_TOOL = /^(?:claude|devin|kiro)$/i;
// A linha inteira é a assinatura: "criado com cursor de paginação" é texto de quem escreveu.
const GENERATED = new RegExp(
  `^[^\\p{L}*-]*(?:co-)?(?:generated|created|gerado|criado) (?:with|by|using|com|por|pelo|pela) ` +
    `\\[?(?:github |openai |google )?${TOOL}(?: (?:code|cli|ai|agent|opus|sonnet|haiku|fable|[\\d.]+))*` +
    `[\\].!]*\\s*(?:\\(.*\\)|<.*>|https?:\\S+)?\\s*$`,
  "iu"
);
const TOOL_LINK =
  /https?:\/\/(?:www\.)?(?:claude\.com\/claude-code(?![\w/-])|claude\.ai\/code\b|chatgpt\.com\/codex\b)/i;

/**
 * Tira do arquivo o que o git também tira: o que vem da linha de corte (`git commit -v`) em diante e
 * as linhas de comentário. As linhas tiradas ficam vazias, para o número da linha continuar certo.
 * @param {string} text
 * @param {string | null} [commentChar] - Prefixo das linhas de comentário, com um ou mais caracteres.
 *   Nulo: o git não abriu o editor e vai manter essas linhas. `auto`: vale o caractere da linha de
 *   corte; sem ela, nada é tirado, para não apagar um assunto como `#42 feat: …`
 * @returns {string}
 */
export function cleanMessageFile(text, commentChar = "#") {
  const lines = text.split(/\r?\n/);
  let prefix = commentChar;
  if (commentChar === AUTO) {
    // O git escolheu o caractere neste commit: só a linha de corte diz qual foi.
    const scissors = lines.find((l) => l.slice(1) === ` ${SCISSORS}` && AUTO_CHARS.includes(l[0]));
    if (!scissors) return text;
    prefix = scissors[0];
  }
  const cut = lines.findIndex((line) => line === `${prefix ?? "#"} ${SCISSORS}`);
  return (cut < 0 ? lines : lines.slice(0, cut))
    .map((line) => (prefix && line.startsWith(prefix) ? "" : line))
    .join("\n");
}

/**
 * Chave da tarefa no começo do último trecho da branch (`feature/297-titulo`, `TASK-123-titulo`).
 * Chave minúscula não é deduzida: `fix-404-pagina` viraria a tarefa `fix-404`. Versão, data e nome
 * técnico (`UTF-8`) também não são tarefa.
 * @param {string} branch
 * @returns {string | null}
 */
export function keyFromBranch(branch) {
  const last = String(branch).split("/").pop();
  if (NOT_A_TASK.test(last) || /^releases?\//i.test(branch)) return null;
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
  // Vale a chave solta, com # ou no fim de um link; não vale dentro de outra (12 em TASK-12).
  const own = new RegExp(`(?<![\\w-])${key.replace(/[.]/g, "\\.")}(?![\\w-])`, "i");
  if (refs.some((ref) => own.test(ref.value))) return [];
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
