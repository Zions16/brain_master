'use client'
import { HandCoins, HardHat, Package, Receipt, Wrench } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { GroupedColumns, RankingBars, StackedShare } from '@/components/charts/Charts'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoRateio, CabecalhoDetalhe, deltaStat, FiltrosAnalise, Nota, NotaMesParcial, rotularMeses, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl } from '@/lib/format'

export default function CustosPage() {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (error) return <ErroCarregar erro={error} />
  const r = d?.resumo
  const a = d?.comparacao.resumo
  const carregando = isLoading || !d || !r || !a

  return (
    <>
      <CabecalhoDetalhe titulo="Custos" descricao="Custos diretos da execução das obras. Despesas da empresa ficam em Despesas indiretas." />
      <FiltrosAnalise dados={d} />
      <AvisoRateio dados={d} />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat emphasis label="Custos diretos" icon={HandCoins} loading={carregando} value={r ? brl(r.custos_diretos) : ''} delta={r && a ? deltaStat(r.custos_diretos, a.custos_diretos, true, d?.comparacao.tipo) : undefined} />
        <Stat href={link('/financeiro/analise/custos/mao-de-obra')} label="Mão de obra" icon={HardHat} loading={carregando} value={r ? brl(r.custo_mao_obra) : ''} hint="produção aprovada a pagar" />
        <Stat href={link('/financeiro/analise/custos/materiais')} label="Materiais" icon={Package} loading={carregando} value={r ? brl(r.custo_materiais) : ''} />
        <Stat href={link('/financeiro/analise/custos/outros')} label="Outros custos diretos" icon={Wrench} loading={carregando} value={r ? brl(r.custo_outros_diretos) : ''} />
        <Stat href={link('/financeiro/analise/despesas')} label="Despesas indiretas" icon={Receipt} loading={carregando} value={r ? brl(r.despesas_indiretas) : ''} hint="não são custo direto" />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {carregando ? (
          <div className="xl:col-span-2"><CardLoading /></div>
        ) : (
          <Card className="xl:col-span-2">
            <CardHeader title="Custos diretos por mês" />
            <div className="px-3 pb-4 pt-2 sm:px-5">
              <GroupedColumns data={rotularMeses(d.mensal)} x="rotulo" series={[{ key: 'custos_diretos', nome: 'Custos diretos' }, { key: 'despesas_indiretas', nome: 'Despesas indiretas', cor: '#a1a1aa' }]} />
              <NotaMesParcial mensal={d.mensal} />
            </div>
          </Card>
        )}
        <Card>
          <CardHeader title="Composição dos custos diretos" />
          <div className="px-5 pb-5 pt-4">
            {r && <StackedShare data={[{ label: 'Mão de obra', valor: r.custo_mao_obra }, { label: 'Materiais', valor: r.custo_materiais }, { label: 'Outros diretos', valor: r.custo_outros_diretos }]} />}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Custos diretos por obra" description="Clique numa obra para ver a composição." />
        <div className="px-5 pb-5 pt-4">
          {d && <RankingBars data={d.obras.map((o) => ({ label: o.obra, valor: o.custo_mao_obra + o.custo_materiais + o.custo_outros, href: link(`/financeiro/analise/obras/${o.obra_id}`) })).sort((x, y) => y.valor - x.valor)} />}
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <Nota>Mão de obra é o valor de produção das medições vigentes (preço com até 10 casas e quantidade com até 6, somados em centavos). Materiais e outros custos vêm dos lançamentos de cada obra.</Nota>
      </Card>
    </>
  )
}
