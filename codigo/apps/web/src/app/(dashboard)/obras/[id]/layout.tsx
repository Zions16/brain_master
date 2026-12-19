'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Archive, MoreHorizontal, Pencil, PauseCircle, PlayCircle, Plus } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { NavTabs } from '@/components/ui/tabs'
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from '@/components/ui/menu'
import { Skeleton } from '@/components/ui/misc'
import { ObraStatus } from '@/components/domain/status'
import { ErroCarregar } from '@/components/domain/shared'
import { useObra, useRepoMutation } from '@/data/hooks'
import { dataCurta } from '@/lib/format'
import { useAuthStore } from '@/store/auth'

import { MODO_DEMONSTRACAO } from '@/data'

export default function ObraLayout({ children, params }: { children: React.ReactNode; params: { id: string } }) {
  const pathname = usePathname()
  if (!MODO_DEMONSTRACAO && pathname === '/obras/' + params.id + '/servicos') {
    return <><Link className="mb-4 inline-block text-sm underline" href="/servicos">Todas as obras</Link>{children}</>
  }
  return <ObraComPainel params={params}>{children}</ObraComPainel>
}

function ObraComPainel({ children, params }: { children: React.ReactNode; params: { id: string } }) {
  const pathname = usePathname()
  const router = useRouter()
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const { data: o, isLoading, error } = useObra(params.id)
  const status = useRepoMutation('alterarStatusObra', { sucesso: (r) => `Obra marcada como ${r.status === 'ativa' ? 'em andamento' : r.status}` })
  const base = `/obras/${params.id}`

  if (pathname.endsWith('/editar')) return <>{children}</>
  if (error) return <ErroCarregar erro={error} />

  const abas =
    perfil === 'COMPRAS'
      ? [{ href: base, label: 'Visão geral', exact: true }]
      : [
          { href: base, label: 'Visão geral', exact: true },
          { href: `${base}/funcionarios`, label: 'Equipe', count: o?.equipe_ativa },
          { href: `${base}/servicos`, label: 'Serviços' },
          { href: `${base}/medicoes`, label: 'Medições', count: o?.pendentes_aprovacao || undefined },
          ...(perfil !== 'ENGENHEIRO' ? [{ href: `${base}/pagamentos`, label: 'Pagamentos' }] : []),
        ]

  return (
    <div className="animate-fade-in">
      {isLoading || !o ? (
        <div className="mb-6 space-y-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-8 w-96" />
          <Skeleton className="h-4 w-72" />
        </div>
      ) : (
        <PageHeader
          breadcrumbs={[{ label: perfil === 'ENGENHEIRO' ? 'Minhas obras' : 'Obras', href: '/obras' }, { label: o.nome }]}
          title={o.nome}
          description={`${o.endereco}, ${o.cidade}. Cliente: ${o.cliente}.`}
          meta={
            <>
              <ObraStatus status={o.status} />
              <span className="num text-xs text-zinc-500">
                {o.codigo} · {o.tipo} · {dataCurta(o.data_inicio)} a {dataCurta(o.data_prev_fim)} · Eng. {o.engenheiro_nome}
              </span>
            </>
          }
          actions={
            <>
              {(perfil === 'GESTOR' || perfil === 'ENGENHEIRO') && o.status === 'ativa' && (
                <Button asChild variant="primary">
                  <Link href={`/medicoes/nova?obra=${o.id}`}>
                    <Plus size={16} aria-hidden /> Nova medição
                  </Link>
                </Button>
              )}
              {perfil === 'GESTOR' && (
                <Menu>
                  <MenuTrigger asChild>
                    <Button variant="secondary" size="icon" aria-label="Mais ações da obra">
                      <MoreHorizontal size={18} />
                    </Button>
                  </MenuTrigger>
                  <MenuContent>
                    <MenuItem onSelect={() => router.push(`${base}/editar`)}>
                      <Pencil size={16} /> Editar dados da obra
                    </MenuItem>
                    <MenuSeparator />
                    {o.status === 'ativa' ? (
                      <MenuItem onSelect={() => status.mutate([o.id, 'pausada'])}>
                        <PauseCircle size={16} /> Pausar obra
                      </MenuItem>
                    ) : (
                      <MenuItem onSelect={() => status.mutate([o.id, 'ativa'])}>
                        <PlayCircle size={16} /> Retomar obra
                      </MenuItem>
                    )}
                    {o.status !== 'encerrada' && (
                      <MenuItem destructive onSelect={() => status.mutate([o.id, 'encerrada'])}>
                        <Archive size={16} /> Encerrar obra
                      </MenuItem>
                    )}
                  </MenuContent>
                </Menu>
              )}
            </>
          }
        />
      )}
      <NavTabs itens={abas} className="mb-6" />
      {children}
    </div>
  )
}
