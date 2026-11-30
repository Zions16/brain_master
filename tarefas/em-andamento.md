# Tarefas em Andamento — Brain Master

## DIREÇÃO ATUAL: Web First
Mobile pausado. Foco total no produto web comercial.
Ver decisão: `decisoes/estrategia-web-first.md`

**Atualizado em:** 2026-11-28

---

## Entrega 1 — Interface 100% visual [✅ CONCLUÍDA — aguardando revisão]

Branch `feat/interface-demo` (sem commit). Versão **demonstrativa**: sem backend, auth ou segurança reais.
Detalhes e evidências em `sessoes/ultima-sessao.md`; arquitetura no ADR-005.

- [x] Design system (tokens, componentes, gráficos) — `codigo/apps/web/docs/design-system.md`
- [x] Camada de dados demonstrativa isolada (`src/data/`) com regras de negócio e visibilidade por perfil
- [x] Todos os módulos: painel, obras, funcionários, serviços, medições (correção auditável), aprovações,
      financeiro, fechamento, relatórios, assinatura, onboarding, materiais (prévia Fase 2), perfis
- [x] 5 perfis com menu e telas próprias + seletor demonstrativo
- [x] Responsivo (desktop, tablet, celular) · lint/tsc/build OK · 63 rotas verificadas
- [ ] Revisão visual da usuária (prints em `docs/prints-entrega-1/`) e rodada de refinamento
- [ ] Commit + PR após aprovação do diff

### Pendências registradas para a Entrega 2
- [ ] 🔴 API `corrigirMedicao` sobrescreve a original (viola RN-003/004/001) — criar substituta
- [ ] 🟠 Trial 7 dias (API) × 14 dias (produto/landing) — decidir
- [ ] Migrations dos campos propostos (`src/data/types.ts`): histórico de preço, fechamento, periodicidade
      por obra, avanço físico, vínculo substitui/substituída
- [ ] `src/data/api-repository.ts` com as mesmas assinaturas do `demoRepository`

---

## Sprint 29.1 — Restabelecer infraestrutura + fechar billing [EM ANDAMENTO]

### Contexto
A API do Railway foi removida quando o trial expirou (~2026-07-03). Web (Vercel) continua no ar,
mas sem API ninguém consegue logar. Sprint 29 não pode fechar até a infra voltar.

### Plano
1. [x] **Supabase** — reativar e validar (tabelas, migrations, dados, RLS, URL, credenciais)
       → validado pela usuária em 2026-08-05
2. [ ] **Railway** — plano pago + serviço novo a partir de `main` (`03d40e9`), via Dockerfile
3. [ ] **Env vars** — auditadas; obrigatórias: `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`,
       `JWT_SECRET`, `ALLOWED_ORIGINS`
4. [ ] **Validar API** — `/health`, autenticação, conexão Supabase, CORS
5. [ ] **Vercel** — atualizar `NEXT_PUBLIC_API_URL` com a nova URL + redeploy **sem cache**
       (é build-time: trocar a variável sem rebuildar não surte efeito)
6. [ ] **Stripe** — `STRIPE_SECRET_KEY`, `STRIPE_PRICE_ID`, `APP_URL`, `STRIPE_WEBHOOK_SECRET`
7. [ ] **Webhook** Stripe apontando para a nova URL
8. [ ] **Teste de assinatura** ponta a ponta com `4242 4242 4242 4242`
9. [ ] Atualizar docs de continuidade

### Restrições desta sprint (definidas pela usuária)
- **Sem migração Fastify 5** — fica para sprint técnica seguinte
- **Sem novas features e sem refatoração** fora do escopo
- Deploy a partir do estado atual de `main` (`03d40e9`), sem alterar código
- Segredos não passam pelo chat — vão do painel de origem direto ao painel de destino

### Achados da auditoria (2026-08-05)
- `codigo/apps/api/Dockerfile` e `railway.toml` **já existem** e estão commitados — o deploy
  anterior era via Docker, não Nixpacks. Não há build/start command a configurar
- ⚠️ `railway.toml` está em `codigo/apps/api/`, mas o Railway só lê `<rootDir>/railway.toml`.
  Com Root Directory = `codigo`, **o arquivo é ignorado** → healthcheck e restart policy
  precisam ser configurados na UI (ou criar `codigo/railway.toml` — decidir depois)
- `NODE_ENV=production` vem do próprio Dockerfile → **`JWT_SECRET` é obrigatório**, senão
  `app.ts:19` lança e a API não sobe
- `server.ts:15` já escuta em `0.0.0.0` e respeita `process.env.PORT` ✅ compatível com Railway
- 🔴 **Node local quebrado** (Homebrew node 25.3.0 sem `libsimdjson`) → `railway`, `vercel` e
  qualquer script npm não rodam nesta máquina. Não bloqueia o deploy (build roda no Railway),
  mas impede validação por CLI

---

## Sprint 28 — Auditoria + Correções de Segurança (em andamento)

