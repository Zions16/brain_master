# Decisões de Arquitetura — ObrasApp

## Como usar este arquivo
Registre aqui cada decisão técnica importante:
o quê foi decidido, por quê, quais alternativas foram consideradas.

---

## Formato de ADR (Architecture Decision Record)

### ADR-001 — [Título da decisão]
**Data:** YYYY-MM-DD
**Status:** Proposto / Aceito / Substituído

**Contexto:**
[Qual problema ou necessidade motivou esta decisão]

**Decisão:**
[O que foi decidido]

**Alternativas consideradas:**
- Opção A: [descrição] — descartada porque [motivo]
- Opção B: [descrição] — descartada porque [motivo]

**Consequências:**
- Positivas: [o que melhora]
- Negativas / Trade-offs: [o que piora ou complica]

**Revisão em:** [data ou condição para rever a decisão]

---

## Decisões registradas

---

### ADR-001 — Stack tecnológica do MVP
**Data:** 2026-04-08
**Status:** Aceito

**Contexto:**
ObrasApp é um SaaS B2B com três superfícies: app mobile para campo (engenheiro e funcionário),
dashboard web para gestor e API backend. O time é pequeno e o MVP precisa ser entregue
com agilidade sem sacrificar qualidade e segurança.

**Decisão:**
- Mobile: React Native com Expo e TypeScript
- Web: Next.js 14 com TypeScript e Tailwind
- Backend: Node.js com Fastify e TypeScript
- Banco: PostgreSQL com Prisma ORM
- Monorepo: Turborepo com workspaces (apps/mobile, apps/web, apps/api, packages/shared)

**Alternativas consideradas:**
- Flutter — descartado porque o time tem mais familiaridade com JS/TS (React Native aproveita o mesmo ecossistema do Next.js)
- Python/FastAPI — descartado para manter TypeScript em toda a stack (tipos compartilhados via packages/shared)
- Express — descartado em favor do Fastify (melhor performance, TypeScript nativo, plugins oficiais de segurança)
- Supabase — avaliado como opção gerenciada, mas Railway + Prisma dá mais controle e portabilidade

**Consequências:**
- Positivas: TypeScript end-to-end permite compartilhar tipos entre mobile, web e API; Expo acelera o desenvolvimento mobile; Prisma simplifica migrations e type-safety no banco
- Trade-offs: Monorepo exige configuração inicial do Turborepo; React Native tem limitações de performance versus Flutter em animações complexas (não crítico para este produto)

**Revisão em:** Após 3 meses de desenvolvimento ou se surgir necessidade de performance crítica no mobile

---

### ADR-002 — Estrutura de monorepo
**Data:** 2026-04-08
**Status:** Aceito

**Contexto:**
Mobile, web e API compartilham tipos (entidades, DTOs, schemas Zod). Manter em repositórios
separados criaria duplicação de tipos e dessincronização entre frontend e backend.

**Decisão:**
Monorepo com Turborepo:
```
apps/mobile    → React Native (Expo)
apps/web       → Next.js
apps/api       → Fastify
packages/shared     → tipos TypeScript compartilhados
packages/validators → schemas Zod reutilizáveis
```

**Alternativas consideradas:**
- Repositórios separados — descartado por duplicação de tipos e complexidade de sincronização
- Nx — descartado por complexidade desnecessária no início; Turborepo é mais simples para o tamanho atual do projeto

**Consequências:**
- Positivas: tipo `Medicao` definido uma vez, usado em mobile, web e API; mudança de schema propaga automaticamente
- Trade-offs: CI/CD ligeiramente mais complexo (Turborepo resolve com pipeline de build)

---

### ADR-003 — Banco de dados: Supabase (substitui Prisma local)
**Data:** 2026-04-09
**Status:** Aceito — substitui decisão anterior de usar Prisma standalone

**Contexto:**
O schema Prisma documentado inicialmente pressupunha banco gerenciado localmente. Supabase oferece
PostgreSQL gerenciado + Auth + Storage + Realtime em um único serviço, reduzindo infraestrutura
para um MVP e acelerando o desenvolvimento.

**Decisão:**
- Banco: Supabase (PostgreSQL gerenciado)
- Auth: Supabase Auth (JWT emitido pelo Supabase, verificado via `supabase.auth.getUser()`)
- Storage: Supabase Storage (fotos de obras, comprovantes)
- Realtime: Supabase Realtime (alertas ao vivo, atualizações de medição)
- Migrations: SQL versionado em `supabase/migrations/`
- RLS: ativo em todas as tabelas (política padrão: DENY ALL)
- Backend usa `SERVICE_KEY` — cliente usa `ANON_KEY` + RLS

**Alternativas consideradas:**
- Prisma + Railway PostgreSQL — descartado por precisar gerenciar auth separado e mais infraestrutura no MVP
- PlanetScale — descartado por ser MySQL (schema diferente) e sem auth nativo
- Firebase — descartado por ser NoSQL (modelo relacional é necessário para medições e histórico auditável)

**Consequências:**
- Positivas: auth pronto, storage pronto, realtime pronto, sem servidor de banco para gerenciar
- Trade-offs: vendor lock-in no Supabase; mitigado pelo fato de ser PostgreSQL padrão — migração possível
- Atenção: RLS mal configurado é falha de segurança crítica (ver skill `supabase-rls`)

