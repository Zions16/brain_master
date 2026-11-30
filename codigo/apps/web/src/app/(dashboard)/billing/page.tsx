'use client'
import * as React from 'react'
import Link from 'next/link'
import { AlertOctagon, ArrowUpRight, CalendarClock, CreditCard, Download, FlaskConical, Info, Receipt, Settings2, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { Progress, Segmented, Skeleton } from '@/components/ui/misc'
import { AssinaturaStatus } from '@/components/domain/status'
import { PLANOS } from '@/components/domain/planos'
import { ErroCarregar } from '@/components/domain/shared'
import { useAssinatura, useRepoMutation } from '@/data/hooks'
import type { StatusAssinatura } from '@/data/types'
import { diffDays, hojeISO } from '@/lib/dates'
import { brl, dataCurta } from '@/lib/format'

const SEM_STRIPE = 'Demonstração: a integração com o Stripe entra na Entrega 3. Nenhuma cobrança foi feita.'

export default function BillingPage() {
  const { data: a, isLoading, error } = useAssinatura()
  const estado = useRepoMutation('definirEstadoAssinatura')
  if (error) return <ErroCarregar erro={error} />
  const plano = PLANOS.find((p) => p.id === a?.plano) ?? PLANOS[1]
  const diasTrial = a ? Math.max(0, diffDays(a.trial_fim, hojeISO())) : 0
  const valorMensal = a && plano.preco ? a.obras_ativas * plano.preco : 0

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Assinatura"
        description="Plano, cobrança por obra ativa e histórico de faturas."
        actions={<Button asChild variant="primary"><Link href="/billing/planos"><Sparkles size={16} aria-hidden /> Ver planos</Link></Button>}
      />

      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-dashed border-brand-300 bg-brand-50/50 p-4 sm:flex-row sm:items-center">
        <FlaskConical size={18} className="shrink-0 text-brand-700" aria-hidden />
        <p className="flex-1 text-[13px] text-zinc-800">Visualize os estados da assinatura. Nenhuma cobrança real acontece nesta versão.</p>
        <Segmented
          label="Estado da assinatura (demonstração)"
          value={a?.status ?? 'active'}
          onChange={(v: StatusAssinatura) => estado.mutate([v])}
          className="overflow-x-auto"
          options={[{ value: 'trial', label: 'Teste' }, { value: 'active', label: 'Ativa' }, { value: 'past_due', label: 'Pagamento pendente' }, { value: 'canceled', label: 'Cancelada' }]}
        />
      </div>

      {isLoading || !a ? (
        <Skeleton className="h-64 w-full rounded-xl" />
      ) : (
        <>
          {a.status === 'past_due' && (
            <div className="mb-6 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center" role="alert">
              <AlertOctagon size={20} className="shrink-0 text-red-700" aria-hidden />
              <div className="flex-1 text-sm text-red-950"><strong>Pagamento pendente.</strong> A última cobrança não foi aprovada. Atualize a forma de pagamento para evitar a suspensão do acesso.</div>
              <Button variant="danger" onClick={() => toast(SEM_STRIPE)}>Atualizar pagamento</Button>
            </div>
          )}
          {a.status === 'canceled' && (
            <div className="mb-6 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
              <Info size={20} className="shrink-0 text-amber-700" aria-hidden />
              <p className="flex-1 text-sm text-amber-950">Assinatura cancelada. Os dados continuam disponíveis para consulta, mas novas medições ficam bloqueadas.</p>
              <Button variant="primary" onClick={() => estado.mutate(['active'])}>Reativar assinatura</Button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <Card className="overflow-hidden xl:col-span-2">
              <div className="flex flex-col gap-5 bg-zinc-950 p-6 text-white sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex items-center gap-2"><p className="text-sm text-zinc-400">Plano atual</p><AssinaturaStatus status={a.status} /></div>
                  <p className="mt-1 font-display text-3xl font-bold">{plano.nome}</p>
                  <p className="mt-1 text-sm text-zinc-300">{plano.preco ? `${brl(plano.preco)} ${plano.periodo}` : plano.periodo}</p>
                </div>
                <div className="sm:text-right">
                  <p className="text-sm text-zinc-400">{a.status === 'trial' ? 'Valor após o teste' : 'Próxima cobrança estimada'}</p>
                  <p className="num mt-1 text-3xl font-semibold">{brl(valorMensal)}</p>
                  <p className="num mt-1 text-sm text-zinc-300">{a.obras_ativas} obras ativas × {plano.preco ? brl(plano.preco) : '-'}</p>
                </div>
              </div>
              {a.status === 'trial' ? (
                <div className="p-6">
                  <div className="mb-2 flex justify-between text-sm"><span className="font-semibold text-zinc-900">Período de teste</span><span className="num text-zinc-600"><strong className="text-zinc-900">{diasTrial} dias</strong> restantes</span></div>
                  <Progress value={((14 - diasTrial) / 14) * 100} label="Dias de teste usados" />
                  <p className="mt-3 text-[13px] text-zinc-600">O teste termina em {dataCurta(a.trial_fim)}. Sem cartão cadastrado, nada é cobrado automaticamente.</p>
                  <Button className="mt-4" variant="primary" onClick={() => toast(SEM_STRIPE)}><CreditCard size={16} aria-hidden /> Cadastrar forma de pagamento</Button>
                </div>
              ) : (
                <dl className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-3">
                  <div><dt className="flex items-center gap-1.5 text-xs text-zinc-500"><CalendarClock size={13} aria-hidden /> Próxima cobrança</dt><dd className="mt-1 text-sm font-semibold text-zinc-900">{a.status === 'canceled' ? 'Nenhuma' : dataCurta(a.proxima_cobranca)}</dd></div>
                  <div><dt className="flex items-center gap-1.5 text-xs text-zinc-500"><CreditCard size={13} aria-hidden /> Forma de pagamento</dt><dd className="mt-1 text-sm font-semibold text-zinc-900">{a.forma_pagamento ?? 'Não cadastrada'}</dd></div>
                  <div><dt className="text-xs text-zinc-500">Cliente desde</dt><dd className="mt-1 text-sm font-semibold text-zinc-900">{dataCurta(a.trial_inicio)}</dd></div>
                </dl>
              )}
            </Card>

            <Card>
              <CardHeader title="Gerenciar assinatura" icon={Settings2} />
              <div className="grid grid-cols-1 gap-2 p-5">
                <Button asChild variant="secondary" className="justify-start"><Link href="/billing/planos"><ArrowUpRight size={16} aria-hidden /> Mudar de plano</Link></Button>
                <Button variant="secondary" className="justify-start" onClick={() => toast(SEM_STRIPE)}><CreditCard size={16} aria-hidden /> Alterar forma de pagamento</Button>
                <Button variant="secondary" className="justify-start" onClick={() => toast(SEM_STRIPE)}><Receipt size={16} aria-hidden /> Dados para nota fiscal</Button>
                {a.status !== 'canceled' && <Button variant="ghost" className="justify-start text-red-700 hover:bg-red-50 hover:text-red-800" onClick={() => estado.mutate(['canceled'])}>Cancelar assinatura</Button>}
                <p className="mt-2 text-xs leading-relaxed text-zinc-500">A cobrança é por obra ativa. Obras pausadas ou encerradas não são cobradas.</p>
              </div>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader title="Histórico de cobranças" description="Faturas fictícias para demonstração." icon={Receipt} />
            <div className="mt-3">
              <DataTable
                rows={a.status === 'trial' ? [] : a.faturas}
                rowKey={(f) => f.id}
                empty={{ title: 'Nenhuma cobrança ainda', description: 'Durante o período de teste não há faturas.', icon: Receipt }}
                columns={[
                  { key: 'n', header: 'Fatura', cell: (f) => <span className="num font-medium text-zinc-900">{f.numero}</span> },
                  { key: 'e', header: 'Emissão', cell: (f) => dataCurta(f.emitida_em) },
                  { key: 'o', header: 'Obras ativas', align: 'right', cell: (f) => <span className="num">{f.obras_ativas}</span> },
                  { key: 'v', header: 'Valor', align: 'right', cell: (f) => <span className="num font-semibold text-zinc-900">{brl(f.valor)}</span> },
                  { key: 's', header: 'Situação', cell: (f) => <Badge tone={f.status === 'paga' ? 'success' : f.status === 'falhou' ? 'danger' : 'warning'}>{f.status === 'paga' ? 'Paga' : f.status === 'falhou' ? 'Falhou' : 'Em aberto'}</Badge> },
                  { key: 'd', header: <span className="sr-only">Baixar</span>, align: 'right', cell: () => <Button variant="ghost" size="icon-sm" aria-label="Baixar fatura" onClick={() => toast('Download de faturas disponível com a integração do Stripe.')}><Download size={15} /></Button> },
                ]}
              />
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
