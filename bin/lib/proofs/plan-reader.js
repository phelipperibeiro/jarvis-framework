/**
 * @fileoverview Lê um `plan.md` e devolve a aprovação, os comandos de cada repositório, as fases, as
 * tarefas e as provas (#304). Só transforma texto em dados: não abre arquivo nem executa nada, para
 * outro comando poder reaproveitar.
 *
 * Os formatos lidos são os de `templates/engineering/plan-template.md` (cabeçalho), da seção "Prova da
 * tarefa" de `eng.plan-rules.md` e da "Aprovação gravada" de `eng.transitions-rules.md`. O que o leitor
 * não entende vira erro com o número da linha, nunca é ignorado: prova ignorada pareceria verde.
 * @module proofs/plan-reader
 */

/**
 * @typedef {Object} RepoCommands
 * @property {string} name
 * @property {string} folder - Pasta onde os comandos rodam, relativa ao workspace
 * @property {Map<string, string>} runs - Nome do `Run` → comando
 * @property {string[]} build - Comandos da linha `Build:`
 * @property {number} line
 */

/**
 * @typedef {Object} Proof
 * @property {string} task - `1.2` ou `1.T`
 * @property {string[]} criteria - `CA-NN` na frente da prova (pode ser vazio)
 * @property {"run"|"command"|"manual"} type
 * @property {string} text - A prova como aparece no plano, sem as crases
 * @property {string} [command] - O que executar (`run` e `command`)
 * @property {string} [test] - Nome do teste (`run`)
 * @property {RepoCommands} [repo] - Onde executar (`run` e `command`)
 * @property {number} line
 */

const APPROVED_RE = /^\d{4}-\d{2}-\d{2} por [^\s{}][^{}]*?: ".+"$/;
const ADVISOR_RE = /^sem aprovação explícita \(autonomia alta, Advisor\)$/;
const CRITERIA_RE = /^(CA-\d+(?:\s*,\s*CA-\d+)*)\s*:\s*/;

/** Texto entre chaves que sobrou do template (`{comando}`). */
const isPlaceholder = (text) => /^\{[^{}]*\}$/.test(text);

/**
 * Trechos de código de uma linha (`` `a` `` ou ``` ``a`b`` ```), com a posição e se estão entre
 * parênteses (nos comandos do cabeçalho, entre parênteses fica a origem do comando).
 * @param {string} line
 * @returns {Array<{ text: string, start: number, end: number, inParens: boolean }>}
 */
export function codeSpans(line) {
  const spans = [];
  let depth = 0;
  let i = 0;
  while (i < line.length) {
    if (line[i] !== "`") {
      if (line[i] === "(") depth++;
      else if (line[i] === ")") depth = Math.max(0, depth - 1);
      i++;
      continue;
    }
    const ticks = line.slice(i).match(/^`+/)[0].length;
    let close = i + ticks;
    for (;;) {
      close = line.indexOf("`", close);
      if (close === -1) break;
      const run = line.slice(close).match(/^`+/)[0].length;
      if (run === ticks) break;
      close += run;
    }
    if (close === -1) {
      i += ticks;
      continue;
    }
    let text = line.slice(i + ticks, close);
    if (/^ .*\S.* $/.test(text)) text = text.slice(1, -1);
    spans.push({ text, start: i, end: close + ticks, inParens: depth > 0 });
    i = close + ticks;
  }
  return spans;
}

/** @returns {{ status: "approved"|"advisor"|"missing", line: number|null }} */
function readApproval(header) {
  for (const { text, number } of header) {
    const value = text.match(/^\*\*Aprovado em:\*\*\s*(.*)$/)?.[1].trim();
    if (value === undefined) continue;
    if (APPROVED_RE.test(value)) return { status: "approved", line: number };
    if (ADVISOR_RE.test(value)) return { status: "advisor", line: number };
    return { status: "missing", line: number };
  }
  return { status: "missing", line: null };
}

function readRepos(header, errors) {
  const repos = [];
  let repo = null;
  for (const { text, number } of header) {
    if (text.startsWith("**Comandos de ")) {
      const [name, folder] = codeSpans(text);
      repo = null;
      if (!name || !folder || isPlaceholder(name.text) || isPlaceholder(folder.text)) {
        errors.push({
          line: number,
          message: "bloco de comandos sem o nome do repositório ou sem a pasta entre crases",
        });
        continue;
      }
      if (repos.some((r) => r.name === name.text)) {
        errors.push({ line: number, message: `dois blocos de comandos para "${name.text}"` });
        continue;
      }
      repo = { name: name.text, folder: folder.text, runs: new Map(), build: [], line: number };
      repos.push(repo);
      continue;
    }
    const item = text.match(/^- (Run|Build)\b([^:`]*):\s*(.*)$/);
    if (!repo) {
      if (item)
        errors.push({ line: number, message: `linha "${item[1]}" fora de um bloco de comandos` });
      continue;
    }
    if (!item) {
      if (text.startsWith("- ")) {
        errors.push({
          line: number,
          message: "linha do bloco de comandos que não é Run nem Build",
        });
      } else repo = null;
      continue;
    }
    const [, kind, rawName, value] = item;
    if (/^nenhum\b/.test(value)) continue;
    const commands = codeSpans(value)
      .filter((s) => !s.inParens)
      .map((s) => s.text.trim());
    if (commands.length === 0 || commands.some((c) => !c || isPlaceholder(c))) {
      errors.push({ line: number, message: `linha "${kind}" sem comando entre crases` });
      continue;
    }
    if (kind === "Build") {
      repo.build.push(...commands);
      continue;
    }
    const runName = rawName.trim();
    if (!runName || repo.runs.has(runName)) {
      errors.push({
        line: number,
        message: runName ? `dois Run com o nome "${runName}"` : "Run sem nome",
      });
      continue;
    }
    repo.runs.set(runName, commands[0]);
  }
  return repos;
}