---

### ADR-004 — Web First: pausar o mobile e focar no produto web
**Data:** 2026-06-04 · **Status:** Aceito — em vigor

Altera o escopo do ADR-001 (três superfícies simultâneas): o mobile fica pausado em scaffold e o
web assume o fluxo completo, incluindo o registro de medição em campo.

→ **Documento completo:** `decisoes/estrategia-web-first.md`

---

### ADR-005 — Interface completa sobre um repositório de dados demonstrativo
**Data:** 2026-11-28 · **Status:** Aceito (vale para a Entrega 1)

**Contexto:**
A prioridade passou a ser entregar o produto visualmente completo antes de reconectar a infraestrutura
(API no Railway fora do ar desde jul/2026). A interface precisava ser navegável em todos os módulos,
com interações reais, sem criar um segundo aplicativo e sem tocar backend, banco, auth ou Stripe.

**Decisão:**
Todas as páginas do `apps/web` consomem dados por hooks React Query (`src/data/hooks.ts`) que chamam
um único objeto `repo` (`src/data/index.ts`). Na Entrega 1, `repo` é o `demoRepository`: base fictícia
gerada de forma determinística (`seed.ts`), guardada no `sessionStorage`, que aplica as regras de negócio
(RN-001 a RN-041) e as restrições de perfil. O seletor de perfil e o login são demonstrativos; o
middleware `bm_token` continua ativo e inalterado.

**Alternativas consideradas:**
- App de protótipo separado — descartada: o trabalho não seria reaproveitado.
- Adaptador axios interceptando as rotas `/api/v1/*` — descartada: metade das telas novas usa dados que a
  API ainda não expõe; o adaptador inventaria contratos de forma implícita e difícil de revisar.

**Consequências:**
- Positivas: Entrega 2 troca uma linha (`repo = apiRepository`) e implementa as mesmas assinaturas;
  as regras ficam em `rules.ts` (funções puras), reaproveitáveis em testes.
- Trade-offs: até lá, nada persiste fora do navegador e a restrição por perfil é só de interface.
- Campos marcados como **proposto** em `src/data/types.ts` (histórico de preço, `substitui_id`,
  registro de fechamento, periodicidade por obra, avanço físico) não existem no banco: precisam de
  migration na Entrega 2.

**Revisão em:** início da Entrega 2 (backend e dados).

---

### ADR-006 — Mobile retomado sobre a mesma camada de demonstração do web
**Data:** 2026-11-30 · **Status:** Aceito (Entrega 1 do mobile)

**Contexto:**
A usuária pediu para retomar o app mobile (pausado pelo ADR-004) e entregá-lo navegável para
demonstração, com os 5 perfis, sem backend. O `apps/mobile` existente era só um scaffold
(login + tela vazia) e **não abria**: o `package.json` raiz força `react@18.3.1` em todo o workspace
(exigência do Next 14), enquanto o React Native 0.81 do Expo SDK 54 exige React 19.1.

**Decisão:**
1. **Mesmo app, sem recriar:** `codigo/apps/mobile` (Expo SDK 54 + Expo Router 6) foi reescrito por dentro.
2. **Instalação própria:** `apps/mobile` saiu dos `workspaces` npm (`apps/web`, `apps/api`, `packages/*`)
   e tem `package-lock.json` próprio. Assim o mobile usa React 19 e o web continua no React 18.
3. **Regras sem duplicação:** tipos, regras (RN-001…), base fictícia, formatação e o repositório de
   demonstração saíram de `apps/web/src/data` e `src/lib` para o pacote `packages/demo`
   (`@brain-master/demo`), consumido pelo web (workspace + `transpilePackages`) e pelo mobile
   (`file:../../packages/demo` + `metro.config.js` com `watchFolders`). O web manteve os mesmos
   caminhos de import por meio de reexportações.
4. **Injeção de dependências da demo:** o pacote não conhece navegador nem React Native. Cada app
   injeta onde guardar a base (`definirArmazenamentoDemo`: web = sessionStorage, mobile = AsyncStorage
   pré-carregado em memória) e quem está na sessão (`definirSessaoDemo`).
5. **Entrega 2:** o app fala **só com a API** (`lib/api.ts`, JWT no Keychain/Keystore via
   `expo-secure-store` em `lib/token-seguro.ts`). O cliente Supabase direto foi removido do mobile:
   autorização por empresa/obra/perfil fica na API e na RLS.

**Alternativas consideradas:**
- `create-expo-app` novo — descartada: criaria um segundo app e perderia o vínculo com o monorepo.
- Subir o web para React 19 — descartada: exige Next 15 e mexe no web que está em demonstração comercial.
- Copiar `src/data` para o mobile — descartada: duplicaria as regras de negócio.

**Consequências:**
- Positivas: uma única implementação das regras demonstrativas para web e mobile; o mobile builda
  sozinho no EAS (`apps/mobile` + `packages/demo`).
- Trade-offs: `turbo` não orquestra mais o mobile (rodar `npm` dentro de `apps/mobile`);
  `packages/demo` importa só **tipos** de `@brain-master/shared` (sem dependência em tempo de execução).
- As regras em `packages/demo` são demonstrativas: na Entrega 2 a fonte da verdade é a API.

**Revisão em:** início da Entrega 2 (conexão com a API).
