'use client'
// Resultado da empresa no painel do gestor: lucro em destaque, com os mesmos
// números da Análise financeira (getAnaliseFinanceira, últimos 6 meses).
import * as React from 'react'
import Link from 'next/link'
import { HandCoins, HardHat, Ruler } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Stat } from '@/components/ui/stat'
import { MultiLineChart } from '@/components/charts/Charts'
import { CardLoading } from '@/components/domain/shared'
import { AnaliseFiltroProvider, deltaStat, FiltrosAnalise, pctOuTraco, SeloDemo, NotaMesParcial, rotularMeses, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl } from '@/lib/format'

const somaReais = (a: number, b: number) => Math.round(a * 100 + b * 100) / 100

export function ResultadoEmpresa() {
  return (
    <AnaliseFiltroProvider>
      <Resultado />
    </AnaliseFiltroProvider>
  )
}

function Resultado() {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (error) return null
  const r = d?.resumo
  const a = d?.comparacao.resumo
  const carregando = isLoading || !r || !a

  return (
    <section aria-labelledby="resultado-titulo" className="mb-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="resultado-titulo" className="text-sm font-semibold text-zinc-900">Resultado da empresa</h2>
          <SeloDemo origem={d?.origem} />
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href={link('/financeiro/analise')}>Análise financeira</Link>
        </Button>
      </div>
      <FiltrosAnalise dados={d} compacto />

      <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          emphasis
          href={link('/financeiro/analise/resultado')}
          label="Resultado antes dos impostos"
          loading={carregando}
          value={r ? brl(r.resultado_antes_impostos) : ''}
          delta={r && a ? deltaStat(r.resultado_antes_impostos, a.resultado_antes_impostos, false, d?.comparacao.tipo) : undefined}
          footer={
            r && (
              <dl className="space-y-1 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-zinc-400">Margem de lucro</dt>
                  <dd className="num font-semibold text-white">{pctOuTraco(r.margem_antes_impostos)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-zinc-400">Lucro bruto ({pctOuTraco(r.margem_bruta)})</dt>
                  <dd className="num font-semibold text-white">{brl(r.lucro_bruto)}</dd>
                </div>
              </dl>
            )
          }
        />
        <Stat
          href={link('/financeiro/analise/receita')}
          label="Receita medida"
          icon={Ruler}
          loading={carregando}
          value={r ? brl(r.receita_medida) : ''}
          delta={r && a ? deltaStat(r.receita_medida, a.receita_medida, false, d?.comparacao.tipo) : undefined}
          hint={r ? `recebido no período: ${brl(r.receita_recebida)}` : undefined}
        />
        <Stat
          href={link('/financeiro/analise/custos')}
          label="Custos totais"
          icon={HandCoins}
          loading={carregando}
          value={r ? brl(somaReais(r.custos_diretos, r.despesas_indiretas)) : ''}
          delta={r && a ? deltaStat(somaReais(r.custos_diretos, r.despesas_indiretas), somaReais(a.custos_diretos, a.despesas_indiretas), true, d?.comparacao.tipo) : undefined}
          footer={
            r && (
              <dl className="space-y-1 text-xs">
                <div className="flex justify-between gap-2"><dt className="text-zinc-500">Custos diretos</dt><dd className="num font-medium text-zinc-800">{brl(r.custos_diretos)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-zinc-500">Despesas indiretas</dt><dd className="num font-medium text-zinc-800">{brl(r.despesas_indiretas)}</dd></div>
              </dl>
            )
          }
        />
        <Stat
          href={link('/financeiro/analise/custos/mao-de-obra')}
          label="Gastos com funcionários"
          icon={HardHat}
          loading={carregando}
          value={r ? brl(r.custo_mao_obra) : ''}
          hint="produção aprovada a pagar (mão de obra)"
          footer={
            r && (
              <dl className="space-y-1 text-xs">
                <div className="flex justify-between gap-2"><dt className="text-zinc-500">Pago no período</dt><dd className="num font-medium text-zinc-800">{brl(r.pagamentos_realizados)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-zinc-500">Pendente (não pago)</dt><dd className="num font-medium text-zinc-800">{brl(r.pagamentos_pendentes)}</dd></div>
              </dl>
            )
          }
        />
      </div>

      {carregando || !d ? (
        <div className="mt-4"><CardLoading altura="h-64" /></div>
      ) : (
        <Card className="mt-4">
          <CardHeader title="Evolução do lucro" description="Lucro bruto e resultado antes dos impostos por mês. A distância entre as linhas são as despesas indiretas." />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            <MultiLineChart
              data={rotularMeses(d.mensal)}
              x="rotulo"
              altura={240}
              series={[
                { key: 'lucro_bruto', nome: 'Lucro bruto' },
                { key: 'resultado_antes_impostos', nome: 'Antes dos impostos' },
              ]}
            />
          <NotaMesParcial mensal={d.mensal} />
          </div>
        </Card>
      )}
    </section>
  )
}
