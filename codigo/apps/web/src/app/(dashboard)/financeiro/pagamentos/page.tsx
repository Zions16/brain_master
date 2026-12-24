'use client'
import { periodoLote } from '@brain-master/api-client'
import { RevisaoApi } from '@/components/domain/RevisaoApi'
import { FechamentoApi } from '@/components/domain/FechamentoApi'
import { PageHeader } from '@/components/layout/PageHeader'
import { PagamentosLista } from '@/components/domain/pagamentos'

import { useState } from 'react'
import { MODO_DEMONSTRACAO } from '@/data'
import { useHistoricoFolha } from '@/data/hooks'
import { brl } from '@/lib/format'
import { useAuthStore } from '@/store/auth'

function Historico() {
  const [pagina, definir] = useState(1)
  const [mes, filtrar] = useState('')
  const perfil = useAuthStore(s => s.usuario?.perfil)
  const { data, isLoading, error, refetch } = useHistoricoFolha(pagina, mes || undefined)
  if (perfil !== 'GESTOR' && perfil !== 'FINANCEIRO') return <p>Acesso restrito à equipe financeira.</p>
  return <div className="space-y-4">
    <PageHeader title="Histórico da folha" description="Valores brutos dos lotes fechados. O fechamento não confirma a transferência bancária." />
    <FechamentoApi aoFechar={() => { definir(1); filtrar('') }} />
    <label className="block text-sm">Mês de referência
      <input className="ml-3 rounded-lg border p-2" type="month" value={mes} onChange={e => { filtrar(e.target.value); definir(1) }} />
    </label>
    {isLoading && <p role="status">Consultando lotes…</p>}
    {error && <p role="alert">Não foi possível consultar os lotes. <button className="underline" onClick={() => refetch()}>Tentar novamente</button></p>}
    {data && <section className="divide-y rounded-xl border bg-white">
      {!data.lotes.length && <p className="p-5">Nenhum lote encontrado neste período.</p>}
      {data.lotes.map(l => <article key={l.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div><strong>{periodoLote(l)}</strong>
          <p className="text-sm text-zinc-600">Lote {l.id.slice(0, 8)} · {l.banco_ispb ? 'ISPB ' + l.banco_ispb : 'Banco não selecionado'}</p></div>
        <div className="text-right"><span className="text-sm">Total bruto</span><p className="num font-semibold">{brl(Number(l.total_bruto))}</p></div>
        <RevisaoApi id={l.id} />
      </article>)}
    </section>}
    <nav aria-label="Páginas da folha" className="flex items-center gap-4 text-sm">
      <button className="rounded-lg border p-2 disabled:opacity-50" disabled={pagina === 1 || isLoading} onClick={() => definir(pagina - 1)}>Anterior</button>
      Página {pagina}
      <button className="rounded-lg border p-2 disabled:opacity-50" disabled={!data?.tem_mais} onClick={() => definir(pagina + 1)}>Próxima</button>
    </nav>
  </div>
}

export default function PagamentosPage() {
  const u = useAuthStore(s => s.usuario)
  if (!MODO_DEMONSTRACAO) return <Historico key={u?.empresa_id+':'+u?.id+':'+u?.perfil} />
  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Pagamentos"
        description="Pagamentos gerados nos fechamentos. Marque como realizado quando o valor for transferido ao funcionário."
        breadcrumbs={[{ label: 'Financeiro', href: '/financeiro' }, { label: 'Pagamentos' }]}
      />
      <PagamentosLista filtroInicial="pendente" />
    </div>
  )
}
