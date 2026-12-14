'use client'
import * as React from 'react'
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { ResumoFinanceiro } from '@brain-master/contracts'
import { brl } from '@/lib/format'
import { cn } from '@/lib/utils'
import { METRICAS_COMPARACAO, pctOuTraco, variacao } from './analise-financeira'

/** Demonstrativo do resultado em degraus: receita, custos diretos, lucro bruto, despesas, resultado antes dos impostos. */
export function DemonstrativoResultado({ r }: { r: ResumoFinanceiro }) {
  const linhas: Array<{ rotulo: string; valor: number; tipo: 'receita' | 'saida' | 'total' }> = [
    { rotulo: 'Receita medida', valor: r.receita_medida, tipo: 'receita' },
    { rotulo: 'Mão de obra (produção aprovada)', valor: -r.custo_mao_obra, tipo: 'saida' },
    { rotulo: 'Materiais', valor: -r.custo_materiais, tipo: 'saida' },
    { rotulo: 'Outros custos diretos', valor: -r.custo_outros_diretos, tipo: 'saida' },
    { rotulo: 'Lucro bruto', valor: r.lucro_bruto, tipo: 'total' },
    { rotulo: 'Despesas administrativas', valor: -r.despesas_administrativas, tipo: 'saida' },
    { rotulo: 'Despesas operacionais', valor: -r.despesas_operacionais, tipo: 'saida' },
    { rotulo: 'Resultado antes dos impostos', valor: r.resultado_antes_impostos, tipo: 'total' },
  ]
  return (
    <dl className="divide-y divide-zinc-100 text-[13px]">
      {linhas.map((l) => (
        <div key={l.rotulo} className={cn('flex items-center justify-between gap-3 px-5 py-2.5', l.tipo === 'total' && 'bg-zinc-50')}>
          <dt className={cn(l.tipo === 'saida' ? 'pl-3 text-zinc-600' : 'font-semibold text-zinc-900')}>{l.rotulo}</dt>
          <dd className={cn('num shrink-0 whitespace-nowrap text-right', l.tipo === 'total' ? 'font-semibold' : '', l.valor < 0 && l.tipo !== 'saida' ? 'text-red-700' : 'text-zinc-900')}>
            {l.tipo === 'saida' ? `- ${brl(Math.abs(l.valor))}` : brl(l.valor)}
            {l.rotulo === 'Lucro bruto' && <span className="ml-2 text-xs font-normal text-zinc-500">{pctOuTraco(r.margem_bruta)}</span>}
            {l.rotulo === 'Resultado antes dos impostos' && <span className="ml-2 text-xs font-normal text-zinc-500">{pctOuTraco(r.margem_antes_impostos)}</span>}
          </dd>
        </div>
      ))}
      <div className="flex items-center justify-between gap-3 px-5 py-2.5">
        <dt className="pl-3 text-zinc-600">Impostos</dt>
        <dd className="text-right text-xs text-zinc-500">não lançados · nenhuma alíquota é estimada</dd>
      </div>
    </dl>
  )
}

function Variacao({ atual, anterior, custo }: { atual: number; anterior: number; custo?: boolean }) {
  const v = variacao(atual, anterior)
  if (v === undefined) return <span className="text-xs text-zinc-500">sem base</span>
  const bom = custo ? v <= 0 : v >= 0
  const Icone = v === 0 ? Minus : v > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('num inline-flex items-center gap-0.5 text-xs font-semibold', bom ? 'text-emerald-700' : 'text-red-700')}>
      <Icone size={13} aria-hidden />
      {Math.abs(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
    </span>
  )
}

/** Comparação do período escolhido com o período anterior de mesmo tamanho. */
export function TabelaComparacao({ atual, anterior, rotuloAnterior }: { atual: ResumoFinanceiro; anterior: ResumoFinanceiro; rotuloAnterior: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[420px] text-[13px]">
        <thead>
          <tr className="border-y border-zinc-100 text-left text-xs text-zinc-500">
            <th className="px-5 py-2 font-medium">Indicador</th>
            <th className="px-2 py-2 text-right font-medium">Período</th>
            <th className="px-2 py-2 text-right font-medium" title={rotuloAnterior}>Anterior</th>
            <th className="px-5 py-2 text-right font-medium">Variação</th>
          </tr>
        </thead>
        <tbody>
          {METRICAS_COMPARACAO.map((m) => {
            const a = atual[m.chave] as number
            const b = anterior[m.chave] as number
            return (
              <tr key={m.chave} className="border-b border-zinc-100 last:border-0">
                <td className="px-5 py-2.5 text-zinc-800">{m.rotulo}</td>
                <td className="num px-2 py-2.5 text-right font-semibold text-zinc-900">{brl(a)}</td>
                <td className="num px-2 py-2.5 text-right text-zinc-600">{brl(b)}</td>
                <td className="px-5 py-2.5 text-right"><Variacao atual={a} anterior={b} custo={m.custo} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
