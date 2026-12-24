'use client'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { ChevronRight, Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'
import { EmptyState, Pagination, Skeleton, usePaginacao } from './misc'

export interface Column<T> {
  key: string
  header: React.ReactNode
  cell: (row: T) => React.ReactNode
  align?: 'left' | 'right' | 'center'
  className?: string
  /** some no layout em cartões (mobile) */
  hideOnMobile?: boolean
  /** rótulo usado no cartão mobile */
  mobileLabel?: string
}

interface DataTableProps<T> {
  rows: T[] | undefined
  columns: Column<T>[]
  rowKey: (row: T) => string
  loading?: boolean
  href?: (row: T) => string | undefined
  onRowClick?: (row: T) => void
  rowClassName?: (row: T) => string | undefined
  empty?: { title: string; description?: string; icon?: React.ElementType; action?: React.ReactNode }
  /** título do cartão mobile (padrão: primeira coluna) */
  mobileTitle?: (row: T) => React.ReactNode
  porPagina?: number
  rotulo?: string
  caption?: string
  dense?: boolean
}

/**
 * Tabela responsiva: tabela real em ≥ md; lista de cartões no celular
 * (não comprime colunas). Paginação demonstrativa no cliente.
 */
export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading,
  href,
  onRowClick,
  rowClassName,
  empty,
  mobileTitle,
  porPagina = 12,
  rotulo,
  caption,
  dense,
}: DataTableProps<T>) {
  const router = useRouter()
  const pag = usePaginacao(rows ?? [], porPagina)
  const clicavel = !!href || !!onRowClick
  const abrir = (r: T) => {
    if (onRowClick) return onRowClick(r)
    const h = href?.(r)
    if (h) router.push(h)
  }

  if (loading || !rows) {
    return (
      <div className="divide-y divide-zinc-100" aria-busy>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="ml-auto h-3.5 w-20" />
          </div>
        ))}
      </div>
    )
  }

  if (rows.length === 0) {
    return <EmptyState icon={empty?.icon ?? Inbox} title={empty?.title ?? 'Nenhum registro encontrado'} description={empty?.description} action={empty?.action} />
  }

  const [primeira, ...resto] = columns
  const alinhar = (a?: string) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left')

  return (
    <div>
      {/* Desktop / tablet */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50/80">
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn('whitespace-nowrap px-4 py-2.5 text-xs font-semibold text-zinc-600', alinhar(c.align), c.className)}>
                  {c.header}
                </th>
              ))}
              {clicavel && <th className="w-8" aria-hidden />}
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {pag.fatia.map((r) => (
              <tr
                key={rowKey(r)}
                onClick={clicavel ? () => abrir(r) : undefined}
                className={cn('group transition-colors', clicavel && 'cursor-pointer hover:bg-zinc-50', rowClassName?.(r))}
              >
                {columns.map((c) => (
                  <td key={c.key} className={cn('px-4 text-zinc-700', dense ? 'py-2' : 'py-3', alinhar(c.align), c.className)}>
                    {c.cell(r)}
                  </td>
                ))}
                {clicavel && (
                  <td className="pr-3 text-zinc-400">
                    <ChevronRight size={16} className="transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-zinc-600" aria-hidden />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Celular: cartões */}
      <ul className="divide-y divide-zinc-100 md:hidden">
        {pag.fatia.map((r) => {
          const conteudo = (
            <>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-zinc-900">{mobileTitle ? mobileTitle(r) : primeira.cell(r)}</div>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
                  {resto
                    .filter((c) => !c.hideOnMobile)
                    .map((c) => (
                      <div key={c.key} className="min-w-0">
                        <dt className="text-[11px] font-medium text-zinc-500">{c.mobileLabel ?? c.header}</dt>
                        <dd className="truncate text-[13px] text-zinc-800">{c.cell(r)}</dd>
                      </div>
                    ))}
                </dl>
              </div>
              {clicavel && <ChevronRight size={16} className="mt-0.5 shrink-0 text-zinc-400" aria-hidden />}
            </>
          )
          return (
            <li key={rowKey(r)} className={rowClassName?.(r)}>
              {clicavel ? (
                <button type="button" onClick={() => abrir(r)} className="flex w-full items-start gap-3 px-4 py-3.5 text-left active:bg-zinc-50">
                  {conteudo}
                </button>
              ) : (
                <div className="flex items-start gap-3 px-4 py-3.5">{conteudo}</div>
              )}
            </li>
          )
        })}
      </ul>

      {pag.total > 1 && <Pagination {...pag} rotulo={rotulo} />}
    </div>
  )
}
