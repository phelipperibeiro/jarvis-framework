# Configuração de MCPs por IDE

Este documento contém as configurações de MCPs (Model Context Protocol) necessárias para o framework JARVIS.

---

## MCPs

| MCP | Propósito | Bloqueante |
|-----|-----------|------------|
| **Context7** | Documentação atualizada de bibliotecas | **Sim** |
| **Playwright** | Navegador para testar a interface (oferta de teste no navegador do fim do `/eng.work`) | **Não** |
| **TestSprite** | Geração automática de testes | **Não** |
| **Sentry** | Observabilidade | **Não** |
| **Redis** | Removido do init (event bus saiu do fork) | — |

---

> Board de cards e git **não usam MCP**: o Jarvis usa a CLI oficial (`gh`, `glab`, `acli`), com o login dela. Ver o Passo 4 do `SKILL.md` e `bin/lib/integrations/vendors.json`.

## Caminhos de Configuração

Cada IDE lê o MCP de um arquivo próprio, com formato próprio. O `jarvis init` (instalação e `--upgrade`) grava o **Context7** e o **Playwright** no arquivo de projeto da IDE escolhida: cria o arquivo se não existir e, se existir, só acrescenta os que faltam, numa gravação só, sem tocar nos outros servidores. JSON inválido não é alterado (o init avisa). Fonte: documentação oficial de cada IDE (conferida em 2026-10); a tabela no código fica em `bin/lib/config/ide-config.js` (`mcp`).

| IDE | Arquivo de projeto (gravado pelo `jarvis init`) | Global | Chave e formato | Para ativar |
|-----|-----------------------------------------------|--------|-----------------|-------------|
| **Claude Code** | `.mcp.json` (ou `claude mcp add --scope project`) | `~/.claude.json` (`claude mcp add --scope user`) | JSON `mcpServers` | Reiniciar e aprovar o servidor do `.mcp.json` |
| **Cursor** | `.cursor/mcp.json` | `~/.cursor/mcp.json` | JSON `mcpServers` | Recarregar; conferir em Settings → MCP |
| **Windsurf** | — (só global) | `~/.config/devin/mcp_config.json` (versões antigas: `~/.codeium/windsurf/mcp_config.json`) | JSON `mcpServers` | Incluir à mão e ativar no painel MCP do Cascade |
| **Codex** | `.codex/config.toml` (só em projeto confiável) | `~/.codex/config.toml` | TOML `[mcp_servers.context7]` | Confiar no projeto e reiniciar |
| **OpenCode** | `opencode.json` | `~/.config/opencode/opencode.json` | JSON `mcp` (`type: "local"`, `command` em array) | Reiniciar |
| **Gemini CLI** | `.gemini/settings.json` | `~/.gemini/settings.json` | JSON `mcpServers` | `gemini trust` na pasta e reiniciar |
| **Antigravity** | `.agents/mcp_config.json` | `~/.gemini/config/mcp_config.json` | JSON `mcpServers` | Refresh em Customizations (ou `/mcp` no CLI) |
| **Kiro** | `.kiro/settings/mcp.json` | `~/.kiro/settings/mcp.json` | JSON `mcpServers` | Reconecta ao salvar |

Na IDE `gemini` (Gemini CLI / Antigravity) o `jarvis init` grava os dois arquivos de projeto. Na Windsurf, que só tem config global, ele não grava fora do workspace: mostra o trecho para colar.

Quando um arquivo de MCP existe mas não dá para alterar com segurança (JSON com comentários ou inválido, raiz ou `mcpServers` que não é objeto, TOML que não parseia ou em que os blocos `[mcp_servers.{servidor}]` não cabem, como uma tabela inline `mcp_servers = { … }` já existente, ou um `context7`/`playwright` que existe mas não parece um servidor, sem `command` nem URL preenchidos), o `jarvis init` **não mexe nele** (nem grava só um dos dois): mostra o motivo e o trecho para colar à mão, só com os servidores que faltam ou que não parecem servidor. Isso é só um aviso e não muda o código de saída, nem na instalação nem no `--upgrade`.

