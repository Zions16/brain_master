'use client'
import { HardHat, Package, Ruler, Wrench } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { GroupedColumns } from '@/components/charts/Charts'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoRateio, CabecalhoDetalhe, deltaStat, FiltrosAnalise, NotaMesParcial, pctOuTraco, rotularMeses, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl } from '@/lib/format'
import { cn } from '@/lib/utils'

export default function LucroBrutoPage() {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (error) return <ErroCarregar erro={error} />
  const r = d?.resumo
  const a = d?.comparacao.resumo
  const carregando = isLoading || !d || !r || !a

  return (
    <>
      <CabecalhoDetalhe titulo="Lucro bruto" descricao="Receita medida menos os custos ligados à execução dos serviços: mão de obra, materiais e outros custos diretos." />
      <FiltrosAnalise dados={d} />
      <AvisoRateio dados={d} />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat href={link('/financeiro/analise/receita')} label="Receita medida" icon={Ruler} loading={carregando} value={r ? brl(r.receita_medida) : ''} />
        <Stat href={link('/financeiro/analise/custos/mao-de-obra')} label="Mão de obra" icon={HardHat} loading={carregando} value={r ? brl(r.custo_mao_obra) : ''} />
        <Stat href={link('/financeiro/analise/custos/materiais')} label="Materiais" icon={Package} loading={carregando} value={r ? brl(r.custo_materiais) : ''} />
        <Stat href={link('/financeiro/analise/custos/outros')} label="Outros custos diretos" icon={Wrench} loading={carregando} value={r ? brl(r.custo_outros_diretos) : ''} />
        <Stat
          emphasis
          label="Lucro bruto"
          loading={carregando}
          value={r ? brl(r.lucro_bruto) : ''}
          delta={r && a ? deltaStat(r.lucro_bruto, a.lucro_bruto, false, d?.comparacao.tipo) : undefined}
          footer={r && <p className="text-xs text-zinc-400">Margem bruta <span className="num font-semibold text-white">{pctOuTraco(r.margem_bruta)}</span></p>}
        />
      </section>

      {carregando ? (
        <div className="mt-6"><CardLoading /></div>
      ) : (
        <Card className="mt-6">
          <CardHeader title="Evolução mensal" description="Receita medida, custos diretos e lucro bruto." />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            <GroupedColumns data={rotularMeses(d.mensal)} x="rotulo" series={[{ key: 'receita_medida', nome: 'Receita medida' }, { key: 'custos_diretos', nome: 'Custos diretos' }, { key: 'lucro_bruto', nome: 'Lucro bruto', cor: '#0d9488' }]} />
            <NotaMesParcial mensal={d.mensal} />
          </div>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title="Lucro bruto por obra" description="Clique numa obra para ver a composição e os lançamentos." />
        <div className="mt-3">
          <DataTable
            rows={d?.obras}
            loading={isLoading}
            rowKey={(o) => o.obra_id}
            href={(o) => link(`/financeiro/analise/obras/${o.obra_id}`)}
            porPagina={10}
            columns={[
              { key: 'obra', header: 'Obra', cell: (o) => <span className="font-medium text-zinc-900">{o.obra}</span> },
              { key: 'med', header: 'Receita medida', align: 'right', cell: (o) => <span className="num">{brl(o.valor_medido)}</span> },
              { key: 'mo', header: 'Mão de obra', align: 'right', cell: (o) => <span className="num">{brl(o.custo_mao_obra)}</span> },
              { key: 'mat', header: 'Materiais', align: 'right', cell: (o) => <span className="num">{brl(o.custo_materiais)}</span> },
              { key: 'out', header: 'Outros', align: 'right', cell: (o) => <span className="num">{brl(o.custo_outros)}</span> },
              { key: 'lb', header: 'Lucro bruto', align: 'right', cell: (o) => <span className={cn('num font-semibold', o.lucro_bruto < 0 ? 'text-red-700' : 'text-zinc-900')}>{brl(o.lucro_bruto)}</span> },
              { key: 'mg', header: 'Margem', align: 'right', cell: (o) => <span className="num">{pctOuTraco(o.margem)}</span> },
            ]}
          />
        </div>
      </Card>
    </>
  )
}
