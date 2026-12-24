'use client'
import * as React from 'react'
import { BadgeCheck, Banknote, Lock, MoreHorizontal, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogBody, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field, Input, Select, Textarea } from '@/components/ui/form'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@/components/ui/menu'
import { SearchInput, Segmented, Tooltip } from '@/components/ui/misc'
import { usePagamentos, useRepoMutation } from '@/data/hooks'
import type { StatusPagamento } from '@/data/types'
import { hojeISO } from '@/lib/dates'
import { brl, dataCurta, rotuloCurtoPeriodo, contagem } from '@/lib/format'
import { MotivoDialog } from './medicoes'
import { PagamentoStatus } from './status'
import { ErroCarregar } from './shared'

type PagamentoLinha = NonNullable<ReturnType<typeof usePagamentos>['data']>[number]

/** RN-011: marcar como realizado é definitivo. O diálogo deixa isso explícito. */
export function RealizarPagamentoDialog({ pagamento, open, onOpenChange }: { pagamento: PagamentoLinha | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [forma, setForma] = React.useState('PIX')
  const [data, setData] = React.useState(hojeISO())
  const [obs, setObs] = React.useState('')
  const [ciente, setCiente] = React.useState(false)
  React.useEffect(() => {
    if (open) {
      setForma('PIX')
      setData(hojeISO())
      setObs('')
      setCiente(false)
    }
  }, [open])
  const realizar = useRepoMutation('realizarPagamento', { sucesso: 'Pagamento marcado como realizado', onSuccess: () => onOpenChange(false) })
  if (!pagamento) return null
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Marcar pagamento como realizado" description={`${pagamento.funcionario_nome} · ${pagamento.obra_nome}`} icon={Banknote} tone="success">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!ciente) return
            realizar.mutate([pagamento.id, { forma_pagamento: forma, data_pagamento: data, observacao: obs }])
          }}
        >
          <DialogBody>
            <div className="rounded-xl bg-zinc-900 p-4 text-white">
              <p className="text-[13px] text-zinc-300">Valor do período {rotuloCurtoPeriodo(pagamento.periodo_inicio, pagamento.periodo_fim)}</p>
              <p className="num mt-1 text-2xl font-semibold">{brl(pagamento.valor_total)}</p>
              <p className="mt-1 text-xs text-zinc-400">{contagem(pagamento.total_medicoes, 'medição aprovada', 'medições aprovadas')}{pagamento.fechamento_codigo ? ` · ${pagamento.fechamento_codigo}` : ''}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Forma de pagamento" htmlFor="p-forma">
                <Select id="p-forma" value={forma} onChange={(e) => setForma(e.target.value)}>
                  <option>PIX</option>
                  <option>Transferência bancária</option>
                  <option>Dinheiro</option>
                </Select>
              </Field>
              <Field label="Data do pagamento" htmlFor="p-data">
                <Input id="p-data" type="date" value={data} max={hojeISO()} onChange={(e) => setData(e.target.value)} />
              </Field>
            </div>
            <Field label="Observação" htmlFor="p-obs" hint="Opcional. Ex.: comprovante enviado por WhatsApp.">
              <Textarea id="p-obs" value={obs} onChange={(e) => setObs(e.target.value)} className="min-h-[64px]" />
            </Field>
            <label className="flex cursor-pointer gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[13px] leading-snug text-amber-900">
              <input type="checkbox" checked={ciente} onChange={(e) => setCiente(e.target.checked)} className="mt-0.5 h-4 w-4 accent-zinc-900" />
              <span>
                <strong>Esta ação não pode ser desfeita.</strong> Depois de realizado, o pagamento não muda de status nem de valor. Qualquer ajuste entra no próximo período, com observação.
              </span>
            </label>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" variant="success" disabled={!ciente} loading={realizar.isPending}>Confirmar pagamento</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

type Filtro = 'todos' | StatusPagamento

