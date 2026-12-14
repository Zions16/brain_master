'use client'
import Link from 'next/link'
import { Banknote, Clock3, CopyX } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { PagamentoStatus } from '@/components/domain/status'
import { GroupedColumns, RankingBars } from '@/components/charts/Charts'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { FiltrosAnalise, Nota, useFiltroAnalise, useParametro, NotaMesParcial, rotularMeses } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, dataCurta, rotuloCurtoPeriodo } from '@/lib/format'

export default function AnalisePagamentosPage() {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  const status = useParametro('status')
  if (error) return <ErroCarregar erro={error} />
  const p = d?.pagamentos
  const aqui = '/financeiro/analise/pagamentos'
  const historico = p?.historico.filter((x) => !status || x.status === status)

  return (
    <>
      <FiltrosAnalise dados={d} />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat href={link(aqui, { status: status === 'realizado' ? '' : 'realizado' })} label="Total pago" icon={Banknote} loading={isLoading} value={p ? brl(p.total_pago) : ''} hint={p ? `${p.qtd_pago} pagamentos realizados no período` : undefined} />
        <Stat href={link(aqui, { status: status === 'pendente' ? '' : 'pendente' })} label="Total pendente" icon={Clock3} loading={isLoading} value={p ? brl(p.total_pendente) : ''} hint={p ? `${p.qtd_pendente} fechados e ainda não pagos` : undefined} />
        <Stat label="Registros repetidos ignorados" icon={CopyX} loading={isLoading} value={p ? String(p.duplicados_ignorados) : ''} hint="mesmo funcionário, obra e período contam uma vez" />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {isLoading || !d ? (
          <div className="xl:col-span-2"><CardLoading /></div>
        ) : (
          <Card className="xl:col-span-2">
            <CardHeader title="Evolução mensal" description="Pago pela data do pagamento; pendente pelo fim do período fechado." />
            <div className="px-3 pb-4 pt-2 sm:px-5">
              <GroupedColumns data={rotularMeses(d.mensal)} x="rotulo" series={[{ key: 'pago', nome: 'Pago', cor: '#0d9488' }, { key: 'pendente', nome: 'Pendente', cor: '#ea580c' }]} />
              <NotaMesParcial mensal={d.mensal} />
            </div>
          </Card>
        )}
        <Card>
          <CardHeader title="Pagamentos por obra" description="Pago + pendente no período." />
          <div className="px-5 pb-5 pt-4">{p && <RankingBars data={p.por_obra.map((o) => ({ label: o.obra, valor: o.pago + o.pendente }))} />}</div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Pagamentos por funcionário" />
        <div className="mt-3">
          <DataTable
            rows={p?.por_funcionario}
            loading={isLoading}
            rowKey={(f) => f.funcionario_id}
            href={(f) => link(`/financeiro/analise/funcionarios/${f.funcionario_id}`)}
            rotulo="funcionários"
            dense
            porPagina={8}
            columns={[
              { key: 'n', header: 'Funcionário', cell: (f) => <span className="font-medium text-zinc-900">{f.funcionario}</span> },
              { key: 'p', header: 'Pago', align: 'right', cell: (f) => <span className="num">{brl(f.pago)}</span> },
              { key: 'pe', header: 'Pendente', align: 'right', cell: (f) => <span className="num">{brl(f.pendente)}</span> },
              { key: 't', header: 'Total', align: 'right', cell: (f) => <span className="num font-semibold text-zinc-900">{brl(f.pago + f.pendente)}</span> },
            ]}
          />
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader
          title={status === 'pendente' ? 'Pagamentos pendentes' : status === 'realizado' ? 'Pagamentos realizados' : 'Histórico'}
          description="Do mais recente para o mais antigo. Cancelados não aparecem e não entram nos totais. Clique para ver o funcionário."
          action={status ? <Link className="text-xs font-semibold text-brand-700 hover:underline" href={link(aqui, { status: '' })}>Mostrar todos</Link> : undefined}
        />
        <div className="mt-3">
          <DataTable
            rows={historico}
            loading={isLoading}
            rowKey={(x) => x.id}
            href={(x) => link(`/financeiro/analise/funcionarios/${x.funcionario_id}`)}
            rotulo="pagamentos"
            dense
            empty={{ title: 'Nenhum pagamento no período' }}
            columns={[
              { key: 'f', header: 'Funcionário', cell: (x) => <span className="font-medium text-zinc-900">{x.funcionario}</span> },
              { key: 'o', header: 'Obra', hideOnMobile: true, cell: (x) => x.obra },
              { key: 'per', header: 'Período', cell: (x) => <span className="num">{rotuloCurtoPeriodo(x.periodo_inicio, x.periodo_fim)}</span> },
              { key: 'st', header: 'Status', cell: (x) => <PagamentoStatus status={x.status} /> },
              { key: 'd', header: 'Pago em', hideOnMobile: true, cell: (x) => (x.data_pagamento ? dataCurta(x.data_pagamento) : 'Ainda não pago') },
              { key: 'v', header: 'Valor', align: 'right', cell: (x) => <span className="num font-medium">{brl(x.valor)}</span> },
            ]}
          />
        </div>
      </Card>
      <Nota className="mt-4">Pagamento pendente nunca é somado ao total pago. Para registrar um pagamento, use a tela Financeiro, em Pagamentos.</Nota>
    </>
  )
}
