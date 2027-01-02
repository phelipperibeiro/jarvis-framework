# Verificação: {TASK_MANAGER_KEY}

> **Feita por:** {subagente sem a conversa | quem escreveu o código}
> **Data:** {AAAA-MM-DD HH:MM}
> **Commit verificado:** `{repo}@{sha}` (um por repositório, separados por vírgula)
> **Base do diff:** `{Branch base}`
> **Achados abertos:** {n}

> ⚠️ **Atenção:** verificação feita por quem escreveu o código, porque esta IDE não abre subagente. Vale menos do que a de quem não viu a conversa.

> Gravado pelo `/eng.work` no fim (Fase 6.2). As tabelas vêm como o `eng.qa.test-verifier` as devolveu; o `/eng.work` só preenche "Fechado em" e "Achados abertos". O cabeçalho é lido por outros comandos: mantenha os rótulos. Apague esta nota, e o alerta acima quando foi o subagente que verificou.

## Critérios

> Uma linha para cada `CA-NN` não riscado, mesmo com várias provas. "Sustenta?" (o teste falharia se o critério fosse falso?): `Sim`, `Não`, `Manual` ou `Não julgado`. Só provas manuais: escreva acima desta tabela "Não há o que julgar: todas as provas são manuais. Critérios sem teste: {CA-NN, CA-NN}.", deixe `Manual` em cada linha e apague as outras seções. Apague esta nota.

| Critério | Prova | Teste | Sustenta? | Por quê |
| -------- | ----- | ----- | --------- | ------- |
| {CA-01} | {1.1: `run unit \| nome do teste`} | {`arquivo:linha`, ou o comando} | {Sim} | {a asserção que decide, com `arquivo:linha`} |

## Exemplos novos

| Exemplo | Esperado | Obtido | Como |
| ------- | -------- | ------ | ---- |
| {entrada que nenhum teste cita} | {resultado, tirado do critério} | {o que aconteceu} | {executado \| lido} |

## Comportamento novo sem teste

| Onde | Comportamento | O que falta |
| ---- | ------------- | ----------- |
| {`arquivo:linha`} | {o que o código novo faz} | {o teste que falta} |

## Achados

> `Fechado em`: o commit da correção, depois da reconferência, ou `aberto`. Discordou do achado: `aberto`, com o motivo. Apague esta nota.

| Nº | Critério | Onde | O que passaria errado | Fechado em |
| -- | -------- | ---- | --------------------- | ---------- |
| {A1} | {CA-NN, ou "—"} | {`arquivo:linha`} | {o código errado que o teste não pegaria} | {`sha` \| aberto} |
