'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, Ban, CheckCircle2, ClipboardCheck, Clock3, GitCompareArrows, History, PlusCircle, ThumbsDown, XCircle } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { DescList, Skeleton } from '@/components/ui/misc'
import { AvisoFechada, CorrecaoDialog, MotivoDialog } from '@/components/domain/medicoes'
import { MedicaoStatus, STATUS_MEDICAO_LABEL } from '@/components/domain/status'
import { ErroCarregar } from '@/components/domain/shared'
import { useMedicao, useRepoMutation } from '@/data/hooks'
import { podeCancelar, podeCorrigir } from '@/data/rules'
import type { MedicaoHistorico } from '@/data/types'
import { brl, dataCurta, dataHora, qtd } from '@/lib/format'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'

const ACAO: Record<MedicaoHistorico['acao'], { label: string; icon: React.ElementType; cls: string }> = {
  criada: { label: 'Registrada', icon: PlusCircle, cls: 'bg-zinc-100 text-zinc-700' },
  aprovada: { label: 'Aprovada', icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-700' },
  rejeitada: { label: 'Rejeitada', icon: ThumbsDown, cls: 'bg-red-50 text-red-700' },
  corrigida: { label: 'Corrigida', icon: GitCompareArrows, cls: 'bg-violet-50 text-violet-700' },
  substituta: { label: 'Criada como substituta', icon: GitCompareArrows, cls: 'bg-brand-50 text-brand-700' },
  cancelada: { label: 'Cancelada', icon: Ban, cls: 'bg-red-50 text-red-700' },
}

export default function MedicaoDetalhePage({ params }: { params: { id: string } }) {
  const router = useRouter()
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const { data, isLoading, error } = useMedicao(params.id)
  const [corrigir, setCorrigir] = React.useState(false)
  const [cancelar, setCancelar] = React.useState(false)
  const [rejeitar, setRejeitar] = React.useState(false)
  const cancelarMut = useRepoMutation('cancelarMedicao', { sucesso: 'Medição cancelada. Ela continua visível no histórico.', onSuccess: () => setCancelar(false) })
  const aprovarMut = useRepoMutation('aprovarMedicao', { sucesso: 'Medição aprovada. Já conta para o pagamento.' })
  const rejeitarMut = useRepoMutation('rejeitarMedicao', { sucesso: 'Medição rejeitada', onSuccess: () => setRejeitar(false) })

  if (error) return <ErroCarregar erro={error} />
  if (isLoading || !data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  const m = data.medicao
  const gestor = perfil === 'GESTOR'
  const editor = gestor || perfil === 'ENGENHEIRO'
  const fechada = !!m.fechada_em
  const substituta = data.cadeia.find((x) => x.id === m.substituida_por_id)
  const original = data.cadeia.find((x) => x.id === m.substitui_id)

  return (
    <div className="animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: 'Medições', href: '/medicoes' }, { label: `#${m.numero}` }]}
        title={<span className="num">Medição #{m.numero}</span>}
        description={`${m.servico_nome} · ${m.obra_nome}`}
        meta={
          <>
            <MedicaoStatus status={m.status} />
            {m.substitui_id && <Badge tone="brand">Substitui a #{original?.numero}</Badge>}
          </>
        }
        actions={
          <>
            {gestor && m.status === 'pendente_aprovacao' && (
              <>
                <Button variant="secondary" onClick={() => setRejeitar(true)}><ThumbsDown size={16} aria-hidden /> Rejeitar</Button>
                <Button variant="success" loading={aprovarMut.isPending} onClick={() => aprovarMut.mutate([m.id, undefined])}><ClipboardCheck size={16} aria-hidden /> Aprovar</Button>
              </>
            )}
            {editor && podeCorrigir(m) && !fechada && (
              <Button variant={m.status === 'pendente_aprovacao' && gestor ? 'secondary' : 'primary'} onClick={() => setCorrigir(true)}>
                <GitCompareArrows size={16} aria-hidden /> Corrigir
              </Button>
            )}
            {gestor && podeCancelar(m) && !fechada && (
              <Button variant="ghost" onClick={() => setCancelar(true)}><XCircle size={16} aria-hidden /> Cancelar</Button>
            )}
          </>
        }
      />

      {m.status === 'corrigida' && substituta && (
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-violet-200 bg-violet-50 p-4 sm:flex-row sm:items-center">
          <GitCompareArrows size={18} className="shrink-0 text-violet-700" aria-hidden />
          <p className="flex-1 text-sm text-violet-950">Esta medição foi <strong>corrigida</strong> e não entra no pagamento. O valor que vale está na medição <strong>#{substituta.numero}</strong>.</p>
          <Button asChild variant="secondary" size="sm"><Link href={`/medicoes/${substituta.id}`}>Abrir #{substituta.numero}</Link></Button>
        </div>
      )}
      {m.status === 'cancelada' && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
          <Ban size={18} className="shrink-0 text-red-700" aria-hidden />
          <p className="text-sm text-red-950">Medição cancelada. Permanece registrada para auditoria e não entra no pagamento.</p>
        </div>
      )}
      {m.status === 'pendente_aprovacao' && (
        <div className="mb-5 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <Clock3 size={18} className="shrink-0 text-amber-700" aria-hidden />
          <p className="text-sm text-amber-950">Aguardando aprovação do gestor. Enquanto pendente, não entra no pagamento.</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-t-xl bg-zinc-100 sm:grid-cols-3">
              {[
                ['Quantidade', qtd(m.quantidade, m.unidade)],
                ['Preço unitário (na data)', brl(m.valor_unitario)],
                ['Valor calculado', brl(m.valor_calculado)],
              ].map(([k, v], i) => (
                <div key={k} className={cn('bg-white p-5', i === 2 && 'sm:bg-zinc-900')}>
                  <p className={cn('text-xs font-medium', i === 2 ? 'text-zinc-500 sm:text-zinc-400' : 'text-zinc-500')}>{k}</p>
                  <p className={cn('num mt-1 text-xl font-semibold', i === 2 ? 'text-zinc-900 sm:text-white' : 'text-zinc-900', (m.status === 'corrigida' || m.status === 'cancelada') && 'line-through decoration-zinc-400')}>{v}</p>
                </div>
              ))}
            </div>
            <div className="p-5">
              <DescList
                itens={[
                  { label: 'Funcionário', value: <Link className="hover:underline" href={`/funcionarios/${m.funcionario_id}`}>{m.funcionario_nome} ({m.funcionario_funcao})</Link> },
                  { label: 'Obra', value: <Link className="hover:underline" href={`/obras/${m.obra_id}`}>{m.obra_nome}</Link> },
                  { label: 'Serviço', value: m.servico_nome },
                  { label: 'Data de execução', value: dataCurta(m.data) },
                  { label: 'Registrada por', value: `${m.medido_por_nome} em ${dataHora(m.created_at)}` },
                  { label: 'Aprovada por', value: m.aprovado_por_nome ?? (m.status === 'pendente_aprovacao' ? 'Ainda não aprovada' : m.status === 'ativa' ? 'Dispensada (registrada pelo gestor)' : 'Não se aplica') },
                  { label: 'Status', value: STATUS_MEDICAO_LABEL[m.status] },
                  { label: 'Pagamento', value: m.fechada_em ? `${m.fechada_em.fechamento_codigo ?? 'Fechamento'} · ${m.fechada_em.status === 'realizado' ? 'pago' : 'pendente'}` : m.status === 'ativa' ? 'Entra no próximo fechamento' : 'Não entra no pagamento' },
                ]}
              />
              {m.observacao && <p className="mt-5 rounded-lg bg-zinc-50 p-3 text-[13px] text-zinc-700"><span className="font-semibold">Observação:</span> {m.observacao}</p>}
            </div>
          </Card>
          {editor && fechada && podeCorrigir(m) && <AvisoFechada m={m} />}

          <Card>
            <CardHeader title="Histórico de alterações" description="Registro imutável. Toda alteração guarda autor, data e motivo." icon={History} />
            <ol className="px-5 py-4">
              {data.historico.map((h, i) => {
                const a = ACAO[h.acao]
                return (
                  <li key={h.id} className="relative flex gap-3 pb-5 last:pb-0">
                    {i < data.historico.length - 1 && <span className="absolute left-4 top-8 h-[calc(100%-2rem)] w-px bg-zinc-200" aria-hidden />}
                    <span className={cn('relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', a.cls)}><a.icon size={15} aria-hidden /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] text-zinc-900">
                        <strong>{a.label}</strong> <span className="num text-zinc-500">· #{h.medicao_numero}</span>
                        {h.acao === 'corrigida' && <span className="num text-zinc-600"> · quantidade {h.valor_anterior.replace('.', ',')} → {h.valor_novo.replace('.', ',')}</span>}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-500">{h.alterado_por_nome} · {dataHora(h.data_alteracao)}</p>
                      {h.motivo && <p className="mt-1.5 rounded-md border-l-2 border-zinc-300 bg-zinc-50 px-3 py-1.5 text-[13px] text-zinc-700">{h.motivo}</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader title="Cadeia de correções" description={data.cadeia.length > 1 ? 'Da medição original até a que vale hoje.' : 'Esta medição nunca foi corrigida.'} icon={GitCompareArrows} />
          <ol className="space-y-1 p-5">
            {data.cadeia.map((c, i) => {
              const atual = c.id === m.id
              return (
                <li key={c.id}>
                  {i > 0 && <ArrowDown size={14} className="mx-auto my-1 text-zinc-400" aria-hidden />}
                  <button
                    type="button"
                    onClick={() => !atual && router.push(`/medicoes/${c.id}`)}
                    className={cn('w-full rounded-lg border p-3 text-left transition-colors', atual ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50')}
                    aria-current={atual ? 'true' : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="num text-sm font-semibold text-zinc-900">#{c.numero}{i === 0 && data.cadeia.length > 1 ? ' · original' : ''}</span>
                      <MedicaoStatus status={c.status} />
                    </div>
                    <p className={cn('num mt-1 text-[13px]', c.status === 'corrigida' || c.status === 'cancelada' ? 'text-zinc-500 line-through' : 'font-medium text-zinc-900')}>
                      {qtd(c.quantidade, c.unidade)} · {brl(c.valor_calculado)}
                    </p>
                  </button>
                </li>
              )
            })}
          </ol>
          <p className="border-t border-zinc-100 px-5 py-3 text-xs leading-relaxed text-zinc-500">Somente a última medição aprovada da cadeia entra no pagamento. As anteriores ficam registradas para auditoria.</p>
        </Card>
      </div>

      <CorrecaoDialog medicao={m} open={corrigir} onOpenChange={setCorrigir} onCorrigida={(n) => router.push(`/medicoes/${n.id}`)} />
      <MotivoDialog open={cancelar} onOpenChange={setCancelar} titulo={`Cancelar medição #${m.numero}`} descricao="A medição não é apagada: fica como cancelada, visível no histórico, e deixa de contar para o pagamento." rotuloBotao="Cancelar medição" carregando={cancelarMut.isPending} onConfirmar={(motivo) => cancelarMut.mutate([m.id, motivo])} />
      <MotivoDialog open={rejeitar} onOpenChange={setRejeitar} titulo={`Rejeitar medição #${m.numero}`} descricao="O engenheiro verá o motivo. A medição fica cancelada e não entra no pagamento." rotuloBotao="Rejeitar medição" icon={ThumbsDown} carregando={rejeitarMut.isPending} onConfirmar={(motivo) => rejeitarMut.mutate([m.id, motivo])} />
    </div>
  )
}
