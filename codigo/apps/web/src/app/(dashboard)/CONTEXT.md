# CONTEXT — Área autenticada (app/(dashboard))

`layout.tsx` usa `components/layout/AppShell` (sidebar, topbar, navegação mobile, guarda de perfil).
Todas as páginas são client components que leem dados via `@/data/hooks`.

## Perfis → início
GESTOR `/dashboard` · ENGENHEIRO `/engenheiro` · FUNCIONARIO `/minha-producao` · FINANCEIRO `/financeiro` · COMPRAS `/materiais`

## Antes de alterar
- [ ] Nova rota: liberar o prefixo em `lib/perfis.ts` (`ACESSO`/`SO_LEITURA`) e no `NAV` se for de menu
- [ ] Novo dado: método no `demoRepository` (com checagem de perfil) + hook em `data/hooks.ts`
- [ ] `params` síncrono `{ params: { id: string } }` (Next 14); `useSearchParams` dentro de `<Suspense>`
- [ ] Textos sem travessão (—); status sempre ícone + rótulo
