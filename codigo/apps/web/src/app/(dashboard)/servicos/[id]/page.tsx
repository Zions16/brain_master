'use client'
import * as React from 'react'
import Link from 'next/link'
import { History, Power, Ruler, TrendingUp } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { Skeleton } from '@/components/ui/misc'
import { ReajusteDialog } from '@/components/domain/servicos'
import { colunasMedicao } from '@/components/domain/medicoes'
import { ErroCarregar } from '@/components/domain/shared'
import { useRepoMutation, useServico } from '@/data/hooks'
import { brl, dataCurta, num, UNIDADE_LABEL, UNIDADE_NOME, contagem } from '@/lib/format'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'

export default function ServicoPage({ params }: { params: { id: string } }) {
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const { data: s, isLoading, error } = useServico(params.id)
  const [reajuste, setReajuste] = React.useState(false)
  const toggle = useRepoMutation('alternarServicoAtivo', { sucesso: (r) => (r.ativo ? 'Serviço reativado' : 'Serviço desativado para novas medições') })
  if (error) return <ErroCarregar erro={error} />
  if (isLoading || !s) return <Skeleton className="h-96 w-full rounded-xl" />
  const u = UNIDADE_LABEL[s.unidade_medida]
  const margem = s.valor_cobranca ? ((s.valor_cobranca - s.valor_pagamento) / s.valor_cobranca) * 100 : 0

  return (
    <div className="animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: 'Serviços', href: '/servicos' }, { label: s.nome }]}
        title={s.nome}
        description={<>Obra <Link href={`/obras/${s.obra_id}`} className="font-medium text-zinc-900 hover:underline">{s.obra_nome}</Link> · {s.categoria} · {UNIDADE_NOME[s.unidade_medida]}</>}
        meta={<Badge tone={s.ativo ? 'success' : 'neutral'}>{s.ativo ? 'Ativo para medições' : 'Inativo'}</Badge>}
        actions={
          perfil === 'GESTOR' && (
            <>
              <Button variant="ghost" loading={toggle.isPending} onClick={() => toggle.mutate([s.id])}><Power size={15} aria-hidden /> {s.ativo ? 'Desativar' : 'Reativar'}</Button>
              <Button variant="primary" onClick={() => setReajuste(true)}><TrendingUp size={16} aria-hidden /> Reajustar preço</Button>
            </>
          )
        }
      />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat emphasis label={`Preço pago por ${u}`} value={brl(s.valor_pagamento)} hint={`vigente desde ${dataCurta(s.precos[0].vigente_desde)}`} />
        <Stat label={`Preço cobrado por ${u}`} value={brl(s.valor_cobranca)} hint={`margem de ${margem.toFixed(1).replace('.', ',')}%`} />
        <Stat label="Executado (aprovado)" icon={Ruler} value={`${num(Math.round(s.executado))} ${u}`} hint={`de ${num(s.quantidade_prevista)} ${u} previstos`} />
        <Stat label="Valor produzido" value={brl(s.valor_produzido)} hint="pago ou a pagar à equipe" />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader title="Histórico de preços" description="Cada reajuste vale a partir da data indicada. Nada é recalculado para trás." icon={History} />
          <ol className="p-5">
            {s.precos.map((p, i) => (
              <li key={p.id} className="relative flex gap-4 pb-5 last:pb-0">
                {i < s.precos.length - 1 && <span className="absolute left-[7px] top-5 h-[calc(100%-1rem)] w-px bg-zinc-200" aria-hidden />}
                <span className={cn('relative mt-1 h-[15px] w-[15px] shrink-0 rounded-full border-[3px]', i === 0 ? 'border-brand-500 bg-white' : 'border-zinc-300 bg-white')} aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="num text-sm font-semibold text-zinc-900">{brl(p.valor_pagamento)} / {u} <span className="font-normal text-zinc-500">· cobrado {brl(p.valor_cobranca)}</span></p>
                    {i === 0 ? <Badge tone="brand">Vigente</Badge> : <span className="text-xs text-zinc-500">até {dataCurta(s.precos[i - 1].vigente_desde)}</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-500">Desde {dataCurta(p.vigente_desde)} · {p.alterado_por_nome}</p>
                  <p className="mt-1.5 text-[13px] text-zinc-700">{p.motivo}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="Medições por preço vigente" description="Prova de que reajustes não alteram o passado." />
          <ul className="divide-y divide-zinc-100 px-5 pb-2">
            {s.por_preco.sort((a, b) => b.valor_unitario - a.valor_unitario).map((p) => (
              <li key={p.valor_unitario} className="flex items-center justify-between gap-3 py-3 text-[13px]">
                <span>
                  <span className="num block font-semibold text-zinc-900">{brl(p.valor_unitario)} / {u}</span>
                  <span className="num text-xs text-zinc-500">{contagem(p.medicoes, 'medição', 'medições')} · {num(p.quantidade)} {u}</span>
                </span>
                <span className="num font-semibold text-zinc-900">{brl(p.valor)}</span>
              </li>
            ))}
            {s.por_preco.length === 0 && <li className="py-6 text-center text-sm text-zinc-500">Sem medições aprovadas.</li>}
          </ul>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Últimas medições deste serviço" />
        <div className="mt-3"><DataTable rows={s.ultimas} rowKey={(m) => m.id} href={(m) => `/medicoes/${m.id}`} columns={colunasMedicao({ obra: false })} /></div>
      </Card>
      <ReajusteDialog servico={s} open={reajuste} onOpenChange={setReajuste} />
    </div>
  )
}
