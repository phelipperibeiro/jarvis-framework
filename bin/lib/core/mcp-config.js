// MCPs gravados pelo `jarvis init` (`MCP_SERVERS`) no arquivo e no formato que cada IDE lê.
// Os caminhos vêm de `getMCPTargets` (ide-config.js). Regras, para cada servidor da lista:
//   - arquivo ausente → cria só com os servidores da lista;
//   - arquivo presente → acrescenta os que faltam, numa gravação só, sem tocar nos outros
//     servidores e mantendo a indentação, o BOM e a quebra de linha (LF ou CRLF);
//   - o que não reconhece com segurança (JSON com comentários ou inválido, raiz ou lista de
//     servidores que não é objeto, TOML que não parseia ou em que o bloco não cabe) → não mexe
//     e devolve o trecho para a pessoa colar (nunca grava só parte da lista). O TOML é lido com
//     parser (smol-toml), mas nunca reescrito: os blocos são acrescentados no fim;
//   - config só global (`~/…`) → não grava fora do workspace: devolve o trecho.
// Nada disso muda o código de saída do `jarvis init`: são avisos.
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { parse as parseTomlText } from "smol-toml";
import { getMCPTargets } from "../config/ide-config.js";

/**
 * Servidor de MCP gravado pelo init.
 * @typedef {Object} McpServer
 * @property {string} name - Chave do servidor no arquivo da IDE
 * @property {string} command
 * @property {ReadonlyArray<string>} args
 * @property {boolean} required - Obrigatório para o Jarvis (só muda a documentação e o aviso)
 */

/** @type {Readonly<McpServer>} */
export const CONTEXT7 = Object.freeze({
  name: "context7",
  command: "npx",
  args: Object.freeze(["-y", "@upstash/context7-mcp"]),
  required: true,
});

/**
 * Playwright MCP: o navegador para testar a interface (oferta do fim do `/eng.work`). Gravado por
 * padrão, mas não bloqueia: precisa do Google Chrome no mesmo sistema da IDE. Perfil em memória
 * (`--isolated`) e saída em `.playwright-mcp/` (no `.git/info/exclude` no modo projeto). Para não
 * usar, a pessoa desliga ou recusa o servidor na IDE (o init preserva a entrada desligada).
 * @type {Readonly<McpServer>}
 */
export const PLAYWRIGHT = Object.freeze({
  name: "playwright",
  command: "npx",
  args: Object.freeze([
    "-y",
    "@playwright/mcp@latest",
    "--browser",
    "chrome",
    "--isolated",
    "--output-dir",
    "./.playwright-mcp",
  ]),
  required: false,
});

/** Servidores que o `jarvis init` grava, nesta ordem. */
export const MCP_SERVERS = Object.freeze([CONTEXT7, PLAYWRIGHT]);

/**
 * Arquivo que existe mas não dá para alterar com segurança: fica intacto e vira `manual`.
 * `servers`, quando dá para saber, são só os servidores que faltam ou que não parecem servidor
 * (o trecho para colar não repete o que já está certo); sem ele, o trecho leva a lista inteira.
 */
class Unrecognized extends Error {
  constructor(message, servers) {
    super(message);
    this.servers = servers;
  }
}

const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

const filled = (v) => typeof v === "string" && v.trim() !== "";

/** Chaves de URL de servidor remoto: `url`, `httpUrl` (Gemini CLI), `serverUrl` (Antigravity). */
const URL_KEYS = ["url", "httpUrl", "serverUrl"];

/**
 * A entrada parece um servidor MCP utilizável? Objeto com `command` (string não vazia ou, só
 * onde a IDE aceita, como no OpenCode, array não vazio de strings não vazias) ou com uma URL
 * não vazia (`URL_KEYS`).
 */
function looksLikeServer(entry, commandAsList) {
  if (!isPlainObject(entry)) return false;
  const { command } = entry;
  const hasCommand = Array.isArray(command)
    ? commandAsList && command.length > 0 && command.every(filled)
    : filled(command);
  return hasCommand || URL_KEYS.some((k) => filled(entry[k]));
}

