'use client'
import { MODO_DEMONSTRACAO } from '@/data'
import PagamentosPage from '../pagamentos/page'
import * as React from 'react'
import Link from 'next/link'
import { FileSpreadsheet, ListChecks, Printer } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { Select } from '@/components/ui/form'
import { Avatar, Segmented } from '@/components/ui/misc'
import { Stat } from '@/components/ui/stat'
import { ErroCarregar } from '@/components/domain/shared'
import { useFolha } from '@/data/hooks'
import { ultimosPeriodos } from '@/data/rules'
import type { Periodicidade } from '@/data/types'
import { hojeISO } from '@/lib/dates'
import { brl } from '@/lib/format'

export default function FolhaPage() {
  return MODO_DEMONSTRACAO ? <FolhaDemo /> : <PagamentosPage />
}

function FolhaDemo() {
  const [per, setPer] = React.useState<Periodicidade>('quinzenal')
  const periodos = React.useMemo(() => ultimosPeriodos(hojeISO(), per, per === 'semanal' ? 10 : 6), [per])
  const [idx, setIdx] = React.useState(1)
  const p = periodos[Math.min(idx, periodos.length - 1)]
  const { data, isLoading, error } = useFolha(p.inicio, p.fim)
  if (error) return <ErroCarregar erro={error} />
  const linhas = data?.linhas ?? []
  const tot = (k: 'producao' | 'pago' | 'pendente' | 'em_aberto' | 'aguardando_aprovacao') => linhas.reduce((a, l) => a + l[k], 0)

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Folha de pagamento"
        description="Quanto cada funcionário produziu no período e em que situação está o pagamento."
        breadcrumbs={[{ label: 'Financeiro', href: '/financeiro' }, { label: 'Folha de pagamento' }]}
        actions={
          <>
            <Button variant="secondary" onClick={() => window.print()}><Printer size={16} aria-hidden /> Imprimir</Button>
            <Button asChild variant="primary"><Link href={`/fechamento?inicio=${p.inicio}&fim=${p.fim}&per=${per}`}><ListChecks size={16} aria-hidden /> Fechar este período</Link></Button>
          </>
        }
      />
      <div className="no-print mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Segmented label="Periodicidade" value={per} onChange={(v) => { setPer(v); setIdx(1) }} options={[{ value: 'semanal', label: 'Semanal' }, { value: 'quinzenal', label: 'Quinzenal' }, { value: 'mensal', label: 'Mensal' }]} />
        <Select value={String(idx)} onChange={(e) => setIdx(Number(e.target.value))} aria-label="Período" className="h-9 sm:w-72">
          {periodos.map((x, i) => <option key={x.inicio} value={i}>{x.rotulo}{i === 0 ? ' (em andamento)' : ''}</option>)}
        </Select>
      </div>

      <section className="stagger mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Produção aprovada" loading={isLoading} value={brl(tot('producao'))} hint={`${linhas.length} funcionários com produção`} />
        <Stat label="Já pago" loading={isLoading} value={brl(tot('pago'))} />
        <Stat label="Fechado, pendente" loading={isLoading} value={brl(tot('pendente'))} />
        <Stat emphasis label="Ainda não fechado" loading={isLoading} value={brl(tot('em_aberto'))} hint={tot('aguardando_aprovacao') > 0 ? `+ ${brl(tot('aguardando_aprovacao'))} aguardando aprovação` : 'nenhuma medição pendente'} />
      </section>

      <Card className="print-area">
        <div className="hidden border-b p-4 print:block">
          <p className="font-display text-lg font-bold">Folha de pagamento · {p.rotulo}</p>
        </div>
        <DataTable
          rows={isLoading ? undefined : linhas}
          loading={isLoading}
          rowKey={(l) => l.funcionario_id}
          href={(l) => `/funcionarios/${l.funcionario_id}`}
          porPagina={50}
          empty={{ title: 'Sem produção neste período', icon: FileSpreadsheet }}
          columns={[
            { key: 'nome', header: 'Funcionário', cell: (l) => <div className="flex items-center gap-3"><Avatar nome={l.nome} size="sm" className="no-print" /><div><p className="font-medium text-zinc-900">{l.nome}</p><p className="text-xs text-zinc-500">{l.funcao} · {l.por_obra.map((o) => o.obra).join(', ')}</p></div></div> },
            { key: 'med', header: 'Medições', align: 'right', hideOnMobile: true, cell: (l) => <span className="num">{l.medicoes}</span> },
            { key: 'prod', header: 'Produção', align: 'right', cell: (l) => <span className="num font-semibold text-zinc-900">{brl(l.producao)}</span> },
            { key: 'aguard', header: 'Aguardando aprov.', align: 'right', hideOnMobile: true, cell: (l) => <span className="num text-amber-800">{l.aguardando_aprovacao ? brl(l.aguardando_aprovacao) : '-'}</span> },
            { key: 'pago', header: 'Pago', align: 'right', cell: (l) => <span className="num text-emerald-800">{l.pago ? brl(l.pago) : '-'}</span> },
            { key: 'pend', header: 'Pendente', align: 'right', cell: (l) => <span className="num">{l.pendente ? brl(l.pendente) : '-'}</span> },
            { key: 'ab', header: 'A fechar', align: 'right', cell: (l) => <span className="num font-semibold text-zinc-900">{l.em_aberto ? brl(l.em_aberto) : '-'}</span> },
          ]}
        />
        {linhas.length > 0 && (
          <div className="num flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-zinc-200 bg-zinc-50 px-4 py-3 text-[13px]">
            <span>Produção <strong className="text-zinc-900">{brl(tot('producao'))}</strong></span>
            <span>Pago <strong className="text-zinc-900">{brl(tot('pago'))}</strong></span>
            <span>Pendente <strong className="text-zinc-900">{brl(tot('pendente'))}</strong></span>
            <span>A fechar <strong className="text-zinc-900">{brl(tot('em_aberto'))}</strong></span>
          </div>
        )}
      </Card>
    </div>
  )
}