/** `{repo}: {resto}` quando o prefixo é o nome de um repositório do cabeçalho. */
function splitRepo(text, repos) {
  const repo = repos.find((r) => text.startsWith(`${r.name}: `));
  return repo
    ? { repo, rest: text.slice(repo.name.length + 2).trim() }
    : { repo: null, rest: text };
}

/** O único repositório que atende à condição; `null` se nenhum ou mais de um. */
function onlyRepo(repos, matches) {
  if (repos.length === 1) return repos[0];
  const found = repos.filter(matches);
  return found.length === 1 ? found[0] : null;
}

/** @returns {Partial<Proof>|{ error: string }} */
function parseProof(body, repos) {
  const manual = body.match(/^(`*)\s*manual:\s*(.*)$/i);
  if (manual) {
    const text = (manual[1] ? manual[2].replace(manual[1], "") : manual[2]).trim();
    if (!text || isPlaceholder(text)) return { error: "prova manual sem dizer o que conferir" };
    return { type: "manual", text: `manual: ${text}` };
  }

  const span = codeSpans(body)[0];
  if (!span || span.start !== 0) {
    return {
      error:
        "formato de prova desconhecido (use `run {nome} | {teste}`, um comando entre crases ou manual:)",
    };
  }
  const rest = body.slice(span.end);
  if (codeSpans(rest).some((s) => !s.inParens) || /CA-\d+/.test(rest)) {
    return { error: "mais de uma prova na mesma linha (use uma linha para cada)" };
  }
  const text = span.text.trim();
  if (!text || isPlaceholder(text)) return { error: "prova com o texto do template, sem comando" };
  if (repos.length === 0) {
    return { error: 'prova com comando, mas o cabeçalho não tem o bloco "Comandos de {repo}"' };
  }

  if (/^run\s/.test(text)) {
    const parts = text.match(/^run\s+(.+?)\s+\|\s+(.+)$/);
    if (!parts || isPlaceholder(parts[1]) || isPlaceholder(parts[2])) {
      return { error: "prova run sem o nome do Run ou do teste (use `run {nome} | {teste}`)" };
    }
    const { repo: named, rest: name } = splitRepo(parts[1], repos);
    const repo = named ?? onlyRepo(repos, (r) => r.runs.has(name));
    if (!repo) {
      const some = repos.some((r) => r.runs.has(name));
      return {
        error: some
          ? `mais de um repositório tem o Run "${name}" (use \`run {repo}: ${name} | …\`)`
          : `o Run "${name}" não existe no cabeçalho`,
      };
    }
    if (!repo.runs.has(name)) {
      return { error: `o Run "${name}" não existe no cabeçalho de "${repo.name}"` };
    }
    return { type: "run", text, repo, command: repo.runs.get(name), test: parts[2].trim() };
  }

  const { repo: named, rest: command } = splitRepo(text, repos);
  const repo =
    named ??
    onlyRepo(repos, (r) => r.build.includes(command) || [...r.runs.values()].includes(command));
  if (!repo) {
    return { error: "não dá para saber em que repositório rodar (use `{repo}: {comando}`)" };
  }
  return { type: "command", text, repo, command };
}

