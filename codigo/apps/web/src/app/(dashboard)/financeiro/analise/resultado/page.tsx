'use client'
import { HandCoins, Receipt, Ruler } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { GroupedColumns, StackedShare } from '@/components/charts/Charts'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoRateio, CabecalhoDetalhe, deltaStat, FiltrosAnalise, Nota, NotaMesParcial, pctOuTraco, rotularMeses, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { DemonstrativoResultado } from '@/components/domain/analise-financeira-blocos'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl } from '@/lib/format'
import { cn } from '@/lib/utils'

export default function ResultadoAntesImpostosPage() {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (error) return <ErroCarregar erro={error} />
  const r = d?.resumo
  const a = d?.comparacao.resumo
  const carregando = isLoading || !d || !r || !a

  return (
    <>
      <CabecalhoDetalhe titulo="Resultado antes dos impostos" descricao="Receita medida menos custos diretos e despesas indiretas. Impostos não são lançados nem estimados." />
      <FiltrosAnalise dados={d} />
      <AvisoRateio dados={d} />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat href={link('/financeiro/analise/receita')} label="Receita medida" icon={Ruler} loading={carregando} value={r ? brl(r.receita_medida) : ''} delta={r && a ? deltaStat(r.receita_medida, a.receita_medida, false, d?.comparacao.tipo) : undefined} />
        <Stat href={link('/financeiro/analise/custos')} label="Custos diretos" icon={HandCoins} loading={carregando} value={r ? brl(r.custos_diretos) : ''} delta={r && a ? deltaStat(r.custos_diretos, a.custos_diretos, true, d?.comparacao.tipo) : undefined} />
        <Stat href={link('/financeiro/analise/despesas')} label="Despesas indiretas" icon={Receipt} loading={carregando} value={r ? brl(r.despesas_indiretas) : ''} delta={r && a ? deltaStat(r.despesas_indiretas, a.despesas_indiretas, true, d?.comparacao.tipo) : undefined} />
        <Stat
          emphasis
          label="Resultado antes dos impostos"
          loading={carregando}
          value={r ? brl(r.resultado_antes_impostos) : ''}
          delta={r && a ? deltaStat(r.resultado_antes_impostos, a.resultado_antes_impostos, false, d?.comparacao.tipo) : undefined}
          footer={r && (
            <dl className="space-y-1 text-xs">
              <div className="flex justify-between gap-2"><dt className="text-zinc-400">Margem antes dos impostos</dt><dd className="num font-semibold text-white">{pctOuTraco(r.margem_antes_impostos)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-zinc-400">Impostos</dt><dd className="font-semibold text-white">não lançados</dd></div>
            </dl>
          )}
        />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Composição do resultado" description={d?.periodo_rotulo} />
          <div className="mt-3">{r ? <DemonstrativoResultado r={r} /> : <CardLoading altura="h-48" />}</div>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Para onde vai cada real medido" description="Participação de cada custo e despesa na receita medida do período." />
          <div className="px-5 pb-5 pt-4">
            {r && (
              <StackedShare
                data={[
                  { label: 'Mão de obra', valor: r.custo_mao_obra },
                  { label: 'Materiais', valor: r.custo_materiais },
                  { label: 'Outros custos diretos', valor: r.custo_outros_diretos },
                  { label: 'Despesas administrativas', valor: r.despesas_administrativas },
                  { label: 'Despesas operacionais', valor: r.despesas_operacionais },
                  ...(r.resultado_antes_impostos > 0 ? [{ label: 'Resultado antes dos impostos', valor: r.resultado_antes_impostos }] : []),
                ]}
              />
            )}
            {r && r.resultado_antes_impostos <= 0 && <Nota className="mt-3">Resultado negativo no período: custos e despesas superam a receita medida.</Nota>}
          </div>
        </Card>
      </div>

      {carregando ? (
        <div className="mt-6"><CardLoading /></div>
      ) : (
        <Card className="mt-6">
          <CardHeader title="Histórico mensal" description="Lucro bruto e resultado antes dos impostos. A diferença entre as barras são as despesas indiretas." />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            <GroupedColumns data={rotularMeses(d.mensal)} x="rotulo" series={[{ key: 'lucro_bruto', nome: 'Lucro bruto', cor: '#0d9488' }, { key: 'resultado_antes_impostos', nome: 'Antes dos impostos', cor: '#2563eb' }]} />
            <NotaMesParcial mensal={d.mensal} />
          </div>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title="Resultado por obra" description="Despesas da empresa atribuídas pela receita medida de cada obra (rateio exato, sem perder centavo)." />
        <div className="mt-3">
          <DataTable
            rows={d?.obras}
            loading={isLoading}
            rowKey={(o) => o.obra_id}
            href={(o) => link(`/financeiro/analise/obras/${o.obra_id}`)}
            porPagina={10}
            columns={[
              { key: 'obra', header: 'Obra', cell: (o) => <span className="font-medium text-zinc-900">{o.obra}</span> },
              { key: 'lb', header: 'Lucro bruto', align: 'right', cell: (o) => <span className="num">{brl(o.lucro_bruto)}</span> },
              { key: 'da', header: 'Despesas atribuídas', align: 'right', cell: (o) => <span className="num">{brl(o.despesas_atribuidas)}</span> },
              { key: 'rs', header: 'Resultado após despesas', align: 'right', cell: (o) => <span className={cn('num font-semibold', o.resultado_apos_despesas < 0 ? 'text-red-700' : 'text-zinc-900')}>{brl(o.resultado_apos_despesas)}</span> },
              { key: 'mg', header: 'Margem', align: 'right', cell: (o) => <span className="num">{pctOuTraco(o.margem_resultado)}</span> },
            ]}
          />
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <Nota>
          O resultado é calculado antes dos impostos porque nenhum imposto é lançado no sistema e nenhuma alíquota é estimada. Despesas entram pela data de competência; pagá-las depois muda só o status, não soma de novo.
        </Nota>
      </Card>
    </>
  )
}
