'use client'
import { MODO_DEMONSTRACAO } from '@/data'
import { AvancoApi } from '@/components/domain/AvancoApi'
import * as React from 'react'
import Link from 'next/link'
import { Building2, CalendarClock, MapPin, Plus, Users } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState, Progress, SearchInput, Segmented, Skeleton } from '@/components/ui/misc'
import { ObraStatus } from '@/components/domain/status'
import { ErroCarregar } from '@/components/domain/shared'
import { useObras } from '@/data/hooks'
import type { ObraResumo } from '@/data'
import { brl, brlCompact, dataCurta } from '@/lib/format'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'

type Filtro = 'todas' | 'ativa' | 'pausada' | 'encerrada'

function ObraCard({ o, valores }: { o: ObraResumo; valores: boolean }) {
  const atraso = o.status === 'ativa' && o.progresso_prazo - o.avanco_fisico > 15
  return (
    <Link href={`/obras/${o.id}`} className="group flex min-w-0 flex-col rounded-xl border border-zinc-200 bg-white p-5 shadow-card transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-pop">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="num text-xs font-semibold text-zinc-500">{o.codigo}</p>
          <h3 className="mt-0.5 truncate text-[15px] font-semibold text-zinc-900 group-hover:underline group-hover:underline-offset-2">{o.nome}</h3>
        </div>
        <ObraStatus status={o.status} />
      </div>
      <p className="mt-2 flex items-center gap-1.5 truncate text-[13px] text-zinc-600">
        <MapPin size={14} className="shrink-0 text-zinc-400" aria-hidden /> {o.cidade} · {o.cliente}
      </p>
      <div className="mt-4">
        <div className="mb-1.5 flex items-baseline justify-between text-xs">
          <span className="text-zinc-600">Avanço físico</span>
          <span className="num font-semibold text-zinc-900">{o.avanco_fisico}%</span>
        </div>
        <Progress value={o.avanco_fisico} tone={o.status === 'pausada' ? 'warning' : o.status === 'encerrada' ? 'dark' : 'brand'} label={`Avanço físico de ${o.nome}`} />
        <p className={cn('mt-1.5 text-xs', atraso ? 'font-semibold text-red-700' : 'text-zinc-500')}>
          {o.status === 'encerrada' ? `Encerrada em ${dataCurta(o.data_prev_fim)}` : atraso ? `Atrás do cronograma: ${o.progresso_prazo}% do prazo decorrido` : `${o.progresso_prazo}% do prazo decorrido`}
        </p>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-zinc-100 pt-4">
        <div>
          <dt className="flex items-center gap-1 text-[11px] font-medium text-zinc-500"><Users size={12} aria-hidden /> Equipe</dt>
          <dd className="num mt-0.5 text-sm font-semibold text-zinc-900">{o.equipe_ativa}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-1 text-[11px] font-medium text-zinc-500"><CalendarClock size={12} aria-hidden /> Prazo</dt>
          <dd className="num mt-0.5 text-sm font-semibold text-zinc-900">{o.dias_restantes > 0 ? `${o.dias_restantes} dias` : 'Concluído'}</dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-zinc-500">{valores ? 'Produzido' : 'Medições'}</dt>
          <dd className="num mt-0.5 text-sm font-semibold text-zinc-900">{valores ? brlCompact(o.total_produzido) : o.total_medicoes}</dd>
        </div>
      </dl>
    </Link>
  )
}

export default function ObrasPage() {
  const u = useAuthStore((s) => s.usuario)
  return !MODO_DEMONSTRACAO ? <AvancoApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil} /> : <ObrasDemo />
}