/**
 * Linhas de um markdown que ficam fora de bloco de código cercado, com o número de cada uma.
 * @param {string} text
 * @returns {{ lines: Array<{ text: string, number: number }>, openFence: number|null }}
 *   `openFence`: linha do bloco aberto e não fechado
 */
export function readLines(text) {
  const lines = [];
  let fence = null;
  let fenceLine = null;
  for (const [i, raw] of text.split(/\r?\n/).entries()) {
    // Crase depois das três crases é código em linha (```x``` no começo da linha), não uma cerca.
    const mark = raw.match(/^\s*(`{3,}(?!.*`)|~{3,})/)?.[1];
    if (fence) {
      if (mark && mark[0] === fence[0] && mark.length >= fence.length) fence = null;
      continue;
    }
    if (mark) {
      fence = mark;
      fenceLine = i + 1;
      continue;
    }
    lines.push({ text: raw.trimEnd(), number: i + 1 });
  }
  return { lines, openFence: fence ? fenceLine : null };
}

/** `CA-NN` do campo `Critérios:`; os riscados e os de dentro de um `nenhum (…)` não contam. */
function readCriteria(text, line) {
  const live = text.replace(/~~.*?~~/g, "").trim();
  const ids = /^nenhum\b/i.test(live) ? [] : (live.match(/CA-\d+/g) ?? []);
  return { text: live, ids: [...new Set(ids)], line };
}

/**
 * Fases exigidas por uma linha `**Dependência**: Requer …`, nas formas `FASE 1`, `FASES 1 e 2`,
 * `FASES 1 a 3`, `FASE 2 e FASE 3`, `FASE 1; FASE 2` e `FASE 1 + FASE 2`. Parênteses e o que vem
 * depois da frase são explicação.
 * @returns {string[]|null} `null` quando a linha não é uma dependência de fase
 */
function readRequired(line) {
  const value = line.match(/\*\*Dependências?:?\*\*:?\s*(.*)$/i)?.[1];
  const sentence = value
    ?.replace(/\([^)]*\)/g, "")
    .match(/(?:\b(?:Requer|Depende)\b|^(?=FASES?\s))(.*)$/i)?.[1]
    .split(/\.(?:\s|$)|\(|;(?!\s*FASES?\s+\d+\s*(?:$|[,;+]|e\s|complet))/i)[0];
  const list = sentence?.match(
    /FASES?\s+\d+(?:(?:\s*[,;+]\s*|\s+(?:e|a|à|até)\s+|\s*[-–]\s*)(?:d?as?\s+)?(?:FASES?\s+)?\d+)*/i
  )?.[0];
  if (!list) return null;
  const numbers = new Set();
  for (const [, from, to] of list.matchAll(/(\d+)(?:(?:\s+(?:a|à|até)\s+|\s*[-–]\s*)(\d+))?/gi)) {
    for (let n = Number(from); n <= Number(to ?? from); n++) numbers.add(String(n));
  }
  return [...numbers];
}

/** Linhas do cabeçalho sem a marca de citação. */
const unquote = (lines) => lines.map((l) => ({ ...l, text: l.text.replace(/^>\s?/, "").trim() }));

/**
 * Lê o plano inteiro. `errors` vazio = dá para executar.
 * @param {string} text - Conteúdo do `plan.md`
 * @returns {{ approval: { status: string, line: number|null }, repos: RepoCommands[],
 *   phases: string[], phaseTitles: Array<{ id: string, line: number }>,
 *   dependencies: Array<{ phase: string, line: number, requires: string[] }>,
 *   tasks: Array<{ id: string, phase: string, line: number, hasProof: boolean,
 *     criteria: { text: string, ids: string[], line: number }|null }>,
 *   proofs: Proof[], errors: Array<{ line: number|null, message: string }> }}
 */
