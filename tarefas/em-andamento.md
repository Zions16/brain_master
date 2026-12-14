# Tarefas em Andamento — Brain Master

## DIREÇÃO ATUAL: Web First + mobile de demonstração
O web continua como produto comercial principal. O mobile foi retomado em 2026-11-30 para a demo
(ADR-006). Ver `decisoes/estrategia-web-first.md`.

**Atualizado em:** 2026-12-14

---

## Homologação — próximos passos (auditoria de 2026-12-14)
Relatório: `docs/AUDITORIA_HOMOLOGACAO.md` (matriz: 1 concluído · 14 parciais · 15 pendentes).
### Fase 1 — Correções críticas [A FAZER]
- [ ] **Usuária:** autorizar push + PR (CI nunca rodou no GitHub)
- [ ] Next 16.5 + `@sentry/nextjs` ≥ 10.75.2 + dependências altas, com E2E completo como regressão (P0-1)
- [ ] Tela em branco com cookie sem sessão no modo demo (P2-1)
- [ ] Trial 14 dias na API · rate limit global compartilhado (P1-2, P1-3)
- [ ] Remover `@supabase/supabase-js` e `NEXT_PUBLIC_SUPABASE_*` do web (P2-3)
### Fase 2 — Integração da API [A FAZER]
- [ ] Provar o caminho tela → API → banco com o módulo Obras
- [ ] Ligar as 46 operações por módulo; rotas faltantes (seção 5.2 do relatório)
- [ ] Módulo único de cálculo financeiro usado pela API (ADR-014); rotas da análise e da produção
### Fase 3 em diante
- [ ] Tabelas financeiras (custos diretos, despesas, faturamento/recebimento) · telas da Central de Importação
- [ ] Staging · homologação web e Android · segurança e testes · produção · piloto

## Módulo financeiro gerencial — Entregas A, B, C e D [✅ LOCAL em 2026-12-14; sem push]
- [x] A/B: rentabilidade por funcionário (RN-069 a RN-071), 4 visualizações, relatório individual
- [x] C: cascata, mapa de despesas, roscas, comparações e evolução por obra
- [x] D: auditoria, ADR-014, RN-072 a RN-074, arquitetura dos gráficos, reconciliação entre telas

## Módulo financeiro gerencial (2026-12-14)
### Entrega 1 [✅ LOCAL; commits sem push]
- [x] Resultado antes dos impostos (RN-066) · despesas adm/operacionais detalhadas (RN-065)
- [x] Isolamento por empresa (RN-067) · filtro de período e comparação na URL (RN-068)
- [x] Drill-down: resultado, lucro bruto, receita, custos, mão de obra, materiais/outros, despesas, pagamentos
- [x] Testes: demo 35 · E2E 7 · turbo 22/22 · build
- [ ] **Usuária:** revisar o diff e autorizar o push
- [ ] **Usuária:** acesso à Preview (Share link ou desligar a Deployment Protection)
### Entrega 2 [decisões pendentes]
- [ ] Fluxo de caixa (competência x caixa)
- [ ] Orçamento previsto x realizado por obra (não existe dado de orçamento: precisa de premissa fictícia)
- [ ] Cenários de demonstração (obra com prejuízo, atrasos): alteram números históricos, exigem aprovação
- [ ] Registrar despesa (formulário → confirmação → histórico) no modo demo
- [ ] Painel comparativo de funcionários (critério por função) · Fase 7: auditoria do roadmap

## Finalização do produto (Entrega 2)
Plano: `PLANO_FINALIZACAO_BRAIN_MASTER.md`. Sprint 1: `docs/SPRINT1_API.md`.

