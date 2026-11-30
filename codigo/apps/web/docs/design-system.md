# Design system do Brain Master (web)

Entrega 1, interface demonstrativa (2026-11-28). A marca é a mesma da landing comercial (Sprint 27).

## Leitura de design
Produto de gestão B2B para construtoras: precisa transmitir controle financeiro e confiança, funcionar no
escritório (desktop) e no canteiro (celular). Densidade média, movimento discreto, um único acento.

## Tokens

| Token | Valor | Uso |
|---|---|---|
| `--background` | `#fafafa` | fundo das páginas |
| `--surface` | `#ffffff` | cartões, tabelas, modais |
| `--border` | `#e4e4e7` | divisórias e bordas |
| Texto principal | `zinc-900` `#18181b` | títulos e valores |
| Texto secundário | `zinc-500` `#71717a` | só sobre branco/#fafafa (≥ 4,6:1) |
| Acento (`brand`) | laranja `#f97316` (500) / `#c2410c` (700) | ação principal, item ativo, foco |
| Campo escuro | `zinc-950`/`zinc-900` | sidebar, KPI de destaque, valores calculados |
| Raio | `--radius` 10px; cartões 12px (`rounded-xl`) | sistema único |

**Contrastes medidos (WCAG) antes de aplicar:** botão principal laranja-500 com texto zinc-950 = 6,3:1
(branco sobre laranja-500 dá 2,8:1 e reprova). Laranja-700 sobre branco 5,2:1. Badges: verde-800/amber-800/
red-700/sky-800/violet-700 sobre o próprio tint ≥ 4,8:1. Placeholder em zinc-500 (zinc-400 reprova).

**Gráficos** (paleta validada com o script do skill de dataviz, todos ≥ 3:1 contra branco, CVD ok):
`#ea580c`, `#2563eb`, `#0d9488`, `#c026d3`, `#65a30d`. Ordem fixa, nunca cíclica (mais de 5 categorias viram
"Outros"). Uma série usa só a primeira cor.

**Status são sempre ícone + rótulo**, nunca só cor:
- Medição: Aprovada (verde), Pendente (âmbar), Corrigida (violeta, valor riscado), Cancelada (vermelho)
- Pagamento: Pago, Pendente, Cancelado
- Obra: Em andamento, Pausada, Encerrada

## Tipografia
- DM Sans (corpo, tabelas, formulários), números com `tabular-nums` (classe `.num`)
- Syne 600/700 apenas em títulos de página (`font-display`) e na marca

## Movimento
- Botões: `scale(0.97)` no `:active`, 150ms
- Modais/menus: `pop-in` 180ms a partir de `scale(0.97)` (nunca de 0); menus com origem no gatilho
- Drawer lateral: 320ms com curva `cubic-bezier(0.32, 0.72, 0, 1)`
- Busca global (Ctrl/⌘ K) **sem** animação: é atalho de uso frequente
- `prefers-reduced-motion` desliga animações

## Componentes (`src/components/ui`)
`Button` (primary, dark, secondary, ghost, danger, success, link), `Badge`, `Card`/`CardHeader`,
`Input`/`Select`/`Textarea`/`Field`/`InputAddon` (rótulo acima, erro abaixo), `Dialog`/`SheetContent`,
`Menu` (dropdown), `Tabs`/`NavTabs`, `DataTable` (tabela no desktop, cartões no celular, paginação),
`Stat` (KPI), `Skeleton`, `EmptyState`, `Avatar`, `Progress`, `Segmented`, `SearchInput`, `Pagination`,
`Tooltip`, `DescList`.

Domínio (`src/components/domain`): status, formulário e correção de medição, lista de medições com filtros,
pagamentos com diálogo de realização, formulários de obra/funcionário/serviço, relatórios.

## Layout
- Desktop (≥ 1024px): sidebar escura fixa (256px) + topbar com busca, perfil demo, notificações e usuário
- Tablet: sidebar vira drawer; seletor de perfil sobe para a topbar
- Celular (< 768px): navegação inferior com os 4 destinos do perfil + "Mais"; tabelas viram cartões
