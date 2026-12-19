'use client'
import * as React from 'react'
import Link from 'next/link'
import { ArrowRight, Ban, Calculator, GitCompareArrows, Info, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter } from '@/components/ui/dialog'
import { Field, Input, InputAddon, Select, Textarea } from '@/components/ui/form'
import { Avatar } from '@/components/ui/misc'
import type { Column } from '@/components/ui/data-table'
import { useFuncionarios, useObras, useRepoMutation, useServicos } from '@/data/hooks'
import type { MedicaoView } from '@/data'
import { calcularValor, MOTIVO_MIN, motivoValido } from '@/data/rules'
import { brl, dataCurta, diaMes, num, qtd, UNIDADE_LABEL } from '@/lib/format'
import { hojeISO } from '@/lib/dates'
import { useAuthStore } from '@/store/auth'
import { cn } from '@/lib/utils'
import { MedicaoStatus } from './status'

// ── Colunas reutilizáveis ────────────────────────────────────────────────────
export function colunasMedicao(opts: { obra?: boolean; funcionario?: boolean; valores?: boolean } = {}): Column<MedicaoView>[] {
  const { obra = true, funcionario = true, valores = true } = opts
  const cols: Column<MedicaoView>[] = [
    {
      key: 'numero',
      header: 'Medição',
      cell: (m) => (
        <div className="min-w-0">
          <p className={cn('num font-semibold text-zinc-900', (m.status === 'corrigida' || m.status === 'cancelada') && 'text-zinc-500 line-through decoration-zinc-400')}>#{m.numero}</p>
          <p className="text-xs text-zinc-500">{diaMes(m.data)}</p>
        </div>
      ),
    },
  ]
  if (funcionario)
    cols.push({
      key: 'func',
      header: 'Funcionário',
      mobileLabel: 'Funcionário',
      cell: (m) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar nome={m.funcionario_nome} size="sm" className="hidden lg:inline-flex" />
          <div className="min-w-0">
            <p className="truncate font-medium text-zinc-900">{m.funcionario_nome}</p>
            <p className="truncate text-xs text-zinc-500">{m.funcionario_funcao}</p>
          </div>
        </div>
      ),
    })
  cols.push({
    key: 'servico',
    header: 'Serviço',
    cell: (m) => (
      <div className="min-w-0 max-w-[260px]">
        <p className="truncate text-zinc-800">{m.servico_nome}</p>
        {obra && <p className="truncate text-xs text-zinc-500">{m.obra_nome}</p>}
      </div>
    ),
  })
  cols.push({ key: 'qtd', header: 'Quantidade', align: 'right', cell: (m) => <span className="num whitespace-nowrap">{qtd(m.quantidade, m.unidade)}</span> })
  if (valores) cols.push({ key: 'valor', header: 'Valor', align: 'right', cell: (m) => <span className={cn('num whitespace-nowrap font-semibold', m.status === 'ativa' ? 'text-zinc-900' : 'text-zinc-500')}>{brl(m.valor_calculado)}</span> })
  cols.push({
    key: 'status',
    header: 'Status',
    cell: (m) => (
      <div className="flex flex-col items-start gap-1">
        <MedicaoStatus status={m.status} />
        {m.substitui_id && <span className="text-[11px] font-medium text-violet-700">substitui outra</span>}
      </div>
    ),
  })
  return cols
}

// ── Painel do valor calculado ────────────────────────────────────────────────
function ValorCalculado({ quantidade, unitario, unidade, rotulo = 'Valor calculado' }: { quantidade: number; unitario?: number; unidade?: keyof typeof UNIDADE_LABEL; rotulo?: string }) {
  const valido = quantidade > 0 && unitario !== undefined
  return (
    <div className="rounded-xl bg-zinc-900 p-4 text-white">
      <div className="flex items-center gap-2 text-[13px] text-zinc-300">
        <Calculator size={15} aria-hidden /> {rotulo}
      </div>
      <p className="num mt-1 text-2xl font-semibold tracking-tight">{valido ? brl(calcularValor(quantidade, unitario!)) : 'R$ 0,00'}</p>
      <p className="num mt-1 text-xs text-zinc-400">
        {valido ? `${num(quantidade)} ${unidade ? UNIDADE_LABEL[unidade] : ''} × ${brl(unitario!)}` : 'Informe serviço e quantidade'}
      </p>
    </div>
  )
}

