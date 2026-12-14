'use client'
import { FileText, Landmark, Receipt, Ruler } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { GroupedColumns } from '@/components/charts/Charts'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoRateio, CabecalhoDetalhe, deltaStat, FiltrosAnalise, NotaMesParcial, rotularMeses, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, brlCompact } from '@/lib/format'

const CONCEITOS = [
  { nome: 'Receita contratada', texto: 'Soma dos contratos das obras. É o tamanho da carteira, não dinheiro do período.' },
  { nome: 'Receita medida', texto: 'Valor de cobrança das medições aprovadas e vigentes do período. Versões corrigidas, canceladas e pendentes ficam fora.' },
  { nome: 'Receita faturada', texto: 'Faturas emitidas ao cliente no período, pela data de emissão.' },
  { nome: 'Receita recebida', texto: 'Faturas pagas pelo cliente no período, pela data do recebimento. É a única que é dinheiro em caixa.' },
]

export default function ReceitaPage() {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (error) return <ErroCarregar erro={error} />
  const r = d?.resumo
  const a = d?.comparacao.resumo
  const carregando = isLoading || !d || !r || !a
  const dl = (x: number, y: number) => deltaStat(x, y, false, d?.comparacao.tipo)

  return (
    <>
      <CabecalhoDetalhe titulo="Receita" descricao="Quatro conceitos que não se somam e não se substituem." />
      <FiltrosAnalise dados={d} />
      <AvisoRateio dados={d} />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Receita contratada" icon={FileText} loading={carregando} value={r ? (r.receita_contratada === null ? 'Não se aplica' : brlCompact(r.receita_contratada)) : ''} hint="carteira de contratos; não é receita do período" />
        <Stat label="Receita medida" icon={Ruler} loading={carregando} value={r ? brl(r.receita_medida) : ''} delta={r && a ? dl(r.receita_medida, a.receita_medida) : undefined} />
        <Stat label="Receita faturada" icon={Receipt} loading={carregando} value={r ? brl(r.receita_faturada) : ''} delta={r && a ? dl(r.receita_faturada, a.receita_faturada) : undefined} />
        <Stat emphasis label="Receita recebida" icon={Landmark} loading={carregando} value={r ? brl(r.receita_recebida) : ''} delta={r && a ? dl(r.receita_recebida, a.receita_recebida) : undefined} />
      </section>

      <Card className="mt-6">
        <CardHeader title="O que cada uma significa" />
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 px-5 pb-5 pt-3 sm:grid-cols-2">
          {CONCEITOS.map((c) => (
            <div key={c.nome}>
              <dt className="text-[13px] font-semibold text-zinc-900">{c.nome}</dt>
              <dd className="mt-0.5 text-[13px] leading-relaxed text-zinc-600">{c.texto}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {carregando ? (
        <div className="mt-6"><CardLoading /></div>
      ) : (
        <Card className="mt-6">
          <CardHeader title="Receita medida por mês" />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            <GroupedColumns data={rotularMeses(d.mensal)} x="rotulo" series={[{ key: 'receita_medida', nome: 'Receita medida' }]} />
            <NotaMesParcial mensal={d.mensal} />
          </div>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title="Receita por obra" description="Contratado é o contrato inteiro; as outras colunas são do período." />
        <div className="mt-3">
          <DataTable
            rows={d?.obras}
            loading={isLoading}
            rowKey={(o) => o.obra_id}
            href={(o) => link(`/financeiro/analise/obras/${o.obra_id}`)}
            porPagina={10}
            columns={[
              { key: 'obra', header: 'Obra', cell: (o) => <span className="font-medium text-zinc-900">{o.obra}</span> },
              { key: 'c', header: 'Contratada', align: 'right', cell: (o) => <span className="num">{brlCompact(o.valor_contratado)}</span> },
              { key: 'm', header: 'Medida', align: 'right', cell: (o) => <span className="num">{brl(o.valor_medido)}</span> },
              { key: 'f', header: 'Faturada', align: 'right', cell: (o) => <span className="num">{brl(o.valor_faturado)}</span> },
              { key: 'r', header: 'Recebida', align: 'right', cell: (o) => <span className="num font-semibold">{brl(o.valor_recebido)}</span> },
            ]}
          />
        </div>
      </Card>
    </>
  )
}
