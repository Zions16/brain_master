import * as React from 'react'
import Link from 'next/link'
import { ArrowDownRight, ArrowUpRight, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Skeleton } from './misc'

interface StatProps {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
  icon?: React.ElementType
  /** variação percentual vs. período de comparação */
  delta?: { valor: number; rotulo: string; inverter?: boolean }
  emphasis?: boolean
  loading?: boolean
  className?: string
  footer?: React.ReactNode
  /** card clicável: abre o detalhamento do indicador */
  href?: string
}

/** Indicador (KPI). `emphasis` = campo escuro de destaque, um por grupo. */
export function Stat({ label, value, hint, icon: Icon, delta, emphasis, loading, className, footer, href }: StatProps) {
  const positivo = delta ? (delta.inverter ? delta.valor <= 0 : delta.valor >= 0) : true
  const classe = cn(
    'relative flex flex-col overflow-hidden rounded-xl border p-5',
    emphasis ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-200 bg-white shadow-card',
    href && 'outline-none transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2',
    href && !emphasis && 'hover:border-zinc-300',
    className,
  )
  const conteudo = (
    <>
      {emphasis && <span className="absolute inset-x-0 top-0 h-1 bg-brand-500" aria-hidden />}
      <div className="flex items-center justify-between gap-3">
        <p className={cn('text-[13px] font-medium', emphasis ? 'text-zinc-300' : 'text-zinc-600')}>{label}</p>
        {Icon && (
          <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', emphasis ? 'bg-white/10 text-brand-300' : 'bg-zinc-100 text-zinc-600')}>
            <Icon size={16} aria-hidden />
          </span>
        )}
      </div>
      {loading ? (
        <Skeleton className={cn('mt-3 h-8 w-32', emphasis && 'opacity-20')} />
      ) : (
        <p className={cn('num mt-2 text-[26px] font-semibold leading-tight tracking-tight', emphasis ? 'text-white' : 'text-zinc-900')}>{value}</p>
      )}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {delta && !loading && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 font-semibold',
              emphasis ? (positivo ? 'text-emerald-300' : 'text-red-300') : positivo ? 'text-emerald-700' : 'text-red-700',
            )}
          >
            {delta.valor >= 0 ? <ArrowUpRight size={14} aria-hidden /> : <ArrowDownRight size={14} aria-hidden />}
            {Math.abs(delta.valor).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
          </span>
        )}
        {(delta?.rotulo || hint) && <span className={emphasis ? 'text-zinc-400' : 'text-zinc-500'}>{delta?.rotulo ?? hint}</span>}
      </div>
      {footer && <div className={cn('mt-4 border-t pt-3', emphasis ? 'border-white/10' : 'border-zinc-100')}>{footer}</div>}
      {href && (
        <span className={cn('mt-auto inline-flex items-center gap-0.5 pt-3 text-xs font-semibold', emphasis ? 'text-brand-300' : 'text-brand-700')}>
          Ver detalhes <ChevronRight size={14} aria-hidden />
        </span>
      )}
    </>
  )
  return href ? (
    <Link href={href} className={classe}>
      {conteudo}
    </Link>
  ) : (
    <div className={classe}>{conteudo}</div>
  )
}
