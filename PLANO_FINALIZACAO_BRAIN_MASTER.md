# Plano de Finalização — Brain Master

**Data:** 2026-12-07 · **Branch auditada:** `feat/mobile-sdk-58` · **Autor:** auditoria técnica (Claude Code)

Objetivo: transformar a demonstração (web + mobile) em um SaaS funcional, seguro e comercializável,
usando **uma API e um conjunto de regras** para web e mobile, sem perder o modo de demonstração.

Este plano é baseado no código como ele está hoje. Nada foi implementado, commitado, publicado ou
conectado a dados reais durante a auditoria.

---

## Atualização 2026-12-14 — Entrega D (auditoria para homologação)

O relatório completo (auditoria funcional, segurança P0–P3, auditoria financeira, integração, matriz
de funcionalidades e roadmap em 8 fases) está em **`docs/AUDITORIA_HOMOLOGACAO.md`**. As seções 0 a 7
abaixo são de 2026-12-07 e ficam como histórico; onde divergirem, vale o relatório novo.

| Camada | 2026-12-07 | 2026-12-14 |
|---|---|---|
| Web | Demonstrativo | Demonstrativo completo (63 telas; módulo financeiro gerencial com gráficos e drill-down). Em modo api só a autenticação funciona |
| Mobile | Demonstrativo | Igual; `tsc` sem erros; modo api só com autenticação; nunca aberto no aparelho em modo api |
| API | Parcial, fora do ar | Fastify 5, 67 rotas em 14 módulos, testada localmente (168/168). Produção não verificada |
| Supabase | 9 tabelas, sem triggers | 25 tabelas com RLS, imutabilidade por gatilho, pagamentos sem duplicidade; pgTAP 203/203 (local). Produção sem essas migrations |
| Testes | Mínimos | 592 automatizados (189 unitários, 203 pgTAP, 168 integração, 32 E2E); CI configurado mas nunca executado no GitHub |

**Itens de segurança da seção 4:**

| Item | Situação em 2026-12-14 |
|---|---|
| S1 vazamento na fila de aprovação | Corrigido e testado (Sprint 1) |
| S2 `fast-jwt` / Fastify 5 | Corrigido (Fastify 5 + `@fastify/jwt` 10) |
| S3 segredo JWT padrão | Corrigido: sem segredo forte a API não sobe |
| S4 RN-032 / S5 RN-031 | Corrigidos e testados |
| S6 códigos FUN/ENG | Corrigido: hash, bloqueio por tentativas, sessões revogáveis |
| S7 imutabilidade | Corrigido: gatilhos valem também para a service_role |
| **S8 `next` e `@sentry/nextjs` críticos** | **Aberto** — `npm audit` de hoje: 2 críticas e 10 altas em produção (P0-1) |
| S9 cookie legível por JS | Corrigido no modo api (BFF com cookies httpOnly) |
| S10 dependências altas | **Parcial** — Fastify resolvido; `axios`, `zod`, `follow-redirects`, `form-data` ainda altas |
| S11 validação por rota | Não reavaliado nesta auditoria (revisão rota a rota segue pendente) |
| **S12 rate limit** | **Aberto** — global desligado, em memória (P1-2) |
| S13 pgTAP no CI | Configurado; nunca executado no GitHub (depende de push) |

**Novo roadmap:** fases 1 (correções críticas) a 8 (lançamento) na seção 7 do relatório. Os módulos
1 a 12 da seção 5 abaixo continuam valendo como **ordem de integração** dentro da fase 2.

---

## 0. Resumo executivo

| Camada | Estado | Comentário curto |
|---|---|---|
| Web (Next 14) | **Demonstrativo** | 46 operações de dados servidas pelo `demoRepository` (sessionStorage). A camada `api.ts` existe, mas nenhuma tela a usa. |
| Mobile (Expo SDK 58) | **Demonstrativo** | Mesmo `demoRepository` (AsyncStorage). Abriu no Samsung pelo Expo Go. `lib/api.ts` e `token-seguro.ts` prontos e sem uso. |
| API Fastify 4 | **Parcial** | 9 módulos e 50 rotas, com isolamento por empresa na maioria dos serviços. **Fora do ar** (Railway responde 404 em `/health`). |
| Supabase | **Parcial** | 9 tabelas com RLS e 11 migrations. Faltam as tabelas que a interface já usa (fechamento, histórico de preço, notificações). Não há triggers de imutabilidade. |
| Auth | **Parcial** | Login por e-mail via Supabase Auth; FUN/ENG por token próprio (JWT da API, 7 dias). Web guarda o token em cookie legível por JS. |
| Billing Stripe | **Parcial** | Checkout, portal, status e webhook implementados. Nenhuma rota bloqueia empresa inadimplente. Trial de 7 dias na API × 14 dias na interface. |
| Regras de negócio | **Divergentes** | A demo segue RN-003 (correção cria medição nova); a API sobrescreve a original. |
| Testes | **Mínimos** | API: 16 testes unitários (medições) ✅. Web: 2 specs Playwright (não executados). RLS: 12 testes pgTAP (manuais). Mobile: nenhum. |
| Segurança | **Não pronta** | 4 críticos de dependência (fast-jwt, next, @sentry/nextjs, proxy-addr), vazamento entre empresas confirmado e lacunas de RN-031/032. |

