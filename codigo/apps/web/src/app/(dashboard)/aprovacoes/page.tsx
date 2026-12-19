'use client'
import * as React from 'react'
import Link from 'next/link'
import { CheckCheck, CheckCircle2, ClipboardCheck, ExternalLink, GitCompareArrows, Inbox, ThumbsDown, UserRound } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Textarea, Label } from '@/components/ui/form'
import { DataTable } from '@/components/ui/data-table'
import { Avatar, DescList, EmptyState, Skeleton } from '@/components/ui/misc'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CorrecaoDialog, MotivoDialog } from '@/components/domain/medicoes'
import { ErroCarregar } from '@/components/domain/shared'
import { useAprovacoes, useRepoMutation } from '@/data/hooks'
import { repo, MODO_DEMONSTRACAO } from '@/data'
import { FilaApi } from '@/components/domain/FilaApi'
import { useAuthStore } from '@/store/auth'
import type { MedicaoView } from '@/data'
import { brl, dataCurta, dataHora, qtd, relativo, contagem } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'

function Revisao({ m, onDecidido }: { m: MedicaoView; onDecidido: () => void }) {
  const [obs, setObs] = React.useState('')
  const [rejeitar, setRejeitar] = React.useState(false)
  const [corrigir, setCorrigir] = React.useState(false)
  React.useEffect(() => setObs(''), [m.id])
  const aprovar = useRepoMutation('aprovarMedicao', { sucesso: (r) => `Medição #${r.numero} aprovada`, onSuccess: onDecidido })
  const rej = useRepoMutation('rejeitarMedicao', { sucesso: (r) => `Medição #${r.numero} rejeitada`, onSuccess: () => { setRejeitar(false); onDecidido() } })
  return (
    <div className="animate-fade-in">
      <div className="border-b border-zinc-100 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="num text-xs font-semibold text-zinc-500">Medição #{m.numero} · {dataCurta(m.data)}</p>
            <h2 className="mt-1 text-lg font-semibold text-zinc-900">{m.servico_nome}</h2>
            <p className="text-[13px] text-zinc-600">{m.obra_nome}</p>
          </div>
          <Button asChild variant="ghost" size="icon-sm" aria-label="Abrir medição completa">
            <Link href={`/medicoes/${m.id}`}><ExternalLink size={15} /></Link>
          </Button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-zinc-50 p-3">
            <p className="text-xs text-zinc-500">Quantidade</p>
            <p className="num text-lg font-semibold text-zinc-900">{qtd(m.quantidade, m.unidade)}</p>
          </div>
          <div className="rounded-lg bg-zinc-900 p-3">
            <p className="text-xs text-zinc-400">Valor a liberar</p>
            <p className="num text-lg font-semibold text-white">{brl(m.valor_calculado)}</p>
          </div>
        </div>
      </div>
      <div className="space-y-5 p-5">
        <DescList
          itens={[
            { label: 'Funcionário', value: `${m.funcionario_nome} (${m.funcionario_funcao})` },
            { label: 'Preço unitário', value: brl(m.valor_unitario) },
            { label: 'Responsável pelo registro', value: <span className="inline-flex items-center gap-1.5"><UserRound size={13} aria-hidden /> {m.medido_por_nome}</span> },
            { label: 'Registrada', value: dataHora(m.created_at) },
          ]}
        />
        {m.substitui_id && <p className="flex items-center gap-2 rounded-lg bg-violet-50 p-3 text-[13px] text-violet-900"><GitCompareArrows size={15} aria-hidden /> Esta medição é a correção de uma anterior.</p>}
        {m.observacao && <p className="rounded-lg border-l-2 border-zinc-300 bg-zinc-50 px-3 py-2 text-[13px] text-zinc-700">{m.observacao}</p>}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="obs-aprov">Observação da aprovação (opcional)</Label>
          <Textarea id="obs-aprov" value={obs} onChange={(e) => setObs(e.target.value)} className="min-h-[64px]" placeholder="Ex.: conferido com o diário de obra" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-zinc-100 bg-zinc-50/60 p-4">
        <Button variant="success" className="flex-1" loading={aprovar.isPending} onClick={() => aprovar.mutate([m.id, obs])}><CheckCircle2 size={16} aria-hidden /> Aprovar</Button>
        <Button variant="secondary" onClick={() => setCorrigir(true)}><GitCompareArrows size={16} aria-hidden /> Corrigir</Button>
        <Button variant="secondary" onClick={() => setRejeitar(true)}><ThumbsDown size={16} aria-hidden /> Rejeitar</Button>
      </div>
      <MotivoDialog open={rejeitar} onOpenChange={setRejeitar} titulo={`Rejeitar medição #${m.numero}`} descricao="A medição fica cancelada, com o motivo visível para o engenheiro. Ela não é apagada." rotuloBotao="Rejeitar" icon={ThumbsDown} carregando={rej.isPending} onConfirmar={(motivo) => rej.mutate([m.id, motivo])} />
      <CorrecaoDialog medicao={m} open={corrigir} onOpenChange={setCorrigir} onCorrigida={onDecidido} />
    </div>
  )
}

export default function AprovacoesPage() {
  const u = useAuthStore(s => s.usuario)
  if (!MODO_DEMONSTRACAO) return <FilaApi key={u?.empresa_id+':'+u?.id+':'+u?.perfil} />
  return <Demo />
}

