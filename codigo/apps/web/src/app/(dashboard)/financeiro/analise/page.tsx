'use client'
import Link from 'next/link'
import { Banknote, Clock3, FileText, HandCoins, Landmark, Receipt, Ruler, TrendingUp } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Stat } from '@/components/ui/stat'
import { GroupedColumns, RankingBars, StackedShare } from '@/components/charts/Charts'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoRateio, deltaStat, FiltrosAnalise, Nota, pctOuTraco, useFiltroAnalise, NotaMesParcial, rotularMeses } from '@/components/domain/analise-financeira'
import { DemonstrativoResultado, TabelaComparacao } from '@/components/domain/analise-financeira-blocos'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, brlCompact } from '@/lib/format'

const COMPARACAO_GRAFICO = [
  { chave: 'receita_medida', rotulo: 'Receita medida' },
  { chave: 'receita_recebida', rotulo: 'Recebida' },
  { chave: 'custos_diretos', rotulo: 'Custos diretos' },
  { chave: 'lucro_bruto', rotulo: 'Lucro bruto' },
  { chave: 'resultado_antes_impostos', rotulo: 'Resultado antes dos impostos' },
] as const

export default function AnaliseVisaoGeralPage() {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (error) return <ErroCarregar erro={error} />
  const r = d?.resumo
  const a = d?.comparacao.resumo
  const carregando = isLoading || !d || !r || !a

  return (
    <>
      <FiltrosAnalise dados={d} />
      <AvisoRateio dados={d} />

      <h2 className="mb-3 text-sm font-semibold text-zinc-900">Receita</h2>
      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          href={link('/financeiro/analise/receita')} label="Receita contratada"
          icon={FileText}
          loading={carregando}
          value={r ? (r.receita_contratada === null ? 'Não se aplica' : brlCompact(r.receita_contratada)) : ''}
          hint={r?.receita_contratada === null ? 'contrato não se divide por funcionário' : 'soma dos contratos; não é receita do período'}
        />
        <Stat href={link('/financeiro/analise/receita')} label="Receita medida" icon={Ruler} loading={carregando} value={r ? brl(r.receita_medida) : ''} delta={r && a ? deltaStat(r.receita_medida, a.receita_medida, false, d?.comparacao.tipo) : undefined} hint="medições vigentes aprovadas" />
        <Stat href={link('/financeiro/analise/receita')} label="Receita faturada" icon={Receipt} loading={carregando} value={r ? brl(r.receita_faturada) : ''} delta={r && a ? deltaStat(r.receita_faturada, a.receita_faturada, false, d?.comparacao.tipo) : undefined} hint="faturas emitidas no período" />
        <Stat href={link('/financeiro/analise/receita')} label="Receita recebida" icon={Landmark} loading={carregando} value={r ? brl(r.receita_recebida) : ''} delta={r && a ? deltaStat(r.receita_recebida, a.receita_recebida, false, d?.comparacao.tipo) : undefined} hint="dinheiro que entrou no período" />
      </section>

      <h2 className="mb-3 mt-6 text-sm font-semibold text-zinc-900">Custos e resultado</h2>
      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          href={link('/financeiro/analise/custos')} label="Custos diretos"
          icon={HandCoins}
          loading={carregando}
          value={r ? brl(r.custos_diretos) : ''}
          delta={r && a ? deltaStat(r.custos_diretos, a.custos_diretos, true, d?.comparacao.tipo) : undefined}
          footer={r && (
            <dl className="space-y-1 text-xs">
              <div className="flex justify-between"><dt className="text-zinc-500">Mão de obra</dt><dd className="num font-medium text-zinc-800">{brl(r.custo_mao_obra)}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Materiais</dt><dd className="num font-medium text-zinc-800">{brl(r.custo_materiais)}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-500">Outros diretos</dt><dd className="num font-medium text-zinc-800">{brl(r.custo_outros_diretos)}</dd></div>
            </dl>
          )}
        />
        <Stat href={link('/financeiro/analise/lucro-bruto')} label="Lucro bruto" icon={TrendingUp} loading={carregando} value={r ? brl(r.lucro_bruto) : ''} delta={r && a ? deltaStat(r.lucro_bruto, a.lucro_bruto, false, d?.comparacao.tipo) : undefined} hint={r ? `margem bruta ${pctOuTraco(r.margem_bruta)}` : undefined} />
        <Stat href={link('/financeiro/analise/despesas')} label="Despesas indiretas" icon={Receipt} loading={carregando} value={r ? brl(r.despesas_indiretas) : ''} delta={r && a ? deltaStat(r.despesas_indiretas, a.despesas_indiretas, true, d?.comparacao.tipo) : undefined} hint="custos indiretos da empresa" />
        <Stat
          emphasis
          href={link('/financeiro/analise/resultado')} label="Resultado antes dos impostos"
          loading={carregando}
          value={r ? brl(r.resultado_antes_impostos) : ''}
          delta={r && a ? deltaStat(r.resultado_antes_impostos, a.resultado_antes_impostos, false, d?.comparacao.tipo) : undefined}
          footer={r && (
            <dl className="space-y-1 text-xs">
              <div className="flex justify-between"><dt className="text-zinc-400">Margem antes dos impostos</dt><dd className="num font-semibold text-white">{pctOuTraco(r.margem_antes_impostos)}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-400">Margem bruta</dt><dd className="num font-semibold text-white">{pctOuTraco(r.margem_bruta)}</dd></div>
            </dl>
          )}
        />
      </section>

      <h2 className="mb-3 mt-6 text-sm font-semibold text-zinc-900">Pagamentos aos funcionários</h2>
      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Stat href={link('/financeiro/analise/pagamentos')} label="Pagamentos realizados" icon={Banknote} loading={carregando} value={r ? brl(r.pagamentos_realizados) : ''} hint={d ? `${d.pagamentos.qtd_pago} pagamentos marcados como realizados no período` : undefined} />
        <Stat href={link('/financeiro/analise/pagamentos?status=pendente')} label="Pagamentos pendentes" icon={Clock3} loading={carregando} value={r ? brl(r.pagamentos_pendentes) : ''} hint="fechados e ainda não pagos; não contam como pagos" />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {carregando ? (
          <div className="xl:col-span-2"><CardLoading /></div>
        ) : (
          <Card className="xl:col-span-2">
            <CardHeader title="Receita × custos" description="Por mês, dentro do período filtrado." />
            <div className="px-3 pb-4 pt-2 sm:px-5">
              <GroupedColumns
                data={rotularMeses(d.mensal)}
                x="rotulo"
                series={[
                  { key: 'receita_medida', nome: 'Receita medida' },
                  { key: 'custos_diretos', nome: 'Custos diretos' },
                  { key: 'despesas_indiretas', nome: 'Despesas indiretas' },
                ]}
              />
            <NotaMesParcial mensal={d.mensal} />
            </div>
          </Card>
        )}
        <Card>
          <CardHeader title="Demonstrativo do resultado" description={d?.periodo_rotulo} />
          <div className="mt-3">{r ? <DemonstrativoResultado r={r} /> : <CardLoading altura="h-48" />}</div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {carregando ? (
          <div className="xl:col-span-2"><CardLoading /></div>
        ) : (
          <Card className="xl:col-span-2">
            <CardHeader title="Lucro bruto × resultado antes dos impostos" description="A diferença entre as barras são as despesas indiretas do mês." />
            <div className="px-3 pb-4 pt-2 sm:px-5">
              <GroupedColumns data={rotularMeses(d.mensal)} x="rotulo" series={[{ key: 'lucro_bruto', nome: 'Lucro bruto', cor: '#0d9488' }, { key: 'resultado_antes_impostos', nome: 'Antes dos impostos', cor: '#2563eb' }]} />
              <NotaMesParcial mensal={d.mensal} />
            </div>
          </Card>
        )}
        <Card>
          <CardHeader title="Composição dos custos" description="Custos diretos e despesas do período." />
          <div className="px-5 pb-5 pt-4">
            {r && (
              <StackedShare
                data={[
                  { label: 'Mão de obra', valor: r.custo_mao_obra },
                  { label: 'Materiais', valor: r.custo_materiais },
                  { label: 'Outros diretos', valor: r.custo_outros_diretos },
                  { label: 'Despesas indiretas', valor: r.despesas_indiretas },
                ]}
              />
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Rentabilidade por obra" description="Lucro bruto no período." action={<Button asChild variant="ghost" size="sm"><Link href={link('/financeiro/analise/obras')}>Detalhar</Link></Button>} />
          <div className="px-5 pb-5 pt-4">
            {d && <RankingBars data={d.obras.slice(0, 6).map((o) => ({ label: `${o.obra} · ${pctOuTraco(o.margem)}`, valor: o.lucro_bruto }))} />}
          </div>
        </Card>
        <Card>
          <CardHeader title="Rentabilidade por funcionário" description="Contribuição bruta estimada (não é lucro líquido)." action={<Button asChild variant="ghost" size="sm"><Link href={link('/financeiro/analise/funcionarios')}>Detalhar</Link></Button>} />
          <div className="px-5 pb-5 pt-4">
            {d && <RankingBars data={d.funcionarios.slice(0, 6).map((f) => ({ label: f.nome, valor: f.contribuicao_bruta }))} />}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Comparação entre períodos" description={d ? `Período filtrado (${d.periodo_rotulo}) contra o anterior de mesmo tamanho (${d.comparacao.rotulo}).` : undefined} />
        {r && a && d && (
          <div className="px-3 pb-2 pt-2 sm:px-5">
            <GroupedColumns
              data={COMPARACAO_GRAFICO.map(({ chave, rotulo }) => ({ rotulo, atual: r[chave], anterior: a[chave] }))}
              x="rotulo"
              series={[
                { key: 'anterior', nome: d.comparacao.rotulo, cor: '#a1a1aa' },
                { key: 'atual', nome: d.periodo_rotulo },
              ]}
            />
          </div>
        )}
        <div className="mt-3">{r && a && d && <TabelaComparacao atual={r} anterior={a} rotuloAnterior={d.comparacao.rotulo} />}</div>
      </Card>

      <Card className="mt-6 p-5">
        <Nota>
          Receita medida considera só a versão vigente de cada medição: versões corrigidas, canceladas e pendentes de aprovação ficam fora. Pagamentos pendentes não contam como pagos e um mesmo pagamento nunca é somado duas vezes. Valores em reais com 2 casas, somados em centavos; quantidades com até 6 casas e preços unitários com até 10.
        </Nota>
      </Card>
    </>
  )
}
