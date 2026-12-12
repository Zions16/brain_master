'use client'
import * as React from 'react'
import { ArrowRight, Ban, CheckCircle2, ClipboardCheck, FlaskConical, GitCompareArrows, History, Lock, PlusCircle, ShieldCheck, Wallet } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Card, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { MedicaoStatus } from '@/components/domain/status'
import { brl, dataCurta, dataHora, qtd } from '@/lib/format'
import { cn } from '@/lib/utils'
import { CONTEXTO, HISTORICO, VERSOES, type TipoEvento, type Versao } from './dados'

// Demonstração (dados fictícios) da correção de medição em versões — RN-003 / D1:
// a original é preservada, cada correção cria uma nova versão que exige aprovação,
// e só a última versão aprovada entra no pagamento.

const ULTIMA = VERSOES[VERSOES.length - 1]!
const SOMA_SE_PAGASSE_TODAS = VERSOES.reduce((s, v) => s + v.valor, 0)

const EVENTO: Record<TipoEvento, { label: string; icon: React.ElementType; cls: string }> = {
  registrada: { label: 'Registrada', icon: PlusCircle, cls: 'bg-zinc-100 text-zinc-700' },
  aprovada: { label: 'Aprovada', icon: CheckCircle2, cls: 'bg-emerald-50 text-emerald-700' },
  corrigida: { label: 'Corrigida', icon: GitCompareArrows, cls: 'bg-violet-50 text-violet-700' },
  nova_versao: { label: 'Nova versão criada', icon: GitCompareArrows, cls: 'bg-brand-50 text-brand-700' },
}

