# 12. Tratamento de Erros e Logging

**Nível:** IMPORTANTE  
**Independência:** ✅ Válido em qualquer linguagem

## Objetivo
Tratar falhas de forma previsível e registrar o suficiente para diagnosticar problemas sem expor dados sensíveis.

## Conhecimentos Principais

### Tratamento de erros
- Exceções versus códigos de erro
- Falhar rápido (fail fast) versus degradação graciosa
- Propagação de erros entre as camadas
- Try/catch/finally
- Erros personalizados com contexto

### Logging
- Níveis de log (DEBUG, INFO, WARN, ERROR e FATAL)
- Logging estruturado
- Agregação de logs (em conceito)
- Quando registrar e o que registrar, sem dados sensíveis
- Retenção de logs

### Monitoramento
- Alertas
- Métricas (latência, taxa de erro e vazão)
- Verificações de saúde
- Observabilidade: logs, métricas e traces
- Rastreamento entre serviços com identificador de correlação

## 🔗 CORRELATION ID — PADRÃO OBRIGATÓRIO EM MICROSSERVIÇOS

Em sistemas com múltiplos microsserviços, **todo fluxo cross-service deve propagar um Correlation ID**.
Sem ele, bugs intermitentes em produção são rastreáveis apenas manualmente — multiplicando o tempo de investigação.

> Os nomes e os comandos abaixo são de Node/TypeScript; em outra linguagem, adapte a busca ao projeto.

**Regras obrigatórias ao criar ou revisar código que faz chamadas entre serviços:**

| Protocolo | Obrigatório |
|-----------|-------------|
| HTTP de saída | Repassar header `x-correlation-id` (ou `x-request-id`) em toda chamada `HttpService` |
| RabbitMQ/AMQP | Incluir `correlationId` no `properties` de toda mensagem publicada |
| Logs | Todo `logger.log/warn/error` em handlers cross-service deve incluir o correlation ID |

**Como detectar ausência** (verificar em code review ou `eng.debug`):
```bash
# Chamadas HTTP sem propagação de correlation ID
grep -rn "HttpService\|axios\." src/ --include="*.ts" | grep -v "x-correlation-id\|correlationId"

# Publicações AMQP sem correlationId
grep -rn "\.emit(\|\.publish(\|\.send(" src/ --include="*.ts" | grep -v "correlationId"
```

> Se ao revisar código em `eng.debug` ou `eng.work` você identificar ausência de Correlation ID
> em chamadas cross-service, **sinalizar como `DÉBITO-TÉCNICO P2`** e recomendar correção.

## O que NÃO Inclui
- Ferramentas específicas de logging e monitoramento
- Configuração de uma biblioteca de logs

## Por quê é Universal
Estratégias de erro e de observabilidade são independentes de tecnologia.

## Referências
- IEEE SWEBOK - Software Engineering Body of Knowledge
- ACM Computing Curricula 2023
- Martin Fowler - Circuit Breaker e padrões de resiliência