### Objetivo
Resolver pendências identificadas na auditoria geral do Brain Master antes de abrir cadastro público.

### Tarefas

#### 1. DT-001 — Bug de privacidade em pagamentos [✅ CONCLUÍDO]
- **Severidade:** Alta — bloqueava cadastro público
- **Verificado em 2026-06-22 (auditoria de código):**
  - `buscarMeuPerfil(id, empresaId)` usa `request.usuario.id` do JWT — não mais `.ilike('nome')` ✅
  - Guard `solicitantePerfil === 'FUNCIONARIO' && solicitanteId !== funcionarioId → 403` em pagamentos/medicoes/producao ✅
  - Documentado em `apps/api/src/modules/funcionarios/CONTEXT.md`
- **Fix já commitado** (parte do encerramento sprint 28)

#### 2. Documentação de status [✅ CONCLUÍDO]
- `cronograma/plano-geral.md` — bloco STATUS ATUAL adicionado no topo
- `tarefas/em-andamento.md` — este arquivo atualizado

#### 3. CONTEXT.md por feature [PENDENTE]
- Criar 5–7 arquivos curtos nas pastas principais do código
- Reduz contexto carregado por sessão

#### 4. Suite mínima Playwright [PENDENTE]
- Login GESTOR → dashboard
- Criar medição
- Validar isolamento de pagamentos

#### 5. Onboarding web [PENDENTE]
- Empty state no dashboard com checklist de primeiros passos

#### 6. Billing — Stripe [EM ANDAMENTO — Sprint 29]
- Gateway decidido: **Stripe** ✅
- Código completo e commitado (commit `390d196`): API (lib/stripe + módulo billing), Web (páginas + Sidebar), migration `20260605_billing_stripe.sql`
- Migration `20260605_billing_stripe.sql` **aplicada e verificada** no banco (colunas + índices presentes) ✅
- **Único bloqueio para fechar:**
  - [ ] `STRIPE_WEBHOOK_SECRET` vazio — configurar webhook no Stripe Dashboard (passo manual)
  - [ ] Testar fluxo com cartão `4242 4242 4242 4242`
- Código no **PR #1** (`feat/billing-stripe`)

---

## Sprint 28.1 — Saneamento de CI (2026-06-22)

O CI **nunca rodou de verdade** (falhava no setup por lockfile no path errado), mascarando dívida do repo. Corrigido:

### Feito ✅
- `ci.yml`: roda em `codigo/` (working-directory + `cache-dependency-path`); lint exclui `mobile` (pausado)
- `tsconfig.json` em `packages/shared` e `packages/validators` (type-check antes pegava o monorepo inteiro)
- **API lint-clean**: 48 `catch (err: any)` → helper tipado `lib/erros.ts` (`responderErro`); 8 `as any` tipados ou com `eslint-disable` justificado (boundaries de Supabase/Stripe/Fastify); código morto removido
- **Política de lint por camada** (`.eslintrc.js`): `no-explicit-any` = **erro no backend**, **warning no web** (UI tem `any` de boundary de libs; dívida visível, paga gradual)
- Verificado local: lint (exceto mobile) ✅ · type-check 5/5 ✅ · build API ✅

### Dívida registrada (follow-ups)
- [ ] 🟠 **Segurança — requer migração Fastify 5** (investigado 2026-06-22): `fast-jwt@4.0.5` (via `@fastify/jwt@8`) tem advisories de bypass de auth JWT. **Não é patch simples:** o fix limpo é `@fastify/jwt@9/10`, que exige **Fastify 4→5** (breaking em todo o app). Série `@fastify/jwt@8` (única p/ Fastify 4) só tem 8.0.0/8.0.1, fixando `fast-jwt@^4` — sem release corrigida. Override forçando `fast-jwt@6.2.4` quebra (API incompatível com jwt@8). **Exploitabilidade real é baixa nesta config** (HS256 com `JWT_SECRET` estático, não-vazio) — vários advisories (iss/crit/RSA confusion) não se aplicam. → Planejar como **sprint própria: migração Fastify 5 + @fastify/jwt@10 + reteste de auth**. Audit do CI fica **não-bloqueante** até lá.
- [ ] Tipar de verdade os `any` de boundary no web (hoje warnings) — gerar tipos do Supabase
- [ ] Upgrades de deps vulneráveis (next/postcss/esbuild/expo) — deliberado, com teste
- [ ] Re-incluir `mobile` no lint do CI quando sair da pausa

---

## Sprint 27 — Website Comercial [✅ CONCLUÍDO em 2026-06-04]
- Landing page 8 seções deployada no Vercel
- Build limpo (Tailwind v3 fix)
- Decisão Web First registrada em `decisoes/estrategia-web-first.md`

---

## Backlog web

- [ ] Responsividade completa da plataforma
- [ ] SEO básico (meta tags, OG)
- [ ] Página de planos com lógica de trial
- [ ] Integração de pagamento (gateway não decidido)
- [ ] Empty states em todas as páginas
- [ ] Melhorar UX do cadastro