/**
 * Quais servidores de `list` faltam em `servers` (a lista de servidores do arquivo)? Uma entrada
 * que parece um servidor (`looksLikeServer`) conta como declarada, inclusive com `enabled = false`:
 * o init não liga o que a pessoa desligou. Uma entrada que existe mas não parece (`1`, `false`,
 * `[]`, tabela vazia, `command` vazio…) lança `Unrecognized`, para não dizer "já configurado" sem
 * estar; o trecho para colar leva essas e as que faltam.
 * @returns {McpServer[]}
 */
function missingServers(servers, list, target) {
  const missing = [];
  const broken = [];
  for (const server of list) {
    if (!servers || !Object.hasOwn(servers, server.name)) missing.push(server);
    else if (!looksLikeServer(servers[server.name], target.style === "opencode"))
      broken.push(server);
  }
  if (broken.length) {
    const names = broken.map((s) => `"${s.name}"`).join(", ");
    const verb =
      broken.length > 1
        ? "existem mas não parecem servidores"
        : "existe mas não parece um servidor";
    throw new Unrecognized(
      `${names} ${verb} (sem command nem url preenchidos)`,
      list.filter((s) => broken.includes(s) || missing.includes(s))
    );
  }
  return missing;
}

/** Item do servidor no formato do alvo. */
function serverEntry(server, style) {
  if (style === "opencode") {
    return { type: "local", command: [server.command, ...server.args], enabled: true };
  }
  const entry = { command: server.command, args: [...server.args] };
  return style === "stdio" ? { type: "stdio", ...entry } : entry;
}

/** Bloco TOML de um servidor (sem linha em branco no fim). */
function tomlBlock(target, server) {
  return [
    `[${target.key}.${server.name}]`,
    `command = "${server.command}"`,
    `args = [${server.args.map((a) => `"${a}"`).join(", ")}]`,
  ].join("\n");
}

/**
 * Trecho pronto para colar (usado nos alvos globais e nos arquivos não reconhecidos), com os
 * `servers` dados (por padrão, todos os de `MCP_SERVERS`).
 */
export function mcpSnippet(target, servers = MCP_SERVERS) {
  if (target.format === "toml") {
    return `${servers.map((s) => tomlBlock(target, s)).join("\n\n")}\n`;
  }
  const entries = Object.fromEntries(servers.map((s) => [s.name, serverEntry(s, target.style)]));
  return `${JSON.stringify({ [target.key]: entries }, null, 2)}\n`;
}

/** Indentação de um JSON existente: tab ou N espaços (2 se não der para saber). */
function detectIndent(text) {
  const m = text.match(/^([ \t]+)\S/m);
  if (!m) return 2;
  return m[1].startsWith("\t") ? "\t" : m[1].length;
}

/** Quebra de linha usada no arquivo: CRLF se aparecer, senão LF. */
const detectEol = (text) => (text.includes("\r\n") ? "\r\n" : "\n");

const BOM = "\uFEFF";

/** Acrescenta ao JSON os servidores de `list` que faltam. Devolve os nomes acrescentados. */
function ensureJson(file, target, list) {
  let data = {};
  let indent = 2;
  let bom = "";
  let eol = "\n";
  if (existsSync(file)) {
    const raw = readFileSync(file, "utf-8");
    bom = raw.startsWith(BOM) ? BOM : "";
    const text = raw.slice(bom.length);
    indent = detectIndent(text);
    eol = detectEol(text);
    try {
      data = JSON.parse(text);
    } catch (err) {
      const detail = err.message.split("\n")[0];
      const reason = "não consegui ler o JSON com segurança (comentários ou erro de sintaxe";
      throw new Unrecognized(`${reason}: ${detail})`);
    }
    if (!isPlainObject(data)) throw new Unrecognized("o arquivo não é um objeto JSON");
  } else if (target.style === "opencode") {
    data.$schema = "https://opencode.ai/config.json";
  }
  const current = data[target.key];
  if (current != null && !isPlainObject(current)) {
    throw new Unrecognized(`"${target.key}" não é um objeto`);
  }
  const servers = current ?? {};
  const missing = missingServers(servers, list, target);
  if (missing.length === 0) return [];
  const added = Object.fromEntries(missing.map((s) => [s.name, serverEntry(s, target.style)]));
  data[target.key] = { ...servers, ...added };
  mkdirSync(dirname(file), { recursive: true });
  const body = JSON.stringify(data, null, indent).replace(/\n/g, eol);
  writeFileSync(file, `${bom}${body}${eol}`);
  return missing.map((s) => s.name);
}

