'use client'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { ObraStatus } from '@/components/domain/status'
import { GroupedColumns } from '@/components/charts/Charts'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoRateio, FiltrosAnalise, Nota, pctOuTraco, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, brlCompact } from '@/lib/format'
import { cn } from '@/lib/utils'

export default function RentabilidadeObrasPage() {
  const { filtro } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (error) return <ErroCarregar erro={error} />
  const total = d?.obras.reduce(
    (s, o) => ({ medido: s.medido + o.valor_medido, recebido: s.recebido + o.valor_recebido, custos: s.custos + o.custo_mao_obra + o.custo_materiais + o.custo_outros, lucro: s.lucro + o.lucro_bruto }),
    { medido: 0, recebido: 0, custos: 0, lucro: 0 },
  )

  return (
    <>
      <FiltrosAnalise dados={d} />
      <AvisoRateio dados={d} />

      {isLoading || !d ? (
        <CardLoading />
      ) : (
        <Card>
          <CardHeader title="Receita, custos e lucro bruto por obra" description={`Período ${d.periodo_rotulo}. Clique numa obra da tabela para ver a composição.`} />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            <GroupedColumns
              altura={280}
              data={d.obras.map((o) => ({ obra: o.codigo, medido: o.valor_medido, custos: o.custo_mao_obra + o.custo_materiais + o.custo_outros, lucro: o.lucro_bruto }))}
              x="obra"
              series={[
                { key: 'medido', nome: 'Receita medida' },
                { key: 'custos', nome: 'Custos diretos' },
                { key: 'lucro', nome: 'Lucro bruto', cor: '#0d9488' },
              ]}
            />
          </div>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title="Rentabilidade por obra" description="Ordenada pelo lucro bruto do período." />
        <div className="mt-3">
          <DataTable
            rows={d?.obras}
            loading={isLoading}
            rowKey={(o) => o.obra_id}
            href={(o) => `/financeiro/analise/obras/${o.obra_id}`}
            rotulo="obras"
            dense
            columns={[
              { key: 'obra', header: 'Obra', cell: (o) => <div className="min-w-[180px]"><p className="font-medium text-zinc-900">{o.obra}</p><p className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">{o.codigo} <ObraStatus status={o.status} /></p></div> },
              { key: 'contr', header: 'Contratado', align: 'right', cell: (o) => <span className="num">{brlCompact(o.valor_contratado)}</span> },
              { key: 'med', header: 'Medido', align: 'right', cell: (o) => <span className="num">{brl(o.valor_medido)}</span> },
              { key: 'rec', header: 'Recebido', align: 'right', cell: (o) => <span className="num">{brl(o.valor_recebido)}</span> },
              { key: 'mo', header: 'Mão de obra', align: 'right', hideOnMobile: true, cell: (o) => <span className="num">{brl(o.custo_mao_obra)}</span> },
              { key: 'mat', header: 'Materiais', align: 'right', hideOnMobile: true, cell: (o) => <span className="num">{brl(o.custo_materiais)}</span> },
              { key: 'out', header: 'Outros diretos', align: 'right', hideOnMobile: true, cell: (o) => <span className="num">{brl(o.custo_outros)}</span> },
              { key: 'lb', header: 'Lucro bruto', align: 'right', cell: (o) => <span className={cn('num font-semibold', o.lucro_bruto < 0 ? 'text-red-700' : 'text-zinc-900')}>{brl(o.lucro_bruto)}</span> },
              { key: 'mg', header: 'Margem', align: 'right', cell: (o) => <span className="num">{pctOuTraco(o.margem)}</span> },
            ]}
          />
        </div>
        {total && (
          <dl className="grid grid-cols-2 gap-px border-t border-zinc-100 bg-zinc-100 sm:grid-cols-4">
            {[
              ['Medido no período', total.medido],
              ['Recebido no período', total.recebido],
              ['Custos diretos', total.custos],
              ['Lucro bruto', total.lucro],
            ].map(([k, v]) => (
              <div key={k as string} className="bg-white px-5 py-3">
                <dt className="text-xs text-zinc-500">{k}</dt>
                <dd className="num mt-0.5 text-sm font-semibold text-zinc-900">{brl(v as number)}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>
      <Nota className="mt-4">Contratado é o valor total do contrato de cada obra. As demais colunas são do período filtrado. Despesas operacionais da empresa não entram no lucro bruto por obra.</Nota>
    </>
  )
}
