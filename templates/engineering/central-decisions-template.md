---
# Modelo de IA recomendado para trabalhar neste documento. Se a sessão estiver em outro,
# o comando avisa e segue (você decide se troca). Opções: opus | sonnet | haiku
recommended_model: opus

# Este arquivo fica na sessão e traz só as decisões novas desta entrega, cada uma como DEC-NOVA.
# Quem numera é o CLI: ao gravar no Central docs, ele lê a página que já está lá, troca
# DEC-NOVA pelo próximo DEC-NNN e acrescenta a entrada no fim. Não escreva o número à mão.

# Identificador da página no Central docs (estável). Ex.: DECISOES-loja
id: {DECISOES-slug}

# Nome da página. Vai no título.
name: Decisões de {Nome do produto}

# Labels no padrão Confluence: minúsculas, no singular, sem espaço.
labels: decisao

# Data da última atualização (YYYY-MM-DD).
updated_at: {YYYY-MM-DD}
---

# Decisões de {Nome do produto}

> As decisões difíceis de reverter deste produto, uma por entrada, da mais antiga para a mais nova. Vale o que está com o status `ativa`. Uma entrada publicada não é reescrita: quando a decisão muda, entra uma nova, e a antiga passa a `substituída por DEC-NNN`.

## DEC-NOVA — {título curto da decisão}

- **Decisão:** {o que ficou decidido, em uma ou duas frases}
- **Motivo:** {por que esta opção, e não a alternativa}
- **O que se perde:** {o custo aceito com a escolha}
- **Escopo:** {funcionalidades ou partes do produto que ela atinge; "todo o produto" quando for geral}
- **Data:** {YYYY-MM-DD}
- **Card:** {[TASK-123](URL) ou o número de controle}
- **Status:** ativa