function ObrasDemo() {
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const valores = perfil === 'GESTOR' || perfil === 'FINANCEIRO' || perfil === 'ENGENHEIRO'
  const { data, isLoading, error } = useObras()
  const [busca, setBusca] = React.useState('')
  const [filtro, setFiltro] = React.useState<Filtro>('todas')
  const [modo, setModo] = React.useState<'cards' | 'tabela'>('cards')

  if (error) return <ErroCarregar erro={error} />

  const lista = (data ?? []).filter((o) => (filtro === 'todas' || o.status === filtro) && `${o.nome} ${o.codigo} ${o.cliente} ${o.cidade}`.toLowerCase().includes(busca.toLowerCase()))
  const conta = (s: Filtro) => (data ?? []).filter((o) => s === 'todas' || o.status === s).length

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={perfil === 'ENGENHEIRO' ? 'Minhas obras' : 'Obras'}
        description={perfil === 'ENGENHEIRO' ? 'Obras vinculadas a você. Só nelas você registra medições.' : perfil === 'COMPRAS' ? 'Obras da empresa, para orientar compras e entregas. Valores de mão de obra não são exibidos.' : 'Todas as obras da empresa, com avanço, equipe e produção.'}
        actions={
          perfil === 'GESTOR' && (
            <Button asChild variant="primary">
              <Link href="/obras/nova">
                <Plus size={16} aria-hidden /> Nova obra
              </Link>
            </Button>
          )
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput value={busca} onChange={setBusca} placeholder="Buscar por nome, código, cliente ou cidade" label="Buscar obras" className="lg:w-80" />
        <Segmented
          label="Filtrar por status"
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: 'todas', label: `Todas (${conta('todas')})` },
            { value: 'ativa', label: `Em andamento (${conta('ativa')})` },
            { value: 'pausada', label: `Pausadas (${conta('pausada')})` },
            { value: 'encerrada', label: `Encerradas (${conta('encerrada')})` },
          ]}
          className="overflow-x-auto"
        />
        <div className="hidden lg:ml-auto lg:block">
          <Segmented
            label="Modo de exibição"
            value={modo}
            onChange={setModo}
            options={[
              { value: 'cards', label: 'Cartões' },
              { value: 'tabela', label: 'Tabela' },
            ]}
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[248px] rounded-xl" />
          ))}
        </div>
      ) : lista.length === 0 ? (
        <Card>
          <EmptyState
            icon={Building2}
            title={busca || filtro !== 'todas' ? 'Nenhuma obra encontrada' : 'Nenhuma obra cadastrada'}
            description={busca || filtro !== 'todas' ? 'Ajuste a busca ou o filtro de status.' : 'Cadastre a primeira obra para começar a registrar medições.'}
            action={
              busca || filtro !== 'todas' ? (
                <Button variant="secondary" onClick={() => { setBusca(''); setFiltro('todas') }}>Limpar filtros</Button>
              ) : perfil === 'GESTOR' ? (
                <Button asChild variant="primary"><Link href="/obras/nova">Nova obra</Link></Button>
              ) : undefined
            }
          />
        </Card>
      ) : modo === 'cards' ? (
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {lista.map((o) => (
            <ObraCard key={o.id} o={o} valores={valores} />
          ))}
        </div>
      ) : (
        <Card>
          <DataTable
            rows={lista}
            rowKey={(o) => o.id}
            href={(o) => `/obras/${o.id}`}
            columns={[
              { key: 'nome', header: 'Obra', cell: (o) => <div><p className="font-medium text-zinc-900">{o.nome}</p><p className="text-xs text-zinc-500">{o.codigo} · {o.cidade}</p></div> },
              { key: 'cliente', header: 'Cliente', cell: (o) => o.cliente },
              { key: 'eng', header: 'Engenheiro', cell: (o) => o.engenheiro_nome },
              { key: 'status', header: 'Status', cell: (o) => <ObraStatus status={o.status} /> },
              { key: 'avanco', header: 'Avanço', align: 'right', cell: (o) => <span className="num">{o.avanco_fisico}%</span> },
              ...(valores ? [{ key: 'contrato', header: 'Contrato', align: 'right' as const, cell: (o: ObraResumo) => <span className="num">{brl(o.valor_contrato)}</span> }, { key: 'prod', header: 'Produzido', align: 'right' as const, cell: (o: ObraResumo) => <span className="num font-semibold text-zinc-900">{brl(o.total_produzido)}</span> }] : []),
            ]}
          />
        </Card>
      )}
    </div>
  )
}
