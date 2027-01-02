// Apoio dos testes do `jarvis eng-global-validate` (#303): exemplos corretos, estragos e workspace temporário.
import { after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const ler = (...p) => readFileSync(join(repoRoot, ...p), "utf8");

export const ARQUITETURA = ler("test/fixtures/validate/architecture.md");
export const PLANO = ler("test/fixtures/validate/plan.md");
export const MODELO_ARQUITETURA = ler("templates/engineering/architecture-template.md");
export const MODELO_PLANO = ler("templates/engineering/plan-template.md");

/** Troca um trecho que existe uma vez só: estrago que não muda nada passaria em branco. */
export function trocar(texto, de, para) {
  assert.equal(texto.split(de).length, 2, `o trecho precisa aparecer uma vez: ${de}`);
  return texto.replace(de, () => para);
}

/** Número da linha do primeiro trecho. */
export function linhaDe(texto, trecho) {
  const i = texto.split("\n").findIndex((l) => l.includes(trecho));
  assert.notEqual(i, -1, `trecho não encontrado: ${trecho}`);
  return i + 1;
}

/** Sem nenhum CA-NN: os critérios ficam sem número, como nos documentos antigos. */
export const semNumeros = (texto) =>
  texto.replace(/\*\*CA-\d+\*\* — /g, "").replace(/CA-\d+/g, "critério");

export const erros = (problemas) => problemas.filter((p) => p.level === "error").map((p) => p.rule);
export const avisos = (problemas) =>
  problemas.filter((p) => p.level === "warning").map((p) => p.rule);

const temporarias = [];
after(() => temporarias.forEach((d) => rmSync(d, { recursive: true, force: true })));

/**
 * Workspace temporário com a sessão EX-1 e os templates instalados.
 * @param {Record<string, string|null>} [arquivos] - Caminho → conteúdo; `null` tira o arquivo padrão
 */
export function workspace(arquivos = {}) {
  const dir = mkdtempSync(join(tmpdir(), "jarvis-validate-"));
  temporarias.push(dir);
  const todos = {
    ".claude/ENV.md": "IDE=claude\nCOMPANY_PROFILE=acme\n",
    ".claude/templates/engineering/architecture-template.md": MODELO_ARQUITETURA,
    ".claude/templates/engineering/plan-template.md": MODELO_PLANO,
    ".jarvis/sessions/eng/ex-1/architecture.md": ARQUITETURA,
    ".jarvis/sessions/eng/ex-1/plan.md": PLANO,
    ...arquivos,
  };
  for (const [caminho, conteudo] of Object.entries(todos)) {
    if (conteudo === null) continue;
    mkdirSync(dirname(join(dir, caminho)), { recursive: true });
    writeFileSync(join(dir, caminho), conteudo);
  }
  return dir;
}

export const SESSAO = ".jarvis/sessions/eng/ex-1";
