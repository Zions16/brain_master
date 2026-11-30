'use client'
import Link from 'next/link'
import { CalendarClock, ClipboardCheck, Ruler, TrendingUp, Users, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { DescList, EmptyState, Progress } from '@/components/ui/misc'
import { ColumnChart } from '@/components/charts/Charts'
import { CardLoading } from '@/components/domain/shared'
import { colunasMedicao } from '@/components/domain/medicoes'
import { useObra, useObraPainel } from '@/data/hooks'
import { brl, dataCurta, num, pct, UNIDADE_LABEL, contagem } from '@/lib/format'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'

const PERIODO_LABEL = { semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal' }

export default function ObraVisaoGeralPage({ params }: { params: { id: string } }) {
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const compras = perfil === 'COMPRAS'
  const { data: o, isLoading } = useObra(params.id)
  const { data: p, isLoading: carregandoPainel } = useObraPainel(params.id, !compras)

  if (compras) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Dados da obra" description="Informações para planejar compras e entregas." />
          <div className="p-5">{o && <DescList itens={[{ label: 'Endereço de entrega', value: `${o.endereco}, ${o.cidade}` }, { label: 'Engenheiro responsável', value: o.engenheiro_nome }, { label: 'Início', value: dataCurta(o.data_inicio) }, { label: 'Término previsto', value: dataCurta(o.data_prev_fim) }, { label: 'Equipe ativa', value: `${o.equipe_ativa} pessoas` }, { label: 'Avanço físico', value: `${o.avanco_fisico}%` }]} />}</div>
        </Card>
        <Card>
          <EmptyState icon={Wallet} title="Valores ocultos para Compras" description="O perfil Compras não acessa medições, pagamentos nem valores de mão de obra (RN-033)." />
        </Card>
      </div>
    )
  }

  const saldo = o ? o.valor_contrato - o.total_cobranca : 0
  const margem = o && o.total_cobranca ? ((o.total_cobranca - o.total_produzido) / o.total_cobranca) * 100 : 0

  return (
    <div className="space-y-6">
      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Produção acumulada" icon={TrendingUp} loading={isLoading} value={o ? brl(o.total_produzido) : ''} hint={o ? contagem(o.total_medicoes, 'medição registrada', 'medições registradas') : undefined} />
        <Stat label="Pendente de aprovação" icon={ClipboardCheck} loading={isLoading} value={o?.pendentes_aprovacao ?? 0} hint="medições aguardando o gestor" />
        <Stat label="Equipe ativa" icon={Users} loading={isLoading} value={o?.equipe_ativa} hint={o?.ultima_medicao ? `Última medição em ${dataCurta(o.ultima_medicao)}` : 'Sem medições'} />
        <Stat
          emphasis
          label="A pagar nesta obra"
          icon={Wallet}
          loading={isLoading}
          value={o ? brl(o.total_pagamento_pendente + o.producao_em_aberto) : ''}
          footer={
            o && (
              <dl className="space-y-1 text-xs">
                <div className="flex justify-between"><dt className="text-zinc-400">Pagamentos pendentes</dt><dd className="num font-semibold text-white">{brl(o.total_pagamento_pendente)}</dd></div>
                <div className="flex justify-between"><dt className="text-zinc-400">Produção não fechada</dt><dd className="num font-semibold text-white">{brl(o.producao_em_aberto)}</dd></div>
              </dl>
            )
          }
        />
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        {carregandoPainel || !p ? (
          <div className="xl:col-span-2"><CardLoading /></div>
        ) : (
          <Card className="xl:col-span-2">
            <CardHeader title="Produção semanal da obra" description="Medições aprovadas, valor pago à equipe." />
            <div className="px-3 pb-4 pt-2 sm:px-5">
              {p.serie.some((s) => s.valor > 0) ? <ColumnChart data={p.serie} x="rotulo" y="valor" nome="Produção" destacarUltimo altura={220} /> : <EmptyState icon={Ruler} title="Sem produção nas últimas semanas" compact />}
            </div>
          </Card>
        )}

        <Card>
          <CardHeader title="Prazo e contrato" icon={CalendarClock} />
          {o && (
            <div className="space-y-5 p-5">
              <div>
                <div className="mb-1.5 flex justify-between text-[13px]"><span className="text-zinc-600">Avanço físico</span><span className="num font-semibold text-zinc-900">{o.avanco_fisico}%</span></div>
                <Progress value={o.avanco_fisico} label="Avanço físico" />
                <div className="mb-1.5 mt-3 flex justify-between text-[13px]"><span className="text-zinc-600">Prazo decorrido</span><span className="num font-semibold text-zinc-900">{o.progresso_prazo}%</span></div>
                <Progress value={o.progresso_prazo} tone="dark" label="Prazo decorrido" />
                <p className={cn('mt-2 text-xs', o.status === 'ativa' && o.progresso_prazo - o.avanco_fisico > 15 ? 'font-semibold text-red-700' : 'text-zinc-500')}>
                  {o.dias_restantes > 0 ? `${o.dias_restantes} dias para o término previsto` : 'Prazo concluído'}
                </p>
              </div>
              <dl className="space-y-2.5 border-t border-zinc-100 pt-4 text-[13px]">
                {[
                  ['Valor do contrato', brl(o.valor_contrato)],
                  ['Receita medida (cobrança)', brl(o.total_cobranca)],
                  ['Saldo a medir', brl(Math.max(0, saldo))],
                  ['Custo de mão de obra', brl(o.total_produzido)],
                  ['Margem sobre mão de obra', pct(margem, 1)],
                  ['Já pago à equipe', brl(o.total_pago)],
                  ['Periodicidade de pagamento', PERIODO_LABEL[o.periodicidade]],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3"><dt className="text-zinc-600">{k}</dt><dd className="num text-right font-medium text-zinc-900">{v}</dd></div>
                ))}
              </dl>
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Serviços executados" description="Quantidade aprovada × quantidade prevista." action={<Button asChild variant="ghost" size="sm"><Link href={`/obras/${params.id}/servicos`}>Ver serviços</Link></Button>} />
          <ul className="space-y-4 p-5">
            {(p?.servicos ?? []).slice(0, 6).map((s) => (
              <li key={s.id}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="truncate font-medium text-zinc-800">{s.nome}</span>
                  <span className="num shrink-0 text-zinc-600">
                    {num(s.executado)} / {num(s.quantidade_prevista)} {UNIDADE_LABEL[s.unidade_medida]}
                  </span>
                </div>
                <Progress value={s.percentual} tone="dark" label={`Execução de ${s.nome}`} />
              </li>
            ))}
            {!p && <CardLoading altura="h-32" />}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Equipe com maior produção" action={<Button asChild variant="ghost" size="sm"><Link href={`/obras/${params.id}/funcionarios`}>Ver equipe</Link></Button>} />
          <DataTable
            rows={p?.equipe.slice(0, 6)}
            loading={carregandoPainel}
            rowKey={(f) => f.id}
            href={(f) => `/funcionarios/${f.id}`}
            dense
            columns={[
              { key: 'nome', header: 'Funcionário', cell: (f) => <div><p className="font-medium text-zinc-900">{f.nome}</p><p className="text-xs text-zinc-500">{f.funcao}</p></div> },
              { key: 'med', header: 'Medições', align: 'right', cell: (f) => <span className="num">{f.medicoes}</span> },
              { key: 'prod', header: 'Produzido', align: 'right', cell: (f) => <span className="num font-semibold text-zinc-900">{brl(f.total_produzido)}</span> },
            ]}
          />
        </Card>
      </div>

      <Card>
        <CardHeader title="Últimas medições da obra" action={<Button asChild variant="ghost" size="sm"><Link href={`/obras/${params.id}/medicoes`}>Ver todas</Link></Button>} />
        <div className="mt-3">
          <DataTable rows={p?.ultimas} loading={carregandoPainel} rowKey={(m) => m.id} href={(m) => `/medicoes/${m.id}`} columns={colunasMedicao({ obra: false })} porPagina={8} />
        </div>
      </Card>
    </div>
  )
}
