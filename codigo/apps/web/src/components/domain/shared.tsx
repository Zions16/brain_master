'use client'
import * as React from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowRight, Banknote, Building2, CheckCircle2, ClipboardCheck, GitCompareArrows, ListChecks, Ruler, UserPlus, Wrench, XCircle, type LucideIcon } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import type { AtividadeRecente } from '@/data/types'
import { relativo } from '@/lib/format'
import { cn } from '@/lib/utils'

const ICONE_ATIVIDADE: Record<AtividadeRecente['tipo'], { icon: LucideIcon; cls: string }> = {
  medicao: { icon: Ruler, cls: 'bg-zinc-100 text-zinc-700' },
  aprovacao: { icon: ClipboardCheck, cls: 'bg-emerald-50 text-emerald-700' },
  correcao: { icon: GitCompareArrows, cls: 'bg-violet-50 text-violet-700' },
  pagamento: { icon: Banknote, cls: 'bg-sky-50 text-sky-800' },
  obra: { icon: Building2, cls: 'bg-brand-50 text-brand-700' },
  funcionario: { icon: UserPlus, cls: 'bg-zinc-100 text-zinc-700' },
  fechamento: { icon: ListChecks, cls: 'bg-brand-50 text-brand-700' },
  servico: { icon: Wrench, cls: 'bg-zinc-100 text-zinc-700' },
}

export function AtividadeLista({ itens, loading }: { itens?: AtividadeRecente[]; loading?: boolean }) {
  if (loading || !itens) {
    return (
      <div className="space-y-4 p-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3 w-4/5" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    )
  }
  if (itens.length === 0) return <EmptyState icon={Ruler} title="Sem atividade recente" compact />
  return (
    <ol className="relative px-5 py-4">
      {itens.map((a, i) => {
        const { icon: Icon, cls } = ICONE_ATIVIDADE[a.tipo]
        const corpo = (
          <>
            <span className={cn('relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', cls)}>
              <Icon size={15} aria-hidden />
            </span>
            <span className="min-w-0 pb-4">
              <span className="block text-[13px] leading-snug text-zinc-800">{a.descricao}</span>
              <span className="mt-0.5 block text-xs text-zinc-500">
                {a.autor} · {relativo(a.data)}
              </span>
            </span>
          </>
        )
        return (
          <li key={a.id} className="relative flex gap-3">
            {i < itens.length - 1 && <span className="absolute left-4 top-8 h-[calc(100%-2rem)] w-px bg-zinc-200" aria-hidden />}
            {a.href ? (
              <Link href={a.href} className="flex gap-3 rounded-md hover:[&_span.block:first-child]:underline">
                {corpo}
              </Link>
            ) : (
              <div className="flex gap-3">{corpo}</div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function AlertaLista({ itens }: { itens: Array<{ id: string; titulo: string; descricao: string; href: string; severidade: 'atencao' | 'critico' | 'info' }> }) {
  if (itens.length === 0) return <EmptyState icon={CheckCircle2} title="Nenhum alerta" description="Tudo em dia nas obras." compact />
  const COR = {
    critico: { icon: XCircle, cls: 'text-red-700 bg-red-50' },
    atencao: { icon: AlertTriangle, cls: 'text-amber-800 bg-amber-50' },
    info: { icon: Building2, cls: 'text-sky-800 bg-sky-50' },
  }
  return (
    <ul className="divide-y divide-zinc-100">
      {itens.map((a) => {
        const { icon: Icon, cls } = COR[a.severidade]
        return (
          <li key={a.id}>
            <Link href={a.href} className="group flex gap-3 px-5 py-3.5 transition-colors hover:bg-zinc-50">
              <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md', cls)}>
                <Icon size={15} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold leading-snug text-zinc-900">{a.titulo}</span>
                <span className="mt-0.5 block text-xs leading-snug text-zinc-600">{a.descricao}</span>
              </span>
              <ArrowRight size={15} className="mt-1 shrink-0 text-zinc-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-zinc-700" aria-hidden />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function CardLoading({ altura = 'h-64' }: { altura?: string }) {
  return (
    <Card>
      <div className="space-y-3 p-5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className={altura} />
      </div>
    </Card>
  )
}

export function ErroCarregar({ erro }: { erro: Error | null }) {
  return (
    <Card>
      <EmptyState icon={AlertTriangle} title="Não foi possível carregar" description={erro?.message ?? 'Tente novamente em instantes.'} />
    </Card>
  )
}

export function QuickLink({ href, icon: Icon, titulo, sub, destaque }: { href: string; icon: LucideIcon; titulo: string; sub?: string; destaque?: boolean }) {
  return (
    <Link href={href} className={cn('group flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-[border-color,background-color] duration-150', destaque ? 'border-brand-300 bg-brand-50/70 hover:border-brand-500' : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50')}>
      <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', destaque ? 'bg-brand-500 text-zinc-950' : 'bg-zinc-100 text-zinc-700')}>
        <Icon size={16} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold text-zinc-900">{titulo}</span>
        {sub && <span className="block truncate text-xs text-zinc-500">{sub}</span>}
      </span>
      <ArrowRight size={15} className="shrink-0 text-zinc-400 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden />
    </Link>
  )
}

export { CardHeader }
