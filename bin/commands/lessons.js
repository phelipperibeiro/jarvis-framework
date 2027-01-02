import { realpathSync, statSync } from "node:fs";
import { isAbsolute, join, normalize, relative, sep } from "node:path";
import { TaskSessionError, findSessionsDir, parseTaskKey } from "../lib/core/task-session.js";
import { secretKind } from "../lib/docs/scan-files.js";
import {
  LessonError,
  MAX_AGE_DAYS,
  addLesson,
  checkSignal,
  checkText,
  expiredLessons,
  filterLessons,
  lastSourceDate,
  lessonStatus,
  parseAreas,
  penalizeLesson,
} from "../lib/lessons/lessons.js";
import { LESSONS_FILE, readLessons, writeLessons } from "../lib/lessons/store.js";
import { configureFromFlags, logger } from "../lib/utils/logger.js";
import { GREEN, YELLOW, RED, DIM, NC } from "../lib/utils/ui.js";

const USAGE = {
  add: 'Uso: jarvis eng-global-lessons add "<lição>" --sinal S --area A[,B] --tarefa K --lugar arquivo[#item|:linha] [--mesma L-NNN | --nova]',
  list: "Uso: jarvis eng-global-lessons list [--confirmadas] [--area A[,B]]",
  penalize: 'Uso: jarvis eng-global-lessons penalize L-NNN --tarefa K --motivo "<motivo>"',
  prune: "Uso: jarvis eng-global-lessons prune [--dry-run]",
};

const NOTHING_SAVED = "Nada foi gravado.";

