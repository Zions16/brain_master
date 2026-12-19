'use client'
// Peças da rentabilidade da produção (RN-069 a RN-071): avisos, custo × pagamento,
// componentes "não informados" e status dos registros. Valores vêm de getRentabilidadeProducao.
import * as React from 'react'
import { AlertTriangle, Info } from 'lucide-react'
import type { ComponentesCusto, IndicadoresProducao, RegistroProducao } from '@brain-master/contracts'
import { Card, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Rosca } from '@/components/charts/producao'
import { SERIES } from '@/components/charts/Charts'
import { brl } from '@/lib/format'

export function AvisoProducao() {
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-snug text-amber-950">
      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
      <p>
        <strong>Contribuição não é lucro líquido individual.</strong> É a produção atribuída (valor de cobrança do que a pessoa executou) menos o custo incorrido (mão de obra devida por essa produção, na data da execução). Materiais e despesas da empresa ficam na análise da obra e da empresa. Pagamento realizado é saída de caixa e aparece à parte, sem somar ao custo.
      </p>
    </div>
  )
}

/** Custo incorrido dividido pela situação do pagamento, e o caixa pago no período ao lado. */
export function CustoPagamentoCard({ ind, className }: { ind?: IndicadoresProducao; className?: string }) {
  const s = ind?.situacao_custo
  return (
    <Card className={className}>
      <CardHeader title="Custo incorrido × pagamento" description="O custo nasce quando o trabalho é feito; o pagamento é registrado quando o dinheiro sai." />
      <div className="px-5 pb-5 pt-4">
        {ind && s ? (
          <>
            <Rosca
              centro={{ rotulo: 'Custo incorrido', valor: brl(ind.custo_incorrido) }}
              fatias={[
                { chave: 'pago', rotulo: 'Já pago', valor: s.pago, cor: SERIES[2] },
                { chave: 'pendente', rotulo: 'Pendente (em fechamento)', valor: s.pendente, cor: SERIES[0] },
                { chave: 'aberto', rotulo: 'Em aberto (sem fechamento)', valor: s.em_aberto, cor: SERIES[1] },
              ].filter((f) => f.valor > 0)}
            />
            <dl className="mt-4 grid grid-cols-1 gap-2 border-t border-zinc-100 pt-3 text-[13px] sm:grid-cols-2">
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-zinc-600">Pagamentos realizados no período</dt>
                <dd className="num font-semibold text-zinc-900">{brl(ind.pagamentos_realizados)}</dd>
              </div>
              <div className="flex justify-between gap-3 sm:block">
                <dt className="text-zinc-600">Ainda a pagar deste custo</dt>
                <dd className="num font-semibold text-zinc-900">{brl(Math.round((s.pendente + s.em_aberto) * 100) / 100)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs leading-relaxed text-zinc-500">Pagamentos realizados podem quitar produção de períodos anteriores; por isso não precisam bater com o custo do período.</p>
          </>
        ) : (
          <div className="h-48 animate-pulse rounded-lg bg-zinc-100" />
        )}
      </div>
    </Card>
  )
}

const NAO_INFORMADO = <span className="text-zinc-500">Não informado</span>

export function ComponentesCustoCard({ c, className }: { c?: ComponentesCusto; className?: string }) {
  const linhas: Array<[string, React.ReactNode]> = [
    ['Mão de obra da produção', c ? <span className="num font-semibold text-zinc-900">{brl(c.mao_obra_producao)}</span> : '—'],
    ['Encargos', NAO_INFORMADO],
    ['Benefícios', NAO_INFORMADO],
    ['Horas extras', NAO_INFORMADO],
    ['Outros custos atribuíveis', NAO_INFORMADO],
  ]
  return (
    <Card className={className}>
      <CardHeader title="Composição do custo individual" description="Só entra o que está registrado. Nada é estimado." />
      <dl className="divide-y divide-zinc-100 px-5 pb-3 pt-2 text-[13px]">
        {linhas.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3 py-2">
            <dt className="text-zinc-700">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="flex items-start gap-2 px-5 pb-5 text-xs leading-relaxed text-zinc-500">
        <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
        Os funcionários da base são pagos por produção. Encargos, benefícios e horas extras não têm registro: quando existirem, entram aqui e reduzem a contribuição.
      </p>
    </Card>
  )
}

/** D3: explica por que as margens ficam próximas, sem criar variação artificial. */
export function NotaMargens({ margens }: { margens: Array<number | null> }) {
  const v = margens.filter((m): m is number => m !== null)
  if (v.length < 2) return null
  const min = Math.min(...v)
  const max = Math.max(...v)
  const f = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return (
    <p className="flex items-start gap-2 text-xs leading-relaxed text-zinc-600">
      <Info size={14} className="mt-0.5 shrink-0 text-zinc-500" aria-hidden />
      <span>
        As margens vão de {f(min)}% a {f(max)}%. Na base de demonstração, cada serviço tem preço de cobrança e preço pago ao funcionário numa proporção quase fixa; a diferença entre as pessoas vem do conjunto de serviços que cada uma executou. Por isso, para comparar desempenho, olhe também contribuição em R$, produção por dia e custo por unidade.
      </span>
    </p>
  )
}

export function StatusRegistro({ r }: { r: Pick<RegistroProducao, 'entra_no_calculo' | 'motivo_fora' | 'situacao_pagamento'> }) {
  if (!r.entra_no_calculo) return <Badge tone="neutral">{r.motivo_fora ?? 'Fora do cálculo'}</Badge>
  if (r.situacao_pagamento === 'pago') return <Badge tone="success">Vigente · pago</Badge>
  if (r.situacao_pagamento === 'pendente') return <Badge tone="warning">Vigente · pagamento pendente</Badge>
  return <Badge tone="info">Vigente · em aberto</Badge>
}

/** Quantidades por unidade, nunca somadas entre unidades diferentes. */
export function QuantidadesPorUnidade({ itens }: { itens: Array<{ unidade: string; quantidade: number }> }) {
  if (!itens.length) return <span>—</span>
  return <>{itens.map((q) => `${q.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 6 })} ${q.unidade}`).join(' · ')}</>
}