### Hotfix de segurança P0 + P1 [✅ LOCAL em 2026-12-10/11; sem commit]
- [x] P0 escrita direta revogada (pgTAP + REST real)
- [x] P1 identidade do pagamento = medições; concorrência provada no PostgreSQL
- [x] D1 versão de medição corrigida · D2 recursão RLS · D3 409 MEDICOES_JA_PAGAS · D4 auditoria READ ONLY
- [x] 429 da suíte repetida corrigido (espera do PostgREST após o reset)
- [ ] **Usuária:** autorizar a auditoria D4 em produção (somente leitura) antes de aplicar as migrations
- [ ] **Usuária:** decidir se o modo DEMO passa a exigir aprovação também na correção feita pelo GESTOR
- [ ] **Usuária:** aprovar o diff e os commits
- [ ] Produção: rodar a consulta de privilégios antes de aplicar; checar se a imagem tem o segfault
- [ ] Remover `@supabase/supabase-js` e `NEXT_PUBLIC_SUPABASE_*` do web (sem uso)

### Sprint 1 — Infra e segurança [✅ CONCLUÍDA LOCALMENTE em 2026-12-07; sem push]
Branch `feat/sprint1-infra-seguranca`.
- [x] Git organizado (3 commits da demo/mobile + 6 da sprint), backups criados
- [x] Supabase local: 13 migrations + seed fictício (2 empresas, 5 perfis); pgTAP 26/26
- [x] Fastify 5 + @fastify/jwt 10 (fast-jwt crítico resolvido; audit da API sem críticas)
- [x] S1 isolamento da fila de aprovação · S3 segredos obrigatórios · S4 RN-032 · S5 RN-031 · RN-033
- [x] S6 códigos com hash, bloqueio por tentativas, sessões revogáveis com rotação
- [x] S7 triggers de imutabilidade (valem para a service_role)
- [x] contracts / permissoes / api-client + AppError + DATA_MODE (web e mobile)
- [x] 72 testes de integração + prova de mutação; CI com pgTAP e integração (validado localmente)
- [x] Comparação de hosting documentada (decisão pendente)
- [ ] **Usuária:** autorizar push + PR (`feat/mobile-sdk-58` e `feat/sprint1-infra-seguranca`) e ver o CI no GitHub
- [ ] **Usuária:** informar a região do Supabase de produção e escolher o hosting
- [ ] **Usuária:** autorizar a criação do Supabase staging (`docs/STAGING_SUPABASE.md`)
- [ ] **Usuária:** aprovar mitigações S8 imediatas (`images.unoptimized`, Sentry 10.75.2)

### Sprint 2 — Autenticação, usuários, empresas e permissões [✅ CONCLUÍDA LOCALMENTE em 2026-12-09; sem push]
Branch `feat/sprint2-autenticacao`. Detalhes: `docs/SPRINT2_AUTENTICACAO.md` · ADR-010.
- [x] Login, logout, renovação com rotação, recuperação/redefinição de senha (API) — testados
- [x] Cadastro de empresa, `/empresa`, `/usuarios`, convites, revogação de códigos — testados
- [x] Cinco perfis pela matriz; isolamento entre empresas; anti-escalada de privilégio — testados
- [x] RLS auditada: 3 falhas corrigidas (pgTAP 40/40)
- [x] Web autentica no modo api (BFF + cookies httpOnly) — verificado no navegador; modo demo intacto
- [x] Mobile autentica no modo api (SecureStore) — tsc/doctor/bundle; **falta abrir em aparelho**
- [ ] **Usuária:** abrir o mobile no Samsung no modo api (API acessível na rede local ou staging)
- [ ] Ligar as telas de gestão de usuários/convites no web e no mobile (API pronta)
- [ ] Staging: desligar cadastro público no painel + `BFF_SEGREDO` + `RESEND_API_KEY`

