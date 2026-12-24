# CONTEXT — Auth

## Sprint 2 (ADR-010) — LEIA PRIMEIRO
- A API emite TODOS os tokens (e-mail/senha e códigos). Token do Supabase Auth NÃO é aceito.
- Senha conferida no banco: `supabase.rpc('bm_verificar_senha')` — NÃO usar `signInWithPassword` no servidor
  (o GoTrue limita sign-in por IP e todas as chamadas da API saem do mesmo IP).
- GoTrue só como ADMIN (`auth.admin.createUser`, `updateUserById`, `deleteUser`) num cliente isolado.
- `autenticar` confere sessão + conta ativa + empresa ativa e usa o perfil ATUAL do banco.
- Bloqueio: e-mail+IP (5) e IP (20) em 15 min; IP real do web via `x-bm-ip-cliente` + `BFF_SEGREDO`.
- Testes: `npm run test:integracao` (sprint2-autenticacao, sprint2-empresa-usuarios, sprint2-cliente-sessao).

## Responsabilidade
Login email+senha (GESTOR/FINANCEIRO/COMPRAS) e código FUN-XXXXXXXX/ENG-XXXXXXXX (FUNCIONARIO/ENGENHEIRO).
Cadastro de empresa + gestor. Refresh, renovação de sessão por código e logout.

## Sprint 1 (ADR-008)
- Código: 8 caracteres (`lib/codigo-acesso.ts`); no banco só `codigo_acesso_hash` (HMAC com `CODIGO_ACESSO_SEGREDO`).
- Login por código cria uma `sessao` (`lib/sessao.ts`); JWT de 1 h com `sid`, conferido a cada requisição em `autenticar`.
- `POST /auth/sessao/renovar`: rotação do refresh; reuso revoga a sessão. Logout de código revoga a sessão.
- 5 falhas em 15 min por IP bloqueiam (`lib/tentativas.ts`, tabela `tentativa_acesso`). Exige `TRUST_PROXY` no hosting.
- `expiresIn` do @fastify/jwt: número = SEGUNDOS. Use texto (`'3600s'`).

## Arquivos principais
- `auth.service.ts` — lógica (3 clientes Supabase separados — NUNCA misturar)
- `auth.controller.ts` — handlers HTTP + `handleTokenLogin` (usa `reply.jwtSign` para FUN/ENG)
- `auth.routes.ts` — rotas públicas (sem middleware `autenticar`)

## Regras de negócio críticas
- **Clientes Supabase separados** (ver `processo/metodos.md`):
  - `supabase` → só queries `.from()`/`.rpc()` — nunca auth ops
  - cliente admin isolado → só `auth.admin.*` (Sprint 2: `authVerifyClient`/`authOpsClient` deixaram de existir)
- JWT FUNCIONARIO: `sub = funcionario.id` (tabela funcionario — não é auth.users.id)
- JWT ENGENHEIRO: `sub = usuario.id` (tabela usuario = auth.users.id)
- Rate limit: 5 tentativas de login por IP em 15 min no endpoint `/login`

## Riscos
- Chamar `signInWithPassword` no singleton `supabase` corrompe sessão RLS → ver `processo/erros-e-solucoes.md`
- `SUPABASE_SERVICE_KEY` nunca no frontend/mobile
- Token do código FUN/ENG é JWT da própria API (iss `brain-master-api`), não Supabase JWT — `auth.uid()` não funciona para esses usuários

## Antes de alterar
- [ ] Os 3 clientes continuam separados?
- [ ] Rodar `npm run test:integracao` (cobre login email, código FUN/ENG, sessões e bloqueio)
- [ ] Rate limit ainda ativo após mudança?
