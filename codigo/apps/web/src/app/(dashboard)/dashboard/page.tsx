'use client'
import Link from 'next/link'
import { Building2, ClipboardCheck, HardHat, ListChecks, Plus, Ruler, TrendingUp, UserPlus, Wallet, BarChart3 } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { Progress } from '@/components/ui/misc'
import { ColumnChart, RankingBars } from '@/components/charts/Charts'
import { AlertaLista, AtividadeLista, CardLoading, ErroCarregar, QuickLink } from '@/components/domain/shared'
import { colunasMedicao } from '@/components/domain/medicoes'
import { ObraStatus } from '@/components/domain/status'
import { ResultadoEmpresa } from '@/components/domain/resultado-empresa'
import { useDashboard } from '@/data/hooks'
import { brl, brlCompact, pct, primeiroNome, contagem } from '@/lib/format'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'

function saudacao() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export default function DashboardPage() {
  const nome = useAuthStore((s) => s.usuario?.nome ?? '')
  const { data: d, isLoading, error } = useDashboard()

  if (error) return <ErroCarregar erro={error} />

  const delta = d && d.producao_mes_anterior > 0 ? ((d.producao_mes - d.producao_mes_anterior) / d.producao_mes_anterior) * 100 : 0
  const margem = d ? d.financeiro.cobranca_producao - d.financeiro.custo_mao_obra : 0
  const margemPct = d && d.financeiro.cobranca_producao ? (margem / d.financeiro.cobranca_producao) * 100 : 0

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={`${saudacao()}, ${primeiroNome(nome)}`}
        description="Produção, pagamentos e pendências de todas as obras da Construtora Vale Norte."
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href="/fechamento">
                <ListChecks size={16} aria-hidden /> Fechar período
              </Link>
            </Button>
            <Button asChild variant="primary">
              <Link href="/medicoes/nova">
                <Plus size={16} aria-hidden /> Nova medição
              </Link>
            </Button>
          </>
        }
      />

      <ResultadoEmpresa />

      <h2 className="mb-3 text-sm font-semibold text-zinc-900">Operação</h2>
      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Indicadores da operação">
        <Stat label="Obras em andamento" icon={Building2} loading={isLoading} value={d?.obras_ativas} hint={d ? `de ${d.obras_total} obras cadastradas` : undefined} />
        <Stat label="Funcionários ativos" icon={HardHat} loading={isLoading} value={d?.funcionarios_ativos} hint={d ? `${d.funcionarios_em_campo} com produção nos últimos 7 dias` : undefined} />
        <Stat label="Produção no mês" icon={TrendingUp} loading={isLoading} value={d ? brl(d.producao_mes) : ''} delta={d ? { valor: delta, rotulo: 'vs. mesmo período do mês anterior' } : undefined} />
        <Stat
          emphasis
          label="Total a pagar"
          icon={Wallet}
          loading={isLoading}
          value={d ? brl(d.a_pagar_total) : ''}
          footer={
            d && (
              <dl className="space-y-1 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-zinc-400">Pagamentos pendentes ({d.pagamentos_pendentes_qtd})</dt>
                  <dd className="num font-semibold text-white">{brl(d.pagamentos_pendentes_valor)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-zinc-400">Produção ainda não fechada</dt>
                  <dd className="num font-semibold text-white">{brl(d.producao_em_aberto)}</dd>
                </div>
              </dl>
            )
          }
        />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {isLoading || !d ? (
            <CardLoading />
          ) : (
            <Card>
              <CardHeader
                title="Produção semanal"
                description="Valor das medições aprovadas por semana (custo de mão de obra), últimas 10 semanas."
                action={
                  <Button asChild variant="ghost" size="sm">
                    <Link href="/relatorios">Relatórios</Link>
                  </Button>
                }
              />
              <div className="px-3 pb-4 pt-2 sm:px-5">
                <ColumnChart data={d.serie_producao} x="rotulo" y="valor" nome="Produção" destacarUltimo />
                <p className="mt-2 text-xs text-zinc-500">A barra mais clara é a semana em andamento.</p>
              </div>
            </Card>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {isLoading || !d ? (
              <>
                <CardLoading altura="h-40" />
                <CardLoading altura="h-40" />
              </>
            ) : (
              <>
                <Card>
                  <CardHeader title="Resumo financeiro" description="Obras em andamento, valores acumulados." />
                  <dl className="divide-y divide-zinc-100 px-5 pb-2 pt-3 text-sm">
                    {[
                      ['Valor contratado', brl(d.financeiro.contratado)],
                      ['Receita da produção medida', brl(d.financeiro.cobranca_producao)],
                      ['Custo de mão de obra', brl(d.financeiro.custo_mao_obra)],
                      ['Já pago aos funcionários', brl(d.financeiro.pago)],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between gap-3 py-2.5">
                        <dt className="text-zinc-600">{k}</dt>
                        <dd className="num font-semibold text-zinc-900">{v}</dd>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-3 py-3">
                      <dt className="font-semibold text-zinc-900">Margem bruta sobre mão de obra (acumulada)</dt>
                      <dd className="num text-right">
                        <span className="block font-semibold text-emerald-700">{brl(margem)}</span>
                        <span className="text-xs text-zinc-500">{pct(margemPct, 1)} da receita</span>
                      </dd>
                    </div>
                  </dl>
                  <p className="px-5 pb-4 text-xs leading-relaxed text-zinc-500">
                    Receita medida menos só a mão de obra, desde o início das obras em andamento. Não desconta materiais, outros custos nem despesas da empresa, por isso não é o resultado antes dos impostos mostrado em Resultado da empresa.
                  </p>
                </Card>
                <Card>
                  <CardHeader title="Despesa com mão de obra" description="Por obra, últimos 30 dias." />
                  <div className="px-5 pb-5 pt-4">
                    <RankingBars data={d.custo_por_obra.map((o) => ({ label: o.obra, valor: o.custo }))} formato={brlCompact} />
                  </div>
                </Card>
              </>
            )}
          </div>

          <Card>
            <CardHeader
              title="Obras em andamento"
              description="Avanço físico informado × prazo decorrido."
              action={
                <Button asChild variant="ghost" size="sm">
                  <Link href="/obras">Ver todas</Link>
                </Button>
              }
            />
            <div className="mt-3">
              <DataTable
                rows={d?.obras}
                loading={isLoading}
                rowKey={(o) => o.id}
                href={(o) => `/obras/${o.id}`}
                porPagina={6}
                columns={[
                  {
                    key: 'nome',
                    header: 'Obra',
                    cell: (o) => (
                      <div className="min-w-0">
                        <p className="truncate font-medium text-zinc-900">{o.nome}</p>
                        <p className="text-xs text-zinc-500">
                          {o.codigo} · {o.engenheiro_nome}
                        </p>
                      </div>
                    ),
                  },
                  { key: 'status', header: 'Status', cell: (o) => <ObraStatus status={o.status} /> },
                  {
                    key: 'avanco',
                    header: 'Avanço físico',
                    className: 'w-[200px]',
                    cell: (o) => (
                      <div>
                        <div className="mb-1 flex justify-between text-xs">
                          <span className="num font-semibold text-zinc-900">{o.avanco_fisico}%</span>
                          <span className={cn('num', o.progresso_prazo - o.avanco_fisico > 15 ? 'font-semibold text-red-700' : 'text-zinc-500')}>prazo {o.progresso_prazo}%</span>
                        </div>
                        <Progress value={o.avanco_fisico} tone={o.status === 'pausada' ? 'warning' : 'brand'} label={`Avanço físico de ${o.nome}`} />
                      </div>
                    ),
                  },
                  { key: 'aberto', header: 'A fechar', align: 'right', cell: (o) => <span className="num font-medium text-zinc-900">{brl(o.producao_em_aberto)}</span> },
                ]}
              />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Acesso rápido" />
            <div className="grid grid-cols-1 gap-2 p-5 pt-4">
              <QuickLink href="/aprovacoes" icon={ClipboardCheck} titulo="Revisar aprovações" sub={d ? `${contagem(d.pendentes_aprovacao_qtd, 'medição', 'medições')} · ${brl(d.pendentes_aprovacao_valor)}` : 'Carregando'} destaque={!!d?.pendentes_aprovacao_qtd} />
              <QuickLink href="/medicoes/nova" icon={Ruler} titulo="Registrar medição" sub="Funcionário, serviço e quantidade" />
              <QuickLink href="/financeiro/pagamentos" icon={Wallet} titulo="Pagamentos pendentes" sub={d ? `${d.pagamentos_pendentes_qtd} a marcar como realizados` : 'Carregando'} />
              <QuickLink href="/funcionarios/novo" icon={UserPlus} titulo="Cadastrar funcionário" />
              <QuickLink href="/relatorios" icon={BarChart3} titulo="Relatórios" sub="Por obra, funcionário e período" />
            </div>
          </Card>

          <Card>
            <CardHeader title="Alertas" description="O que precisa da sua atenção." />
            <div className="mt-2">{d ? <AlertaLista itens={d.alertas} /> : <CardLoading altura="h-32" />}</div>
          </Card>

          <Card>
            <CardHeader title="Atividade recente" />
            <AtividadeLista itens={d?.atividades} loading={isLoading} />
          </Card>
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Últimas medições"
          description="Registros mais recentes em todas as obras."
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/medicoes">Ver todas</Link>
            </Button>
          }
        />
        <div className="mt-3">
          <DataTable rows={d?.ultimas_medicoes} loading={isLoading} rowKey={(m) => m.id} href={(m) => `/medicoes/${m.id}`} columns={colunasMedicao()} porPagina={6} />
        </div>
      </Card>
    </div>
  )
}