function Demo() {
  const qc = useQueryClient()
  const { data, isLoading, error } = useAprovacoes()
  const [selId, setSelId] = React.useState<string | null>(null)
  const [marcadas, setMarcadas] = React.useState<string[]>([])
  const [emLote, setEmLote] = React.useState(false)
  if (error) return <ErroCarregar erro={error} />
  const pendentes = data?.pendentes ?? []
  const sel = pendentes.find((m) => m.id === selId) ?? pendentes[0]
  const total = pendentes.reduce((a, m) => a + m.valor_calculado, 0)
  const marcadasValidas = marcadas.filter((id) => pendentes.some((m) => m.id === id))

  async function aprovarLote() {
    setEmLote(true)
    for (const id of marcadasValidas) await repo.aprovarMedicao(id, 'Aprovada em lote.')
    setEmLote(false)
    toast.success(contagem(marcadasValidas.length, 'medição aprovada', 'medições aprovadas'), { description: 'Simulação local. Nenhum dado foi enviado ao servidor.' })
    setMarcadas([])
    qc.invalidateQueries()
  }

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Aprovações"
        description="Medições registradas pelos engenheiros. Só depois de aprovadas entram no pagamento."
        meta={data && <span className="num text-[13px] text-zinc-600"><strong className="text-zinc-900">{pendentes.length}</strong> pendentes · <strong className="text-zinc-900">{brl(total)}</strong> aguardando liberação</span>}
      />
      <Tabs defaultValue="fila">
        <TabsList>
          <TabsTrigger value="fila">Fila de aprovação {pendentes.length > 0 && <span className="num rounded-full bg-brand-100 px-1.5 text-[11px] font-semibold text-brand-800">{pendentes.length}</span>}</TabsTrigger>
          <TabsTrigger value="historico">Histórico de decisões</TabsTrigger>
        </TabsList>

        <TabsContent value="fila">
          {isLoading ? (
            <Skeleton className="h-[480px] w-full rounded-xl" />
          ) : pendentes.length === 0 ? (
            <Card><EmptyState icon={CheckCheck} title="Fila zerada" description="Nenhuma medição aguardando aprovação. As novas medições dos engenheiros aparecem aqui." /></Card>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
              <Card className="overflow-hidden">
                <div className="flex items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3">
                  <label className="flex items-center gap-2 text-[13px] font-medium text-zinc-700">
                    <input type="checkbox" className="h-4 w-4 accent-zinc-900" checked={marcadasValidas.length === pendentes.length} onChange={(e) => setMarcadas(e.target.checked ? pendentes.map((m) => m.id) : [])} />
                    Selecionar todas
                  </label>
                  <Button size="sm" variant="success" disabled={marcadasValidas.length === 0} loading={emLote} onClick={aprovarLote}>
                    <CheckCheck size={15} aria-hidden /> Aprovar {marcadasValidas.length || ''} selecionadas
                  </Button>
                </div>
                <ul className="max-h-[640px] divide-y divide-zinc-100 overflow-y-auto">
                  {pendentes.map((m) => {
                    const ativo = sel?.id === m.id
                    return (
                      <li key={m.id} className={cn('flex items-start gap-3 px-4 py-3.5 transition-colors', ativo ? 'bg-brand-50/60' : 'hover:bg-zinc-50')}>
                        <input type="checkbox" aria-label={`Selecionar medição ${m.numero}`} className="mt-1 h-4 w-4 accent-zinc-900" checked={marcadas.includes(m.id)} onChange={(e) => setMarcadas(e.target.checked ? [...marcadas, m.id] : marcadas.filter((x) => x !== m.id))} />
                        <button type="button" onClick={() => setSelId(m.id)} className="flex min-w-0 flex-1 items-start gap-3 text-left" aria-current={ativo ? 'true' : undefined}>
                          <Avatar nome={m.funcionario_nome} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-2">
                              <span className="truncate text-[13px] font-semibold text-zinc-900">{m.funcionario_nome}</span>
                              <span className="num shrink-0 text-[13px] font-semibold text-zinc-900">{brl(m.valor_calculado)}</span>
                            </span>
                            <span className="block truncate text-xs text-zinc-600">{qtd(m.quantidade, m.unidade)} · {m.servico_nome}</span>
                            <span className="mt-0.5 block truncate text-xs text-zinc-500">#{m.numero} · {m.obra_nome} · {m.medido_por_nome} · {relativo(m.created_at)}</span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </Card>
              <Card className="h-fit overflow-hidden lg:sticky lg:top-24">{sel ? <Revisao m={sel} onDecidido={() => setSelId(null)} /> : <EmptyState icon={Inbox} title="Selecione uma medição" />}</Card>
            </div>
          )}
        </TabsContent>

        <TabsContent value="historico">
          <Card>
            <DataTable
              rows={data?.decisoes}
              loading={isLoading}
              rowKey={(h) => h.id}
              href={(h) => `/medicoes/${h.medicao_id}`}
              rotulo="decisões"
              empty={{ title: 'Nenhuma decisão registrada', icon: ClipboardCheck }}
              columns={[
                { key: 'dec', header: 'Decisão', cell: (h) => <Badge tone={h.acao === 'aprovada' ? 'success' : 'danger'}>{h.acao === 'aprovada' ? 'Aprovada' : 'Rejeitada'}</Badge> },
                { key: 'med', header: 'Medição', cell: (h) => <div><p className="num font-medium text-zinc-900">#{h.medicao.numero} · {h.medicao.funcionario_nome}</p><p className="truncate text-xs text-zinc-500">{h.medicao.servico_nome}</p></div> },
                { key: 'valor', header: 'Valor', align: 'right', cell: (h) => <span className="num">{brl(h.medicao.valor_calculado)}</span> },
                { key: 'quem', header: 'Responsável', cell: (h) => <div><p>{h.alterado_por_nome}</p><p className="text-xs text-zinc-500">{dataHora(h.data_alteracao)}</p></div> },
                { key: 'mot', header: 'Observação', hideOnMobile: true, cell: (h) => <span className="line-clamp-2 max-w-[280px] text-xs text-zinc-600">{h.motivo}</span> },
              ]}
            />
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
