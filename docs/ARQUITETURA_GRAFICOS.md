# Arquitetura dos gráficos — análise financeira e produção

**Atualizado em:** 2026-12-14 (Entregas B e C) · **Decisão:** ADR-014

## 1. Camadas

```
contrato (packages/contracts)        AnaliseFinanceira · RentabilidadeProducao
   │
cálculo (packages/demo)              calcularAnaliseFinanceira · calcularRentabilidadeProducao
   │                                 funções puras, dinheiro em centavos, filtro por empresa
visões (packages/demo)               visao-financeira.ts · visao-producao.ts
   │                                 reorganizam a resposta para cada gráfico; devolvem `confere`
componentes (apps/web)               components/charts/financeiro.tsx · producao.tsx · Charts.tsx
   │                                 só desenham; não somam dinheiro
páginas (apps/web)                   /financeiro/analise/* — escolhem visão, filtro e destino do clique
```

Regra: **um gráfico nunca calcula um valor que não esteja na resposta do cálculo.** As visões só
agrupam, ordenam ou somam partes que já existem, e conferem em centavos que a soma bate com o total
da resposta (`confere`). Quando não bate, a tela mostra um aviso em vez de esconder a diferença.

## 2. Visões (funções puras, testadas)

| Função | Entrega | Para quê | Confere com |
|---|---|---|---|
| `degrausCascata(resumo)` | C | 8 degraus da receita ao resultado (`total` ou `deducao`, faixa `de`→`ate`) | lucro bruto, custos diretos, resultado |
| `blocosDespesas(painel)` | C | Mapa categoria → subcategoria | total das despesas |
| `composicaoCustos(resumo)` | C | Rosca mão de obra / materiais / outros | custos diretos |
| `pagamentosPorStatus(pagamentos)` | C | Pago × pendente; atrasado = `null` (sem vencimento) | total pago e pendente |
| `evolucaoPorObra(analise, campo)` | C | Linhas por obra, mês a mês (`*` = mês parcial) | total mensal, nos dois sentidos |
| `ordenarRanking`, `linhasVisao`, `totaisVisao` | B | Ranking e as 4 visualizações da produção | totais do resumo |
| `fatiasParticipacao`, `empilhadoPorCategoria`, `matrizCalor`, `resumoCaixa`, `pontosProdutividade` | B | Rosca, empilhado, mapa de calor, box plot, dispersão | soma das partes |

Testes: `packages/demo/test/visao-financeira.test.ts`, `visao-producao.test.ts` e
`reconciliacao.test.ts` (telas diferentes, mesmo período, mesmos números).

## 3. Componentes (Recharts 3)

| Componente | Arquivo | Uso |
|---|---|---|
| `Cascata` | `charts/financeiro.tsx` | Barras horizontais com faixa real `[início, fim]`; total em cinza-escuro, dedução em laranja, total negativo em vermelho |
| `MapaBlocos` | `charts/financeiro.tsx` | Treemap aninhado; rótulo só quando cabe; legenda com o total de cada categoria |
| `ColunasEmpilhadasMes` | `charts/financeiro.tsx` | Colunas empilhadas por mês com total na dica |
| `ColunasComparadas` | `charts/financeiro.tsx` | Colunas ou barras lado a lado (período × comparação, receita × custo) |
| `LinhasPorObra` | `charts/financeiro.tsx` | Uma linha por obra; legenda destaca ao passar o mouse e abre a obra |
| `Rosca`, `BarrasRanking`, `BarrasEmpilhadas`, `Dispersao*`, `MapaCalor`, `BoxPlot`, `LinhaMargem`, `AreaAcumulada`, `ColunasPeriodo` | `charts/producao.tsx` | Produção por funcionário; `Rosca` e `BarrasEmpilhadas` reaproveitadas na Entrega C |
| `SeletorVisao` | `charts/producao.tsx` | Alternância gráfico/tabela guardada na URL |

Padrões comuns: uma escala por gráfico (nunca dois eixos); dica em todo gráfico; legenda com 2+
séries; tabela equivalente quando a leitura exata importa; estado vazio explícito; valores em R$
pelo `brl`; textos sempre em cor de texto, nunca na cor da série.

## 4. Cores

- Séries: `SERIES = ['#ea580c','#2563eb','#0d9488','#c026d3','#65a30d']` + `#7c3aed` para a 6ª obra
  (`SERIES_OBRAS`), validadas para daltonismo (`validate_palette.js`: todas as checagens passam).
- A cor segue a **entidade**, não a posição: `corDaObra(obra_id, todas)` usa a ordem fixa das obras
  da empresa, então filtrar não repinta as obras restantes.
- Custos: mão de obra laranja, materiais azul, outros verde-azulado (iguais na rosca, nas colunas e
  nas barras). Pagamentos: pago verde-azulado, pendente laranja. Despesas: administrativas azul,
  operacionais verde-azulado.
- Sequencial (mapa de calor): um só tom de azul, claro → escuro.

## 5. Navegação (drill-down)

- Todo clique leva a uma tela que explica o número, **mantendo o filtro** (período, comparação,
  obra, funcionário) pela função `link()` de `useFiltroAnalise`.
- Cascata: cada degrau → receita, mão de obra, materiais, outros, lucro bruto, despesas
  administrativas/operacionais; o resultado → rentabilidade por obra.
- Mapa de despesas → lançamentos da subcategoria → lançamento individual.
- Rosca de custos → página da categoria; na obra, já filtrada pela obra.
- Gráficos de obras → relatório da obra. Pagamentos → histórico filtrado, funcionário ou obra.
- Mês clicado → filtro mensal daquele mês.

## 6. Limites conhecidos

- Orçado × realizado mostra estado vazio: não há orçamento cadastrado.
- "Atrasado" para pagamentos de produção é "Não informado": não há vencimento.
- Impostos não aparecem na cascata (RN-066).
- No acumulado desde o início não há período de comparação: as variações ficam ocultas.
- Hoje todos os números vêm da demonstração; a API ainda não tem a rota (ver `docs/api-rotas.md`).
