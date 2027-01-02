/**
 * @fileoverview Roda um comando do `plan.md` pelo shell do sistema e trata a saída linha a linha (#304):
 * tira as cores, entrega a linha a quem procura o nome do teste, troca a que parece ter segredo e guarda
 * só o fim. O comando vem do plano que a pessoa aprovou; quem confere a aprovação é o `jarvis eng-global-proofs`.
 * @module proofs/run-command
 */

import { spawn } from "node:child_process";
import { StringDecoder } from "node:string_decoder";
import { stripVTControlCharacters } from "node:util";
import { secretKind } from "../docs/scan-files.js";

/** @constant {number} Quantas linhas do fim da saída vão para o relatório. */
export const TAIL_LINES = 40;

/** @constant {number} Tamanho máximo de cada linha guardada. */
export const MAX_LINE = 500;

/** @constant {number} Linha maior que isto (sem quebra) é lida só até aqui, para não encher a memória. */
const MAX_BUFFER = 1024 * 1024;

/** @constant {number} Quanto esperar depois de pedir para encerrar, ou depois de o comando sair. */
const GRACE_MS = 2000;

const isWindows = process.platform === "win32";

/** Sem cor e sem outros caracteres de controle (fica o TAB). */
export function cleanLine(line) {
  // eslint-disable-next-line no-control-regex
  return stripVTControlCharacters(line).replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "");
}

/** Troca a linha com possível segredo por um aviso com o tipo, nunca com o valor. */
export function hideSecret(line) {
  const kind = secretKind(line);
  return kind ? `[linha removida: ${kind}]` : line;
}

/**
 * Tira os segredos de uma sequência de linhas. Tem estado: a chave privada só se denuncia na primeira
 * linha, e as seguintes saem até a que a encerra.
 * @returns {(line: string) => string|null} `null` = a linha não aparece
 */
export function secretFilter() {
  let inKey = false;
  return (line) => {
    if (inKey) {
      if (/-----END [A-Z ]*PRIVATE KEY-----/.test(line)) inKey = false;
      return null;
    }
    const begin = line.search(/-----BEGIN [A-Z ]*PRIVATE KEY-----/);
    if (begin === -1) return hideSecret(line);
    inKey = !/-----END [A-Z ]*PRIVATE KEY-----/.test(line.slice(begin));
    return "[linha removida: chave privada (PEM)]";
  };
}

/** Divide o fluxo em linhas; a volta de carro sozinha (barra de progresso) também separa. */
function lineReader(onLine) {
  const decoder = new StringDecoder("utf8");
  let buffer = "";
  const push = (text) => {
    const parts = (buffer + text).split("\n");
    buffer = parts.pop().slice(0, MAX_BUFFER);
    for (const part of parts) emit(part);
  };
  const emit = (raw) => {
    for (const piece of raw.replace(/\r+$/, "").split("\r")) onLine(cleanLine(piece));
  };
  return {
    write: (chunk) => push(decoder.write(chunk)),
    end: () => {
      push(decoder.end());
      if (buffer) emit(buffer);
      buffer = "";
    },
  };
}

/** Encerra o comando e os filhos dele. */
function killTree(child, signal) {
  if (!child.pid) return;
  if (isWindows) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" }).on(
      "error",
      () => child.kill()
    );
    return;
  }
  try {
    process.kill(-child.pid, signal);
  } catch {
    // o grupo já terminou
  }
}

/**
 * @typedef {Object} CommandResult
 * @property {number|null} code
 * @property {string|null} signal
 * @property {boolean} timedOut
 * @property {string|null} error - O shell não chegou a iniciar
 * @property {string[]} tail - Fim da saída, sem cor e sem segredo
 * @property {number} ms
 */

/**
 * @param {string} command
 * @param {{ cwd: string, timeout?: number, env?: NodeJS.ProcessEnv, onLine?: (line: string) => void }} options
 *   `timeout` em segundos (sem ele, sem limite); `onLine` recebe cada linha sem cor, antes da troca do segredo
 * @returns {Promise<CommandResult>}
 */
export function runCommand(command, { cwd, timeout, env = process.env, onLine }) {
  return new Promise((resolve) => {
    const started = Date.now();
    const tail = [];
    const child = spawn(command, {
      cwd,
      env,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
      detached: !isWindows, // grupo próprio, para o --timeout alcançar os filhos
      windowsHide: true,
    });

    const readers = [child.stdout, child.stderr].map((stream) => {
      const hide = secretFilter();
      const reader = lineReader((line) => {
        onLine?.(line);
        const safe = hide(line);
        if (safe === null) return;
        tail.push(safe.length > MAX_LINE ? `${safe.slice(0, MAX_LINE)}…` : safe);
        if (tail.length > TAIL_LINES) tail.shift();
      });
      stream.on("data", reader.write);
      return reader;
    });

    let timedOut = false;
    let exit = { code: null, signal: null };
    const timers = [];
    const later = (ms, fn) => {
      const timer = setTimeout(fn, ms);
      timers.push(timer);
      return timer;
    };

    // Em grupo próprio, o Ctrl+C do terminal não chega ao comando: repassa e sai.
    const signals = { SIGINT: 130, SIGTERM: 143, SIGHUP: 129 };
    const onSignal = (signal) => {
      killTree(child, signal);
      process.exit(signals[signal]);
    };
    for (const signal of Object.keys(signals)) process.once(signal, onSignal);

    let done = false;
    const finish = (error = null) => {
      if (done) return;
      done = true;
      if (timedOut) killTree(child, "SIGKILL"); // filho que ignorou o SIGTERM
      for (const timer of timers) clearTimeout(timer);
      for (const signal of Object.keys(signals)) process.off(signal, onSignal);
      for (const reader of readers) reader.end();
      child.stdout.destroy();
      child.stderr.destroy();
      while (tail.length && !tail.at(-1).trim()) tail.pop();
      resolve({ ...exit, timedOut, error, tail, ms: Date.now() - started });
    };

    const limit =
      timeout &&
      later(timeout * 1000, () => {
        timedOut = true;
        killTree(child, "SIGTERM");
        later(GRACE_MS, () => {
          killTree(child, "SIGKILL");
          later(GRACE_MS, () => finish());
        });
      });

    child.on("error", (err) => finish(err.message));
    child.on("exit", (code, signal) => {
      exit = { code, signal };
      // O comando terminou no prazo: o limite não vale para a espera pelo filho em segundo plano.
      if (!timedOut) clearTimeout(limit);
      // Um filho em segundo plano segura a saída aberta: não esperar por ele para sempre.
      later(GRACE_MS, () => {
        killTree(child, "SIGKILL");
        finish();
      });
    });
    child.on("close", () => finish());
  });
}
