'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, LogOut, Menu as MenuIcon, RotateCcw, Search, Settings, UserRound } from 'lucide-react'
import { toast } from 'sonner'
import * as D from '@radix-ui/react-dialog'
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { Avatar } from '@/components/ui/misc'
import { SheetContent } from '@/components/ui/dialog'
import { repo } from '@/data'
import { useNotificacoes, useRepoMutation } from '@/data/hooks'
import { PERFIL_LABEL } from '@/lib/perfis'
import { relativo } from '@/lib/format'
import { sair } from '@/lib/sessao'
import { MODO_DEMONSTRACAO } from '@/data'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'
import { CommandPalette } from './CommandPalette'
import { NavContent } from './Sidebar'
import { ProfileSwitcher } from './ProfileSwitcher'

function Notificacoes() {
  const { data } = useNotificacoes()
  const marcar = useRepoMutation('marcarNotificacoesLidas')
  const naoLidas = (data ?? []).filter((n) => !n.lida).length
  const COR = { info: 'bg-sky-600', atencao: 'bg-amber-500', critico: 'bg-red-600' }
  return (
    <Menu>
      <MenuTrigger className="relative flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900" aria-label={`Notificações${naoLidas ? `, ${naoLidas} não lidas` : ''}`}>
        <Bell size={18} />
        {naoLidas > 0 && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand-500 ring-2 ring-white" aria-hidden />}
      </MenuTrigger>
      <MenuContent className="w-[340px] p-0">
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
          <p className="text-sm font-semibold text-zinc-900">Notificações</p>
          {naoLidas > 0 && (
            <button type="button" onClick={() => marcar.mutate([])} className="text-xs font-medium text-brand-700 hover:underline">
              Marcar todas como lidas
            </button>
          )}
        </div>
        <div className="max-h-[360px] overflow-y-auto p-1">
          {(data ?? []).length === 0 && <p className="px-3 py-8 text-center text-sm text-zinc-500">Nenhuma notificação.</p>}
          {(data ?? []).map((n) => (
            <MenuItem key={n.id} asChild className="items-start py-2.5">
              <Link href={n.href ?? '#'}>
                <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.lida ? 'bg-zinc-300' : COR[n.severidade])} aria-hidden />
                <span className="min-w-0">
                  <span className={cn('block text-[13px] leading-snug', n.lida ? 'text-zinc-600' : 'font-semibold text-zinc-900')}>{n.titulo}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-zinc-500">{n.descricao}</span>
                  <span className="mt-1 block text-[11px] text-zinc-500">{relativo(n.data)}</span>
                </span>
              </Link>
            </MenuItem>
          ))}
        </div>
      </MenuContent>
    </Menu>
  )
}

function UserMenu() {
  const router = useRouter()
  const qc = useQueryClient()
  const usuario = useAuthStore((s) => s.usuario)
  if (!usuario) return null

  async function restaurar() {
    await repo.restaurarDemo()
    qc.invalidateQueries()
    toast.success('Dados da demonstração restaurados', { description: 'Todas as alterações locais foram descartadas.' })
  }

  return (
    <Menu>
      <MenuTrigger className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-zinc-100" aria-label="Menu do usuário">
        <Avatar nome={usuario.nome} size="sm" />
        <span className="hidden text-left xl:block">
          <span className="block max-w-[140px] truncate text-[13px] font-semibold leading-tight text-zinc-900">{usuario.nome}</span>
          <span className="block text-[11px] leading-tight text-zinc-500">{PERFIL_LABEL[usuario.perfil]}</span>
        </span>
      </MenuTrigger>
      <MenuContent className="w-60">
        <MenuLabel>{usuario.nome}</MenuLabel>
        <MenuItem onSelect={() => router.push('/perfil')}>
          <UserRound size={16} /> Meu perfil
        </MenuItem>
        {usuario.perfil === 'GESTOR' && (
          <MenuItem onSelect={() => router.push('/configuracoes')}>
            <Settings size={16} /> Configurações
          </MenuItem>
        )}
        <MenuSeparator />
        {MODO_DEMONSTRACAO && (
          <MenuItem onSelect={restaurar}>
            <RotateCcw size={16} /> Restaurar dados da demo
          </MenuItem>
        )}
        <MenuItem
          destructive
          onSelect={async () => {
            await sair()
            qc.clear()
            router.push('/login')
          }}
        >
          <LogOut size={16} /> Sair
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}

export function Topbar() {
  const [buscaAberta, setBuscaAberta] = React.useState(false)
  const [menuAberto, setMenuAberto] = React.useState(false)

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setBuscaAberta((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-zinc-200 bg-white/90 px-4 backdrop-blur supports-[backdrop-filter]:bg-white/75 sm:px-6">
      <D.Root open={menuAberto} onOpenChange={setMenuAberto}>
        <D.Trigger className="-ml-1 flex h-9 w-9 items-center justify-center rounded-lg text-zinc-700 hover:bg-zinc-100 lg:hidden" aria-label="Abrir menu">
          <MenuIcon size={20} />
        </D.Trigger>
        <SheetContent title="Menu" side="left" hideHeader className="max-w-[288px] border-0 bg-zinc-950">
          <NavContent onNavigate={() => setMenuAberto(false)} />
        </SheetContent>
      </D.Root>

      <button
        type="button"
        onClick={() => setBuscaAberta(true)}
        className="flex h-9 min-w-0 flex-1 items-center gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-left text-sm text-zinc-500 transition-colors hover:border-zinc-300 hover:bg-white sm:max-w-md"
      >
        <Search size={16} aria-hidden />
        <span className="flex-1 truncate">Buscar obras, funcionários, medições</span>
        <kbd className="hidden rounded border border-zinc-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-zinc-500 sm:inline">Ctrl K</kbd>
      </button>
      <CommandPalette open={buscaAberta} onOpenChange={setBuscaAberta} />

      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        {MODO_DEMONSTRACAO && (
          <span className="hidden items-center rounded-md border border-brand-200 bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-800 md:inline-flex">Modo demonstração</span>
        )}
        <div className="hidden w-[180px] sm:block lg:hidden">
          <ProfileSwitcher variant="topbar" />
        </div>
        <Notificacoes />
        <UserMenu />
      </div>
    </header>
  )
}
