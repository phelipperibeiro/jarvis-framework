# Regras de Seguranca para Engenharia

Regras de seguranca aplicaveis a todo o fluxo de engenharia — do planejamento ao merge.
Toda implementacao deve seguir estas regras por padrao. Seguranca de codigo de aplicacao ja e
padrao embutido nas bases `eng-backend`/`eng-frontend`; seguranca de infraestrutura e fundamentos
de seguranca da informacao (risco, ameacas, identidade, resposta a incidente, GRC, privacidade)
ficam no `eng-platform` (temas 9 e 13).

> **Por etapa:** o que entra no `architecture.md` (`eng.start`, `eng.rpa.robot`, `eng.debug`), o checklist do `gate-checklist.md` e a calibração por risco (`eng.pre-pr`) e as regras de merge (`eng.pr`) estão em `$IDE/rules-on-demand/engineering/eng.security-rules.md`, lido por esses comandos. Antes de análise de ameaças, auditoria, dúvida de risco de segurança ou feature com fluxo financeiro, PII ou auth complexa, mesmo sem comando, leia esse arquivo.

---

## Fase: eng.work (Implementacao)

O agente DEVE aplicar as seguintes regras em todo codigo gerado ou revisado:

### Inputs — validar e sanitizar SEMPRE

- Toda entrada externa (body, query params, headers, uploads) validada com schema (Zod, Joi, class-validator)
- Queries SEMPRE parametrizadas — nunca concatenar variaveis em SQL, NoSQL ou command
  ```typescript
  // ❌ PROIBIDO
  db.$queryRawUnsafe(`SELECT * FROM users WHERE email = '${input}'`)
  exec(`ping ${host}`)

  // ✅ OBRIGATORIO
  db.$queryRaw`SELECT * FROM users WHERE email = ${input}`
  execFile('ping', ['-c', '1', validatedHost])
  ```
- HTML e rich text sanitizados com allowlist (DOMPurify ou equivalente)
- Uploads: validar tipo MIME real (nao apenas extensao), tamanho maximo e nome de arquivo
- URLs dinamicas: validar contra allowlist de dominios permitidos (prevenir SSRF)

### Auth — proteger por padrao

- Endpoints protegidos com guard de autenticacao por padrao
- Endpoints publicos devem ser marcados explicitamente (`@Public()`, `@IsPublic()` ou equivalente)
- Autorizacao verificada apos autenticacao — nao basta estar logado, verificar permissao (RBAC, roles, ownership)
- Prevenir IDOR: usuario so acessa seus proprios recursos, a menos que tenha permissao explicita
- Senhas hasheadas com bcrypt (cost >= 12) ou argon2 — nunca MD5, SHA1 ou SHA256 puro
- Tokens JWT com expiracao curta (access: <= 15min), refresh com rotacao

### Secrets — nunca no codigo

- Nunca hardcodar tokens, senhas, API keys, connection strings ou credenciais no codigo
- Usar variaveis de ambiente (`process.env`, `os.environ`, etc.)
- Arquivo `.env` deve estar no `.gitignore` — verificar antes de commitar
- Se um secret for detectado no diff, o agente DEVE alertar o usuario e bloquear o commit

### Output — nao vazar informacao

- Nunca expor stack traces, queries ou detalhes internos em respostas de API em producao
- Erros retornam apenas `code` + `message` generica (sem nome de tabela, coluna ou path interno)
- Logs nunca contem senhas, tokens, PII ou dados de cartao
  ```typescript
  // ❌ PROIBIDO
  logger.info({ password, token, cpf }, 'User login')

  // ✅ CORRETO
  logger.info({ userId, action: 'auth.login.success' }, 'User login')
  ```

### Headers e Configs — seguranca ativa

- CORS restritivo: origins especificas, nunca `origin: '*'` em producao
- Headers de seguranca configurados: CSP, HSTS, X-Frame-Options, X-Content-Type-Options
- Cookies de sessao: `httpOnly: true`, `secure: true`, `sameSite: 'strict'`
- Debug mode desabilitado em producao

### Dependencias — supply chain

- Lockfile (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`) SEMPRE commitado
- Ao adicionar dependencia nova: verificar manutencao ativa, downloads e issues conhecidas
- `npm audit` (ou equivalente) nao deve ter vulnerabilidades HIGH ou CRITICAL antes de abrir PR

---

## Nunca

- Desabilitar verificacao de certificado TLS (`rejectUnauthorized: false`) em producao
- Usar `eval()`, `Function()` ou `child_process.exec()` com input de usuario
- Armazenar senhas em texto plano ou com hash fraco (MD5, SHA1)
- Confiar em validacao apenas no frontend — o backend SEMPRE valida
- Pular secrets scan no pre-PR "porque e so um refactor"
- Aprovar PR com `npm audit` HIGH/CRITICAL sem justificativa documentada

## Sempre

- Defense in depth: nunca confiar em uma unica camada de protecao
- Fail secure: em caso de erro, negar acesso (nao permitir)
- Least privilege: dar apenas as permissoes necessarias
- Registrar eventos de seguranca nos logs (auth success/failure, access denied, config changes)