export function parsePlan(text) {
  const errors = [];
  const { lines, openFence } = readLines(text);
  if (openFence) errors.push({ line: openFence, message: "bloco de código aberto e não fechado" });

  const body = lines.findIndex((l) => /^## /.test(l.text));
  const header = unquote(lines.slice(0, body === -1 ? undefined : body));

  const approval = readApproval(header);
  const repos = readRepos(header, errors);
  const found = readTasks(body === -1 ? [] : lines.slice(body), repos, errors, {
    taskId: (line) => line.match(/^### (\d+\.(?:\d+|T))\b/)?.[1],
    outside: "Prova: fora de uma tarefa (o título da tarefa é `### 1.2 Nome`)",
    none: "nenhuma tarefa do plano tem o campo Prova:",
    repeated: (id) => `duas tarefas com o número ${id}`,
  });
  return { approval, repos, ...found, errors };
}

/** Título da seção "Passos" do `architecture.md`, com ou sem número. */
export const isStepsHeading = (line) => /^## (?:\d+\.\s*)?Passos\b/i.test(line);

/**
 * Lê os passos da tarefa pequena (#311), na seção "Passos" do `architecture.md`, e devolve o mesmo
 * formato de `parsePlan`: o passo 2 é a tarefa `1.2`. Só essa seção é lida, porque o resto do
 * documento tem títulos numerados e exemplos que pareceriam tarefas.
 * @param {string} text - Conteúdo do `architecture.md`
 * @returns {ReturnType<typeof parsePlan> & { section: number|null }} `section`: linha da seção
 */
export function parseSteps(text) {
  const errors = [];
  const { lines, openFence } = readLines(text);
  if (openFence) errors.push({ line: openFence, message: "bloco de código aberto e não fechado" });

  const body = lines.findIndex((l) => /^## /.test(l.text));
  const approval = readApproval(unquote(lines.slice(0, body === -1 ? undefined : body)));
  const start = lines.findIndex((l) => isStepsHeading(l.text));
  if (start === -1) {
    errors.push({ line: null, message: 'falta a seção "## Passos"' });
    const empty = { phases: [], phaseTitles: [], dependencies: [], tasks: [], proofs: [] };
    return { approval, repos: [], ...empty, errors, section: null };
  }
  const length = lines.slice(start + 1).findIndex((l) => /^##? /.test(l.text));
  const own = lines.slice(start + 1, length === -1 ? undefined : start + 1 + length);
  const first = own.findIndex((l) => /^#{3,6} /.test(l.text));
  const repos = readRepos(unquote(own.slice(0, first === -1 ? undefined : first)), errors);
  const found = readTasks(first === -1 ? [] : own.slice(first), repos, errors, {
    taskId: (line) => line.match(/^### Passo (\d+)\b/i)?.[1].replace(/^/, "1."),
    outside: "Prova: fora de um passo (o título do passo é `### Passo 1: Nome`)",
    none: "nenhum passo tem o campo Prova:",
    repeated: (id) => `dois passos com o número ${id.slice(2)}`,
  });
  return {
    approval,
    repos,
    ...found,
    phases: found.tasks.length ? ["1"] : [],
    errors,
    section: lines[start].number,
  };
}

/**
 * Fases, tarefas e provas do corpo de um documento. Os erros entram em `errors`.
 * @param {Array<{ text: string, number: number }>} lines
 * @param {RepoCommands[]} repos
 * @param {Array<{ line: number|null, message: string }>} errors
 * @param {{ taskId: (line: string) => string|undefined, outside: string, none: string,
 *   repeated: (id: string) => string }} format - Como o título de uma tarefa é escrito, e as
 *   mensagens de prova fora dela, de nenhuma prova e de número repetido
 */
function readTasks(lines, repos, errors, { taskId, outside, none, repeated }) {
  const phases = [];
  const phaseTitles = [];
  const dependencies = [];
  const tasks = [];
  const items = [];
  let task = null;
  let inProof = false;
  let proofEnded = false;
  let inCriteria = false;

  for (const { text: line, number } of lines) {
    if (/^#{1,6} /.test(line)) {
      inProof = false;
      proofEnded = false;
      inCriteria = false;
      const phase = line.match(/^## FASE (\d+)\b/i)?.[1];
      if (phase) {
        // Número repetido mistura as provas de duas fases ou tarefas no --fase e no --tarefa.
        if (phases.includes(phase)) {
          errors.push({ line: number, message: `duas fases com o número ${phase}` });
        }
        phases.push(phase);
        phaseTitles.push({ id: phase, line: number });
      }
      const id = taskId(line);
      task = id
        ? { id, phase: id.split(".")[0], line: number, hasProof: false, criteria: null }
        : null;
      if (task && tasks.some((t) => t.id === task.id)) {
        errors.push({ line: number, message: repeated(task.id) });
      }
      if (task) tasks.push(task);
      continue;
    }
    const requires = phaseTitles.length ? readRequired(line) : null;
    if (requires) dependencies.push({ phase: phaseTitles.at(-1).id, line: number, requires });
    const criteria = task && !inProof && line.match(/^\*\*Critérios:\*\*\s*(.*)$/);
    if (criteria && !task.criteria) {
      task.criteria = readCriteria(criteria[1], number);
      inCriteria = true;
      continue;
    }
    if (inCriteria && /^\s*[^\s*#>|-]/.test(line)) {
      task.criteria = readCriteria(`${task.criteria.text} ${line}`, task.criteria.line);
      continue;
    }
    inCriteria = false;
    const field = task && line.match(/^\*\*Prova:\*\*\s*(.*)$/);
    if (field) {
      inProof = true;
      if (field[1]) items.push({ task, text: field[1], line: number });
      continue;
    }
    if (/^\*{0,2}Provas?\*{0,2}:/i.test(line)) {
      const message = task ? "campo de prova fora do formato (use `**Prova:**`)" : outside;
      errors.push({ line: number, message });
      inProof = false;
      continue;
    }
    if (proofEnded && /^\s*[-*] /.test(line)) {
      errors.push({
        line: number,
        message: "lista depois da Prova: (deixe a Prova: por último na tarefa)",
      });
    }
    if (!inProof || !line.trim()) continue;
    if (/^(\*\*|---)/.test(line)) {
      inProof = false;
      proofEnded = true;
      continue;
    }
    const item = line.match(/^\s*[-*] (?:\[[ x]\] )?(.*)$/);
    if (item) items.push({ task, text: item[1], line: number });
    else if (/^\s/.test(line) && items.at(-1)?.task === task)
      items.at(-1).text += ` ${line.trim()}`;
    else errors.push({ line: number, message: "linha fora do formato dentro de Prova:" });
  }

  const proofs = [];
  for (const { task: owner, text: raw, line } of items) {
    if (raw.startsWith("~~")) {
      // Prova riscada: o critério foi substituído, e a prova do substituto fica em outra linha.
      const end = raw.indexOf("~~", 2);
      const rest = raw.slice(end + 2);
      if (end === -1 || codeSpans(rest).length || /CA-\d+\s*:/.test(rest)) {
        errors.push({ line, message: "prova riscada junto de outra (use uma linha para cada)" });
      }
      continue;
    }
    owner.hasProof = true;
    const criteria = raw.match(CRITERIA_RE)?.[1].split(/\s*,\s*/) ?? [];
    const { error, ...proof } = parseProof(raw.replace(CRITERIA_RE, "").trim(), repos);
    if (error) errors.push({ line, message: error });
    else proofs.push({ task: owner.id, criteria, ...proof, line });
  }
  if (items.length === 0 && errors.length === 0) {
    errors.push({ line: null, message: none });
  }
  return { phases, phaseTitles, dependencies, tasks, proofs };
}

/**
 * As provas da fase ou da tarefa pedida; sem filtro, todas.
 * @param {ReturnType<typeof parsePlan>} plan
 * @param {{ phase?: string, task?: string }} [filter]
 * @returns {{ proofs: Proof[], error: string|null }}
 */
export function selectProofs(plan, { phase, task } = {}) {
  let proofs = plan.proofs;
  if (task !== undefined) {
    const id = String(task).toUpperCase();
    if (!plan.tasks.some((t) => t.id === id)) {
      return { proofs: [], error: `a tarefa ${task} não existe no plano` };
    }
    proofs = proofs.filter((p) => p.task === id);
    if (proofs.length === 0) return { proofs, error: `a tarefa ${task} não tem prova` };
  } else if (phase !== undefined) {
    if (
      !plan.phases.includes(String(phase)) &&
      !plan.tasks.some((t) => t.phase === String(phase))
    ) {
      return { proofs: [], error: `a fase ${phase} não existe no plano` };
    }
    proofs = proofs.filter((p) => p.task.split(".")[0] === String(phase));
    if (proofs.length === 0) return { proofs, error: `a fase ${phase} não tem prova` };
  } else if (proofs.length === 0) {
    // Prova riscada não roda: sem nenhuma de pé, um resultado verde não provaria nada.
    return { proofs, error: "nenhuma prova a rodar: todas as provas do plano estão riscadas" };
  }
  return { proofs, error: null };
}