const isBlank = (value) => value === undefined || !String(value).trim();

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Dia de hoje no relógio da pessoa (`AAAA-MM-DD`). */
function localDay(now) {
  const two = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** Vem antes de qualquer outra conferência, para nenhuma mensagem de erro repetir o valor. */
function refuseSecrets(flags) {
  const fields = {
    "na lição ou nos argumentos": (flags._ ?? []).join(" "),
    "no --lugar": flags.lugar,
    "no --motivo": flags.motivo,
    "no --sinal": flags.sinal,
    "no --area": flags.area,
    "no --tarefa": flags.tarefa,
    "no --mesma": flags.mesma,
  };
  for (const [where, value] of Object.entries(fields)) {
    const kind = value === undefined ? null : secretKind(String(value));
    if (kind) throw new LessonError(`possível segredo ${where}: ${kind}`);
  }
}

/** O CLI aceita opção desconhecida: aqui ela chega como argumento, ou como argumento a mais. */
function readArgs(action, args = [], expected) {
  const unknown = args.filter((arg, i) => i >= expected || arg.startsWith("-"));
  if (unknown.length) {
    throw new LessonError(`argumento desconhecido: ${unknown.join(" ")}\n${USAGE[action]}`);
  }
  return args;
}

function requireFields(action, fields) {
  const missing = Object.keys(fields).filter((name) => isBlank(fields[name]));
  if (missing.length) throw new LessonError(`falta ${missing.join(", ")}\n${USAGE[action]}`);
}

/**
 * O arquivo do lugar existe na sessão da tarefa ou no workspace. O item (`#A2`) e a linha (`:12`)
 * não são conferidos.
 */
function checkPlace(raw, key, { root, sessions }) {
  const place = raw.trim();
  const file = normalize(place.replace(/(#.*|:\d+)$/, ""));
  const leaves = isAbsolute(file) || file === ".." || file.startsWith(`..${sep}`);
  const bases = [...new Set([key.toLowerCase(), key])].map((name) => join(sessions, "eng", name));
  bases.push(root);

  const realBases = bases.flatMap((base) => {
    try {
      return [realpathSync(base)];
    } catch {
      return [];
    }
  });
  const isInside = (path) =>
    realBases.some((base) => {
      const rel = relative(base, path);
      return rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
    });
  const found =
    !leaves &&
    bases.some((base) => {
      try {
        // O caminho real: um link simbólico pode apontar para fora.
        const path = realpathSync(join(base, file));
        return statSync(path).isFile() && isInside(path);
      } catch {
        return false;
      }
    });
  if (found) return place;
  const reason = leaves ? "fica fora da sessão e do workspace" : "não existe";
  const searched = bases.map((base) => `  ${leaves ? base : join(base, file)}`);
  throw new LessonError(
    `o arquivo do lugar "${place}" ${reason}; procurado em:\n${searched.join("\n")}`
  );
}

/** Uma lição em linhas, com as origens. */
function show(lesson) {
  const sources = lesson.sources.map((s) => `${s.task} ${s.place} (${s.signal}, ${s.date})`);
  const penalties = lesson.penalties.map((p) => `${p.task} (${p.reason}, ${p.date})`);
  return [
    `${lesson.id} · ${lessonStatus(lesson)} · ${lesson.areas.join(", ")}`,
    `  ${lesson.text}`,
    `  ${DIM}origens: ${sources.join("; ")}${NC}`,
    ...(penalties.length ? [`  ${DIM}penalidades: ${penalties.join("; ")}${NC}`] : []),
  ];
}

function add(flags, { cwd, today }) {
  const [text] = readArgs("add", flags._, 1);
  const { sinal, area, tarefa, lugar, mesma, nova } = flags;
  requireFields("add", {
    "o texto da lição": text,
    "--sinal": sinal,
    "--area": area,
    "--tarefa": tarefa,
    "--lugar": lugar,
  });
  if (mesma !== undefined && nova) {
    throw new LessonError(`use --mesma ou --nova, não as duas\n${USAGE.add}`);
  }
  const clean = checkText(text, "o texto da lição");
  const signal = checkSignal(sinal);
  const areas = parseAreas(area);
  const task = parseTaskKey(tarefa);
  const folders = findSessionsDir(flags, cwd);
  const place = checkPlace(lugar, task, folders);

  const path = join(folders.sessions, LESSONS_FILE);
  const source = { task, place, signal, date: today };
  const result = addLesson(
    readLessons(path),
    { text: clean, areas, source },
    { same: mesma, isNew: nova }
  );
  if (result.kind === "similar") {
    const lines = [
      `${YELLOW}⚠️  Há lição parecida:${NC}`,
      ...result.similar.map((l) => `  ${l.id} · ${lessonStatus(l)} · ${l.text}`),
      "Repita com --mesma L-NNN se é a mesma, ou com --nova se é outra.",
      NOTHING_SAVED,
    ];
    return { code: 1, lines };
  }
  const { lesson } = result;
  if (result.kind === "suspended") {
    const lines = [
      `${YELLOW}⚠️  ${lesson.id} está suspensa: atrapalhou mais de uma tarefa e não volta sozinha.${NC}`,
      NOTHING_SAVED,
    ];
    return { code: 0, lines };
  }
  writeLessons(path, result.lessons);
  const done = result.kind === "created" ? "lição gravada" : "origem registrada";
  const lines = [`${GREEN}✅ ${lesson.id}: ${done}${NC}`, ...show(lesson)];
  return { code: 0, lines };
}

function list(flags, { cwd, today }) {
  readArgs("list", flags._, 0);
  const areas = flags.area === undefined ? undefined : parseAreas(flags.area);
  const { sessions } = findSessionsDir(flags, cwd);
  const lessons = readLessons(join(sessions, LESSONS_FILE));
  if (!lessons.length) return { code: 0, lines: ["Nenhuma lição gravada."] };

  const shown = filterLessons(lessons, { confirmed: flags.confirmadas, areas });
  const lines = shown.flatMap(show);
  if (!shown.length) lines.push("Nenhuma lição com esse filtro.");
  const expired = flags.confirmadas ? 0 : expiredLessons(lessons, today).length;
  if (expired) {
    const total = count(expired, "candidata passou", "candidatas passaram");
    lines.push(
      `${YELLOW}⚠️  ${total} de ${MAX_AGE_DAYS} dias sem se repetir; veja com jarvis eng-global-lessons prune --dry-run${NC}`
    );
  }
  return { code: 0, lines };
}

function penalize(flags, { cwd, today }) {
  const [id] = readArgs("penalize", flags._, 1);
  const { tarefa, motivo } = flags;
  requireFields("penalize", {
    "o número da lição": id,
    "--tarefa": tarefa,
    "--motivo": motivo,
  });
  const reason = checkText(motivo, "o motivo");
  const task = parseTaskKey(tarefa);
  const path = join(findSessionsDir(flags, cwd).sessions, LESSONS_FILE);
  const { changed, lessons, lesson } = penalizeLesson(readLessons(path), id, {
    task,
    reason,
    date: today,
  });
  if (!changed) {
    const lines = [`${lesson.id} já tem a penalidade da tarefa ${task}.`, NOTHING_SAVED];
    return { code: 0, lines };
  }
  writeLessons(path, lessons);
  const lines = [`${GREEN}✅ ${lesson.id}: penalidade registrada${NC}`, ...show(lesson)];
  return { code: 0, lines };
}

function prune(flags, { cwd, today }) {
  readArgs("prune", flags._, 0);
  const path = join(findSessionsDir(flags, cwd).sessions, LESSONS_FILE);
  const lessons = readLessons(path);
  const expired = expiredLessons(lessons, today);
  if (!expired.length) {
    return { code: 0, lines: [`Nenhuma candidata passou de ${MAX_AGE_DAYS} dias.`] };
  }
  const total = count(expired.length, "candidata", "candidatas");
  const title = flags.dryRun
    ? `${total} a remover (nada foi removido):`
    : `${GREEN}✅ ${total} removida${expired.length === 1 ? "" : "s"}:${NC}`;
  if (!flags.dryRun) {
    writeLessons(
      path,
      lessons.filter((lesson) => !expired.includes(lesson))
    );
  }
  const removed = expired.map(
    (l) => `  ${l.id} · última origem em ${lastSourceDate(l)} · ${l.text}`
  );
  return { code: 0, lines: [title, ...removed] };
}

const ACTIONS = { add, list, penalize, prune };

/**
 * Executa um subcomando do `jarvis eng-global-lessons`. Separado de `lessons` para ser testável.
 * @param {"add"|"list"|"penalize"|"prune"} action
 * @param {Record<string, unknown>} flags - `_`, as opções do subcomando, `ide`, `env`
 * @param {string} [cwd]
 * @param {{ now?: Date }} [options]
 * @returns {{ code: 0|1|2, error?: string, unexpected?: boolean, lines?: string[] }} 1 só quando há
 *   lição parecida; `unexpected`: o erro não é da chamada nem do arquivo das lições
 */
export function runLessons(action, flags = {}, cwd = process.cwd(), { now = new Date() } = {}) {
  try {
    refuseSecrets(flags);
    return ACTIONS[action](flags, { cwd, today: localDay(now) });
  } catch (err) {
    if (err instanceof LessonError || err instanceof TaskSessionError) {
      return { code: 2, error: err.message };
    }
    // Sem isto o Node sairia com 1, que aqui quer dizer "há lição parecida".
    return { code: 2, error: `erro inesperado: ${err.message}`, unexpected: true };
  }
}

export function lessons(action, flags) {
  configureFromFlags(flags);
  const { code, error, unexpected, lines = [] } = runLessons(action, flags);
  if (error) logger.error(`${RED}❌ ${error}${NC}${unexpected ? "" : `\n${NOTHING_SAVED}`}`);
  // A parecida pede resposta: aparece mesmo com --quiet.
  else if (code === 1) logger.error(lines.join("\n"));
  else logger.info(lines.join("\n"));
  process.exitCode = code;
}
