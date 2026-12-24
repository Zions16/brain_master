'use client'
import {MODO_DEMONSTRACAO} from '@/data'
import {PessoalApi} from '@/components/domain/PessoalApi'
import Link from 'next/link'
import { ArrowRight, Clock3, Lock, Ruler, Wallet } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/misc'
import { ColumnChart, RankingBars } from '@/components/charts/Charts'
import { MedicaoStatus, PagamentoStatus } from '@/components/domain/status'
import { ErroCarregar } from '@/components/domain/shared'
import { useFuncionario } from '@/data/hooks'
import { brl, diaMes, num, primeiroNome, qtd, rotuloCurtoPeriodo, UNIDADE_LABEL } from '@/lib/format'
import { useAuthStore } from '@/store/auth'

/** Área do funcionário: somente os próprios dados (RN-032). Busca pelo id da sessão, nunca pelo nome. */
export default function MinhaProducaoPage() {
  return MODO_DEMONSTRACAO ? <Demo /> : <PessoalApi  />
}

function Demo() {
  const id = useAuthStore((s) => s.usuario?.id ?? '')
  const { data: f, isLoading, error } = useFuncionario(id)
  if (error) return <ErroCarregar erro={error} />
  if (isLoading || !f) return <div className="space-y-4"><Skeleton className="h-10 w-64" /><Skeleton className="h-40 w-full rounded-xl" /><Skeleton className="h-64 w-full rounded-xl" /></div>
  const aReceber = f.pagamento_pendente + f.em_aberto
  const ultimoPago = f.pagamentos.find((p) => p.status === 'realizado')

  return (
    <div className="mx-auto max-w-4xl animate-fade-in">
      <PageHeader title={`Olá, ${primeiroNome(f.nome)}`} description={`${f.funcao} · ${f.obras.map((o) => o.nome).join(', ')}`} />

      <section className="overflow-hidden rounded-2xl bg-zinc-950 text-white">
        <div className="p-6">
          <p className="flex items-center gap-2 text-sm text-zinc-300"><Wallet size={16} aria-hidden /> Você tem a receber</p>
          <p className="num mt-1 font-display text-4xl font-bold tracking-tight">{brl(aReceber)}</p>
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/10 pt-4 text-sm">
            <div><p className="text-xs text-zinc-400">Já fechado, a pagar</p><p className="num mt-0.5 font-semibold">{brl(f.pagamento_pendente)}</p></div>
            <div><p className="text-xs text-zinc-400">Produção do período atual</p><p className="num mt-0.5 font-semibold">{brl(f.em_aberto)}</p></div>
          </div>
        </div>
        {f.pendente_aprovacao > 0 && (
          <p className="flex items-center gap-2 bg-white/[0.06] px-6 py-3 text-xs text-zinc-300"><Clock3 size={14} className="text-brand-300" aria-hidden /> {brl(f.pendente_aprovacao)} em medições aguardando aprovação do gestor.</p>
        )}
      </section>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <Card className="p-4"><p className="text-xs text-zinc-500">Produção no mês</p><p className="num mt-1 text-lg font-semibold text-zinc-900">{brl(f.producao_mes)}</p></Card>
        <Card className="p-4"><p className="text-xs text-zinc-500">Último pagamento</p><p className="num mt-1 text-lg font-semibold text-zinc-900">{ultimoPago ? brl(ultimoPago.valor_total) : '-'}</p>{ultimoPago?.data_pagamento && <p className="text-xs text-zinc-500">em {diaMes(ultimoPago.data_pagamento)}</p>}</Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Sua produção por semana" description="Medições aprovadas." />
        <div className="px-3 pb-4 pt-2"><ColumnChart data={f.serie} x="rotulo" y="valor" nome="Produção" altura={200} destacarUltimo /></div>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Últimas medições" action={<Link href="/minha-producao/medicoes" className="flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:underline">Ver todas <ArrowRight size={14} aria-hidden /></Link>} icon={Ruler} />
          <ul className="divide-y divide-zinc-100 px-5 pb-2 pt-2">
            {f.medicoes.slice(0, 5).map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-zinc-900">{m.servico_nome}</span>
                  <span className="num block text-xs text-zinc-500">{diaMes(m.data)} · {qtd(m.quantidade, m.unidade)}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1"><span className="num text-[13px] font-semibold text-zinc-900">{brl(m.valor_calculado)}</span><MedicaoStatus status={m.status} /></span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Pagamentos" action={<Link href="/minha-producao/pagamentos" className="flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:underline">Ver todos <ArrowRight size={14} aria-hidden /></Link>} icon={Wallet} />
          <ul className="divide-y divide-zinc-100 px-5 pb-2 pt-2">
            {f.pagamentos.slice(0, 5).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <span><span className="num block text-[13px] font-medium text-zinc-900">{rotuloCurtoPeriodo(p.periodo_inicio, p.periodo_fim)}</span><span className="block text-xs text-zinc-500">{p.obra_nome}</span></span>
                <span className="flex shrink-0 flex-col items-end gap-1"><span className="num text-[13px] font-semibold text-zinc-900">{brl(p.valor_total)}</span><PagamentoStatus status={p.status} /></span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="O que você mais produziu" description="Acumulado aprovado por serviço." />
        <div className="p-5"><RankingBars data={f.por_servico.slice(0, 5).map((s) => ({ label: `${s.servico} (${num(Math.round(s.quantidade))} ${UNIDADE_LABEL[s.unidade]})`, valor: s.valor }))} /></div>
      </Card>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-zinc-500"><Lock size={12} aria-hidden /> Só você vê estes valores. Dados de colegas e da empresa não aparecem aqui.</p>
    </div>
  )
}