/** Lê um TOML; devolve `null` se não parseia. */
function parseToml(text) {
  try {
    return parseTomlText(text);
  } catch {
    return null;
  }
}

/**
 * Codex: lê o `config.toml` com um parser (smol-toml) para saber quais servidores já existem.
 * O texto nunca é reescrito pelo parser (comentários e formatação ficam); os blocos que faltam
 * são acrescentados no fim, num append só, com o EOL do arquivo, e só se o resultado também
 * parsear com todos eles. Devolve os nomes acrescentados.
 */
function ensureToml(file, target, list) {
  const text = existsSync(file) ? readFileSync(file, "utf-8") : "";
  const data = parseToml(text);
  if (!data) throw new Unrecognized("o TOML não pôde ser lido (sintaxe inválida)");
  const servers = data[target.key];
  if (servers !== undefined && !isPlainObject(servers)) {
    throw new Unrecognized(`"${target.key}" não é uma tabela`);
  }
  const missing = missingServers(servers, list, target);
  if (missing.length === 0) return [];
  const eol = detectEol(text);
  const sep = text === "" || text.endsWith(eol + eol) ? "" : text.endsWith(eol) ? eol : eol + eol;
  const addition = `${sep}${mcpSnippet(target, missing).replace(/\n/g, eol)}`;
  const after = parseToml(text + addition)?.[target.key];
  if (!missing.every((s) => after?.[s.name])) {
    const tables = missing.map((s) => `[${target.key}.${s.name}]`).join(", ");
    throw new Unrecognized(`acrescentar ${tables} deixaria o TOML inválido`, missing);
  }
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, addition);
  return missing.map((s) => s.name);
}

/**
 * Garante os servidores de MCP do Jarvis na configuração da IDE.
 * @param {string} workspaceDir - pasta que contém o `$IDE/`
 * @param {string} ide - slug da IDE
 * @param {ReadonlyArray<McpServer>} [servers] - por padrão, `MCP_SERVERS`
 * @returns {{ written: string[], present: string[], added: Record<string, string[]>,
 *   manual: {path: string, snippet: string, servers: string[], reason?: string}[],
 *   errors: string[] }}
 *   caminhos relativos ao workspace (ou com `~/`, nos globais). `written`: arquivos gravados, e
 *   `added[path]`, os servidores acrescentados neles; `present`: arquivos que já tinham todos.
 *   `manual` sem `reason` é config só global; com `reason`, é arquivo do workspace que ficou
 *   intacto; `servers` são os nomes que o trecho leva.
 */
export function ensureMcpServers(workspaceDir, ide, servers = MCP_SERVERS) {
  const result = { written: [], present: [], added: {}, manual: [], errors: [] };
  for (const target of getMCPTargets(ide)) {
    if (target.global) {
      result.manual.push({
        path: target.path,
        snippet: mcpSnippet(target, servers),
        servers: servers.map((s) => s.name),
      });
      continue;
    }
    const file = join(workspaceDir, target.path);
    try {
      const added =
        target.format === "toml"
          ? ensureToml(file, target, servers)
          : ensureJson(file, target, servers);
      if (added.length) {
        result.written.push(target.path);
        result.added[target.path] = added;
      } else {
        result.present.push(target.path);
      }
    } catch (err) {
      if (err instanceof Unrecognized) {
        const list = err.servers ?? servers;
        result.manual.push({
          path: target.path,
          snippet: mcpSnippet(target, list),
          servers: list.map((s) => s.name),
          reason: err.message,
        });
      } else {
        result.errors.push(`${target.path}: ${err.message.split("\n")[0]}`);
      }
    }
  }
  return result;
}

/** Só o Context7 (atalho usado pelos chamadores e testes antigos). */
export function ensureContext7(workspaceDir, ide) {
  return ensureMcpServers(workspaceDir, ide, [CONTEXT7]);
}
