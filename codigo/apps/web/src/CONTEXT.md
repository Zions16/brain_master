# CONTEXT — Web App (apps/web)

**Stack:** Next.js 14 (App Router) + TypeScript + Tailwind v3 + Radix (dialog, dropdown, tabs, tooltip) + Recharts + React Query
**Estado (2026-11-28):** Entrega 1 — interface completa **demonstrativa** (ADR-005). Sem backend conectado.

## Dados
- Páginas usam SOMENTE os hooks de `src/data/hooks.ts` → `repo` de `src/data/index.ts`
- Hoje `repo = demoRepository` (memória + sessionStorage, dados fictícios de `seed.ts`)
- Entrega 2: criar `api-repository.ts` com as mesmas assinaturas usando `src/lib/api.ts` e trocar `repo`
- Regras de negócio puras em `src/data/rules.ts` (valor, períodos, motivo, imutabilidade)
- Campos marcados "proposto" em `src/data/types.ts` ainda não existem no banco

## Sessão
- `src/lib/sessao-demo.ts` cria a sessão demo (cookie `bm_token=demo` + `useAuthStore`). **Não é autenticação**
- `middleware.ts` inalterado; visibilidade por perfil em `src/lib/perfis.ts` (`NAV`, `podeAcessar`) é só de interface
- FUNCIONARIO: `usuario.id` = `funcionario.id` (igual ao JWT real) — nunca buscar por nome

## Estrutura
- `components/ui/*` design system · `components/layout/*` shell · `components/domain/*` blocos de negócio
- Design system documentado em `docs/design-system.md`

## Regras
- Nunca SERVICE_KEY no web; sem credenciais no frontend
- Medição nunca é apagada: correção cria substituta, cancelamento mantém registro
- Pagamento realizado é definitivo (UI exige confirmação explícita)
