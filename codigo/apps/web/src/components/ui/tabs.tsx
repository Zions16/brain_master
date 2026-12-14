'use client'
import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import * as T from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

const listaBase = 'scrollbar-thin -mb-px flex gap-1 overflow-x-auto border-b border-zinc-200'
const itemBase =
  'relative inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap px-3 text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900 after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-transparent after:transition-colors'
const itemAtivo = 'text-zinc-900 after:bg-brand-500'

/** Abas em páginas (estado local). */
export const Tabs = T.Root

export function TabsList({ className, ...props }: React.ComponentPropsWithoutRef<typeof T.List>) {
  return <T.List className={cn(listaBase, className)} {...props} />
}

export function TabsTrigger({ className, ...props }: React.ComponentPropsWithoutRef<typeof T.Trigger>) {
  return <T.Trigger className={cn(itemBase, 'data-[state=active]:text-zinc-900 data-[state=active]:after:bg-brand-500', className)} {...props} />
}

export function TabsContent({ className, ...props }: React.ComponentPropsWithoutRef<typeof T.Content>) {
  return <T.Content className={cn('pt-5 focus-visible:outline-none data-[state=active]:animate-fade-in', className)} {...props} />
}

/** Abas de navegação entre rotas (ex.: seções de uma obra). */
export function NavTabs({ itens, className, query }: { itens: Array<{ href: string; label: string; count?: number; exact?: boolean }>; className?: string; /** query string mantida nos links (ex.: filtros) */ query?: string }) {
  const pathname = usePathname()
  return (
    <nav className={cn(listaBase, className)} aria-label="Seções">
      {itens.map((it) => {
        const ativo = it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(it.href + '/')
        return (
          <Link key={it.href} href={query ? `${it.href}?${query}` : it.href} className={cn(itemBase, ativo && itemAtivo)} aria-current={ativo ? 'page' : undefined}>
            {it.label}
            {it.count !== undefined && (
              <span className={cn('rounded-full px-1.5 text-[11px] font-semibold', ativo ? 'bg-brand-100 text-brand-800' : 'bg-zinc-100 text-zinc-600')}>{it.count}</span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
