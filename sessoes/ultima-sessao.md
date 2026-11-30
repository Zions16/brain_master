# Última Sessão

## Data
2026-11-28

## Fase / Entrega atual
**Entrega 1 — Interface (100% visual): CONCLUÍDA** na branch `feat/interface-demo`, **sem commit**
(aguardando revisão da usuária e rodada de refinamento visual tela por tela).

> ⚠️ **Esta versão é demonstrativa.** Interface e interações completas, mas **sem integração real com
> backend, autenticação e segurança**. Todos os dados vêm de um repositório de demonstração no navegador
> (sessionStorage). Login, seletor de perfil, pagamentos e assinatura são simulados. Ver ADR-005.

Sessão anterior (2026-08-04, infra/Railway fora do ar) resumida em `sessoes/historico.md`.
O bloqueio de infra continua valendo para a Entrega 2 (ver "Próxima ação").

---

## O que foi feito

### Arquitetura do frontend (ADR-005 em `decisoes/arquitetura.md`)
- `codigo/apps/web/src/data/`: `types.ts` (campos **propostos** marcados), `rules.ts` (regras puras
  RN-001..RN-041), `seed.ts` (base fictícia determinística e coerente: totais derivados das medições),
  `demo-db.ts` (sessionStorage), `demo-repository.ts` (operações + checagem de perfil espelhando a API),
  `hooks.ts` (React Query), `index.ts` (**ponto único de troca**: `repo = demoRepository`)
- `src/lib/api.ts` e `src/types/*` **mantidos** para a Entrega 2; middleware `bm_token` **inalterado**

### Design system (`codigo/apps/web/docs/design-system.md`)
- Marca unificada com a landing (Sprint 27): zinc + laranja `#f97316`, DM Sans + Syne nos títulos
- Contraste calculado antes do CSS; paleta de gráficos validada (CVD) pelo script do skill de dataviz
- Componentes: Button, Badge, Card, Field/Input/Select/Textarea, Dialog/Sheet, Menu, Tabs/NavTabs,
  DataTable (tabela no desktop, cartões no celular), Stat, Skeleton, EmptyState, Progress, Segmented,
  SearchInput, Pagination, Tooltip, Avatar, gráficos (Recharts)
- Shell: sidebar escura por perfil, topbar com busca global (Ctrl/⌘ K), notificações, menu do usuário,
  seletor de perfil demo; celular com navegação inferior

### Telas (46 rotas no build)
Login, cadastro, onboarding (6 passos) · Painel do gestor · Obras (lista cartões/tabela, nova, editar,
visão geral, equipe, serviços, medições, pagamentos) · Funcionários (lista, novo, perfil com abas) ·
Serviços (catálogo, detalhe com histórico de preços) · Medições (lista com filtros, nova, detalhe com
cadeia de correções e histórico) · Aprovações (fila + revisão + lote + histórico) · Financeiro (painel,
folha, pagamentos) · Fechamento (assistente 3 etapas, histórico, relatório imprimível) · Relatórios
(5 tipos + impressão) · Assinatura (estados, planos, faturas) · Materiais (prévia Fase 2, só leitura) ·
Usuários e acessos · Início do engenheiro · Minha produção (+ medições, pagamentos) · Perfil · Configurações

### Removido (código morto, substituído)
`components/Sidebar.tsx`, `LoadingSpinner.tsx`, `ui/input.tsx`, `ui/label.tsx`, `ui/spinner.tsx`.
Rotas antigas `obras/[id]/dashboard` e `obras/[id]/pagamentos/calcular` viraram redirecionamentos.

### Dependências adicionadas (web)
`@radix-ui/react-dialog`, `react-dropdown-menu`, `react-tabs`, `react-tooltip`, `sonner`.

## Evidência de verificação
- `tsc --noEmit` web ✅ · `turbo type-check` 5/5 ✅ · `next lint` ✅ 0 warnings · `next build` ✅ 46 rotas
- Varredura no navegador: **63 rotas × 5 perfis, 0 erros de console**; bloqueios por perfil corretos
- Fluxos testados no navegador: correção (motivo obrigatório, original preservada como corrigida, nova
  substituta com preço antigo, histórico), aprovação/rejeição, nova medição do engenheiro (pendente),
  fechamento completo, pagamento com confirmação obrigatória, medição fechada sem "Corrigir",
  cadastro de obra e funcionário, redirecionamento legado
- Prints: `docs/prints-entrega-1/` (37 imagens: desktop, tablet 820px, celular 390px, 5 perfis)
- Bugs achados e corrigidos pelos testes: modal fora da tela (animação × translate) e `id: undefined`
  sobrescrevendo o id gerado no cadastro

## Achados para a Entrega 2 (não corrigidos — fora do escopo frontend)
1. 🔴 **API `corrigirMedicao` viola RN-003/RN-004/RN-001**: sobrescreve a medição original, marca como
   `corrigida` (logo sai do pagamento) e recalcula com o preço **atual**. A interface implementa a regra
   documentada (nova medição substituta). Precisa de `substitui_id`/`substituida_por_id` no banco.
2. 🟠 **Trial**: API `TRIAL_DAYS = 7`; `contexto/produto.md` e landing dizem 14 dias. Decidir.
3. Campos propostos sem tabela/coluna: histórico de preço por serviço, registro de fechamento,
   periodicidade por obra, avanço físico, ajuste de período para correções de valores já fechados.

## Próxima ação
1. Usuária revisa os prints / navega localmente → rodada de refinamento visual tela por tela
2. Com aprovação: commit na `feat/interface-demo` + PR (não fazer push/deploy sem autorização)
3. Entrega 2: restabelecer API (Sprint 29.1), criar `api-repository.ts` com as assinaturas do
   `demoRepository`, migrations dos campos propostos, corrigir o achado 1

## Como rodar
```bash
cd ~/"Brain Master"/ObrasApp/codigo/apps/web
npm run dev            # http://localhost:3000 → /login → "Explorar a demonstração"
```