Um servidor (`context7` ou `playwright`) conta como já configurado quando tem `command` (texto; em lista, só no OpenCode, que usa esse formato) ou uma URL (`url`, `httpUrl` no Gemini CLI, `serverUrl` no Antigravity). Se ele estiver desligado (`enabled = false` ou `disabled: true`), continua contando como configurado: o init não liga um servidor que a pessoa desligou. É assim que se deixa de usar o Playwright (ver "Playwright MCP" abaixo).

O `.codex/config.toml` é lido com um parser TOML (`smol-toml`) só para saber quais servidores já existem; o arquivo nunca é reescrito, e os blocos que faltam são acrescentados no fim.

Os arquivos JSON, ao contrário, são regravados por inteiro quando recebem um servidor novo: o init preserva a indentação, o BOM e a quebra de linha, mas arrays escritos numa linha só podem passar a ocupar várias, e inteiros acima de 2^53 perdem precisão (improvável numa config de MCP). Num arquivo versionado pelo time, o `git diff` mostra essa reformatação.

### Context7 e Playwright nos formatos que fogem do `mcpServers`

**Codex** (`.codex/config.toml`):

```toml
[mcp_servers.context7]
command = "npx"
args = ["-y", "@upstash/context7-mcp"]

[mcp_servers.playwright]
command = "npx"
args = ["-y", "@playwright/mcp@latest", "--browser", "chrome", "--isolated", "--output-dir", "./.playwright-mcp"]
```

