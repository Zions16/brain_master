'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { HardHat } from 'lucide-react'
import { usePendencias } from '@/data/hooks'
import { HOME_POR_PERFIL, NAV, NAV_CONTA, type NavItem } from '@/lib/perfis'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'
import { ProfileSwitcher } from './ProfileSwitcher'
import type { Perfil } from '@/data/types'

export function BrandMark({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-zinc-950">
        <HardHat size={16} strokeWidth={2.25} aria-hidden />
      </span>
      {!compact && (
        <span className="font-display text-[15px] font-bold tracking-tight text-white">
          Brain<span className="text-brand-400">Master</span>
        </span>
      )}
    </div>
  )
}

function ativo(pathname: string, href: string, todos: string[]) {
  if (pathname === href) return true
  if (!pathname.startsWith(href + '/')) return false
  // não marca o pai se um irmão mais específico também casa (ex.: /financeiro vs /financeiro/folha)
  return !todos.some((h) => h !== href && h.startsWith(href + '/') && (pathname === h || pathname.startsWith(h + '/')))
}

function Item({ item, pathname, todos, onNavigate, contador }: { item: NavItem; pathname: string; todos: string[]; onNavigate?: () => void; contador?: number }) {
  const on = ativo(pathname, item.href, todos)
  const Icon = item.icon
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={on ? 'page' : undefined}
      className={cn(
        'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors duration-150',
        on ? 'bg-white/[0.08] text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100',
      )}
    >
      {on && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-brand-500" aria-hidden />}
      <Icon size={17} className={cn('shrink-0', on ? 'text-brand-400' : 'text-zinc-500 group-hover:text-zinc-300')} aria-hidden />
      <span className="flex-1 truncate">{item.label}</span>
      {item.fase2 && <span className="rounded border border-white/15 px-1.5 text-[10px] font-semibold text-zinc-400">Fase 2</span>}
      {!!contador && <span className="num rounded-full bg-brand-500 px-1.5 text-[11px] font-bold text-zinc-950">{contador}</span>}
    </Link>
  )
}

export function NavContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()
  const usuario = useAuthStore((s) => s.usuario)
  const perfil = (usuario?.perfil ?? 'GESTOR') as Perfil
  const grupos = NAV[perfil]
  const todos = grupos.flatMap((g) => g.itens.map((i) => i.href))
  const { data: pend } = usePendencias()

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Link href={HOME_POR_PERFIL[perfil]} onClick={onNavigate} aria-label="Início">
          <BrandMark />
        </Link>
      </div>

      <nav className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 pb-4 pt-2" aria-label="Menu principal">
        {grupos.map((g, i) => (
          <div key={g.titulo ?? i}>
            {g.titulo && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-400">{g.titulo}</p>}
            <div className="space-y-0.5">
              {g.itens.map((it) => (
                <Item key={it.href} item={it} pathname={pathname} todos={todos} onNavigate={onNavigate} contador={it.badge === 'aprovacoes' ? pend?.aprovacoes : undefined} />
              ))}
            </div>
          </div>
        ))}
        <div className="space-y-0.5 border-t border-white/[0.06] pt-4">
          {NAV_CONTA.map((it) => (
            <Item key={it.href} item={it} pathname={pathname} todos={[]} onNavigate={onNavigate} />
          ))}
        </div>
      </nav>

      <div className="shrink-0 border-t border-white/[0.06] p-3">
        <ProfileSwitcher />
      </div>
    </div>
  )
}

export function Sidebar() {
  return (
    <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 bg-zinc-950 lg:block">
      <NavContent />
    </aside>
  )
}
