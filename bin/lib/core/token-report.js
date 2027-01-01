/**
 * @fileoverview Estimativa do que o framework carrega no início de uma sessão.
 *
 * Mede, por tipo, os arquivos que a IDE lê no início da sessão (rules, `AGENTS.md`,
 * frontmatter dos skills e `warm-up`). As rules são as do `jarvis rules sync`: todas, menos as
 * duas exceções desligadas. Tokens são uma **estimativa** (bytes ÷ 4): serve
 * para comparar antes e depois, não para cobrar custo.
 * @module core/token-report
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { listRules } from "./profile-filter.js";
import { buildIndex } from "../flow-map/index.js";
import { section } from "../flow-map/parse.js";
import { parseFrontmatter } from "../utils/frontmatter.js";

/** Bytes por token usados na estimativa. */
export const BYTES_PER_TOKEN = 4;

const ESTIMATE = `tokens = bytes ÷ ${BYTES_PER_TOKEN} (estimativa)`;

/**
 * @param {number} bytes
 * @returns {number} tokens estimados (bytes ÷ 4, arredondado)
 */
export function estimateTokens(bytes) {
  return Math.round(bytes / BYTES_PER_TOKEN);
}

/**
 * Tamanho em bytes do bloco de frontmatter (do primeiro `---` ao segundo `---`).
 * @param {string} content
 * @returns {number} 0 quando não há frontmatter
 */
export function frontmatterBytes(content) {
  const match = content.match(/^---\s*\n[\s\S]*?\n---/);
  return match ? Buffer.byteLength(match[0], "utf-8") : 0;
}

function fileBytes(path) {
  return Buffer.byteLength(readFileSync(path, "utf-8"), "utf-8");
}

function category(id, label, files, note = "") {
  const sorted = [...files].sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path));
  const bytes = sorted.reduce((sum, f) => sum + f.bytes, 0);
  return { id, label, note, files: sorted, bytes, tokens: estimateTokens(bytes) };
}

/**
 * @param {string} root - Raiz do framework (`rules/`, `skills/`, `workflows/`, `AGENTS.md`)
 * @param {{ ARTIFACT_STYLE?: string }} [profile] - `ARTIFACT_STYLE` vazio = `ai-generated`
 * @param {{ rtkEnabled?: boolean }} [opts]
 */
export function buildReport(root, profile = {}, opts = {}) {
  const rtkEnabled = Boolean(opts.rtkEnabled);

  const rules = listRules(join(root, "rules"), {
    artifactStyle: profile.ARTIFACT_STYLE,
    rtkEnabled,
  });

  const agentsMd = existsSync(join(root, "AGENTS.md"))
    ? [{ path: "AGENTS.md", bytes: fileBytes(join(root, "AGENTS.md")) }]
    : [];

  const skillsDir = join(root, "skills");
  const skills = [];
  if (existsSync(skillsDir)) {
    for (const name of readdirSync(skillsDir)) {
      const skillMd = join(skillsDir, name, "SKILL.md");
      if (!statSync(join(skillsDir, name)).isDirectory() || !existsSync(skillMd)) continue;
      const bytes = frontmatterBytes(readFileSync(skillMd, "utf-8"));
      if (bytes > 0) skills.push({ path: `skills/${name}/SKILL.md`, bytes });
    }
  }

  const warmupPath = join(root, "workflows", "warm-up.md");
  const warmup = existsSync(warmupPath)
    ? [{ path: "workflows/warm-up.md", bytes: fileBytes(warmupPath) }]
    : [];

  const categories = [
    category("rules", "Rules", rules, "carregadas no início pelo Claude Code"),
    category("agents-md", "AGENTS.md", agentsMd, "instrução de projeto"),
    category(
      "skills-frontmatter",
      "Frontmatter dos skills",
      skills,
      "sempre visível; o corpo só ao invocar"
    ),
    category("warmup", "warm-up", warmup, "só se executado no início da sessão"),
  ];

  const bytes = categories.reduce((sum, c) => sum + c.bytes, 0);
  return {
    profile: { ARTIFACT_STYLE: profile.ARTIFACT_STYLE || "ai-generated" },
    rtkEnabled,
    estimate: ESTIMATE,
    categories,
    total: { bytes, tokens: estimateTokens(bytes) },
  };
}

/**
 * Modelo e tamanho de cada agente (#299): o arquivo dele mais todo arquivo de skill citado em
 * "## Skills Disponíveis" (`SKILL.md` e `references/`). É um teto: o agente lê os skills sob
 * demanda. Não soma o overlay da empresa nem as especializações do `ENV.md`.
 * @param {string} root - Raiz do framework (`agents/`, `skills/`)
 * @returns {{ estimate: string, agents: Array<{ name: string, path: string, model: string | null,
 *   bytes: number, skills: Array<{ path: string, bytes: number, missing?: true }>,
 *   skillsBytes: number, tokens: number }> }} do maior para o menor; `model: null` = o da sessão
 */
export function buildAgentReport(root) {
  const agents = [...buildIndex(root).items.values()]
    .filter((item) => item.type === "agent")
    .map(({ name, path }) => {
      const content = readFileSync(join(root, path), "utf-8");
      const cited = (section(content, "Skills Disponíveis") ?? "").matchAll(
        /\$IDE\/(skills\/[\w./-]+\.md)/g
      );
      const skills = [...new Set([...cited].map((m) => m[1]))].map((skill) =>
        existsSync(join(root, skill))
          ? { path: skill, bytes: fileBytes(join(root, skill)) }
          : { path: skill, bytes: 0, missing: true }
      );
      const bytes = Buffer.byteLength(content, "utf-8");
      const skillsBytes = skills.reduce((sum, s) => sum + s.bytes, 0);
      return {
        name,
        path,
        model: parseFrontmatter(content).model ?? null,
        bytes,
        skills,
        skillsBytes,
        tokens: estimateTokens(bytes + skillsBytes),
      };
    })
    .sort(
      (a, b) => b.bytes + b.skillsBytes - (a.bytes + a.skillsBytes) || a.name.localeCompare(b.name)
    );
  return { estimate: ESTIMATE, agents };
}
