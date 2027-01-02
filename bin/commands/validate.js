import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findTaskDocument, sessionSize } from "../lib/core/task-document.js";
import { TaskSessionError, findTaskSession, parseTaskKey } from "../lib/core/task-session.js";
import { readRigor, validateArchitecture } from "../lib/validate/architecture.js";
import { validatePlan } from "../lib/validate/plan.js";
import { validateSteps } from "../lib/validate/steps.js";
import { resolveTemplate } from "../lib/validate/template.js";
import { configureFromFlags, logger } from "../lib/utils/logger.js";
import { GREEN, YELLOW, RED, NC } from "../lib/utils/ui.js";

const USAGE = "Uso: jarvis eng-global-validate architecture|plan {KEY}";
const DOCUMENTS = ["architecture", "plan"];

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const read = (dir, file) => readFileSync(join(dir, file), "utf8");

function readOptions([document, rawKey, ...extra] = []) {
  if (!document) throw new TaskSessionError(`falta o documento a conferir\n${USAGE}`);
  if (!DOCUMENTS.includes(document)) {
    throw new TaskSessionError(`documento desconhecido: "${document}"\n${USAGE}`);
  }
  if (!rawKey) throw new TaskSessionError(`falta a chave da tarefa\n${USAGE}`);
  // O CLI aceita opção desconhecida; aqui ela chega como argumento a mais.
  if (extra.length) {
    throw new TaskSessionError(`argumento desconhecido: ${extra.join(" ")}\n${USAGE}`);
  }
  return { document, key: parseTaskKey(rawKey) };
}

/**
 * Confere a forma do `architecture.md` ou do `plan.md` da sessão. Só lê: nada é gravado nem executado.
 * @param {Record<string, unknown>} flags - `_` (documento e chave), `ide`, `env`
 * @param {string} [cwd]
 * @param {{ log?: (line: string) => void }} [options]
 * @returns {{ code: 0|1|2, error?: string, unexpected?: boolean,
 *   problems?: import("../lib/validate/template.js").Problem[] }} `unexpected`: o erro não é do
 *   documento nem da chamada (disco, permissão)
 */
export function runValidate(flags = {}, cwd = process.cwd(), { log = () => {} } = {}) {
  try {
    const { document, key } = readOptions(flags._);
    // Na tarefa pequena sem plan.md, o plano são os passos do architecture.md.
    const { session, envPath, file } =
      document === "plan"
        ? findTaskDocument(flags, cwd, key)
        : { ...findTaskSession(flags, cwd, key, "architecture.md"), file: "architecture.md" };
    const { text: template, warnings } = resolveTemplate(
      file.replace(/\.md$/, "-template.md"),
      envPath
    );

    let problems;
    if (document === "architecture") {
      const context = existsSync(join(session, "context.md")) ? read(session, "context.md") : "";
      const size = sessionSize(session);
      const text = read(session, file);
      problems = validateArchitecture(text, { template, rigor: readRigor(context), size });
      if (size === "pequeno") problems.push(...validateSteps(text, { template, alone: false }));
    } else if (file === "architecture.md") {
      problems = validateSteps(read(session, file), { template });
    } else {
      // Os CA-NN vêm dele: conferir só o plano pareceria aprovação.
      if (!existsSync(join(session, "architecture.md"))) {
        throw new TaskSessionError(
          `architecture.md não encontrado: ${join(session, "architecture.md")}`
        );
      }
      const architecture = read(session, "architecture.md");
      problems = validatePlan(read(session, file), { architecture, template });
    }

    // Os de outro documento ficam no fim: o número da linha não se compara com os daqui.
    const sorted = [...problems].sort(
      (a, b) => Boolean(a.file) - Boolean(b.file) || a.line - b.line
    );
    const errors = sorted.filter((p) => p.level === "error");
    const notices = sorted.filter((p) => p.level === "warning");
    const show = (p) => `linha ${p.line}${p.file ? ` do ${p.file}` : ""}: ${p.message} → ${p.fix}`;

    const shown = document === "plan" && file !== "plan.md" ? `passos do ${file}` : file;
    for (const warning of warnings) log(`${YELLOW}⚠️  ${warning}${NC}`);
    const total = errors.length ? count(errors.length, "problema", "problemas") : "nenhum problema";
    const noted = notices.length ? ` e ${count(notices.length, "aviso", "avisos")}` : "";
    log(`${errors.length ? `${RED}❌` : `${GREEN}✅`} ${shown}: ${total}${noted}${NC}`);
    for (const p of errors) log(`  ${show(p)}`);
    for (const p of notices) log(`  ${YELLOW}⚠️  ${show(p)}${NC}`);
    return { code: errors.length ? 1 : 0, problems: [...errors, ...notices] };
  } catch (err) {
    if (err instanceof TaskSessionError) return { code: 2, error: err.message };
    // Sem isto o Node sairia com 1, que aqui quer dizer documento com problema.
    return { code: 2, error: `erro inesperado: ${err.message}`, unexpected: true };
  }
}

export function validate(flags) {
  configureFromFlags(flags);
  const { code, error, unexpected } = runValidate(flags, process.cwd(), {
    log: (l) => logger.info(l),
  });
  if (error) logger.error(`❌ ${error}${unexpected ? "" : "\nNada foi conferido."}`);
  process.exitCode = code;
}
