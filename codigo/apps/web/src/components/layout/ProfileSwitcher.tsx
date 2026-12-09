'use client'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Check, ChevronsUpDown, FlaskConical } from 'lucide-react'
import { toast } from 'sonner'
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { HOME_POR_PERFIL, PERFIL_DESCRICAO, PERFIL_LABEL, PERFIS, USUARIO_DEMO } from '@/lib/perfis'
import { entrarComoPerfil } from '@/lib/sessao-demo'
import { MODO_DEMONSTRACAO } from '@/data'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'
import type { Perfil } from '@/data/types'

/**
 * Seletor de perfil da DEMONSTRAÇÃO. Troca a experiência visual entre os 5 perfis.
 * Não representa autenticação nem controle de acesso real.
 */
export function ProfileSwitcher({ variant = 'sidebar' }: { variant?: 'sidebar' | 'topbar' }) {
  // trocar de perfil sem login só existe na demonstração
  if (!MODO_DEMONSTRACAO) return null
  const router = useRouter()
  const qc = useQueryClient()
  const usuario = useAuthStore((s) => s.usuario)
  const atual = (usuario?.perfil ?? 'GESTOR') as Perfil

  function trocar(p: Perfil) {
    if (p === atual) return
    entrarComoPerfil(p)
    qc.clear()
    router.push(HOME_POR_PERFIL[p])
    toast(`Visualizando como ${PERFIL_LABEL[p]}`, { description: `${USUARIO_DEMO[p].nome}. Troca de perfil apenas demonstrativa.` })
  }

  return (
    <Menu>
      <MenuTrigger
        className={cn(
          'group flex w-full items-center gap-2.5 rounded-lg text-left transition-colors',
          variant === 'sidebar'
            ? 'border border-white/10 bg-white/[0.04] px-3 py-2.5 hover:bg-white/[0.08]'
            : 'border border-zinc-200 bg-white px-2.5 py-1.5 shadow-card hover:border-zinc-300',
        )}
        aria-label="Trocar perfil da demonstração"
      >
        <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-md', variant === 'sidebar' ? 'bg-brand-500 text-zinc-950' : 'bg-brand-50 text-brand-700')}>
          <FlaskConical size={14} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn('block text-[11px] font-medium', variant === 'sidebar' ? 'text-zinc-400' : 'text-zinc-500')}>Ver como</span>
          <span className={cn('block truncate text-[13px] font-semibold', variant === 'sidebar' ? 'text-white' : 'text-zinc-900')}>{PERFIL_LABEL[atual]}</span>
        </span>
        <ChevronsUpDown size={14} className={variant === 'sidebar' ? 'text-zinc-400' : 'text-zinc-500'} aria-hidden />
      </MenuTrigger>
      <MenuContent align={variant === 'sidebar' ? 'start' : 'end'} side={variant === 'sidebar' ? 'top' : 'bottom'} className="w-[300px]">
        <MenuLabel>Perfil da demonstração</MenuLabel>
        {PERFIS.map((p) => (
          <MenuItem key={p} onSelect={() => trocar(p)} className="items-start py-2.5">
            <span className="mt-0.5 flex h-4 w-4 items-center justify-center">{p === atual && <Check size={15} className="!text-brand-700" aria-hidden />}</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-zinc-900">
                {PERFIL_LABEL[p]} <span className="font-normal text-zinc-500">· {USUARIO_DEMO[p].nome.split(' ')[0]}</span>
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-zinc-500">{PERFIL_DESCRICAO[p]}</span>
            </span>
          </MenuItem>
        ))}
        <MenuSeparator />
        <p className="px-2.5 py-2 text-[11px] leading-snug text-zinc-500">Somente demonstração. Não é login nem controle de acesso real.</p>
      </MenuContent>
    </Menu>
  )
}
