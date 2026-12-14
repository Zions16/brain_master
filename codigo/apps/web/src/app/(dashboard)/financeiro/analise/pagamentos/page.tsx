'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlarmClock, Banknote, Clock3, CopyX } from 'lucide-react'
import { pagamentosPorStatus } from '@brain-master/demo'
import { ColunasComparadas } from '@/components/charts/financeiro'
import { BarrasEmpilhadas, Rosca } from '@/components/charts/producao'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { PagamentoStatus } from '@/components/domain/status'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { FiltrosAnalise, Nota, useFiltroAnalise, useParametro, NotaMesParcial, rotularMeses } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, dataCurta, rotuloCurtoPeriodo } from '@/lib/format'

const COR_PAGO = '#0d9488'
const COR_PENDENTE = '#ea580c'

export default function AnalisePagamentosPage() {
  const { filtro, link, definir } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  const router = useRouter()
  const status = useParametro('status')
  if (error) return <ErroCarregar erro={error} />
  const p = d?.pagamentos
  const aqui = '/financeiro/analise/pagamentos'
  const historico = p?.historico.filter((x) => !status || x.status === status)
  const st = p ? pagamentosPorStatus(p) : undefined
  const encurtar = (t: string) => (t.length > 18 ? `${t.slice(0, 17)}…` : t)

  return (
    <>
      <FiltrosAnalise dados={d} />

      <div className="mb-5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-[13px] leading-snug text-sky-950">
        <strong>Pagamento realizado não é custo incorrido.</strong> Aqui está o dinheiro que saiu (pela data do pagamento) e o que foi fechado e ainda não foi pago. O custo da mão de obra nasce na data da produção e está em <Link className="font-semibold underline" href={link('/financeiro/analise/custos/mao-de-obra')}>Custos › Mão de obra</Link>.
      </div>

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat href={link(aqui, { status: status === 'realizado' ? '' : 'realizado' })} label="Total pago" icon={Banknote} loading={isLoading} value={p ? brl(p.total_pago) : ''} hint={p ? `${p.qtd_pago} pagamentos realizados no período` : undefined} />
        <Stat href={link(aqui, { status: status === 'pendente' ? '' : 'pendente' })} label="Total pendente" icon={Clock3} loading={isLoading} value={p ? brl(p.total_pendente) : ''} hint={p ? `${p.qtd_pendente} fechados e ainda não pagos` : undefined} />
        <Stat label="Atrasado" icon={AlarmClock} loading={isLoading} value={<span className="text-base font-medium text-zinc-500">Não informado</span>} hint="pagamentos de produção não têm data de vencimento na base" />
        <Stat label="Registros repetidos ignorados" icon={CopyX} loading={isLoading} value={p ? String(p.duplicados_ignorados) : ''} hint="mesmo funcionário, obra e período contam uma vez" />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Pagamentos por status" description="Clique para filtrar o histórico." />
          <div className="px-5 pb-5 pt-4" data-testid="rosca-pagamentos">
            {!st ? (
              <CardLoading altura="h-48" />
            ) : st.total > 0 ? (
              <>
                <Rosca
                  centro={{ rotulo: 'Pago + pendente', valor: brl(st.total) }}
                  fatias={[
                    { chave: 'realizado', rotulo: `Pago (${st.pago.qtd})`, valor: st.pago.valor, cor: COR_PAGO, href: link(aqui, { status: 'realizado' }) },
                    { chave: 'pendente', rotulo: `Pendente (${st.pendente.qtd})`, valor: st.pendente.valor, cor: COR_PENDENTE, href: link(aqui, { status: 'pendente' }) },
                  ].filter((f) => f.valor > 0)}
                  onSelecionar={(f) => router.push(link(aqui, { status: f.chave }))}
                />
                <p className="mt-3 text-xs text-zinc-500">Atrasado: não informado. Os pagamentos de produção não têm vencimento registrado; nada é estimado.</p>
              </>
            ) : (
              <p className="py-8 text-center text-sm text-zinc-500">Nenhum pagamento no período.</p>
            )}
          </div>
        </Card>
        {isLoading || !d ? (
          <div className="xl:col-span-2"><CardLoading /></div>
        ) : (
          <Card className="xl:col-span-2">
            <CardHeader title="Evolução mensal" description="Pago pela data do pagamento; pendente pelo fim do período fechado. Clique em um mês para ver só aquele mês." />
            <div className="px-3 pb-4 pt-2 sm:px-5">
              <ColunasComparadas
                dados={rotularMeses(d.mensal)}
                series={[
                  { key: 'pago', nome: 'Pago', cor: COR_PAGO },
                  { key: 'pendente', nome: 'Pendente', cor: COR_PENDENTE },
                ]}
                onSelecionar={(i) => {
                  const m = d.mensal[i]
                  if (m) definir({ tipo: 'mensal', ano: Number(m.mes.slice(0, 4)), mes: Number(m.mes.slice(5, 7)) })
                }}
              />
              <NotaMesParcial mensal={d.mensal} />
            </div>
          </Card>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Distribuição por funcionário" description="Pago e pendente no período. Clique para abrir o relatório do funcionário." />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            {p ? (
              <BarrasEmpilhadas
                linhas={p.por_funcionario.map((f) => ({ chave: f.funcionario_id, rotulo: encurtar(f.funcionario), valores: { Pago: f.pago, Pendente: f.pendente } }))}
                categorias={['Pago', 'Pendente']}
                cores={{ Pago: COR_PAGO, Pendente: COR_PENDENTE }}
                onSelecionar={(id) => router.push(link(`/financeiro/analise/funcionarios/${id}`))}
              />
            ) : (
              <CardLoading />
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Distribuição por obra" description="Pago e pendente no período. Clique para abrir o relatório da obra." />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            {p ? (
              <BarrasEmpilhadas
                linhas={p.por_obra.map((o) => ({ chave: o.obra_id, rotulo: encurtar(o.obra), valores: { Pago: o.pago, Pendente: o.pendente } }))}
                categorias={['Pago', 'Pendente']}
                cores={{ Pago: COR_PAGO, Pendente: COR_PENDENTE }}
                onSelecionar={(id) => router.push(link(`/financeiro/analise/obras/${id}`))}
              />
            ) : (
              <CardLoading />
            )}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Pagamentos por funcionário" description="Os mesmos valores em tabela." />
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
