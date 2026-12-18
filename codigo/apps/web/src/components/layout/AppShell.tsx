'use client'
import * as React from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Lock, MoreHorizontal } from 'lucide-react'
import * as D from '@radix-ui/react-dialog'
import { Button } from '@/components/ui/button'
import { EmptyState, Skeleton } from '@/components/ui/misc'
import { SheetContent } from '@/components/ui/dialog'
import { HOME_POR_PERFIL, NAV, PERFIL_LABEL, podeAcessar } from '@/lib/perfis'
import { useAuthStore } from '@/store/auth'
import { MODO_DEMONSTRACAO } from '@/data'
import { carregarPerfil } from '@/lib/sessao'
import { cn } from '@/lib/utils'
import { NavContent, Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import type { Perfil } from '@/data/types'

/** Navegação inferior no celular: os 4 destinos principais do perfil + "Mais". */
function MobileNav() {
  const pathname = usePathname()
  const [aberto, setAberto] = React.useState(false)
  const perfil = (useAuthStore((s) => s.usuario?.perfil) ?? 'GESTOR') as Perfil
  const todos = NAV[perfil].flatMap((g) => g.itens)
  const principais = todos.slice(0, 4)
  const hrefs = todos.map((i) => i.href)
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Navegação principal">
      <ul className="grid grid-cols-5">
        {principais.map((it) => {
          const on = pathname === it.href || (pathname.startsWith(it.href + '/') && !hrefs.some((h) => h !== it.href && h.startsWith(it.href + '/') && pathname.startsWith(h)))
          return (
            <li key={it.href}>
              <Link href={it.href} aria-current={on ? 'page' : undefined} className={cn('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium', on ? 'text-zinc-900' : 'text-zinc-500')}>
                <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', on && 'bg-brand-100 text-brand-800')}>
                  <it.icon size={19} aria-hidden />
                </span>
                <span className="max-w-full truncate px-1">{it.label}</span>
              </Link>
            </li>
          )
        })}
        <li>
          <D.Root open={aberto} onOpenChange={setAberto}>
            <D.Trigger className="flex h-16 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-zinc-500">
              <span className="flex h-7 w-12 items-center justify-center">
                <MoreHorizontal size={19} aria-hidden />
              </span>
              Mais
            </D.Trigger>
            <SheetContent title="Menu" side="left" hideHeader className="max-w-[288px] border-0 bg-zinc-950">
              <NavContent onNavigate={() => setAberto(false)} />
            </SheetContent>
          </D.Root>
        </li>
      </ul>
    </nav>
  )
}

function SemAcesso({ perfil }: { perfil: Perfil }) {
  return (
    <div className="mx-auto max-w-lg pt-10">
      <EmptyState
        icon={Lock}
        title={`O perfil ${PERFIL_LABEL[perfil]} não acessa esta área`}
        description={MODO_DEMONSTRACAO ? 'Na demonstração, cada perfil vê apenas o menu e as telas pertinentes. No produto, essa restrição também é aplicada pela API.' : 'Esta área não faz parte das permissões do seu perfil.'}
        action={
          <Button asChild variant="dark">
            <Link href={HOME_POR_PERFIL[perfil]}>Ir para o início</Link>
          </Button>
        }
      />
    </div>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const hidratado = useAuthStore((s) => s._hasHydrated)
  const usuario = useAuthStore((s) => s.usuario)
  // modo api: o perfil vem do servidor (sessão real); o que está no navegador não basta
  const [verificado, setVerificado] = React.useState(MODO_DEMONSTRACAO)

  React.useEffect(() => {
    if (MODO_DEMONSTRACAO) return
    let ativo = true
    carregarPerfil().finally(() => ativo && setVerificado(true))
    return () => {
      ativo = false
    }
  }, [])

  React.useEffect(() => {
    if (!verificado) return
    if (hidratado && !usuario) {
      if (MODO_DEMONSTRACAO) document.cookie = 'bm_token=; path=/; max-age=0; samesite=lax'
      router.replace('/login')
    }
    // o middleware manda sessões já abertas para /dashboard: cada perfil tem seu próprio início
    if (usuario && pathname === '/dashboard' && usuario.perfil !== 'GESTOR') router.replace(HOME_POR_PERFIL[usuario.perfil])
  }, [verificado, hidratado, usuario, router, pathname])

  if (!verificado || !hidratado || !usuario) {
    return (
      <div className="flex min-h-[100dvh]">
        <div className="hidden w-64 bg-zinc-950 lg:block" />
        <div className="flex-1 space-y-4 p-8">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  const permitido = podeAcessar(usuario.perfil, pathname)

  return (
    <div className="min-h-[100dvh]">
      <a href="#conteudo" className="sr-only z-50 rounded-md bg-white px-3 py-2 text-sm font-semibold focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Pular para o conteúdo
      </a>
      <Sidebar />
      <div className="lg:pl-64 print:pl-0">
        <Topbar />
        <main id="conteudo" className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-6 sm:px-6 md:pb-12 lg:px-8 lg:pt-8">
          {permitido ? children : <SemAcesso perfil={usuario.perfil} />}
        </main>
      </div>
      <MobileNav />
    </div>
  )
}
