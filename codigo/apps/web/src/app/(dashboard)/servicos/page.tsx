'use client'
import * as React from 'react'
import { Info, Plus, Wrench } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { Select } from '@/components/ui/form'
import { SearchInput } from '@/components/ui/misc'
import { NovoServicoDialog } from '@/components/domain/servicos'
import { ErroCarregar } from '@/components/domain/shared'
import { useServicos } from '@/data/hooks'
import { brl, num, UNIDADE_LABEL } from '@/lib/format'
import { useAuthStore } from '@/store/auth'

import { MODO_DEMONSTRACAO } from '@/data'
import { CatalogoApi } from '@/components/domain/CatalogoApi'
export default function ServicosPage() {
 const u=useAuthStore(s=>s.usuario)
 return MODO_DEMONSTRACAO ? <Demo /> : <CatalogoApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil} />
}
function Demo() {
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const { data, isLoading, error } = useServicos()
  const [busca, setBusca] = React.useState('')
  const [obra, setObra] = React.useState('')
  const [cat, setCat] = React.useState('')
  const [novo, setNovo] = React.useState(false)
  if (error) return <ErroCarregar erro={error} />
  const lista = data ?? []
  const obras = Array.from(new Map(lista.map((s) => [s.obra_id, s.obra_nome])).entries())
  const cats = Array.from(new Set(lista.map((s) => s.categoria))).sort()
  const filtrada = lista.filter((s) => (!obra || s.obra_id === obra) && (!cat || s.categoria === cat) && `${s.nome} ${s.categoria}`.toLowerCase().includes(busca.toLowerCase()))

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Serviços"
        description="Catálogo de serviços por obra, com unidade de medida e preço pago à equipe."
        actions={perfil === 'GESTOR' && <Button variant="primary" onClick={() => setNovo(true)}><Plus size={16} aria-hidden /> Novo serviço</Button>}
      />
      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-[13px] leading-snug text-sky-900">
        <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
        <p>Reajustar o preço de um serviço vale só para medições novas. Medições já registradas mantêm o preço da data em que foram feitas.</p>
      </div>
      <Card>
        <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 lg:flex-row lg:items-center">
          <SearchInput value={busca} onChange={setBusca} placeholder="Buscar serviço" label="Buscar serviços" className="lg:w-72" />
          <Select value={obra} onChange={(e) => setObra(e.target.value)} aria-label="Filtrar por obra" className="h-9 lg:w-64">
            <option value="">Todas as obras</option>
            {obras.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
          </Select>
          <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filtrar por categoria" className="h-9 lg:w-48">
            <option value="">Todas as categorias</option>
            {cats.map((c) => <option key={c}>{c}</option>)}
          </Select>
        </div>
        <DataTable
          rows={isLoading ? undefined : filtrada}
          loading={isLoading}
          rowKey={(s) => s.id}
          href={(s) => `/servicos/${s.id}`}
          rotulo="serviços"
          empty={{ title: 'Nenhum serviço encontrado', icon: Wrench }}
          columns={[
            { key: 'nome', header: 'Serviço', cell: (s) => <div><p className="font-medium text-zinc-900">{s.nome}</p><p className="text-xs text-zinc-500">{s.obra_nome}</p></div> },
            { key: 'cat', header: 'Categoria', cell: (s) => <Badge tone="neutral">{s.categoria}</Badge> },
            { key: 'un', header: 'Unidade', cell: (s) => UNIDADE_LABEL[s.unidade_medida] },
            { key: 'pag', header: 'Pago à equipe', align: 'right', cell: (s) => <span className="num font-semibold text-zinc-900">{brl(s.valor_pagamento)}</span> },
            { key: 'cob', header: 'Cobrado', align: 'right', hideOnMobile: true, cell: (s) => <span className="num">{brl(s.valor_cobranca)}</span> },
            { key: 'exec', header: 'Executado', align: 'right', cell: (s) => <span className="num">{num(Math.round(s.executado))} {UNIDADE_LABEL[s.unidade_medida]}</span> },
            { key: 'reaj', header: 'Reajustes', align: 'center', hideOnMobile: true, cell: (s) => (s.reajustes > 0 ? <Badge tone="brand">{s.reajustes}</Badge> : <span className="text-zinc-400">0</span>) },
          ]}
        />
      </Card>
      <NovoServicoDialog open={novo} onOpenChange={setNovo} />
    </div>
  )
}