**OpenCode** (`opencode.json`):

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "context7": { "type": "local", "command": ["npx", "-y", "@upstash/context7-mcp"], "enabled": true },
    "playwright": {
      "type": "local",
      "command": ["npx", "-y", "@playwright/mcp@latest", "--browser", "chrome", "--isolated", "--output-dir", "./.playwright-mcp"],
      "enabled": true
    }
  }
}
```

---

## Playwright MCP (testes no navegador)

Servidor [`@playwright/mcp`](https://github.com/microsoft/playwright-mcp): a IA abre o navegador, navega, clica e lê a tela. O Jarvis o usa na oferta de teste no navegador do fim do `/eng.work` (entregas com frontend). **Não bloqueia**: sem ele, a oferta diz o que falta e o fluxo segue. Guia para humanos: `docs/testes-no-navegador.md`.

Entrada que o `jarvis init` grava (nos formatos `mcpServers`; Claude Code acrescenta `"type": "stdio"`):

```json
"playwright": {
  "command": "npx",
  "args": ["-y", "@playwright/mcp@latest", "--browser", "chrome", "--isolated", "--output-dir", "./.playwright-mcp"]
}
```

- `--browser chrome`: usa o Google Chrome do sistema, sem download. `--browser msedge` usa o Edge.
- `--isolated`: perfil do navegador em memória; nenhum login fica salvo entre sessões.
- `--output-dir ./.playwright-mcp`: snapshots e screenshots. No modo projeto, o init põe `.playwright-mcp/` no `.git/info/exclude`; no modo workspace a raiz não é repositório.
- Com janela por padrão (dá para acompanhar). Em CI ou servidor sem tela, acrescente `--headless`.

**O que falta para ativar** (o init mostra no resumo):

1. Reiniciar a IDE e aprovar o servidor (coluna "Para ativar" da tabela acima).
2. Ter o navegador **no mesmo sistema em que a IDE roda o servidor**:
   - Linux/WSL: baixe o `.deb` do Google Chrome e rode `sudo apt install ./google-chrome-stable_current_amd64.deb`. O Chrome instalado no Windows **não** serve ao WSL.
   - macOS e Windows: instalador do Chrome (ou use o Edge, com `--browser msedge`).
   - Sem Chrome nem Edge: troque para `--browser chromium` e rode `npx @playwright/mcp@latest install-browser chromium` (download de ~150 MB). O init nunca baixa navegador.
3. Validar: `npx @playwright/mcp@latest --version`.

**Registry ou proxy corporativo:** se o `npx` falhar por certificado, acrescente `"env": { "NODE_USE_SYSTEM_CA": "1" }` à entrada (no OpenCode, `"environment"`; no Codex, uma tabela `[mcp_servers.playwright.env]`), para o Node usar os certificados do sistema. Confira na documentação do Node se a sua versão aceita a variável.

**Versão fixa (CI):** troque `@playwright/mcp@latest` por `@playwright/mcp@{versão}` para não mudar de versão entre execuções.

**Como não usar:** desligue o servidor (`"disabled": true`, `"enabled": false` ou `enabled = false`, conforme a IDE) ou recuse-o quando a IDE pedir aprovação. O init preserva a entrada desligada. **Apagar** a entrada não basta: o próximo `jarvis init --upgrade` a grava de novo.

> Custo: cada servidor de MCP ativo soma as ferramentas dele ao contexto da sessão. Quem não testa interface pode desligar o Playwright.

---

## Configuração Completa (Todos os MCPs)

### Windsurf

Arquivo (global): `~/.config/devin/mcp_config.json` (versões antigas: `~/.codeium/windsurf/mcp_config.json`)

```json
{
  "mcpServers": {
    "context7": {
      "command": "npx",
      "args": ["-y", "@upstash/context7-mcp"]
    },
    "playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--browser", "chrome", "--isolated", "--output-dir", "./.playwright-mcp"]
    },
    "redis": {
      "command": "uvx",
      "args": [
        "--from", "redis-mcp-server@latest",
        "redis-mcp-server",
        "--url", "redis://default:SENHA@host:porta/0"
      ]
    },
    "sentry": {
      "command": "npx",
      "args": ["-y", "@sentry/mcp-server@latest"],
      "env": {
        "SENTRY_AUTH_TOKEN": "seu-token-aqui"
      }
    },
    "testsprite": {
      "command": "npx",
      "args": ["-y", "@testsprite/mcp-server"]
    }
  }
}
```

### Cursor

Arquivo: `.cursor/mcp.json` (projeto) ou `~/.cursor/mcp.json` (global)

```json
{
  "mcpServers": {
    "context7": {
      "command": "npx",
      "args": ["-y", "@upstash/context7-mcp"]
    },
    "playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--browser", "chrome", "--isolated", "--output-dir", "./.playwright-mcp"]
    },
    "redis": {
      "command": "uvx",
      "args": [
        "--from", "redis-mcp-server@latest",
        "redis-mcp-server",
        "--url", "redis://default:SENHA@host:porta/0"
      ]
    },
    "sentry": {
      "command": "npx",
      "args": ["-y", "@sentry/mcp-server@latest"],
      "env": {
        "SENTRY_AUTH_TOKEN": "seu-token-aqui"
      }
    },
    "testsprite": {
      "command": "npx",
      "args": ["-y", "@testsprite/mcp-server"]
    }
  }
}
```

### Claude Code

Arquivo: `.mcp.json` na raiz do workspace (projeto). Para o escopo de usuário, use `claude mcp add --scope user …` (grava em `~/.claude.json`). O `~/.claude/settings.json` **não** é lido para MCP.

```json
{
  "mcpServers": {
    "context7": {
      "command": "npx",
      "args": ["-y", "@upstash/context7-mcp"]
    },
    "playwright": {
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--browser", "chrome", "--isolated", "--output-dir", "./.playwright-mcp"]
    },
    "redis": {
      "command": "uvx",
      "args": [
        "--from", "redis-mcp-server@latest",
        "redis-mcp-server",
        "--url", "redis://default:SENHA@host:porta/0"
      ]
    },
    "sentry": {
      "command": "npx",
      "args": ["-y", "@sentry/mcp-server@latest"],
      "env": {
        "SENTRY_AUTH_TOKEN": "seu-token-aqui"
      }
    },
    "testsprite": {
      "command": "npx",
      "args": ["-y", "@testsprite/mcp-server"]
    }
  }
}
```

---

## Verificação de MCPs

### Context7 (OBRIGATÓRIO)

```javascript
// Testar se o Context7 responde. Sem resposta, com o arquivo de MCP certo: pendente de
// ativação (reiniciar/aprovar), o init segue. Só para com o arquivo ausente ou inválido.
mcp__context7__resolve-library-id({
  libraryName: "react"
})
```

### Playwright (opcional)

```javascript
// Testar se o Playwright MCP responde (o nome da ferramenta muda por IDE; no Claude Code:)
mcp__playwright__browser_navigate({ url: "about:blank" })
// Sem resposta, com a entrada no arquivo de MCP: pendente de ativação (reiniciar/aprovar, Chrome
// instalado). Nunca bloqueia o init.
```

### Redis

Não é mais requisito do Jarvis (event bus removido). Se o projeto alvo usar Redis, configure fora do init.

### Sentry (opcional)

```javascript
// Testar se Sentry MCP está funcionando
mcp__claude_ai_Sentry__whoami({})
```

### TestSprite

```javascript
// Testar se TestSprite está funcionando
mcp__TestSprite__testsprite_check_account_info({})
```

---

## Configuração dos Tokens

### Token Sentry

1. Acesse: https://sentry.io/settings/account/api/auth-tokens/
2. Clique em "Create New Token"
3. Selecione os escopos: `org:read`, `project:read`, `event:read`, `issue:read`
4. Copie o token gerado
5. Cole no campo `SENTRY_AUTH_TOKEN` da configuração

**⚠️ IMPORTANTE**:
- **NUNCA** commitar tokens ou senhas no repositório
- Os tokens são pessoais e intransferíveis
- Regenere se suspeitar de vazamento

---

## Troubleshooting

### MCP não responde

1. Verificar se a IDE foi reiniciada (e o servidor aprovado, quando a IDE pede) após configurar MCPs
2. Conferir se o arquivo está no caminho que a IDE lê (tabela "Caminhos de Configuração")
3. Verificar se npx/uvx está funcionando: `npx --version` / `uvx --version`
4. Verificar conexão com internet
5. Verificar se o JSON está válido (sem vírgulas extras)

### Redis não conecta

1. Verificar se a URL está no formato correto
2. Verificar se a senha não tem caracteres especiais sem encode
3. Verificar se o IP está na allowlist do Redis Cloud
4. Testar conexão direta: `redis-cli -u "redis://..." ping`

### Sentry retorna erro de permissão

1. Verificar se o token tem os escopos corretos
2. Verificar se o token não expirou
3. Regenerar token em https://sentry.io/settings/account/api/auth-tokens/

### Context7 não encontra biblioteca

1. Verificar se o nome da biblioteca está correto
2. Algumas bibliotecas podem não estar indexadas
3. Tentar variações do nome (ex: "nextjs" vs "next.js")

---

## Perfil opt-in — Plugins Claude Code

> **Somente Claude Code.** Plugins de marketplace nao existem em outras IDEs (Cursor, Windsurf, Codex).
> Nao instalar por padrao — cada plugin carrega contexto extra em toda sessao.
> Oferecido como passo opcional no `/jarvis-init` quando `IDE=claude`.

| Plugin | Proposito | ROI seguranca | Custo de contexto | Recomendacao |
|---|---|---|---|---|
| **Codegraph** | Grafo AST: impact/callers/trace | Alto — taint analysis, direciona fan-out de audit | Baixo em uso (substitui grep+read) | Recomendado p/ CC |
| **Claude-Mem** | Memoria persistente entre sessoes | Medio — findings e threat-model sobrevivem entre sessoes | Injeta contexto no inicio de toda sessao | Opt-in avancado |
| **Token Optimizer** | Auditoria de contexto e token | Baixo (meta-tool) | Hooks + statusline sempre ativos | Escolha individual |

### Instalacao

Todos via Claude Code Marketplace (nao via `npx` ou npm):

1. Abrir Claude Code
2. Acessar **Extensions / Marketplace**
3. Buscar pelo nome do plugin
4. Instalar e reiniciar sessao

### Por que Codegraph e recomendado para seguranca

`codegraph_impact`, `codegraph_callers` e `codegraph_trace` respondem em sub-milissegundos queries que o grep levaria dezenas de chamadas para responder. No contexto de audit de seguranca, isso permite:
- Identificar todas as funcoes que chamam um endpoint vulneravel
- Rastrear o fluxo de dados de um input ate um sink
- Encontrar o impacto em cascata de uma mudanca de auth

Subagentes de verificacao de seguranca (multi-voto) rodam **sem** esses plugins por design — o orquestrador usa; os juizes nao.
