'use client'
import * as React from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { CheckCircle2, Printer, Wallet } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/misc'
import { PagamentoStatus } from '@/components/domain/status'
import { ErroCarregar } from '@/components/domain/shared'
import { useFechamento } from '@/data/hooks'
import { brl, dataHora, rotuloCurtoPeriodo } from '@/lib/format'
import { rotuloPeriodo } from '@/data/rules'

function Conteudo({ id }: { id: string }) {
  const sp = useSearchParams()
  const { data: f, isLoading, error } = useFechamento(id)
  if (error) return <ErroCarregar erro={error} />
  if (isLoading || !f) return <Skeleton className="h-[600px] w-full rounded-xl" />
  const pagos = f.pagamentos.filter((p) => p.status === 'realizado').reduce((a, p) => a + p.valor_total, 0)
  const porObra = f.obras.map((nome) => ({ nome, valor: f.pagamentos.filter((p) => p.obra_nome === nome).reduce((a, p) => a + p.valor_total, 0) }))

  return (
    <div className="animate-fade-in">
      <div className="no-print">
        <PageHeader
          title={`Relatório do fechamento ${f.codigo}`}
          description={`${rotuloPeriodo(f.periodo_inicio, f.periodo_fim)} · fechado por ${f.fechado_por_nome} em ${dataHora(f.fechado_em)}`}
          breadcrumbs={[{ label: 'Fechamento', href: '/fechamento' }, { label: 'Histórico', href: '/fechamento/historico' }, { label: f.codigo }]}
          actions={
            <>
              <Button variant="secondary" onClick={() => window.print()}><Printer size={16} aria-hidden /> Imprimir</Button>
              <Button asChild variant="primary"><Link href="/financeiro/pagamentos"><Wallet size={16} aria-hidden /> Ir para pagamentos</Link></Button>
            </>
          }
        />
        {sp.get('novo') && (
          <div className="mb-5 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4" role="status">
            <CheckCircle2 size={20} className="shrink-0 text-emerald-700" aria-hidden />
            <p className="text-sm text-emerald-950">Fechamento gerado. Os pagamentos estão pendentes até serem marcados como realizados.</p>
          </div>
        )}
      </div>

      <Card className="print-area mx-auto max-w-4xl p-6 sm:p-10">
        <header className="flex flex-col gap-4 border-b border-zinc-200 pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-display text-xl font-bold text-zinc-900">{f.empresa}</p>
            <p className="text-sm text-zinc-600">Relatório de fechamento de período</p>
          </div>
          <dl className="num text-sm sm:text-right">
            <div><dt className="inline text-zinc-500">Fechamento </dt><dd className="inline font-semibold text-zinc-900">{f.codigo}</dd></div>
            <div><dt className="inline text-zinc-500">Período </dt><dd className="inline font-semibold text-zinc-900">{rotuloPeriodo(f.periodo_inicio, f.periodo_fim)}</dd></div>
            <div><dt className="inline text-zinc-500">Emitido </dt><dd className="inline text-zinc-900">{dataHora(f.fechado_em)}</dd></div>
          </dl>
        </header>

        <section className="grid grid-cols-1 gap-4 border-b border-zinc-200 py-6 sm:grid-cols-4">
          {[
            ['Total do fechamento', brl(f.valor_total)],
            ['Funcionários', String(f.total_funcionarios)],
            ['Medições', String(f.total_medicoes)],
            ['Já pago', brl(pagos)],
          ].map(([k, v]) => (
            <div key={k}>
              <p className="text-xs text-zinc-500">{k}</p>
              <p className="num mt-0.5 text-lg font-semibold text-zinc-900">{v}</p>
            </div>
          ))}
        </section>

        <section className="py-6">
          <h2 className="mb-3 text-sm font-semibold text-zinc-900">Por obra</h2>
          <ul className="space-y-1.5">
            {porObra.map((o) => (
              <li key={o.nome} className="num flex justify-between text-sm"><span className="text-zinc-700">{o.nome}</span><span className="font-medium text-zinc-900">{brl(o.valor)}</span></li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="mb-3 text-sm font-semibold text-zinc-900">Pagamentos por funcionário</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-300 text-left text-xs text-zinc-600">
                  <th className="py-2 pr-3 font-semibold">Funcionário</th>
                  <th className="py-2 pr-3 font-semibold">Obra</th>
                  <th className="py-2 pr-3 text-right font-semibold">Medições</th>
                  <th className="py-2 pr-3 text-right font-semibold">Valor</th>
                  <th className="py-2 font-semibold">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {f.pagamentos.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3"><p className="font-medium text-zinc-900">{p.funcionario_nome}</p><p className="text-xs text-zinc-500">{p.funcionario_funcao}</p></td>
                    <td className="py-2.5 pr-3 text-zinc-700">{p.obra_nome}</td>
                    <td className="num py-2.5 pr-3 text-right">{p.total_medicoes}</td>
                    <td className="num py-2.5 pr-3 text-right font-semibold text-zinc-900">{brl(p.valor_total)}</td>
                    <td className="py-2.5"><PagamentoStatus status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-zinc-900">
                  <td colSpan={3} className="py-3 font-semibold text-zinc-900">Total</td>
                  <td className="num py-3 text-right font-bold text-zinc-900">{brl(f.valor_total)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <footer className="mt-10 grid grid-cols-1 gap-10 border-t border-zinc-200 pt-8 text-xs text-zinc-500 sm:grid-cols-2">
          <div><div className="mb-2 h-px bg-zinc-400" />Responsável pelo fechamento: {f.fechado_por_nome}</div>
          <div><div className="mb-2 h-px bg-zinc-400" />Conferência financeira</div>
          <p className="sm:col-span-2">Valores calculados somente com medições aprovadas do período {rotuloCurtoPeriodo(f.periodo_inicio, f.periodo_fim)}. Documento demonstrativo com dados fictícios.</p>
        </footer>
      </Card>
    </div>
  )
}

export default function FechamentoDetalhePage({ params }: { params: { id: string } }) {
  return (
    <React.Suspense fallback={null}>
      <Conteudo id={params.id} />
    </React.Suspense>
  )
}
