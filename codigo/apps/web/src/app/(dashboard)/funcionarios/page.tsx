'use client'
import * as React from 'react'
import Link from 'next/link'
import { Plus, Users } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { Select } from '@/components/ui/form'
import { Avatar, SearchInput, Segmented } from '@/components/ui/misc'
import { ErroCarregar } from '@/components/domain/shared'
import { useFuncionarios } from '@/data/hooks'
import { brl, dataCurta } from '@/lib/format'
import { useAuthStore } from '@/store/auth'

import { MODO_DEMONSTRACAO } from '@/data'
import { EquipeReal } from '@/components/domain/EquipeReal'

export default function FuncionariosPage() {
  return MODO_DEMONSTRACAO ? <FuncionariosPageDemo /> : <EquipeReal />
}

function FuncionariosPageDemo() {
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const { data, isLoading, error } = useFuncionarios()
  const [busca, setBusca] = React.useState('')
  const [funcao, setFuncao] = React.useState('')
  const [obra, setObra] = React.useState('')
  const [situacao, setSituacao] = React.useState<'ativos' | 'todos' | 'desligados'>('ativos')

  if (error) return <ErroCarregar erro={error} />
  const lista = data ?? []
  const funcoes = Array.from(new Set(lista.map((f) => f.funcao))).sort()
  const obras = Array.from(new Map(lista.flatMap((f) => f.obras.map((o) => [o.id, o.nome] as const))).entries())
  const filtrada = lista.filter(
    (f) =>
      (situacao === 'todos' || (situacao === 'ativos' ? f.ativo : !f.ativo)) &&
      (!funcao || f.funcao === funcao) &&
      (!obra || f.obra_ids.includes(obra)) &&
      `${f.nome} ${f.funcao} ${f.token_acesso}`.toLowerCase().includes(busca.toLowerCase()),
  )

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={perfil === 'ENGENHEIRO' ? 'Equipe' : 'Funcionários'}
        description={perfil === 'ENGENHEIRO' ? 'Funcionários das obras vinculadas a você.' : 'Equipe de campo, obras vinculadas e produção recente.'}
        actions={perfil === 'GESTOR' && <Button asChild variant="primary"><Link href="/funcionarios/novo"><Plus size={16} aria-hidden /> Novo funcionário</Link></Button>}
      />
      <Card>
        <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 lg:flex-row lg:items-center">
          <SearchInput value={busca} onChange={setBusca} placeholder="Nome, função ou código" label="Buscar funcionários" className="lg:w-72" />
          <Select value={funcao} onChange={(e) => setFuncao(e.target.value)} aria-label="Filtrar por função" className="h-9 lg:w-44">
            <option value="">Todas as funções</option>
            {funcoes.map((x) => <option key={x}>{x}</option>)}
          </Select>
          <Select value={obra} onChange={(e) => setObra(e.target.value)} aria-label="Filtrar por obra" className="h-9 lg:w-56">
            <option value="">Todas as obras</option>
            {obras.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
          </Select>
          <Segmented label="Situação" value={situacao} onChange={setSituacao} className="lg:ml-auto" options={[{ value: 'ativos', label: 'Ativos' }, { value: 'desligados', label: 'Desligados' }, { value: 'todos', label: 'Todos' }]} />
        </div>
        <DataTable
          rows={isLoading ? undefined : filtrada}
          loading={isLoading}
          rowKey={(f) => f.id}
          href={(f) => `/funcionarios/${f.id}`}
          rotulo="funcionários"
          empty={{ title: 'Nenhum funcionário encontrado', description: 'Ajuste a busca ou os filtros.', icon: Users }}
          mobileTitle={(f) => <span className="flex items-center gap-2.5"><Avatar nome={f.nome} size="sm" />{f.nome}</span>}
          columns={[
            { key: 'nome', header: 'Funcionário', cell: (f) => <div className="flex items-center gap-3"><Avatar nome={f.nome} size="sm" /><div className="min-w-0"><p className="truncate font-medium text-zinc-900">{f.nome}</p><p className="text-xs text-zinc-500">{f.funcao}</p></div></div> },
            { key: 'obras', header: 'Obras', cell: (f) => <div className="flex max-w-[260px] flex-wrap gap-1">{f.obras.map((o) => <Badge key={o.id} tone="neutral" className="max-w-full truncate font-medium">{o.nome}</Badge>)}</div> },
            { key: 'ult', header: 'Última medição', hideOnMobile: true, cell: (f) => (f.ultima_medicao ? dataCurta(f.ultima_medicao) : <span className="text-zinc-500">Sem medições</span>) },
            { key: 'p30', header: 'Produção 30 dias', align: 'right', cell: (f) => <span className="num">{brl(f.producao_30d)}</span> },
            { key: 'rec', header: 'A receber', align: 'right', cell: (f) => <span className="num font-semibold text-zinc-900">{brl(f.a_receber)}</span> },
            { key: 'st', header: 'Situação', hideOnMobile: true, cell: (f) => <Badge tone={f.ativo ? 'success' : 'neutral'}>{f.ativo ? 'Ativo' : 'Desligado'}</Badge> },
          ]}
        />
      </Card>
    </div>
  )
}
