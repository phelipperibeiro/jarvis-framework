# Regras de Segurança por Etapa

Seções de `rules/engineering/eng-security-rules.md` que só valem dentro de um comando ou numa análise de segurança; o resto daquela rule continua carregado em toda sessão.

---

## Fase: eng.start (Arquitetura)

Ao definir a arquitetura de uma feature, o agente DEVE incluir no `architecture.md`:

1. **Dados sensiveis** — listar PII, dados financeiros e credenciais envolvidas na feature
2. **Superficie de ataque** — mapear endpoints publicos vs. autenticados
3. **Modelo de auth** — definir como autenticacao e autorizacao se aplicam (JWT, session, OAuth, RBAC)
4. **Integracoes externas** — listar e validar que usam TLS; documentar retry e fallback
5. **Estrategia de sanitizacao** — se a feature recebe inputs de usuario, documentar como serao validados

> Se a feature nao envolve nenhum destes pontos, registrar explicitamente: "Sem superficie de seguranca identificada".

---

## Fase: eng.pre-pr (Validacao)

O agente DEVE incluir no checklist de pre-PR as seguintes verificacoes de seguranca:

- [ ] **Secrets scan**: nenhum token, senha ou API key no diff
- [ ] **Dependencias**: `npm audit` sem vulnerabilidades HIGH/CRITICAL
- [ ] **Lockfile**: commitado e atualizado
- [ ] **Inputs**: todo endpoint novo ou alterado valida inputs com schema
- [ ] **Auth guard**: todo endpoint novo tem guard (ou `@Public()` explicito com justificativa)
- [ ] **Outputs**: erros nao vazam detalhes internos

Se o PR toca em areas sensiveis (auth, sessions, RBAC, CORS, CSP, permissoes), o agente DEVE:
1. Registrar no PR Brief do `gate-checklist.md` que o PR leva o label `security` e orientar a pessoa a adiciona-lo ao PR (o Jarvis nao altera o PR no vendor sem perguntar, regra de ouro; o `jarvis vcs create-merge` nao poe label)
2. Seguir o gate de seguranca inline do `eng.pre-pr` (sanitizacao, auth guards, headers, secrets scan, `npm audit`) antes do merge

---

## Fase: eng.pr (Merge)

- PRs com label `security` devem ter review de seguranca aprovado manualmente antes do merge
- Nunca aprovar PR com secret detectado no diff — sem excecoes
- Se o PR adiciona endpoint publico, documentar justificativa no description do PR

---

## Analise Read-Only de Seguranca

Qualquer analise de ameacas, auditoria ou investigacao de seguranca feita pelo agente opera em
**modo estatico apenas**:

- Leem codigo-fonte, historico git e relatorios fornecidos pelo usuario
- **Nunca** executam, buildam, fuzzam ou modificam o codigo-alvo
- **Nunca** fazem requests de rede a infraestrutura do alvo
- Se o usuario pedir para validar uma ameaca por execucao: declinar e orientar para pipeline de execucao dedicado

---

## Calibracao CDD por Risco

Usar `jarvis-context-detect` para calibrar a profundidade da analise de seguranca:

| Nivel de risco | Criterio | Estrategia |
|---|---|---|
| **Baixo** — PR comum | Logica de negocio sem superficie sensivel | Single-pass, sem fan-out |
| **Medio** — PR sensivel | Toca auth, sessions, RBAC, CORS, CSP, PII, fluxo financeiro, criptografia | Fan-out por area + single-vote |
| **Alto** — Auditoria completa | Usuario pede uma auditoria dedicada do projeto | Fan-out + multi-voto (3 votos por achado) |

O peso do token fica em subagentes isolados — janela da sessao principal nao lota.
PR comum sem risco identificado = zero token extra (so as rules, que ja ficam carregadas).

---

## Quando o risco excede estas regras

O agente de engenharia (ATHENA) deve sinalizar explicitamente ao usuario e pedir revisao humana quando:

- Vulnerabilidade conhecida (CVE) afeta uma dependencia do projeto
- Auditoria de seguranca completa e solicitada (sem skill dedicado hoje — se for recorrente, considere criar uma especializacao em `PLATFORM_SPECIALIZATIONS`)
- Incidente de seguranca em producao
- Feature envolve fluxo financeiro, PII ou auth complexa (OAuth, MFA)
- Duvida sobre impacto de seguranca que excede o escopo das regras acima
