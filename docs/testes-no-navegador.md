# Testes no navegador

O Jarvis pode testar no navegador a interface que você acabou de implementar, pelo **Playwright MCP**: a IA abre o Chrome, navega, clica, preenche e lê a tela, e registra o resultado de cada cenário. Esse teste é **opcional** e nunca trava o fluxo.

## Quando aparece

- **No fim do [`/eng.work`](./engenharia/eng.work.md)**, depois da última fase, se a entrega tem frontend. Tem frontend quando a área frontend está no `architecture.md` ou no `plan.md`, ou quando o diff tem `.vue`, `.svelte`, `.jsx`, `.tsx`, `.css`, `.scss`, `.sass`, `.less`, `.html` ou arquivos em `components/`, `pages/`, `views/` ou `layouts/` (`.ts` e `.js` só contam pela área). A pergunta é **"Quer montar os cenários e testar esta entrega no navegador (Playwright)?"**, e o padrão é **Não, seguir sem testar (como hoje)**.
- **No [`/eng.pre-pr`](./engenharia/eng.pre-pr.md)**: o resultado entra na área Testes do `gate-checklist.md`. Se a branch mexe em frontend e o teste não foi feito, aparece a lacuna 🟡 "mudança de frontend sem teste no navegador".

## Como funciona

1. **Roteiro.** O Jarvis monta o `teste-manual.md` na pasta da sessão (só lá, nada é publicado), pelo modelo `templates/engineering/teste-manual-template.md`. Os cenários vêm da estratégia de testes do `test-planner`, quando existe, ou dos critérios de aceite do card e do `architecture.md`.
2. **Ambiente.** Ele pergunta as URLs do frontend e do backend e como conferir o banco (só leitura). Sem acesso ao banco, cada cenário registra "banco não conferido". Nenhuma senha vai para o arquivo: você faz o login na janela do navegador ou indica um usuário de teste que já existe.
3. **Aprovação.** Você lê o roteiro e aprova antes de qualquer clique.
4. **Execução.** Cada cenário fica com ✅ Passou, ⚠️ Passou com ressalva ou ❌ Falhou, com a evidência: snapshot ou screenshot em `.playwright-mcp/`, status das requisições e estado do banco.
5. **Limpeza.** Ele lista o que o teste criou (id e nome exato) e pergunta de novo antes de apagar. A aprovação do roteiro não vale para a limpeza.
6. **Falhas.** Ele lista o que falhou e pergunta "Corrigir agora?". Não corrige sozinho: com o Sim, a correção segue o ciclo normal do `/eng.work`, em commit próprio.

**Travas:** o Jarvis para e pergunta antes de abrir uma URL que não é local e não foi declarada no roteiro. O teste não conta no limite `MAX_AI_EXECUTION_PERCENTAGE` (não é tarefa do plano).

## Instalação

O `jarvis init` (instalação e `--upgrade`) já grava o servidor `playwright` no arquivo de MCP da IDE, ao lado do Context7, sem bloquear. Para ativar:

1. **Reinicie a IDE** e aprove o servidor, se ela pedir.
2. **Instale o Google Chrome no mesmo sistema em que a IDE roda o servidor.**
   - Linux e WSL: baixe o `.deb` do Chrome e rode `sudo apt install ./google-chrome-stable_current_amd64.deb`. O Chrome do Windows não serve ao WSL.
   - macOS e Windows: o instalador do Chrome (ou o Edge, trocando para `--browser msedge`).
3. **Confira:** `npx @playwright/mcp@latest --version`.

Por padrão o navegador abre **com janela**, para você acompanhar. Em CI ou servidor sem tela, acrescente `--headless` à entrada. Atrás de registry ou proxy corporativo, se o `npx` falhar por certificado, use `NODE_USE_SYSTEM_CA=1` no `env` da entrada. Os formatos de cada IDE, as flags e a versão fixa para CI estão no `mcp-configs.md` do skill `jarvis-init` (seção "Playwright MCP").

**Para não usar:** desligue o servidor na IDE ou recuse-o quando ela pedir aprovação. Apagar a entrada não basta, porque o próximo `jarvis init --upgrade` a grava de novo. Cada servidor ativo soma ferramentas ao contexto da sessão: quem não testa interface pode deixá-lo desligado.

## Dicas para um bom teste

- **Dados com nomes próprios.** Use nomes que só o teste usa (ex.: `Roteiro1`, `Roteiro2`), para achar e apagar depois sem tocar em dado de outra pessoa. A limpeza é por id e nome exato, sempre com a sua confirmação.
- **Ambiente pronto antes.** Serviços no ar, usuário com o papel certo e a configuração local feita. Se o papel do usuário fica guardado no navegador (por exemplo, no `localStorage`), trocar de papel pede um login novo: o servidor abre um perfil limpo a cada sessão (`--isolated`).
- **Navegador fora do WSL.** Se o navegador roda no Windows e o Jarvis no WSL, o navegador não enxerga os caminhos do Linux: para um upload, copie o arquivo para uma pasta do Windows (ex.: `C:\Temp\arquivo.csv`) e use esse caminho.
- **Evidência por cenário.** Um cenário sem evidência não prova nada para quem revisa. O snapshot da tela e o status das requisições bastam na maior parte dos casos.