**Veredito:** a base da API é aproveitável, mas há **bloqueadores de segurança** e **lacunas de modelo de
dados** que precisam ser fechados antes de ligar qualquer tela a dados reais.

---

## 1. Auditoria do código e Git

### 1.1 Branches

| Branch | Situação | Ação sugerida |
|---|---|---|
| `main` (= `origin/main`, 03d40e9, 2026-06-22) | Último PR #5 (docs fast-jwt). Contém billing e hotfixes. | Base para PRs |
| `feat/interface-demo` (a199f8c) | 3 commits locais à frente da `main` (Entrega 1 web + docs + demo Vercel). **Nunca enviados ao GitHub.** | Será incorporada pela `feat/mobile-sdk-58` |
| `feat/mobile-sdk-58` (a199f8c, **atual**) | Mesmos 3 commits + todo o trabalho sem commit | Organizar commits (1.3) |
| `fix/auditoria-brain-master-sprint-28` | Já mesclada na `main` | Pode ser apagada (com autorização) |
| `origin/docs/fast-jwt-escopo`, `docs/sessao-2026-06-22`, `feat/billing-stripe`, `fix/webhook-sem-auth`, `hotfix/stripe-lazy-init` | Entraram na `main` por squash (PRs #1–#5). As 5 diferenças restantes em `feat/billing-stripe` são correções posteriores que só a `main` tem. | Podem ser apagadas no remoto (com autorização) |

Não há marcadores de conflito no código. As 3 commits locais estão diretamente sobre a `main`
(0 commits atrás), então o PR não terá conflito.

### 1.2 Alterações sem commit (77 entradas no `git status`)

| Tipo | Qtd | Área |
|---|---|---|
| Novos (`??`) | 41 | 34 mobile (telas, componentes, `data/`, `eas.json`, lock), 5 `packages/demo`, 4 *shims* do web, `docs/prints-mobile/` |
| Modificados (`M`) | 23 | 9 mobile, 6 web, `codigo/package.json` + lock, 5 docs |
| Removidos (`D`) | 6 | scaffold antigo do mobile (`lib/supabase.ts`, `store/auth.store.ts`, etc.) |
| Renomeados no índice (`R`/`RM`) | 7 | `apps/web/src/data/*` e `src/lib/{dates,format}` → `packages/demo/src/*` |

Observações:
- O **índice já está parcialmente preparado** (os 7 renames foram feitos com `git mv`), e nos caminhos
  antigos existem *shims* de reexportação ainda não rastreados. Os commits precisam incluir os dois
  lados, senão o web quebra.
- A migração do Expo SDK 58 tocou 7 arquivos do mobile (ver `codigo/apps/mobile/README.md`). O estado
  SDK 54 está guardado em `~/Brain Master/backups-mobile/mobile-sdk54-2026-12-07.tar.gz`.
- **Código duplicado:** não há duplicação das regras (elas vivem só em `packages/demo`). Há duas
  **matrizes de permissão de interface** separadas: `apps/web/src/lib/perfis.ts` (`podeAcessar` por
  rota) e `apps/mobile/lib/perfis.ts` (`ACESSO`/`pode` por área). Elas também não estão ligadas ao
  `autorizar()` da API. Ver 3.3.
- Nenhum segredo versionado; os três `.env.example` contêm só exemplos.

### 1.3 Organização de commits proposta (aguarda autorização)

Na branch `feat/mobile-sdk-58`, em Conventional Commits:

1. `refactor(demo): extrai camada de demonstração para packages/demo`
   - `packages/demo/**` (com os renames), os *shims* do web, `apps/web/{package.json,next.config.js}`,
     `src/data/index.ts`, `src/lib/perfis.ts`, `components/domain/{funcionarios.tsx,planos.ts}`,
     `codigo/package.json` (workspaces sem `apps/*`) e `codigo/package-lock.json`.
   - Verificação antes do commit: `tsc` do web e de `packages/demo` + `next build`.
2. `feat(mobile): app de demonstração Expo com os 5 perfis sobre @brain-master/demo`
   - Todo o `apps/mobile` no estado SDK 54 (reconstruído a partir do backup, para o histórico mostrar a
     migração separada) + `docs/prints-mobile/`.
   - Alternativa mais simples: juntar os commits 2 e 3 num só, no estado SDK 58.
3. `chore(mobile): migra para Expo SDK 58 (RN 0.88, React 19.3)`
   - Os 7 arquivos da migração.
4. `docs: ADR-006, continuidade e plano de finalização`
   - `decisoes/*`, `sessoes/*`, `tarefas/*`, `apps/mobile/README.md` e este plano.

Depois: push da branch e PR para a `main` (inclui os 3 commits da Entrega 1). Nada disso foi executado.

---

## 2. Auditoria da arquitetura

### 2.1 O que funciona, o que é parcial, o que é demonstrativo

| Componente | Funciona | Parcial | Só demonstrativo |
|---|---|---|---|
| **Web** | Todas as telas (46 operações), regras RN no `demoRepository`, controle de acesso por perfil na interface, build e deploy da demo na Vercel | `middleware.ts` só verifica se o cookie `bm_token` existe | Login, seletor de perfil, dados, assinatura |
| **Mobile** | Todas as telas, 5 perfis, persistência local, Expo Go SDK 58 | `lib/api.ts` (axios) e `token-seguro.ts` (SecureStore) prontos, sem uso | Login, dados, assinatura |
| **API** | Obras, funcionários, engenheiros, serviços, medições, aprovação, pagamentos por obra, fechamento sob demanda, billing, e-mails (Resend), Sentry, helmet, CORS, rate limit em `/auth` | Correção de medição (semântica errada), isolamento por obra e por funcionário; a validação é feita à mão em cada controller (`safeParse`) | — |
| **packages/shared** | Tipos (`tipos.ts`) usados pela API e pelo web | — | — |
| **packages/validators** | Schemas zod v3 usados **só pela API** | — | — |
| **packages/demo** | Regras puras (`rules.ts`), base fictícia, repositório de demonstração | O tipo `Repository = typeof demoRepository` mistura operações de produto com controles da demo | Tudo |
| **Supabase** | RLS em 9 tabelas, funções `get_minha_empresa`/`get_meu_perfil`/`obra_vinculada`, correções de RLS entre empresas e para anon | Faltam tabelas da interface; não há triggers | — |
| **Stripe** | Checkout com trial, portal, status, webhook | Sem bloqueio de acesso, trial diverge, env vars no Railway nunca configuradas por completo | Tela de assinatura |
| **Testes** | API: 16 unitários passando (vitest) | Playwright (2 specs, sem `@playwright/test` instalado), pgTAP (12 testes, execução manual) | — |

### 2.2 Mapa: operações da interface × API existente

Legenda: ✅ existe · ⚠️ existe com diferença · ❌ não existe

| Operação (`Repository`) | Endpoint atual | Situação |
|---|---|---|
| `getEmpresa` | — | ❌ |
| `getDashboard` | `GET /obras/resumo` | ⚠️ cobre só parte do painel |
| `listObras`, `getObra`, `salvarObra`, `alterarStatusObra` | `GET/POST /obras`, `GET/PATCH /obras/:id`, `PATCH /obras/:id/status` | ✅ (faltam os campos *proposto*: periodicidade e avanço físico) |
| `getObraPainel` | `GET /obras/:id/funcionarios/resumo` | ⚠️ parcial |
| `listUsuarios`, `criarUsuario` | `GET/POST /engenheiros` | ⚠️ só engenheiros; FINANCEIRO e COMPRAS não têm cadastro |
| `regenerarToken` | `POST /engenheiros/:id/regenerar-token` | ⚠️ só engenheiro; funcionário não tem |
| `listFuncionarios`, `getFuncionario`, `salvarFuncionario` | `GET/POST /funcionarios`, `GET/PATCH /funcionarios/:id` | ✅ |
| `listServicos`, `getServico` | `GET /obras/:obraId/servicos` | ⚠️ não há lista global nem `GET` por id (o serviço interno existe) |
| `criarServico` | `POST /obras/:obraId/servicos` | ✅ |
| `alterarPreco` | `PATCH /obras/:obraId/servicos/:id` | ⚠️ sobrescreve o preço, sem histórico/vigência |
| `alternarServicoAtivo` | `DELETE` (desativa) | ⚠️ não reativa |
| `listMedicoes`, `getMedicao` | `GET /obras/:obraId/medicoes[/:id]`, `GET /funcionarios/:id/medicoes` | ⚠️ sem lista global com filtros |
| `criarMedicao`, `cancelarMedicao` | `POST .../medicoes`, `PATCH .../cancelar` | ✅ |
| `corrigirMedicao` | `PATCH .../corrigir` | ⚠️ **viola RN-003**: sobrescreve a original |
| `listAprovacoes` | `GET /medicoes/pendentes` | ⚠️ **vaza dados entre empresas** (4.1) |
| `aprovarMedicao`, `rejeitarMedicao` | `PATCH .../aprovar`, `.../rejeitar` | ✅ |
| `getFinanceiro` | `GET /relatorios/fechamento` | ⚠️ parcial |
| `getFolha`, `previewFechamento` | `GET /obras/:obraId/pagamentos/calcular` | ⚠️ só por obra; a interface fecha várias obras de uma vez |
| `confirmarFechamento`, `listFechamentos`, `getFechamento` | — | ❌ (não existe entidade de fechamento) |
| `listPagamentos`, `realizarPagamento`, `cancelarPagamento` | `GET/POST /obras/:obraId/pagamentos`, `.../realizar`, `.../cancelar` | ✅ (por obra) |
| `getRelatorio` | `GET /relatorios/fechamento` | ⚠️ parcial |
| `getAssinatura`, `trocarPlano` | `GET /billing/status`, `POST /billing/checkout`, `/portal` | ⚠️ sem faturas e sem planos múltiplos |
| `listNotificacoes`, `marcarNotificacoesLidas`, `contarPendencias` | — | ❌ (a API só manda e-mail) |
| `getPainelEngenheiro` | — | ❌ |
| `concluirOnboarding` | — | ❌ |
| `getMateriais` | — | ❌ (Fase 2, **fora deste plano**) |
| `restaurarDemo`, `definirEstadoAssinatura` | — | Só da demo; não devem ir para a API |

---

## 3. Arquitetura de integração recomendada

### 3.1 Princípio

**A API é a única autoridade** de dados, regras e permissões. Web e mobile são clientes finos. O
`demoRepository` continua existindo, mas **nunca** coexiste com dados reais no mesmo build.

```
packages/contracts   ← NOVO: interface Repository explícita + tipos de domínio + códigos de erro
packages/validators  ← zod (já existe): passa a ser usado também por web e mobile nos formulários
packages/permissoes  ← NOVO (ou dentro de contracts): matriz perfil × ação
packages/api-client  ← NOVO: implementação HTTP do Repository (TS puro, sem React, sem axios)
packages/demo        ← implementação demo do Repository (já existe)
apps/api             ← valida (validators), autoriza (permissoes), aplica regras, persiste
apps/web, apps/mobile← escolhem a implementação em build: DATA_MODE=demo | api
```

### 3.2 Decisões por tema

| Tema | Recomendação | Por quê |
|---|---|---|
| **Contrato** | Tirar `Repository = typeof demoRepository` e declarar uma `interface Repository` em `packages/contracts`. Os controles da demo (`restaurarDemo`, `definirEstadoAssinatura`) vão para uma interface `DemoControls` à parte. | Hoje o contrato é "o que a demo faz"; precisa ser "o que o produto faz". |
| **Cliente HTTP** | `packages/api-client` com `fetch`, `baseUrl` e `getToken`/`onUnauthorized` injetados por cada app. | Web (React 18) e mobile (React 19) conseguem usar o mesmo pacote; elimina os dois `api.ts` com axios (que tem 2 vulnerabilidades altas). |
| **Autenticação** | A API emite **todos** os tokens: *access* curto (15 min) e *refresh* com rotação, guardado com hash no banco e revogável. Supabase Auth fica só como verificador de senha dos usuários por e-mail. FUN/ENG passam a usar código de acesso com entropia alta (ver 4.4). | Hoje há dois tipos de token (Supabase e JWT próprio de 7 dias sem revogação) e dois caminhos em `autenticar.ts`. Um emissor só simplifica a revogação e o isolamento. |
| **Sessão no web** | Token em **cookie httpOnly**, definido por um *route handler* do Next (padrão BFF: `/api/sessao` faz login e proxy). O `middleware.ts` valida a assinatura, e não só a presença do cookie. | Hoje `bm_token` é gravado e lido por JavaScript, o que expõe o token a XSS. |
| **Sessão no mobile** | Access e refresh no SecureStore (`token-seguro.ts`, que já existe); renovação automática no `api-client`. | Já preparado no ADR-006. |
| **Permissões** | Uma matriz `perfil × ação` em `packages/permissoes`, usada pelo `autorizar()` da API **e** pelos menus e telas do web/mobile. Mais checagem de vínculo com a obra (`obra_usuario`) na API para ENGENHEIRO, e de "próprio registro" para FUNCIONARIO. | Hoje há três fontes de verdade (web, mobile, rotas da API), e a API não aplica RN-031/RN-032. |
| **Erros** | Trocar `throw { statusCode, message }` por uma classe `AppError(code, status, message)`. A API responde sempre `{ statusCode, code, message }`; o `api-client` converte em `ApiError` tipado; as telas reaproveitam os toasts que já existem. | Códigos estáveis (`MEDICAO_JA_FECHADA`, `PERIODO_FECHADO`...) permitem mensagens iguais em web e mobile. |
| **Validação** | Os schemas de `packages/validators` usados em 3 lugares: formulário (cliente), rota (API, via schema Fastify/zod) e testes. Atualizar para zod 4 (há vulnerabilidade alta no 3). | Hoje cada controller da API chama `safeParse` à mão e os clientes validam com regras próprias. |
| **Regras** | `packages/demo/src/rules.ts` (funções puras) vira `packages/regras`, usado pela demo **e** pela API. | Elimina a divergência atual (RN-003) e permite testar as regras uma vez só. |
| **Persistência** | Banco = Supabase via API. Cliente = React Query só como cache. Sem fila offline na primeira versão (registrar como evolução para o engenheiro em campo). | Escopo realista. |
| **Demo × real** | Escolha em build: `NEXT_PUBLIC_DATA_MODE` e `EXPO_PUBLIC_DATA_MODE`. Os projetos de deploy continuam separados (o `brain-master-demo` na Vercel continua só demo). Chaves de storage da demo prefixadas. O build `api` não importa `packages/demo` (verificar pelo tamanho do bundle). | Impossível misturar dados fictícios com reais em tempo de execução. |

### 3.3 Mudança de plataforma que destrava a unificação

O web está no **Next 14 + React 18** e o mobile no **React 19.3**. Subir o web para **Next 15/16 + React 19**:
- corrige o crítico do `next` (o patch está no 16.5.1);
- permite que o mobile volte aos `workspaces` do monorepo (o motivo de ter saído no ADR-006 era a versão do React);
- é uma mudança grande: fazer **depois** da API estar segura, em PR próprio.

---

## 4. Segurança: o que corrigir antes de produção

Ordenado por gravidade. Os itens com ✔ foram **confirmados no código** nesta auditoria.

### 4.1 Bloqueadores (P0)

| # | Problema | Onde | Evidência |
|---|---|---|---|
| S1 ✔ | **Vazamento entre empresas** em `GET /api/v1/medicoes/pendentes`: `listarPendentesAprovacao(_empresaId)` ignora a empresa. O filtro `m.obra !== null` não isola nada, porque a API usa a service key, que ignora a RLS. | `apps/api/src/modules/medicoes/medicoes.service.ts:277` | O parâmetro chama `_empresaId` e nunca é usado. |
| S2 ✔ | **`fast-jwt` crítico** (validação de `iss` e de `crit`), via `@fastify/jwt@8`. A correção exige `@fastify/jwt@10` e **Fastify 5**. | `apps/api` | `npm audit`: fix = `@fastify/jwt@10.2.9` (major) |
| S3 ✔ | **Segredo JWT com valor padrão**: se `NODE_ENV !== 'production'`, a API assina com `'brain-master-dev-secret'`. Com `NODE_ENV` esquecido no servidor, qualquer pessoa forja um token de GESTOR de qualquer empresa. | `apps/api/src/app.ts:19-36` | Só valida o segredo quando `NODE_ENV === 'production'`. |
| S4 ✔ | **RN-032 não aplicada:** FUNCIONARIO lista todas as medições (com valores) de qualquer obra da empresa. | `medicoes.routes.ts:15,20` (`VINCULADOS` inclui FUNCIONARIO) + `listarMedicoes` sem filtro por funcionário | |
| S5 ✔ | **RN-031 não aplicada:** ENGENHEIRO acessa e registra medições em qualquer obra da empresa, sem checar `obra_usuario`. | `verificarObraEmpresa` em medições, serviços e pagamentos | Só verifica a empresa. |
| S6 ✔ | **Tokens FUN/ENG fracos:** 5 caracteres de 36 gerados com `Math.random` (cerca de 60 milhões de combinações), única credencial, JWT de 7 dias sem revogação. O rate limit de 10 por hora por IP fica em memória. | `funcionarios.service.ts:49-53`, `engenheiros.service.ts:19-24`, `auth.controller.ts:58,70` | |
| S7 ✔ | **Imutabilidade só no código:** não há triggers para RN-002 (medição nunca apagada), RN-040 (histórico só com inserções) e RN-041 (pagamento realizado imutável). A service key ignora a RLS. | `supabase/migrations/*` | Nenhum `CREATE TRIGGER`. |
| S8 ✔ | **`next` crítico** (DoS e outros) e **`@sentry/nextjs` crítico** no web. | `apps/web` | `npm audit`: `next@16.5.1` (major) |

### 4.2 Altos (P1)

| # | Problema |
|---|---|
| S9 ✔ | Token do web em cookie **não httpOnly**; `middleware.ts` só confere se o cookie existe. |
| S10 ✔ | `fastify` (DoS, bypass de validação por Content-Type), `find-my-way`, `proxy-addr` (crítico), `axios`, `follow-redirects`, `form-data`, `zod` com vulnerabilidades altas. A maioria se resolve com Fastify 5, zod 4 e a remoção do axios. |
| S11 | Validação feita controller a controller com `safeParse`, sem schema declarado na rota. Falta auditar rota por rota (parâmetros de id, query strings) ao migrar para o Fastify 5. |
| S12 ✔ | Rate limit só nas rotas de `/auth` (`global: false`), com armazenamento em memória (não vale entre instâncias). |
| S13 | Testes de RLS (pgTAP) existem mas não rodam em CI; os testes de API usam mocks (não pegam erros de isolamento). |

### 4.3 Checklist de saída para produção

- [ ] S1–S8 corrigidos, com teste automatizado provando cada correção
- [ ] `npm audit --omit=dev` sem críticos nem altos em `apps/api` e `apps/web`
- [ ] Testes de integração da API contra um Supabase **de teste**, com duas empresas, cobrindo isolamento por empresa, por obra e por funcionário em **todas** as rotas
- [ ] pgTAP no CI
- [ ] Segredos só no provedor (Railway/Vercel/EAS); `JWT_SECRET` com 32 bytes ou mais, obrigatório em qualquer ambiente fora de teste
- [ ] Logs sem token, senha ou código de acesso (a lista de `redact` já existe; incluir `token_acesso`)

### 4.4 Correção recomendada para os códigos FUN/ENG (S6)

Manter a experiência "código curto para quem está na obra", mas:
- gerar com `crypto.randomInt`, com 8 caracteres de um alfabeto sem ambiguidade;
- guardar **só o hash** no banco;
- trocar o código por sessão: *access* de 15 min + *refresh* revogável vinculado ao aparelho;
- limitar tentativas por IP **e** por empresa, com armazenamento compartilhado;
- permitir regenerar o código de funcionário (hoje só engenheiro tem essa rota).

---

## 5. Plano de integração por módulos

Tamanho relativo: **P** (até alguns dias), **M** (cerca de uma semana), **G** (mais de uma semana).
Cada módulo termina com web **e** mobile usando a API naquele módulo, e a demo continuando a funcionar.
Os endpoints abaixo usam o prefixo `/api/v1`.

### Módulo 1 — Infraestrutura · G

- **Já existe:**
  - Monorepo com turbo.
  - API com Sentry, helmet e CORS.
  - CI (`ci.yml`) com lint e type-check.
  - Railway (fora do ar) e Supabase (projeto `cojljgnuvievwsxmvdaa`, plano FREE, pausa por inatividade).
  - Demo na Vercel.
- **Falta:**
  1. Commits organizados (1.3) e PR da `feat/mobile-sdk-58`.
  2. **Ambiente de desenvolvimento reproduzível:** Supabase local (CLI + Docker) com `migrations/` e `seeds/`, mais um projeto Supabase de *staging* separado do de produção.
  3. **Fastify 4 → 5** + `@fastify/jwt` 10 + plugins compatíveis (S2, S10).
  4. `JWT_SECRET` obrigatório (S3).
  5. Hotfix do vazamento S1.
  6. `AppError` e formato de erro padrão.
  7. Pacotes `contracts`, `permissoes` e `api-client`, e a chave `DATA_MODE` nos dois apps.
  8. Testes de integração da API (vitest + Supabase local) e pgTAP no CI.
  9. Railway: reativar o serviço com as variáveis de ambiente, e só depois do item 3.
- **Arquivos:**
  - `codigo/apps/api/src/app.ts` e `src/plugins/*`.
  - `codigo/apps/api/package.json`.
  - `codigo/packages/{contracts,permissoes,api-client}/` (novos).
  - `.github/workflows/ci.yml` e `supabase/`.
- **Endpoints:** `GET /health`, que deve mostrar a versão e o estado do banco.
- **Tabelas:** nenhuma nova.
- **Regras:** nenhuma.
- **Testes:**
  - A suíte atual de 16 testes passando no Fastify 5.
  - Teste de S1 com duas empresas.
  - Teste de boot falhando sem `JWT_SECRET`.
  - pgTAP 12/12 no CI.
- **Critério de conclusão:**
  - `npm audit` da API sem crítico.
  - API rodando localmente contra o Supabase local.
  - CI verde.
  - Ainda nenhuma tela ligada à API.

### Módulo 2 — Autenticação e usuários · M

- **Já existe:**
  - Rotas `POST /auth/login`, `/cadastro`, `/token-login`, `/refresh` e `/logout`.
  - Os três clientes Supabase separados (padrão crítico documentado).
  - Rate limit em `/refresh` e `/token-login`.
- **Falta:**
  1. Emissão única de tokens pela API (*access* curto + *refresh* revogável).
  2. Códigos FUN/ENG seguros (4.4).
  3. Cookie httpOnly + BFF no web (S9).
  4. `api-client` com renovação automática.
  5. Tela de login real nos dois apps.
  6. Cadastro de usuários FINANCEIRO e COMPRAS.
  7. `GET /me`.
- **Endpoints novos:**
  - `GET /auth/me`.
  - `POST /usuarios` e `GET /usuarios` (gestor).
  - `POST /funcionarios/:id/regenerar-codigo`.
  - `POST /auth/sessoes/:id/revogar`.
- **Tabelas:**
  - `usuario` e `funcionario`: `token_acesso` passa a guardar só o hash.
  - **nova** `sessao` (id, usuario/funcionario, hash do refresh, aparelho, `revogada_em`).
- **Regras:** um código ativo por pessoa; regenerar revoga as sessões abertas.
- **Testes:**
  - Login nos 5 perfis.
  - Refresh com rotação, e reuso do refresh antigo é bloqueado.
  - Código antigo inválido depois de regenerar.
  - Brute force limitado.
  - Token de outra empresa rejeitado.
- **Critério de conclusão:**
  - Web e mobile entram com usuário real no modo `api`.
  - Logout revoga a sessão.
  - A demo continua entrando pelo seletor de perfil.

### Módulo 3 — Empresas e permissões · M

- **Já existe:**
  - `empresa` com campos do Stripe.
  - `autorizar(...perfis)` por rota.
  - RLS com `get_minha_empresa` e `obra_vinculada`.
- **Falta:**
  1. Matriz única em `packages/permissoes` usada pela API e pelos dois apps.
  2. Aplicar RN-031 (vínculo com a obra) e RN-032 (próprio registro) **em todas** as rotas (S4, S5).
  3. `GET/PATCH /empresa`.
  4. Onboarding (`concluirOnboarding`).
- **Endpoints:**
  - `GET /empresa`, `PATCH /empresa`.
  - `POST /empresa/onboarding/concluir`.
- **Tabelas:**
  - `empresa`: +`onboarding_concluido_em`.
  - `obra_usuario`: já existe.
- **Regras:** RN-030, RN-031, RN-032, RN-033.
- **Testes:** uma matriz de testes de integração perfil × rota × (mesma empresa / outra empresa / obra vinculada / obra não vinculada).
- **Critério de conclusão:**
  - Todos os casos da matriz passam.
  - Os menus do web e do mobile leem a mesma matriz.

### Módulo 4 — Obras · P

- **Já existe:** CRUD completo, status, membros e resumo.
- **Falta:**
  1. Campos *proposto*: `periodicidade` (RN-012) e `avanco_fisico`.
  2. Painel da obra (`getObraPainel`) completo.
  3. Ligar web e mobile.
- **Endpoints:** `GET /obras/:id/painel`.
- **Tabelas:** `obra`: +`periodicidade` (`semanal|quinzenal|mensal`, padrão `quinzenal`), +`avanco_fisico` (0–100).
- **Regras:**
  - RN-012.
  - Obra encerrada não recebe medição.
- **Testes:**
  - CRUD por perfil.
  - Engenheiro só vê as obras vinculadas.
  - Medição em obra encerrada retorna 409.
- **Critério de conclusão:** as telas de obras dos dois apps funcionam no modo `api` com os mesmos resultados da demo.

### Módulo 5 — Funcionários · P

- **Já existe:**
  - CRUD.
  - `/me`.
  - Produção, medições e pagamentos por funcionário (com a correção do DT-001).
- **Falta:**
  1. Regenerar código.
  2. Ativar/desativar.
  3. Ligar web e mobile.
- **Endpoints:**
  - `POST /funcionarios/:id/regenerar-codigo`.
  - `PATCH /funcionarios/:id/status`.
- **Tabelas:** `funcionario`.
- **Regras:**
  - RN-032.
  - Funcionário inativo não recebe medição nova.
- **Testes:**
  - Funcionário A não lê dados de B.
  - ENGENHEIRO só vê os funcionários das próprias obras (decidir a regra; hoje vê todos da empresa).
- **Critério de conclusão:** as telas de funcionário e o perfil do funcionário funcionam no modo `api`.

### Módulo 6 — Serviços · M

- **Já existe:** listagem, criação, edição e desativação por obra.
- **Falta:**
  1. **Histórico de preço com vigência** (o reajuste não é retroativo; hoje o PATCH sobrescreve).
  2. `GET` por id.
  3. Lista global.
  4. Reativar.
- **Endpoints:**
  - `GET /servicos?obra_id=`, `GET /obras/:obraId/servicos/:id`.
  - `POST /obras/:obraId/servicos/:id/reajustes`.
  - `PATCH .../ativo`.
- **Tabelas:** **nova** `servico_preco` (servico_id, valor_pagamento, valor_cobranca, `vigente_desde`, `criado_por`).
- **Regras:**
  - RN-001: valor = quantidade × preço **vigente na data da medição**.
  - O reajuste vale só para medições com data igual ou posterior.
- **Testes:**
  - Medição antes e depois do reajuste.
  - Correção usa o preço da data original.
- **Critério de conclusão:** o histórico de preços das telas vem do banco.

### Módulo 7 — Medições e histórico · G

- **Já existe:**
  - Registrar, cancelar, aprovar, rejeitar e histórico.
  - 16 testes unitários.
- **Falta:**
  1. **Correção conforme RN-003:** a original fica `corrigida` e é criada uma nova medição com `substitui_id`, sem sobrescrever.
  2. Triggers de imutabilidade (S7).
  3. Bloquear correção e cancelamento de medição já fechada.
  4. Lista global com filtros (obra, funcionário, status, período).
  5. Corrigir o vazamento de pendentes (S1, se ainda não feito no Módulo 1).
- **Endpoints:**
  - `GET /medicoes?obra_id&funcionario_id&status&inicio&fim`.
  - `POST /obras/:obraId/medicoes/:id/correcoes`, que substitui o `PATCH .../corrigir`.
- **Tabelas:**
  - `medicao`: +`substitui_id`, +`substituida_por_id`, +`fechamento_id`.
  - Triggers: medição sem DELETE; `medicao_historico` sem UPDATE/DELETE.
- **Regras:**
  - RN-001 a RN-005 e RN-040.
  - Motivo de 10 caracteres ou mais.
  - O engenheiro cria `pendente_aprovacao`; o gestor cria `ativa`.
- **Testes:**
  - Cadeia de correções preservada.
  - Correção de medição fechada retorna 409.
  - DELETE bloqueado pelo banco **mesmo com a service key**.
  - Funcionário só vê as próprias medições.
- **Critério de conclusão:** os fluxos de medição da demo (criar, corrigir, cancelar, histórico) dão o mesmo resultado no modo `api`.

### Módulo 8 — Aprovações · P

- **Já existe:** aprovar e rejeitar individualmente; lista de pendentes (com S1).
- **Falta:**
  1. Lista isolada por empresa e por obra vinculada.
  2. Aprovação em lote, atômica.
  3. Contador de pendências.
- **Endpoints:**
  - `GET /aprovacoes`.
  - `POST /aprovacoes/lote` (ids + observação).
  - `GET /pendencias`.
- **Tabelas:** `medicao` e `medicao_historico`.
- **Regras:**
  - RN-004 e RN-005.
  - A rejeição exige motivo.
- **Testes:**
  - Lote com um id de outra empresa falha por inteiro.
  - A contagem bate com a lista.
- **Critério de conclusão:** a fila e o lote funcionam nos dois apps.

### Módulo 9 — Financeiro · M

- **Já existe:** `GET /relatorios/fechamento` e cálculo por obra.
- **Falta:**
  1. Painel financeiro e folha por período, com várias obras.
  2. Visão do perfil FINANCEIRO.
- **Endpoints:**
  - `GET /financeiro?periodicidade=`.
  - `GET /financeiro/folha?inicio&fim`.
- **Tabelas:** leitura de `medicao`, `pagamento` e `fechamento`.
- **Regras:**
  - RN-010.
  - FUNCIONARIO e COMPRAS sem acesso (RN-032, RN-033).
- **Testes:**
  - Totais iguais aos da demo sobre a mesma base de teste.
  - Perfis bloqueados recebem 403.
- **Critério de conclusão:** os números do painel conferem com uma planilha de referência montada a partir do seed.

### Módulo 10 — Pagamentos e fechamentos · G

- **Já existe:** cálculo, criação, realização e cancelamento de pagamento **por obra**.
- **Falta:**
  1. **Entidade `fechamento`:** fechar um período para várias obras, gerar os pagamentos e marcar as medições com `fechamento_id`, tudo atômico (transação/RPC).
  2. Imutabilidade do pagamento realizado no banco (S7).
- **Endpoints:**
  - `POST /fechamentos/preview`.
  - `POST /fechamentos` (confirmar).
  - `GET /fechamentos`, `GET /fechamentos/:id`.
  - Os de pagamento continuam.
- **Tabelas:**
  - **nova** `fechamento` (empresa, período, obras, totais, `criado_por`).
  - `pagamento`: +`fechamento_id`.
  - Trigger de imutabilidade de `realizado`.
- **Regras:**
  - RN-010, RN-011, RN-012 e RN-041.
  - Uma medição não entra em dois fechamentos.
  - Cancelar um pagamento pendente devolve as medições ao próximo fechamento.
- **Testes:**
  - Fechamentos concorrentes do mesmo período: só um vence.
  - Pagamento realizado não volta atrás.
  - Medições fechadas ficam bloqueadas para correção.
- **Critério de conclusão:** o assistente de fechamento em 3 etapas funciona no modo `api` e é idempotente.

### Módulo 11 — Relatórios · P

- **Já existe:** fechamento por período.
- **Falta:**
  1. Relatório com filtros (obra, funcionário, período) igual ao da interface.
  2. Notificações dentro do app.
- **Endpoints:**
  - `GET /relatorios?inicio&fim&obra_id&funcionario_id`.
  - `GET /notificacoes`, `POST /notificacoes/lidas`.
- **Tabelas:** **nova** `notificacao` (gerada nos mesmos pontos que hoje mandam e-mail).
- **Regras:** só medições `ativa`; o relatório respeita o perfil.
- **Testes:** os totais batem com o Financeiro; isolamento por perfil.
- **Critério de conclusão:** o compartilhamento de relatório no mobile e o relatório do web funcionam com dados reais.

### Módulo 12 — Stripe · M

- **Já existe:**
  - Checkout com trial, portal, status e webhook (com o *lazy init* e a correção de autenticação).
  - Migration de billing.
- **Falta:**
  1. Configurar as variáveis de ambiente e o webhook em *staging*, e testar com o cartão `4242`.
  2. **Bloqueio por inadimplência** (`past_due`/`canceled`: só leitura e aviso).
  3. Unificar o trial (API: 7 dias; interface: 14 dias; decisão da usuária).
  4. Lista de faturas.
  5. Tela de assinatura real nos dois apps (no mobile, o checkout abre no navegador; o app nunca coleta cartão).
- **Endpoints:**
  - `GET /billing/faturas`.
  - Um *preHandler* global de assinatura.
- **Tabelas:** colunas `stripe_*` de `empresa`.
- **Regras:**
  - O trial começa no cadastro.
  - Sem assinatura ativa, a empresa só lê.
  - O webhook é a fonte de verdade.
- **Testes:**
  - Webhook com assinatura inválida retorna 400.
  - Cada mudança de estado.
  - Rota de escrita com `past_due` retorna 402.
- **Critério de conclusão:** o ciclo trial → pagamento → atraso → cancelamento funciona em *staging*.

### Dependências entre módulos

```
1 Infra ─► 2 Auth ─► 3 Empresa/Permissões ─► 4 Obras ─► 5 Funcionários ─► 6 Serviços ─► 7 Medições
                                                                                       │
                                            8 Aprovações ◄────────────────────────────┤
                                            9 Financeiro ◄── 10 Pagamentos/Fechamentos ◄┘
                                           11 Relatórios ◄── 9, 10
                                           12 Stripe (pode correr em paralelo depois do 3)
```

A subida do web para Next 15/16 + React 19 (3.3) entra como trilha própria, depois do Módulo 3.

---

## 6. Decisões pendentes da usuária

1. **Trial:** 7 dias (como está na API) ou 14 dias (como está na interface)?
2. **ENGENHEIRO** vê todos os funcionários da empresa ou só os das obras vinculadas?
3. **Ambiente:** criar um projeto Supabase de *staging* separado do atual (recomendado)? E manter o Railway ou trocar de provedor para a API?
4. **Commits:** histórico com a migração SDK 58 separada (4 commits) ou os commits 2 e 3 juntos?
5. **Branches antigas:** apagar as 5 remotas e a local já mescladas?

---

## 7. Recomendação: primeira implementação

**Módulo 1, Infraestrutura, começando pelo núcleo de segurança da API:**

1. Organizar e commitar o trabalho atual (1.3), depois da sua aprovação do diff. Hoje é o maior risco
   de perda: são 77 alterações sem histórico.
2. Subir um Supabase **local** com as 11 migrations e o seed, e rodar a API contra ele (sem dados reais).
3. Migrar **Fastify 4 → 5** e `@fastify/jwt` 8 → 10 (corrige o crítico do `fast-jwt`), tornar o
   `JWT_SECRET` obrigatório e corrigir o vazamento S1, cada um com teste de integração que falha antes
   e passa depois.

Motivos:
- todo módulo seguinte depende de uma API segura e testável;
- os itens S1–S3 são baratos e de alto impacto;
- nada disso exige tocar nas telas, que continuam no modo demo enquanto o backend é corrigido.
