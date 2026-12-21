'use client'
import { MODO_DEMONSTRACAO } from '@/data'
import { FinanceiroApi } from '@/components/domain/FinanceiroApi'
import * as React from 'react'
import Link from 'next/link'
import { Banknote, CalendarRange, TrendingUp, ClipboardCheck, FileSpreadsheet, ListChecks, Lock, Wallet } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { Segmented } from '@/components/ui/misc'
import { GroupedColumns } from '@/components/charts/Charts'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { useFinanceiro } from '@/data/hooks'
import type { Periodicidade } from '@/data/types'
import { brl, dataCurta, rotuloCurtoPeriodo } from '@/lib/format'

const PER = { semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal' }

export default function FinanceiroPage() {
  return MODO_DEMONSTRACAO ? <FinanceiroDemo /> : <FinanceiroApi />
}
function FinanceiroDemo() {
  const [per, setPer] = React.useState<Periodicidade>('quinzenal')
  const { data: d, isLoading, error } = useFinanceiro(per)
  if (error) return <ErroCarregar erro={error} />
  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Financeiro"
        description="Produção a pagar, pagamentos pendentes e realizados. Valores calculados só com medições aprovadas."
        actions={
          <>
            <Button asChild variant="secondary"><Link href="/financeiro/analise"><TrendingUp size={16} aria-hidden /> Análise e rentabilidade</Link></Button>
            <Button asChild variant="secondary"><Link href="/financeiro/folha"><FileSpreadsheet size={16} aria-hidden /> Folha</Link></Button>
            <Button asChild variant="primary"><Link href="/fechamento"><ListChecks size={16} aria-hidden /> Fechar período</Link></Button>
          </>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Segmented label="Resumo por período" value={per} onChange={setPer} options={[{ value: 'semanal', label: 'Semanal' }, { value: 'quinzenal', label: 'Quinzenal' }, { value: 'mensal', label: 'Mensal' }]} />
        {d && <p className="flex items-center gap-1.5 text-[13px] text-zinc-600"><CalendarRange size={15} aria-hidden /> Período atual: <strong className="text-zinc-900">{d.periodo.rotulo}</strong></p>}
      </div>

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={`Produção no período ${PER[per].toLowerCase()}`} icon={Wallet} loading={isLoading} value={d ? brl(d.producao_periodo) : ''} hint="medições aprovadas no período atual" />
        <Stat label="Aguardando aprovação" icon={ClipboardCheck} loading={isLoading} value={d ? brl(d.aguardando_aprovacao) : ''} hint="entra no pagamento depois de aprovada" />
        <Stat label="Pago nos últimos 30 dias" icon={Banknote} loading={isLoading} value={d ? brl(d.pago_30d) : ''} hint="pagamentos marcados como realizados" />
        <Stat
          emphasis
          label="Total a pagar"
          loading={isLoading}
          value={d ? brl(d.pendente_valor + d.em_aberto) : ''}
          footer={d && (
            <dl className="space-y-1 text-xs">
              <div className="flex justify-between"><dt className="text-zinc-400">Fechado, pendente ({d.pendente_qtd})</dt><dd className="num font-semibold text-white">{brl(d.pendente_valor)}</dd></div>
              <div className="flex justify-between"><dt className="text-zinc-400">Produção ainda não fechada</dt><dd className="num font-semibold text-white">{brl(d.em_aberto)}</dd></div>
            </dl>
          )}
        />
      </section>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-snug text-amber-950">
        <Lock size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
        <p><strong>Pagamento realizado é definitivo.</strong> Depois de marcado como realizado, não volta a pendente nem muda de valor. Ajustes entram no período seguinte, com observação.</p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {isLoading || !d ? (
          <div className="xl:col-span-2"><CardLoading /></div>
        ) : (
          <Card className="xl:col-span-2">
            <CardHeader title="Produção × pagamentos realizados" description="Por mês. A produção de um mês costuma ser paga no início do seguinte." />
            <div className="px-3 pb-4 pt-2 sm:px-5"><GroupedColumns data={d.mensal} x="rotulo" series={[{ key: 'producao', nome: 'Produção aprovada' }, { key: 'pago', nome: 'Pago' }]} /></div>
          </Card>
        )}
        <Card>
          <CardHeader title="Maiores pagamentos pendentes" action={<Button asChild variant="ghost" size="sm"><Link href="/financeiro/pagamentos">Ver todos</Link></Button>} />
          <ul className="divide-y divide-zinc-100 px-5 pb-2 pt-2">
            {(d?.proximos ?? []).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-semibold text-zinc-900">{p.funcionario_nome}</span>
                  <span className="block truncate text-xs text-zinc-500">{p.obra_nome} · {rotuloCurtoPeriodo(p.periodo_inicio, p.periodo_fim)}</span>
                </span>
                <span className="num shrink-0 text-[13px] font-semibold text-zinc-900">{brl(p.valor_total)}</span>
              </li>
            ))}
            {d && d.proximos.length === 0 && <li className="py-8 text-center text-sm text-zinc-500">Nenhum pagamento pendente.</li>}
          </ul>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Valores por obra" description={`Produção no período atual (${d?.periodo.rotulo ?? ''}) e saldos a pagar.`} />
          <div className="mt-3">
            <DataTable
              rows={d?.por_obra}
              loading={isLoading}
              rowKey={(o) => o.obra_id}
              href={(o) => `/obras/${o.obra_id}/pagamentos`}
              columns={[
                { key: 'obra', header: 'Obra', cell: (o) => <div><p className="font-medium text-zinc-900">{o.obra}</p><p className="text-xs text-zinc-500">Pagamento {PER[o.periodicidade].toLowerCase()}</p></div> },
                { key: 'prod', header: 'Produção no período', align: 'right', cell: (o) => <span className="num">{brl(o.producao_periodo)}</span> },
                { key: 'pend', header: 'Fechado, pendente', align: 'right', cell: (o) => <span className="num">{brl(o.pendente)}</span> },
                { key: 'ab', header: 'A fechar', align: 'right', cell: (o) => <span className="num font-semibold text-zinc-900">{brl(o.em_aberto)}</span> },
              ]}
            />
          </div>
        </Card>
        <Card>
          <CardHeader title="Últimos fechamentos" action={<Button asChild variant="ghost" size="sm"><Link href="/fechamento/historico">Histórico</Link></Button>} />
          <ul className="divide-y divide-zinc-100 px-5 pb-2 pt-2">
            {(d?.ultimos_fechamentos ?? []).map((f) => (
              <li key={f.id}>
                <Link href={`/fechamento/${f.id}`} className="flex items-center justify-between gap-3 py-3 hover:[&_.t]:underline">
                  <span>
                    <span className="t num block text-[13px] font-semibold text-zinc-900">{f.codigo}</span>
                    <span className="text-xs text-zinc-500">{rotuloCurtoPeriodo(f.periodo_inicio, f.periodo_fim)} · {PER[f.periodicidade]} · {dataCurta(f.fechado_em.slice(0, 10))}</span>
                  </span>
                  <span className="num text-[13px] font-semibold text-zinc-900">{brl(f.valor_total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
