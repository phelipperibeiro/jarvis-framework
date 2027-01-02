/**
 * @fileoverview Grava o hook `commit-msg` que chama o `jarvis eng-global-commit-check` (#297). Nunca sobrescreve:
 * hook que já existe é da pessoa, e ela recebe a linha para juntar os dois.
 * @module commit/hook
 */

import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { git, gitError } from "../core/git-exclude.js";

const HAS_COMMAND = "jarvis --help 2>/dev/null | grep -q eng-global-commit-check";

const command = (ide) => `jarvis eng-global-commit-check "$1"${ide ? ` --ide ${ide}` : ""}`;

/** Linha para quem já tem hook; vale também com `sh -e` (Husky) e com um jarvis sem o comando. */
export const hookLine = (ide) =>
  `if ${HAS_COMMAND}; then ${command(ide)} || [ $? -ne 1 ] || exit 1; fi`;

const hookScript = (ide) => `#!/bin/sh
# Gravado por "jarvis eng-global-commit-check --install-hook". Para remover, apague este arquivo.
# Só a saída 1 (mensagem fora do padrão) recusa o commit. Para pular uma vez: git commit --no-verify
if ! ${HAS_COMMAND}; then
  echo "⚠️  commit-msg: o jarvis não está no PATH ou não tem o eng-global-commit-check; a mensagem não foi conferida." >&2
  exit 0
fi
${command(ide)}
status=$?
[ "$status" -eq 1 ] && exit 1
[ "$status" -ne 0 ] && echo "⚠️  commit-msg: o commit segue sem a mensagem conferida." >&2
exit 0
`;

function exists(path) {
  try {
    // lstat: link quebrado também é um hook que a pessoa pôs ali.
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}

function hooksPathConfig(dir) {
  try {
    return git(dir, ["config", "core.hooksPath"]).trim();
  } catch {
    return "";
  }
}

/**
 * @param {string} dir - Pasta dentro do repositório
 * @param {string} [ide] - Já validada: vai para dentro do script
 * @returns {{ ok: true, path: string, shared: boolean } | { ok: false, reason: string, line?: string }}
 *   `shared`: o hook vale para todos os worktrees do repositório
 */
export function installHook(dir, ide) {
  let folder;
  let shared;
  try {
    git(dir, ["rev-parse", "--show-toplevel"]);
    const out = git(dir, ["rev-parse", "--git-path", "hooks"]).trim();
    folder = isAbsolute(out) ? out : resolve(dir, out);
    const [own, common] = git(dir, ["rev-parse", "--git-dir", "--git-common-dir"])
      .trim()
      .split("\n")
      .map((path) => resolve(dir, path));
    shared = own !== common;
  } catch (error) {
    return { ok: false, reason: `a pasta não é um repositório git (${gitError(error)})` };
  }
  const configured = hooksPathConfig(dir);
  if (configured) {
    return {
      ok: false,
      reason: `os hooks deste repositório ficam em outra pasta (core.hooksPath=${configured})`,
      line: hookLine(ide),
    };
  }
  const path = join(folder, "commit-msg");
  const taken = { ok: false, reason: `já existe um hook em ${path}`, line: hookLine(ide) };
  if (exists(path)) return taken;
  try {
    mkdirSync(folder, { recursive: true });
    writeFileSync(path, hookScript(ide), { flag: "wx", mode: 0o755 });
  } catch (error) {
    if (error.code === "EEXIST") return taken;
    return { ok: false, reason: `não foi possível gravar ${path} (${error.code})` };
  }
  return { ok: true, path, shared };
}
