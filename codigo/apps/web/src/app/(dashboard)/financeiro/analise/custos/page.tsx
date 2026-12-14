'use client'
import { HandCoins, HardHat, Package, Receipt, Wrench } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { useRouter } from 'next/navigation'
import { RankingBars, SERIES } from '@/components/charts/Charts'
import { ColunasEmpilhadasMes } from '@/components/charts/financeiro'
import { BarrasEmpilhadas, Rosca } from '@/components/charts/producao'
import { composicaoCustos, type CategoriaCusto } from '@brain-master/demo'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoRateio, CabecalhoDetalhe, FiltrosAnalise, Nota, NotaMesParcial, rotularMeses, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl } from '@/lib/format'

const COR_CUSTO: Record<CategoriaCusto, string> = { 'mao-de-obra': SERIES[0]!, materiais: SERIES[1]!, outros: SERIES[2]! }

export default function CustosPage() {
  const { filtro, link, definir, delta } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  const router = useRouter()
  if (error) return <ErroCarregar erro={error} />
  const r = d?.resumo
  const a = d?.comparacao.resumo
  const carregando = isLoading || !d || !r || !a
  const comp = r ? composicaoCustos(r) : undefined

  return (
    <>
      <CabecalhoDetalhe titulo="Custos" descricao="Custos diretos da execução das obras. Despesas da empresa ficam em Despesas indiretas." />
      <FiltrosAnalise dados={d} />
      <AvisoRateio dados={d} />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat emphasis label="Custos diretos" icon={HandCoins} loading={carregando} value={r ? brl(r.custos_diretos) : ''} delta={r && a ? delta(r.custos_diretos, a.custos_diretos, true, d?.comparacao.tipo) : undefined} />
        <Stat href={link('/financeiro/analise/custos/mao-de-obra')} label="Mão de obra" icon={HardHat} loading={carregando} value={r ? brl(r.custo_mao_obra) : ''} hint="produção aprovada a pagar" />
        <Stat href={link('/financeiro/analise/custos/materiais')} label="Materiais" icon={Package} loading={carregando} value={r ? brl(r.custo_materiais) : ''} />
        <Stat href={link('/financeiro/analise/custos/outros')} label="Outros custos diretos" icon={Wrench} loading={carregando} value={r ? brl(r.custo_outros_diretos) : ''} />
        <Stat href={link('/financeiro/analise/despesas')} label="Despesas indiretas" icon={Receipt} loading={carregando} value={r ? brl(r.despesas_indiretas) : ''} hint="não são custo direto" />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Composição dos custos diretos" description="Clique numa parte para abrir o detalhamento." />
          <div className="px-5 pb-5 pt-4" data-testid="rosca-custos">
            {comp && r ? (
              comp.partes.some((x) => x.valor > 0) ? (
                <Rosca
                  centro={{ rotulo: 'Custos diretos', valor: brl(r.custos_diretos) }}
                  fatias={comp.partes.filter((x) => x.valor > 0).map((x) => ({ chave: x.chave, rotulo: x.rotulo, valor: x.valor, cor: COR_CUSTO[x.chave], href: link(`/financeiro/analise/custos/${x.chave}`) }))}
                  onSelecionar={(f) => router.push(link(`/financeiro/analise/custos/${f.chave}`))}
                />
              ) : (
                <p className="py-10 text-center text-sm text-zinc-500">Nenhum custo direto no período.</p>
              )
            ) : (
              <CardLoading altura="h-56" />
            )}
          </div>
        </Card>
        {carregando ? (
          <div className="xl:col-span-2"><CardLoading /></div>
        ) : (
          <Card className="xl:col-span-2">
            <CardHeader title="Custos diretos por mês" description="Mesmas três partes, mês a mês. Clique em um mês para ver só aquele mês." />
            <div className="px-3 pb-4 pt-2 sm:px-5">
              <ColunasEmpilhadasMes
                dados={rotularMeses(d.mensal)}
                series={[
                  { key: 'custo_mao_obra', nome: 'Mão de obra', cor: COR_CUSTO['mao-de-obra'] },
                  { key: 'custo_materiais', nome: 'Materiais', cor: COR_CUSTO.materiais },
                  { key: 'custo_outros_diretos', nome: 'Outros custos diretos', cor: COR_CUSTO.outros },
                ]}
                onSelecionar={(i) => {
                  const m = d.mensal[i]
                  if (m) definir({ tipo: 'mensal', ano: Number(m.mes.slice(0, 4)), mes: Number(m.mes.slice(5, 7)) })
                }}
              />
              <NotaMesParcial mensal={d.mensal} />
            </div>
          </Card>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Composição por obra" description="Clique numa obra para abrir o relatório dela." />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            {d ? (
              <BarrasEmpilhadas
                linhas={d.obras.map((o) => ({ chave: o.obra_id, rotulo: o.obra.length > 16 ? `${o.obra.slice(0, 15)}…` : o.obra, valores: { 'Mão de obra': o.custo_mao_obra, Materiais: o.custo_materiais, 'Outros custos diretos': o.custo_outros } }))}
                categorias={['Mão de obra', 'Materiais', 'Outros custos diretos']}
                onSelecionar={(id) => router.push(link(`/financeiro/analise/obras/${id}`))}
              />
            ) : (
              <CardLoading />
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Custos diretos por obra" description="Total da obra no período. Clique para ver a composição." />
          <div className="px-5 pb-5 pt-4">
            {d && <RankingBars data={d.obras.map((o) => ({ label: o.obra, valor: o.custo_mao_obra + o.custo_materiais + o.custo_outros, href: link(`/financeiro/analise/obras/${o.obra_id}`) })).sort((x, y) => y.valor - x.valor)} />}
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <Nota>Mão de obra é o valor de produção das medições vigentes (preço com até 10 casas e quantidade com até 6, somados em centavos). Materiais e outros custos vêm dos lançamentos de cada obra.</Nota>
      </Card>
    </>
  )
}