export function PagamentosLista({ obraId, funcionarioId, acoes = true, filtroInicial = 'todos' }: { obraId?: string; funcionarioId?: string; acoes?: boolean; filtroInicial?: Filtro }) {
  const { data, isLoading, error } = usePagamentos({ funcionario_id: funcionarioId })
  const [filtro, setFiltro] = React.useState<Filtro>(filtroInicial)
  const [busca, setBusca] = React.useState('')
  const [pagar, setPagar] = React.useState<PagamentoLinha | null>(null)
  const [cancelar, setCancelar] = React.useState<PagamentoLinha | null>(null)
  const cancelarMut = useRepoMutation('cancelarPagamento', { sucesso: 'Pagamento cancelado. As medições voltam para o próximo fechamento.', onSuccess: () => setCancelar(null) })

  if (error) return <ErroCarregar erro={error} />
  const base = (data ?? []).filter((p) => !obraId || p.obra_id === obraId)
  const lista = base.filter((p) => (filtro === 'todos' || p.status === filtro) && `${p.funcionario_nome} ${p.obra_nome} ${p.fechamento_codigo ?? ''}`.toLowerCase().includes(busca.toLowerCase()))
  const soma = (s: StatusPagamento) => base.filter((p) => p.status === s).reduce((a, p) => a + p.valor_total, 0)

  return (
    <Card>
      <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 lg:flex-row lg:items-center">
        <SearchInput value={busca} onChange={setBusca} placeholder="Funcionário, obra ou fechamento" label="Buscar pagamentos" className="lg:w-72" />
        <Segmented
          label="Status do pagamento"
          value={filtro}
          onChange={setFiltro}
          options={[
            { value: 'todos', label: 'Todos' },
            { value: 'pendente', label: `Pendentes · ${brl(soma('pendente'))}` },
            { value: 'realizado', label: `Pagos · ${brl(soma('realizado'))}` },
            { value: 'cancelado', label: 'Cancelados' },
          ]}
          className="overflow-x-auto"
        />
      </div>
      <DataTable
        rows={isLoading ? undefined : lista}
        loading={isLoading}
        rowKey={(p) => p.id}
        porPagina={15}
        rotulo="pagamentos"
        empty={{ title: 'Nenhum pagamento neste filtro', icon: Banknote }}
        columns={[
          { key: 'func', header: 'Funcionário', cell: (p) => <div><p className="font-medium text-zinc-900">{p.funcionario_nome}</p><p className="text-xs text-zinc-500">{p.obra_nome}</p></div> },
          { key: 'per', header: 'Período', cell: (p) => <div><p className="num whitespace-nowrap">{rotuloCurtoPeriodo(p.periodo_inicio, p.periodo_fim)}</p><p className="text-xs text-zinc-500">{p.fechamento_codigo ?? 'Sem fechamento'}</p></div> },
          { key: 'med', header: 'Medições', align: 'right', hideOnMobile: true, cell: (p) => <span className="num">{p.total_medicoes}</span> },
          { key: 'valor', header: 'Valor', align: 'right', cell: (p) => <span className="num font-semibold text-zinc-900">{brl(p.valor_total)}</span> },
          {
            key: 'st',
            header: 'Status',
            cell: (p) => (
              <div>
                <PagamentoStatus status={p.status} />
                {p.status === 'realizado' && p.data_pagamento && <p className="mt-1 text-[11px] text-zinc-500">{dataCurta(p.data_pagamento)} · {p.forma_pagamento}</p>}
              </div>
            ),
          },
          ...(acoes
            ? [
                {
                  key: 'acao',
                  header: <span className="sr-only">Ações</span>,
                  align: 'right' as const,
                  cell: (p: PagamentoLinha) =>
                    p.status === 'pendente' ? (
                      <div className="flex items-center justify-end gap-1">
                        <Button size="sm" variant="dark" onClick={() => setPagar(p)}>
                          <BadgeCheck size={14} aria-hidden /> Pagar
                        </Button>
                        <Menu>
                          <MenuTrigger asChild>
                            <Button size="icon-sm" variant="ghost" aria-label="Mais ações"><MoreHorizontal size={16} /></Button>
                          </MenuTrigger>
                          <MenuContent>
                            <MenuItem destructive onSelect={() => setCancelar(p)}><XCircle size={16} /> Cancelar pagamento pendente</MenuItem>
                          </MenuContent>
                        </Menu>
                      </div>
                    ) : p.status === 'realizado' ? (
                      <Tooltip content="Pagamento realizado não pode ser alterado. Ajustes entram no próximo período.">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500" tabIndex={0}>
                          <Lock size={13} aria-hidden /> Definitivo
                        </span>
                      </Tooltip>
                    ) : null,
                },
              ]
            : []),
        ]}
      />
      <RealizarPagamentoDialog pagamento={pagar} open={!!pagar} onOpenChange={(v) => !v && setPagar(null)} />
      <MotivoDialog
        open={!!cancelar}
        onOpenChange={(v) => !v && setCancelar(null)}
        titulo="Cancelar pagamento pendente"
        descricao="As medições deste pagamento voltam a ficar disponíveis para o próximo fechamento."
        rotuloBotao="Cancelar pagamento"
        icon={XCircle}
        carregando={cancelarMut.isPending}
        onConfirmar={(motivo) => cancelar && cancelarMut.mutate([cancelar.id, motivo])}
      />
    </Card>
  )
}