// ── Formulário de registro ───────────────────────────────────────────────────
export function MedicaoForm({ obraFixa, obraInicial, onCriada, compacto }: { obraFixa?: string; obraInicial?: string; onCriada?: (m: MedicaoView) => void; compacto?: boolean }) {
  const perfil = useAuthStore((s) => s.usuario?.perfil)
  const { data: obras } = useObras()
  const ativas = (obras ?? []).filter((o) => o.status === 'ativa')
  const [obraId, setObraId] = React.useState(obraFixa ?? obraInicial ?? '')
  const { data: funcs } = useFuncionarios()
  const { data: servicos } = useServicos(obraId || undefined)
  const [funcId, setFuncId] = React.useState('')
  const [servId, setServId] = React.useState('')
  const [quantidade, setQuantidade] = React.useState('')
  const [data, setData] = React.useState(hojeISO())
  const [obs, setObs] = React.useState('')
  const [tentou, setTentou] = React.useState(false)

  React.useEffect(() => {
    if (!obraId && ativas.length === 1) setObraId(ativas[0].id)
  }, [ativas, obraId])

  const equipe = (funcs ?? []).filter((f) => f.ativo && f.obra_ids.includes(obraId))
  const servicosObra = (servicos ?? []).filter((s) => s.ativo && s.obra_id === obraId)
  const servico = servicosObra.find((s) => s.id === servId)
  const q = Number(quantidade.replace(',', '.'))

  const criar = useRepoMutation('criarMedicao', {
    sucesso: (m) => (m.status === 'ativa' ? `Medição #${m.numero} registrada e aprovada` : `Medição #${m.numero} enviada para aprovação`),
    onSuccess: (m) => {
      setQuantidade('')
      setObs('')
      setTentou(false)
      onCriada?.(m)
    },
  })

  const erros = {
    obra: !obraId ? 'Selecione a obra.' : '',
    func: !funcId ? 'Selecione o funcionário.' : '',
    serv: !servId ? 'Selecione o serviço.' : '',
    qtd: !(q > 0) ? 'Informe uma quantidade maior que zero.' : '',
    data: data > hojeISO() ? 'A data não pode estar no futuro.' : '',
  }
  const invalido = Object.values(erros).some(Boolean)

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    setTentou(true)
    if (invalido) return
    criar.mutate([{ obra_id: obraId, funcionario_id: funcId, servico_id: servId, quantidade: q, data, observacao: obs }])
  }

  return (
    <form onSubmit={enviar} noValidate className={cn('grid gap-6', !compacto && 'lg:grid-cols-[1fr_300px]')}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {!obraFixa && (
          <Field label="Obra" htmlFor="m-obra" required error={tentou ? erros.obra : undefined} className="sm:col-span-2">
            <Select
              id="m-obra"
              value={obraId}
              aria-invalid={tentou && !!erros.obra}
              onChange={(e) => {
                setObraId(e.target.value)
                setFuncId('')
                setServId('')
              }}
            >
              <option value="">Selecione a obra</option>
              {ativas.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.codigo} · {o.nome}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Funcionário" htmlFor="m-func" required error={tentou ? erros.func : undefined} hint={obraId ? `${equipe.length} pessoas ativas nesta obra` : 'Escolha a obra primeiro'}>
          <Select id="m-func" value={funcId} onChange={(e) => setFuncId(e.target.value)} disabled={!obraId} aria-invalid={tentou && !!erros.func}>
            <option value="">Selecione</option>
            {equipe.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nome} ({f.funcao})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Serviço" htmlFor="m-serv" required error={tentou ? erros.serv : undefined} hint={servico ? `Preço vigente: ${brl(servico.valor_pagamento)} por ${UNIDADE_LABEL[servico.unidade_medida]}` : undefined}>
          <Select id="m-serv" value={servId} onChange={(e) => setServId(e.target.value)} disabled={!obraId} aria-invalid={tentou && !!erros.serv}>
            <option value="">Selecione</option>
            {servicosObra.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Quantidade executada" htmlFor="m-qtd" required error={tentou ? erros.qtd : undefined}>
          <InputAddon suffix={servico ? UNIDADE_LABEL[servico.unidade_medida] : undefined}>
            <Input id="m-qtd" inputMode="decimal" placeholder="0" value={quantidade} onChange={(e) => setQuantidade(e.target.value.replace(/[^\d.,]/g, ''))} aria-invalid={tentou && !!erros.qtd} className="num" />
          </InputAddon>
        </Field>
        <Field label="Data de execução" htmlFor="m-data" required error={erros.data || undefined}>
          <Input id="m-data" type="date" value={data} max={hojeISO()} onChange={(e) => setData(e.target.value)} aria-invalid={!!erros.data} />
        </Field>
        <Field label="Observação" htmlFor="m-obs" hint="Opcional. Ex.: pavimento, trecho, eixo." className="sm:col-span-2">
          <Textarea id="m-obs" value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: 3º pavimento, apartamentos 301 a 304" className="min-h-[72px]" />
        </Field>
      </div>

      <aside className="space-y-3">
        <ValorCalculado quantidade={q} unitario={servico?.valor_pagamento} unidade={servico?.unidade_medida} />
        <div className="flex gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-[13px] leading-snug text-zinc-700">
          <Info size={16} className="mt-0.5 shrink-0 text-zinc-500" aria-hidden />
          {perfil === 'GESTOR' ? (
            <p>Registrada pelo gestor, a medição já entra como <strong>aprovada</strong> e passa a contar para o pagamento.</p>
          ) : (
            <p>Registrada pelo engenheiro, a medição fica <strong>pendente</strong> até o gestor aprovar. Só depois entra no pagamento.</p>
          )}
        </div>
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={criar.isPending}>
          Registrar medição
        </Button>
      </aside>
    </form>
  )
}

// ── Correção (RN-003) ────────────────────────────────────────────────────────
export function CorrecaoDialog({ medicao, open, onOpenChange, onCorrigida }: { medicao: MedicaoView; open: boolean; onOpenChange: (v: boolean) => void; onCorrigida?: (nova: MedicaoView) => void }) {
  const [quantidade, setQuantidade] = React.useState(String(medicao.quantidade).replace('.', ','))
  const [motivo, setMotivo] = React.useState('')
  const [tentou, setTentou] = React.useState(false)
  const corrigir = useRepoMutation('corrigirMedicao', {
    sucesso: (n) => `Correção registrada: medição #${n.numero} substitui a #${medicao.numero}`,
    onSuccess: (n) => {
      onOpenChange(false)
      onCorrigida?.(n)
    },
  })
  React.useEffect(() => {
    if (open) {
      setQuantidade(String(medicao.quantidade).replace('.', ','))
      setMotivo('')
      setTentou(false)
    }
  }, [open, medicao.quantidade])

  const q = Number(quantidade.replace(',', '.'))
  const novoValor = q > 0 ? calcularValor(q, medicao.valor_unitario) : 0
  const diff = novoValor - medicao.valor_calculado
  const erroQtd = !(q > 0) ? 'Informe uma quantidade maior que zero.' : q === medicao.quantidade ? 'A quantidade corrigida é igual à original.' : ''
  const erroMotivo = !motivoValido(motivo) ? `Descreva o motivo (mínimo ${MOTIVO_MIN} caracteres).` : ''

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={`Corrigir medição #${medicao.numero}`} description="A original não é apagada: fica registrada como corrigida e uma nova medição passa a valer." icon={GitCompareArrows} tone="brand" size="lg">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTentou(true)
            if (erroQtd || erroMotivo) return
            corrigir.mutate([medicao.id, { quantidade: q, motivo }])
          }}
        >
          <DialogBody>
            <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4">
                <p className="text-xs font-semibold text-zinc-500">Original #{medicao.numero}</p>
                <p className="num mt-1 text-lg font-semibold text-zinc-500 line-through decoration-zinc-400">{qtd(medicao.quantidade, medicao.unidade)}</p>
                <p className="num text-sm text-zinc-500 line-through decoration-zinc-400">{brl(medicao.valor_calculado)}</p>
                <p className="mt-2 text-xs text-zinc-600">Ficará como <strong>Corrigida</strong></p>
              </div>
              <div className="flex items-center justify-center text-zinc-400">
                <ArrowRight size={18} className="rotate-90 sm:rotate-0" aria-hidden />
              </div>
              <div className="rounded-xl border-2 border-brand-500 bg-brand-50/50 p-4">
                <p className="text-xs font-semibold text-brand-800">Nova medição (substituta)</p>
                <p className="num mt-1 text-lg font-semibold text-zinc-900">{q > 0 ? qtd(q, medicao.unidade) : '...'}</p>
                <p className="num text-sm font-semibold text-zinc-900">{brl(novoValor)}</p>
                <p className={cn('num mt-2 text-xs font-semibold', diff >= 0 ? 'text-emerald-700' : 'text-red-700')}>
                  {q > 0 && q !== medicao.quantidade ? `${diff >= 0 ? '+' : '−'} ${brl(Math.abs(diff))} em relação à original` : 'Sem diferença'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[180px_1fr]">
              <Field label="Quantidade correta" htmlFor="c-qtd" required error={tentou ? erroQtd || undefined : undefined}>
                <InputAddon suffix={UNIDADE_LABEL[medicao.unidade]}>
                  <Input id="c-qtd" inputMode="decimal" value={quantidade} onChange={(e) => setQuantidade(e.target.value.replace(/[^\d.,]/g, ''))} className="num" aria-invalid={tentou && !!erroQtd} />
                </InputAddon>
              </Field>
              <Field
                label="Motivo da correção"
                htmlFor="c-motivo"
                required
                error={tentou ? erroMotivo || undefined : undefined}
                hint={<span className="num">{motivo.trim().length}/{MOTIVO_MIN} caracteres mínimos. Fica gravado no histórico.</span>}
              >
                <Textarea id="c-motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: área medida incluía o vão da janela" aria-invalid={tentou && !!erroMotivo} className="min-h-[76px]" />
              </Field>
            </div>
            <p className="flex gap-2 rounded-lg bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-600">
              <Info size={14} className="mt-0.5 shrink-0" aria-hidden />O preço unitário da original ({brl(medicao.valor_unitario)}) é mantido. Reajustes de preço do serviço não alteram medições já registradas.
            </p>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Voltar
            </Button>
            <Button type="submit" variant="primary" loading={corrigir.isPending}>
              Registrar correção
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ── Motivo obrigatório (cancelar / rejeitar) ─────────────────────────────────
export function MotivoDialog({
  open,
  onOpenChange,
  titulo,
  descricao,
  rotuloBotao,
  carregando,
  onConfirmar,
  tone = 'danger',
  icon = Ban,
  aviso,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  titulo: string
  descricao: string
  rotuloBotao: string
  carregando?: boolean
  onConfirmar: (motivo: string) => void
  tone?: 'danger' | 'brand'
  icon?: React.ElementType
  aviso?: React.ReactNode
}) {
  const [motivo, setMotivo] = React.useState('')
  const [tentou, setTentou] = React.useState(false)
  React.useEffect(() => {
    if (open) {
      setMotivo('')
      setTentou(false)
    }
  }, [open])
  const erro = !motivoValido(motivo) ? `Descreva o motivo (mínimo ${MOTIVO_MIN} caracteres).` : ''
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={titulo} description={descricao} icon={icon} tone={tone} size="md">
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault()
            setTentou(true)
            if (erro) return
            onConfirmar(motivo)
          }}
        >
          <DialogBody>
            {aviso}
            <Field label="Motivo" htmlFor="motivo" required error={tentou ? erro || undefined : undefined} hint={<span className="num">{motivo.trim().length}/{MOTIVO_MIN} caracteres mínimos. Fica gravado no histórico.</span>}>
              <Textarea id="motivo" autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} aria-invalid={tentou && !!erro} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Voltar
            </Button>
            <Button type="submit" variant={tone === 'danger' ? 'danger' : 'primary'} loading={carregando}>
              {rotuloBotao}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/** Aviso quando a medição já entrou num fechamento (não pode ser alterada). */
export function AvisoFechada({ m }: { m: MedicaoView }) {
  if (!m.fechada_em) return null
  return (
    <div className="flex gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-[13px] leading-snug text-zinc-700">
      <Lock size={16} className="mt-0.5 shrink-0 text-zinc-500" aria-hidden />
      <p>
        Esta medição já entrou no fechamento {m.fechada_em.fechamento_codigo ? <strong>{m.fechada_em.fechamento_codigo}</strong> : null} ({m.fechada_em.status === 'realizado' ? 'pagamento realizado' : 'pagamento pendente'}). Correções de valores fechados entram como ajuste no próximo período.
      </p>
    </div>
  )
}

export function LinkMedicao({ m }: { m: Pick<MedicaoView, 'id' | 'numero' | 'data'> }) {
  return (
    <Link href={`/medicoes/${m.id}`} className="num font-semibold text-zinc-900 underline-offset-2 hover:underline">
      #{m.numero} <span className="font-normal text-zinc-500">· {dataCurta(m.data)}</span>
    </Link>
  )
}