function CartaoVersao({ v }: { v: Versao }) {
  const pagavel = v.status === 'ativa' && v.numero === ULTIMA.numero
  return (
    <Card className={cn('relative flex h-full flex-col', pagavel && 'border-emerald-300 ring-2 ring-emerald-500/30')}>
      {pagavel && (
        <div className="flex items-center gap-1.5 rounded-t-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white">
          <Wallet size={14} aria-hidden /> Única versão que pode ser paga
        </div>
      )}
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <div>
          <p className="text-xs font-medium text-zinc-500">
            Versão {v.versao}
            {v.versao === 1 ? ' · original' : ''}
          </p>
          <p className="num text-lg font-semibold text-zinc-900">Medição #{v.numero}</p>
        </div>
        <MedicaoStatus status={v.status} />
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-px overflow-hidden border-y border-zinc-100 bg-zinc-100">
        {[
          ['Quantidade', qtd(v.quantidade, CONTEXTO.unidade)],
          ['Preço unit.', brl(CONTEXTO.precoUnitario)],
          ['Valor', brl(v.valor)],
        ].map(([k, val], i) => (
          <div key={k} className="bg-white px-3 py-3">
            <dt className="text-[11px] font-medium text-zinc-500">{k}</dt>
            <dd className={cn('num mt-0.5 text-sm font-semibold', i === 2 && !pagavel ? 'text-zinc-400 line-through decoration-zinc-400' : 'text-zinc-900')}>{val}</dd>
          </div>
        ))}
      </dl>

      <dl className="space-y-2 px-5 py-4 text-[13px]">
        <div className="flex justify-between gap-3"><dt className="text-zinc-500">Criada</dt><dd className="text-right text-zinc-800">{dataHora(v.criadaEm)} · {v.criadaPor}</dd></div>
        {v.substitui && <div className="flex justify-between gap-3"><dt className="text-zinc-500">Substitui</dt><dd className="num text-zinc-800">#{v.substitui}</dd></div>}
        <div className="flex justify-between gap-3">
          <dt className="text-zinc-500">Aprovação</dt>
          <dd className="text-right text-zinc-800">{v.aprovadaEm ? `${dataHora(v.aprovadaEm)} · ${v.aprovadaPor}` : 'Não aprovada (substituída antes)'}</dd>
        </div>
        {v.corrigidaEm && <div className="flex justify-between gap-3"><dt className="text-zinc-500">Corrigida em</dt><dd className="text-right text-zinc-800">{dataHora(v.corrigidaEm)}</dd></div>}
      </dl>

      <p className="mx-5 rounded-md border-l-2 border-zinc-300 bg-zinc-50 px-3 py-2 text-[13px] text-zinc-700">
        <span className="font-semibold">Justificativa:</span> {v.justificativa}
      </p>

      <div className="mt-auto px-5 pb-5 pt-4">
        {pagavel ? (
          <p className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-[13px] font-medium text-emerald-800">
            <CheckCircle2 size={15} aria-hidden /> Aprovada e vigente: entra no pagamento
          </p>
        ) : (
          <p className="flex items-center gap-2 rounded-lg bg-zinc-100 px-3 py-2 text-[13px] font-medium text-zinc-700">
            <Lock size={15} aria-hidden /> Encerrada: nunca entra no pagamento
          </p>
        )}
      </div>
    </Card>
  )
}

export default function CorrecaoDemonstracaoPage() {
  return (
    <div className="animate-fade-in">
      <PageHeader
        breadcrumbs={[{ label: 'Medições', href: '/medicoes' }, { label: 'Correção em versões' }]}
        title="Correção de medição em versões"
        description={`${CONTEXTO.servico} · ${CONTEXTO.obra} · ${CONTEXTO.funcionario} · executada em ${dataCurta(CONTEXTO.dataExecucao)}`}
        meta={
          <Badge tone="info">
            <FlaskConical size={12} aria-hidden /> Demonstração · dados fictícios
          </Badge>
        }
      />

      <div className="mb-6 flex flex-col gap-4 rounded-xl bg-zinc-900 p-5 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-300"><Wallet size={18} aria-hidden /></span>
          <div>
            <p className="text-sm font-semibold">Entra no pagamento: somente a versão {ULTIMA.versao} (#{ULTIMA.numero})</p>
            <p className="mt-0.5 text-[13px] text-zinc-300">A original e a versão intermediária ficam registradas para auditoria, mas nunca são pagas.</p>
          </div>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-xs text-zinc-400">Valor a pagar</p>
          <p className="num text-2xl font-semibold">{brl(ULTIMA.valor)}</p>
        </div>
      </div>

      <section aria-label="Cadeia de versões" className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr]">
        {VERSOES.map((v, i) => (
          <React.Fragment key={v.numero}>
            {i > 0 && (
              <div className="flex items-center justify-center text-zinc-400" aria-hidden>
                <ArrowRight size={20} className="rotate-90 lg:rotate-0" />
              </div>
            )}
            <CartaoVersao v={v} />
          </React.Fragment>
        ))}
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Histórico completo das três versões" description="Registro imutável (append-only): autor, data e justificativa de cada passo." icon={History} />
          <ol className="px-5 py-4">
            {HISTORICO.map((h, i) => {
              const e = EVENTO[h.tipo]
              return (
                <li key={`${h.numero}-${h.tipo}-${h.em}`} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < HISTORICO.length - 1 && <span className="absolute left-4 top-8 h-[calc(100%-2rem)] w-px bg-zinc-200" aria-hidden />}
                  <span className={cn('relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', e.cls)}><e.icon size={15} aria-hidden /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] text-zinc-900">
                      <strong>{e.label}</strong> <span className="num text-zinc-500">· #{h.numero}</span>
                      {h.detalhe && <span className="num text-zinc-600"> · {h.detalhe}</span>}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-500">{h.autor} · {dataHora(h.em)}</p>
                    <p className="mt-1.5 rounded-md border-l-2 border-zinc-300 bg-zinc-50 px-3 py-1.5 text-[13px] text-zinc-700">{h.motivo}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Cálculo do pagamento" description="Medições do período deste funcionário." icon={Wallet} />
            <table className="mt-3 w-full text-[13px]">
              <thead>
                <tr className="border-y border-zinc-100 text-left text-xs text-zinc-500">
                  <th className="px-5 py-2 font-medium">Versão</th>
                  <th className="px-2 py-2 text-right font-medium">Valor</th>
                  <th className="px-5 py-2 text-right font-medium">Pagamento</th>
                </tr>
              </thead>
              <tbody>
                {VERSOES.map((v) => {
                  const entra = v.numero === ULTIMA.numero && v.status === 'ativa'
                  return (
                    <tr key={v.numero} className="border-b border-zinc-100">
                      <td className="num px-5 py-2.5 text-zinc-800">v{v.versao} · #{v.numero}</td>
                      <td className={cn('num px-2 py-2.5 text-right', entra ? 'font-semibold text-zinc-900' : 'text-zinc-400 line-through')}>{brl(v.valor)}</td>
                      <td className="px-5 py-2.5 text-right">{entra ? <Badge tone="success">Entra</Badge> : <Badge tone="neutral">Fora</Badge>}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td className="px-5 py-3 font-semibold text-zinc-900">Total pago</td>
                  <td className="num px-2 py-3 text-right font-semibold text-zinc-900">{brl(ULTIMA.valor)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
            <p className="flex items-start gap-2 border-t border-zinc-100 px-5 py-3 text-xs leading-relaxed text-zinc-600">
              <Ban size={14} className="mt-0.5 shrink-0 text-red-600" aria-hidden />
              <span>Somar as três versões daria <span className="num font-semibold">{brl(SOMA_SE_PAGASSE_TODAS)}</span>: pagamento em triplo do mesmo trabalho. O banco recusa vincular uma versão encerrada a qualquer pagamento.</span>
            </p>
          </Card>

          <Card>
            <CardHeader title="O que o sistema garante" icon={ShieldCheck} />
            <ul className="space-y-3 px-5 py-4 text-[13px] leading-snug text-zinc-700">
              <li className="flex gap-2"><GitCompareArrows size={15} className="mt-0.5 shrink-0 text-violet-700" aria-hidden /><span>Corrigir não apaga nem altera: a versão anterior fica <strong>corrigida</strong> e uma nova versão é criada.</span></li>
              <li className="flex gap-2"><ClipboardCheck size={15} className="mt-0.5 shrink-0 text-amber-700" aria-hidden /><span>Toda nova versão nasce <strong>pendente</strong> e só entra no pagamento depois de aprovada.</span></li>
              <li className="flex gap-2"><Lock size={15} className="mt-0.5 shrink-0 text-zinc-700" aria-hidden /><span>Versões encerradas não podem ser reativadas, aprovadas nem corrigidas de novo.</span></li>
              <li className="flex gap-2"><Wallet size={15} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /><span>O preço unitário é sempre o da medição original (<span className="num">{brl(CONTEXTO.precoUnitario)}</span>), mesmo que o serviço seja reajustado depois.</span></li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