### Central de Importação + Gerador de Propostas [A ✅ + B1 ✅ + núcleo contratual ✅ em 2026-12-10; sem commit]
Branch `feat/central-importacao-propostas` (a partir da Sprint 2; sem commit). Análise: `docs/CENTRAL_IMPORTACAO_PROPOSTAS.md` · ADR-011/012 (propostos).
- [x] Os 3 documentos estudados (planilha BM Tech Norte, NFS-e nº 12, Diretrizes); 9 inconsistências na planilha
- [x] Spike de fidelidade: ExcelJS perde as 11 formas da planilha → ADR-012 (edição do XML original)
- [x] Decisões D1 (extração primeiro), D4 (sem IA), D5 (6 casas), D8 (originais fora do Git) — 2026-12-10
- [x] Entrega B1: `codigo/packages/importacao` (detector, ZIP/XML/xlsx próprios, CSV, classificador, boletim, recálculo, registros) — 61 testes + 1 com o arquivo real
- [x] Precisão revisada: preço 10 casas, quantidade 6, dinheiro 2; tolerância zero por linha; alerta de arredondamento
- [x] Núcleo contratual (migration `20261210000000_nucleo_contratual.sql`), RN-050..056, RLS, histórico — pgTAP 91/91
- [x] API `/importacoes` (analisar → revisão → descartar; sem gravação no domínio) — integração 144/144
- [ ] **Usuária:** aprovar o commit (diff apresentado em 2026-12-10)
- [ ] Aprovar importação → gravar no núcleo contratual (serviço transacional, revisão campo a campo)
- [ ] Storage do arquivo original (bucket privado por empresa)
- [ ] Telas web/mobile da Central + modo demo
- [ ] **Usuária:** decidir D2, D3, D6, D7, D9, D10 restantes (seção 12)
- [ ] **Usuária:** enviar os modelos reais de proposta dos clientes (D7)
- [ ] Núcleo contratual (cliente, contrato, local, item, boletim, documento fiscal, catálogo)

### Próximas
- [ ] **Sprint 3 — Módulos 3/4 (permissões nas telas + Obras)**: telas de usuários/convites, obras com
  `periodicidade`/`avanco_fisico`, primeiro módulo de dados real no modo api
- [ ] Módulo 5: ativar/desativar funcionário (com revogação de sessões)
- [ ] Billing: trial de 14 dias na API (hoje `TRIAL_DAYS = 7`) e nas interfaces
- [ ] Trilha S8: Next 16 + React 19 no web (depois do Módulo 3)

## Mobile — Migração para o Expo SDK 58 [✅ CONCLUÍDA em 2026-12-07; abriu no Samsung; sem commit]
Branch `feat/mobile-sdk-58`, criada a partir de `feat/interface-demo` e levando as alterações ainda sem
commit. Backup em `~/Brain Master/backups-mobile/mobile-sdk54-2026-12-07.tar.gz`.

Motivo: o Expo Go atual da Play Store (Samsung da usuária) só roda o SDK 58, e o app estava no SDK 54.

- [x] 54 → 55 → 57 → 58. O 56 foi pulado, como a Expo recomenda (regressão do Hermes V1).
- [x] Versões: expo 58.1.1, react-native 0.88.1, react 19.3.0, expo-router 58.0.34, typescript 6.0.3.
- [x] `tsc` OK (app + `packages/demo`), expo-doctor 20/20, `expo install --check` OK.
- [x] `expo export` de Android e iOS OK.
- [x] O Metro offline serve o SDK 58 no IP da rede. Web, API e lock do monorepo não foram alterados
  (checksums conferidos).
- [x] **Abriu no Samsung pelo Expo Go 58** (confirmado pela usuária em 2026-12-07). O emulador
  Android desta máquina travou no boot.
- [ ] Commit da migração (aguarda autorização da usuária)
- [ ] Mobile sem lint (não há ESLint no app); re-incluir no CI junto com a dívida da Sprint 28.1

## Mobile — Entrega 1 (demonstração) [✅ CONCLUÍDA em 2026-11-30, sem commit]
- [x] App Expo existente retomado (sem `create-expo-app`), com instalação própria (React 19)
- [x] `packages/demo` compartilhado com o web (regras sem duplicação)
- [x] Todas as telas pedidas, 5 perfis, ações simuladas com as regras de negócio
- [x] Testado no emulador Android pelo Expo Go; prints em `docs/prints-mobile/`
- [ ] Usuária: `eas login` + `eas init --id bd39f964-…` e `eas build -p android --profile preview` (APK)
- [ ] iOS: testar no Expo Go em um iPhone; para instalar o build, precisa de conta Apple Developer
- [ ] Commit (aguarda revisão do diff)
- [ ] Entrega 2: `data/api-repository.ts`, login real com JWT no SecureStore, `EXPO_PUBLIC_API_URL` por perfil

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
