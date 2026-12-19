'use client'
import * as React from 'react'
import * as Tip from '@radix-ui/react-tooltip'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { iniciais } from '@/lib/format'

// ── Skeleton ─────────────────────────────────────────────────────────────────
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden />
}

// ── Estado vazio ─────────────────────────────────────────────────────────────
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact,
}: {
  icon: React.ElementType
  title: string
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
  compact?: boolean
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'px-4 py-8' : 'px-6 py-14', className)}>
      <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-500">
        <Icon size={20} aria-hidden />
      </span>
      <p className="text-sm font-semibold text-zinc-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-zinc-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

// ── Avatar por iniciais (cor estável por nome) ───────────────────────────────
const AVATAR_TONS = ['bg-brand-100 text-brand-800', 'bg-sky-100 text-sky-800', 'bg-emerald-100 text-emerald-800', 'bg-violet-100 text-violet-700', 'bg-amber-100 text-amber-800', 'bg-zinc-200 text-zinc-700']
export function Avatar({ nome, size = 'md', className }: { nome: string; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  let h = 0
  for (const c of nome) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        AVATAR_TONS[h % AVATAR_TONS.length],
        size === 'sm' && 'h-7 w-7 text-[11px]',
        size === 'md' && 'h-9 w-9 text-xs',
        size === 'lg' && 'h-14 w-14 text-base',
        className,
      )}
      aria-hidden
    >
      {iniciais(nome)}
    </span>
  )
}

// ── Barra de progresso ───────────────────────────────────────────────────────
export function Progress({ value, tone = 'brand', className, label }: { value: number; tone?: 'brand' | 'dark' | 'success' | 'warning' | 'danger'; className?: string; label?: string }) {
  const cor = { brand: 'bg-brand-500', dark: 'bg-zinc-800', success: 'bg-emerald-600', warning: 'bg-amber-500', danger: 'bg-red-600' }[tone]
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-zinc-100', className)} role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn('h-full rounded-full transition-[width] duration-500 ease-out', cor)} style={{ width: `${v}%` }} />
    </div>
  )
}

// ── Controle segmentado ──────────────────────────────────────────────────────
export function Segmented<T extends string>({ value, onChange, options, className, label }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string }>; className?: string; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex rounded-lg border border-zinc-200 bg-zinc-100 p-0.5', className)}>
      {options.map((o) => {
        const ativo = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={ativo}
            onClick={() => onChange(o.value)}
            className={cn(
              'rounded-md px-3 py-1.5 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-150',
              ativo ? 'bg-white text-zinc-900 shadow-card' : 'text-zinc-600 hover:text-zinc-900',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

// ── Busca ────────────────────────────────────────────────────────────────────
export function SearchInput({ value, onChange, placeholder, className, label }: { value: string; onChange: (v: string) => void; placeholder: string; className?: string; label: string }) {
  return (
    <div className={cn('relative', className)}>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-9 w-full rounded-lg border border-zinc-300 bg-white pl-9 pr-8 text-sm text-zinc-900 shadow-card placeholder:text-zinc-500 hover:border-zinc-400 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/15 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-zinc-500 hover:text-zinc-900" aria-label="Limpar busca">
          <X size={14} />
        </button>
      )}
    </div>
  )
}

// ── Paginação ────────────────────────────────────────────────────────────────
export function usePaginacao<T>(itens: T[], porPagina = 12) {
  const [pagina, setPagina] = React.useState(1)
  const total = Math.max(1, Math.ceil(itens.length / porPagina))
  const atual = Math.min(pagina, total)
  React.useEffect(() => {
    if (pagina > total) setPagina(total)
  }, [pagina, total])
  return {
    pagina: atual,
    total,
    setPagina,
    fatia: itens.slice((atual - 1) * porPagina, atual * porPagina),
    inicio: itens.length ? (atual - 1) * porPagina + 1 : 0,
    fim: Math.min(atual * porPagina, itens.length),
    quantidade: itens.length,
  }
}

export function Pagination({ pagina, total, setPagina, inicio, fim, quantidade, rotulo = 'registros' }: { pagina: number; total: number; setPagina: (p: number) => void; inicio: number; fim: number; quantidade: number; rotulo?: string }) {
  if (quantidade === 0) return null
  return (
    <div className="flex items-center justify-between gap-3 border-t border-zinc-100 px-4 py-3 text-[13px] text-zinc-600">
      <p className="num">
        {inicio} a {fim} de {quantidade} {rotulo}
      </p>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => setPagina(pagina - 1)} disabled={pagina <= 1} className="rounded-md p-1.5 hover:bg-zinc-100 disabled:opacity-40" aria-label="Página anterior">
          <ChevronLeft size={16} />
        </button>
        <span className="num px-2 font-medium text-zinc-800">
          {pagina} / {total}
        </span>
        <button type="button" onClick={() => setPagina(pagina + 1)} disabled={pagina >= total} className="rounded-md p-1.5 hover:bg-zinc-100 disabled:opacity-40" aria-label="Próxima página">
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}

// ── Tooltip ──────────────────────────────────────────────────────────────────
export function Tooltip({ content, children, side = 'top' }: { content: React.ReactNode; children: React.ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  return (
    <Tip.Root delayDuration={250}>
      <Tip.Trigger asChild>{children}</Tip.Trigger>
      <Tip.Portal>
        <Tip.Content
          side={side}
          sideOffset={6}
          className="z-50 max-w-xs origin-[var(--radix-tooltip-content-transform-origin)] rounded-md bg-zinc-900 px-2.5 py-1.5 text-xs leading-snug text-white shadow-pop data-[state=delayed-open]:animate-pop-in"
        >
          {content}
        </Tip.Content>
      </Tip.Portal>
    </Tip.Root>
  )
}
export const TooltipProvider = Tip.Provider

// ── Lista de definição (rótulo/valor) ────────────────────────────────────────
export function DescList({ itens, className, cols = 2 }: { itens: Array<{ label: string; value: React.ReactNode }>; className?: string; cols?: 1 | 2 | 3 }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4', cols === 2 && 'sm:grid-cols-2', cols === 3 && 'sm:grid-cols-3', className)}>
      {itens.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-xs font-medium text-zinc-500">{i.label}</dt>
          <dd className="mt-0.5 truncate text-sm font-medium text-zinc-900">{i.value}</dd>
        </div>
      ))}
    </dl>
  )
}
