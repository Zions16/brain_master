'use client'
import { BarChart3 } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/misc'
import { ColumnChart, GroupedColumns, RankingBars, StackedShare } from '@/components/charts/Charts'
import { PagamentoStatus } from './status'
import type { TipoRelatorio } from './relatorios'
import type { useRelatorio } from '@/data/hooks'
import { brl, num, pct, rotuloCurtoPeriodo, UNIDADE_LABEL } from '@/lib/format'

type Dados = NonNullable<ReturnType<typeof useRelatorio>['data']>

/** Corpo de cada relatório. Usado na tela e na visualização de impressão. */
export function RelatorioConteudo({ tipo, d, impressao }: { tipo: TipoRelatorio; d: Dados; impressao?: boolean }) {
  const cartao = impressao ? 'border-0 shadow-none' : ''
  if (d.totais.medicoes === 0 && tipo !== 'pagamentos') {
    return <Card><EmptyState icon={BarChart3} title="Sem medições aprovadas no período" description="Ajuste o período ou os filtros." /></Card>
  }

  if (tipo === 'producao') {
    return (
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className={`xl:col-span-2 ${cartao}`}>
          <CardHeader title={`Produção por ${d.serie_passo}`} description="Valor das medições aprovadas." />
          <div className="px-3 pb-4 pt-2 sm:px-5"><ColumnChart data={d.serie} x="rotulo" y="valor" nome="Produção" altura={240} /></div>
        </Card>
        <Card className={cartao}>
          <CardHeader title="Por categoria de serviço" />
          <div className="p-5"><StackedShare data={d.por_categoria.map((c) => ({ label: c.categoria, valor: c.valor }))} /></div>
        </Card>
        <Card className={`xl:col-span-3 ${cartao}`}>
          <CardHeader title="Por serviço" />
          <div className="mt-3">
            <DataTable rows={d.por_servico} rowKey={(s) => s.id} porPagina={impressao ? 500 : 12} columns={[
              { key: 'n', header: 'Serviço', cell: (s) => <div><p className="font-medium text-zinc-900">{s.nome}</p><p className="text-xs text-zinc-500">{s.obra}</p></div> },
              { key: 'c', header: 'Categoria', cell: (s) => s.categoria },
              { key: 'q', header: 'Quantidade', align: 'right', cell: (s) => <span className="num">{num(Math.round(s.quantidade * 10) / 10)} {UNIDADE_LABEL[s.unidade]}</span> },
              { key: 'm', header: 'Medições', align: 'right', cell: (s) => <span className="num">{s.medicoes}</span> },
              { key: 'v', header: 'Valor', align: 'right', cell: (s) => <span className="num font-semibold text-zinc-900">{brl(s.valor)}</span> },
            ]} />
          </div>
        </Card>
      </div>
    )
  }

  if (tipo === 'obras' || tipo === 'financeiro') {
    const margem = d.totais.receita - d.totais.custo
    return (
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {tipo === 'financeiro' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 xl:col-span-3">
            {[
              ['Receita medida', brl(d.totais.receita)],
              ['Custo de mão de obra', brl(d.totais.custo)],
              ['Margem sobre mão de obra', `${brl(margem)} (${pct(d.totais.receita ? (margem / d.totais.receita) * 100 : 0, 1)})`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-card"><p className="text-xs text-zinc-500">{k}</p><p className="num mt-1 text-lg font-semibold text-zinc-900">{v}</p></div>
            ))}
          </div>
        )}
        <Card className={`xl:col-span-2 ${cartao}`}>
          <CardHeader title="Receita × custo por obra" />
          <div className="px-3 pb-4 pt-2 sm:px-5"><GroupedColumns data={d.por_obra.map((o) => ({ obra: o.nome.split(' ').slice(0, 2).join(' '), receita: o.receita, custo: o.custo }))} x="obra" series={[{ key: 'receita', nome: 'Receita medida' }, { key: 'custo', nome: 'Custo de mão de obra' }]} altura={260} /></div>
        </Card>
        <Card className={cartao}>
          <CardHeader title="Participação no custo" />
          <div className="p-5"><StackedShare data={d.por_obra.map((o) => ({ label: o.nome, valor: o.custo }))} /></div>
        </Card>
        <Card className={`xl:col-span-3 ${cartao}`}>
          <DataTable rows={d.por_obra} rowKey={(o) => o.id} porPagina={50} columns={[
            { key: 'n', header: 'Obra', cell: (o) => <span className="font-medium text-zinc-900">{o.nome}</span> },
            { key: 'm', header: 'Medições', align: 'right', cell: (o) => <span className="num">{o.medicoes}</span> },
            { key: 'r', header: 'Receita', align: 'right', cell: (o) => <span className="num">{brl(o.receita)}</span> },
            { key: 'c', header: 'Custo', align: 'right', cell: (o) => <span className="num">{brl(o.custo)}</span> },
            { key: 'mg', header: 'Margem', align: 'right', cell: (o) => <span className="num font-semibold text-emerald-800">{brl(o.margem)} · {pct(o.margem_pct, 1)}</span> },
          ]} />
        </Card>
      </div>
    )
  }

  if (tipo === 'funcionarios') {
    return (
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className={cartao}>
          <CardHeader title="Maiores produções" />
          <div className="p-5"><RankingBars data={d.por_funcionario.slice(0, 8).map((f) => ({ label: f.nome, valor: f.valor }))} /></div>
        </Card>
        <Card className={`xl:col-span-2 ${cartao}`}>
          <DataTable rows={d.por_funcionario} rowKey={(f) => f.id} href={impressao ? undefined : (f) => `/funcionarios/${f.id}`} porPagina={impressao ? 500 : 12} columns={[
            { key: 'n', header: 'Funcionário', cell: (f) => <div><p className="font-medium text-zinc-900">{f.nome}</p><p className="text-xs text-zinc-500">{f.funcao}</p></div> },
            { key: 'm', header: 'Medições', align: 'right', cell: (f) => <span className="num">{f.medicoes}</span> },
            { key: 'v', header: 'Produção', align: 'right', cell: (f) => <span className="num font-semibold text-zinc-900">{brl(f.valor)}</span> },
            { key: 'p', header: '% do total', align: 'right', cell: (f) => <span className="num">{pct((f.valor / (d.totais.custo || 1)) * 100, 1)}</span> },
          ]} />
        </Card>
      </div>
    )
  }

  const somar = (s: string) => d.pagamentos.filter((p) => p.status === s).reduce((a, p) => a + p.valor_total, 0)
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[['Pagos', brl(somar('realizado'))], ['Pendentes', brl(somar('pendente'))], ['Cancelados', brl(somar('cancelado'))]].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-zinc-200 bg-white p-4 shadow-card"><p className="text-xs text-zinc-500">{k}</p><p className="num mt-1 text-lg font-semibold text-zinc-900">{v}</p></div>
        ))}
      </div>
      <Card className={cartao}>
        <DataTable rows={d.pagamentos} rowKey={(p) => p.id} porPagina={impressao ? 1000 : 15} rotulo="pagamentos" empty={{ title: 'Nenhum pagamento no período' }} columns={[
          { key: 'f', header: 'Funcionário', cell: (p) => <div><p className="font-medium text-zinc-900">{p.funcionario_nome}</p><p className="text-xs text-zinc-500">{p.obra_nome}</p></div> },
          { key: 'per', header: 'Período', cell: (p) => <span className="num whitespace-nowrap">{rotuloCurtoPeriodo(p.periodo_inicio, p.periodo_fim)}</span> },
          { key: 'v', header: 'Valor', align: 'right', cell: (p) => <span className="num font-semibold text-zinc-900">{brl(p.valor_total)}</span> },
          { key: 's', header: 'Situação', cell: (p) => <PagamentoStatus status={p.status} /> },
        ]} />
      </Card>
    </div>
  )
}
