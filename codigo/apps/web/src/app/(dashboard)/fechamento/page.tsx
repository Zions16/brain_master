'use client'
import * as React from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronDown, History, Info, ListChecks } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/form'
import { Avatar, EmptyState, Segmented, Skeleton } from '@/components/ui/misc'
import { useObras, usePreviewFechamento, useRepoMutation } from '@/data/hooks'
import { periodoQueContem, rotuloPeriodo, ultimosPeriodos, type Periodo } from '@/data/rules'
import type { Periodicidade } from '@/data/types'
import { hojeISO } from '@/lib/dates'
import { brl, num, UNIDADE_LABEL, contagem } from '@/lib/format'
import { cn } from '@/lib/utils'

const ETAPAS = ['Período', 'Revisão', 'Confirmação']

function Stepper({ etapa }: { etapa: number }) {
  return (
    <ol className="mb-6 flex items-center gap-2 sm:gap-3" aria-label="Etapas do fechamento">
      {ETAPAS.map((e, i) => (
        <li key={e} className="flex flex-1 items-center gap-2 sm:gap-3">
          <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold', i < etapa ? 'bg-zinc-900 text-white' : i === etapa ? 'bg-brand-500 text-zinc-950' : 'bg-zinc-200 text-zinc-600')} aria-current={i === etapa ? 'step' : undefined}>
            {i < etapa ? <Check size={14} aria-hidden /> : i + 1}
          </span>
          <span className={cn('hidden text-sm font-medium sm:block', i === etapa ? 'text-zinc-900' : 'text-zinc-500')}>{e}</span>
          {i < ETAPAS.length - 1 && <span className={cn('h-px flex-1', i < etapa ? 'bg-zinc-900' : 'bg-zinc-200')} aria-hidden />}
        </li>
      ))}
    </ol>
  )
}

function Conteudo() {
  const router = useRouter()
  const sp = useSearchParams()
  const { data: obras } = useObras()
  const [etapa, setEtapa] = React.useState(0)
  const [per, setPer] = React.useState<Periodicidade>((sp.get('per') as Periodicidade) ?? 'quinzenal')
  const periodos = React.useMemo<Periodo[]>(() => {
    const lista = ultimosPeriodos(hojeISO(), per, per === 'semanal' ? 8 : 5)
    const ini = sp.get('inicio')
    const fim = sp.get('fim')
    if (ini && fim && !lista.some((p) => p.inicio === ini)) lista.push({ inicio: ini, fim, rotulo: rotuloPeriodo(ini, fim) })
    return lista
  }, [per, sp])
  const [periodoIni, setPeriodoIni] = React.useState(sp.get('inicio') ?? periodoQueContem(hojeISO(), per).inicio)
  const periodo = periodos.find((p) => p.inicio === periodoIni) ?? periodos[0]
  const [selObras, setSelObras] = React.useState<string[] | null>(null)
  const [excluir, setExcluir] = React.useState<string[]>([])
  const [aberta, setAberta] = React.useState<string | null>(null)
  const [ciente, setCiente] = React.useState(false)

  const obraParam = sp.get('obra')
  const candidatas = (obras ?? []).filter((o) => o.status !== 'encerrada')
  React.useEffect(() => {
    if (!obras || selObras) return
    if (obraParam) {
      const o = obras.find((x) => x.id === obraParam)
      if (o) {
        setPer(o.periodicidade)
        setPeriodoIni(periodoQueContem(hojeISO(), o.periodicidade).inicio)
      }
      setSelObras([obraParam])
    } else setSelObras(obras.filter((o) => o.status !== 'encerrada' && o.periodicidade === per).map((o) => o.id))
  }, [obras, obraParam, per, selObras])

  const obrasSel = selObras ?? []
  const { data: prev, isLoading } = usePreviewFechamento(periodo.inicio, periodo.fim, obrasSel, etapa >= 1 && obrasSel.length > 0)
  const linhas = (prev?.linhas ?? []).filter((l) => !excluir.includes(l.chave))
  const total = linhas.reduce((a, l) => a + l.valor, 0)
  const confirmar = useRepoMutation('confirmarFechamento', { sucesso: (f) => `Fechamento ${f.codigo} gerado`, onSuccess: (f) => router.push(`/fechamento/${f.id}?novo=1`) })
  const emAndamento = periodo.fim >= hojeISO()

  return (
    <div className="mx-auto max-w-5xl animate-fade-in">
      <PageHeader
        title="Fechamento de período"
        description="Reúne as medições aprovadas do período e gera um pagamento pendente para cada funcionário, por obra."
        actions={<Button asChild variant="secondary"><Link href="/fechamento/historico"><History size={16} aria-hidden /> Histórico</Link></Button>}
      />
      <Stepper etapa={etapa} />

      {etapa === 0 && (
        <Card>
          <CardHeader title="Escolha o período e as obras" description="Obras com a mesma periodicidade costumam ser fechadas juntas." />
          <div className="space-y-6 p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Segmented label="Periodicidade" value={per} onChange={(v) => { setPer(v); setPeriodoIni(periodoQueContem(hojeISO(), v).inicio); setSelObras((obras ?? []).filter((o) => o.status !== 'encerrada' && o.periodicidade === v).map((o) => o.id)) }} options={[{ value: 'semanal', label: 'Semanal' }, { value: 'quinzenal', label: 'Quinzenal' }, { value: 'mensal', label: 'Mensal' }]} />
              <Select value={periodo.inicio} onChange={(e) => setPeriodoIni(e.target.value)} aria-label="Período" className="h-9 sm:w-80">
                {periodos.map((p) => <option key={p.inicio} value={p.inicio}>{p.rotulo}{p.fim >= hojeISO() ? ' (em andamento)' : ''}</option>)}
              </Select>
            </div>
            {emAndamento && <p className="flex items-start gap-2 rounded-lg bg-sky-50 p-3 text-[13px] text-sky-900"><Info size={15} className="mt-0.5 shrink-0" aria-hidden /> Este período ainda está em andamento. Na demonstração é possível fechá-lo antecipadamente para ver o fluxo completo.</p>}
            <fieldset className="min-w-0">
              <legend className="text-[13px] font-semibold text-zinc-800">Obras incluídas</legend>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {candidatas.map((o) => {
                  const on = obrasSel.includes(o.id)
                  return (
                    <label key={o.id} className={cn('flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors', on ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 hover:border-zinc-300')}>
                      <input type="checkbox" checked={on} onChange={() => setSelObras(on ? obrasSel.filter((x) => x !== o.id) : [...obrasSel, o.id])} className="h-4 w-4 accent-zinc-900" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-zinc-900">{o.nome}</span>
                        <span className="text-xs text-zinc-500">Pagamento {o.periodicidade}</span>
                      </span>
                      {o.periodicidade !== per && <Badge tone="warning">outra periodicidade</Badge>}
                    </label>
                  )
                })}
              </div>
            </fieldset>
          </div>
          <div className="flex justify-end border-t border-zinc-100 px-5 py-4">
            <Button variant="primary" disabled={obrasSel.length === 0} onClick={() => { setExcluir([]); setEtapa(1) }}>Revisar valores <ArrowRight size={16} aria-hidden /></Button>
          </div>
        </Card>
      )}

      {etapa === 1 && (
        <div className="space-y-4">
          {isLoading || !prev ? (
            <Skeleton className="h-96 w-full rounded-xl" />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-card"><p className="text-xs text-zinc-500">Período</p><p className="mt-1 font-semibold text-zinc-900">{prev.rotulo}</p></div>
                <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-card"><p className="text-xs text-zinc-500">Medições aprovadas</p><p className="num mt-1 font-semibold text-zinc-900">{linhas.reduce((a, l) => a + l.medicoes, 0)} · {new Set(linhas.map((l) => l.funcionario_id)).size} funcionários</p></div>
                <div className="rounded-xl bg-zinc-900 p-4 text-white"><p className="text-xs text-zinc-400">Total devido</p><p className="num mt-1 text-xl font-semibold">{brl(total)}</p></div>
              </div>
              {(prev.avisos.pendentes_aprovacao > 0 || prev.avisos.ja_fechadas > 0 || prev.avisos.corrigidas_ou_canceladas > 0) && (
                <ul className="space-y-2">
                  {prev.avisos.pendentes_aprovacao > 0 && (
                    <li className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[13px] text-amber-950">
                      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
                      <span className="flex-1"><strong>{contagem(prev.avisos.pendentes_aprovacao, 'medição pendente', 'medições pendentes')}</strong> ({brl(prev.avisos.pendentes_aprovacao_valor)}) não entram neste fechamento. Aprove antes se devem ser pagas agora.</span>
                      <Link href="/aprovacoes" className="shrink-0 font-semibold underline">Revisar</Link>
                    </li>
                  )}
                  {prev.avisos.ja_fechadas > 0 && <li className="flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-[13px] text-zinc-700"><Info size={16} className="mt-0.5 shrink-0" aria-hidden />{prev.avisos.ja_fechadas === 1 ? '1 medição deste período já está em outro fechamento e foi ignorada.' : `${prev.avisos.ja_fechadas} medições deste período já estão em outro fechamento e foram ignoradas.`}</li>}
                  {prev.avisos.corrigidas_ou_canceladas > 0 && <li className="flex items-start gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-[13px] text-zinc-700"><Info size={16} className="mt-0.5 shrink-0" aria-hidden />{contagem(prev.avisos.corrigidas_ou_canceladas, 'medição corrigida ou cancelada não entra', 'medições corrigidas ou canceladas não entram')} no cálculo (vale a substituta).</li>}
                </ul>
              )}
              <Card>
                <CardHeader title="Resumo por funcionário" description="Desmarque uma linha para deixá-la para o próximo fechamento. Clique para ver os serviços." />
                {prev.linhas.length === 0 ? (
                  <EmptyState icon={ListChecks} title="Nada a fechar neste período" description="Não há medições aprovadas sem fechamento para as obras selecionadas." />
                ) : (
                  <ul className="mt-3 divide-y divide-zinc-100 border-t border-zinc-100">
                    {prev.linhas.map((l) => {
                      const on = !excluir.includes(l.chave)
                      const exp = aberta === l.chave
                      return (
                        <li key={l.chave} className={cn(!on && 'bg-zinc-50/80')}>
                          <div className="flex items-center gap-3 px-4 py-3">
                            <input type="checkbox" checked={on} onChange={() => setExcluir(on ? [...excluir, l.chave] : excluir.filter((x) => x !== l.chave))} className="h-4 w-4 accent-zinc-900" aria-label={`Incluir ${l.nome}`} />
                            <button type="button" onClick={() => setAberta(exp ? null : l.chave)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={exp}>
                              <Avatar nome={l.nome} size="sm" />
                              <span className="min-w-0 flex-1">
                                <span className={cn('block truncate text-[13px] font-semibold', on ? 'text-zinc-900' : 'text-zinc-500 line-through')}>{l.nome}</span>
                                <span className="block truncate text-xs text-zinc-500">{l.funcao} · {l.obra} · {contagem(l.medicoes, 'medição', 'medições')}</span>
                              </span>
                              <span className={cn('num text-sm font-semibold', on ? 'text-zinc-900' : 'text-zinc-400')}>{brl(l.valor)}</span>
                              <ChevronDown size={16} className={cn('shrink-0 text-zinc-400 transition-transform duration-200', exp && 'rotate-180')} aria-hidden />
                            </button>
                          </div>
                          {exp && (
                            <ul className="animate-fade-in space-y-1 px-4 pb-3 pl-[76px]">
                              {l.servicos.map((s) => (
                                <li key={s.servico} className="num flex justify-between gap-3 text-xs text-zinc-600"><span>{s.servico} · {num(s.quantidade)} {UNIDADE_LABEL[s.unidade]}</span><span className="font-medium text-zinc-800">{brl(s.valor)}</span></li>
                              ))}
                            </ul>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </Card>
            </>
          )}
          <div className="flex justify-between">
            <Button variant="secondary" onClick={() => setEtapa(0)}><ArrowLeft size={16} aria-hidden /> Voltar</Button>
            <Button variant="primary" disabled={!prev || linhas.length === 0} onClick={() => { setCiente(false); setEtapa(2) }}>Continuar <ArrowRight size={16} aria-hidden /></Button>
          </div>
        </div>
      )}

      {etapa === 2 && prev && (
        <Card className="mx-auto max-w-2xl">
          <div className="p-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><ListChecks size={22} aria-hidden /></span>
            <h2 className="mt-4 text-lg font-semibold text-zinc-900">Confirmar fechamento de {prev.rotulo}</h2>
            <p className="num mx-auto mt-2 max-w-md text-sm text-zinc-600">Serão gerados <strong className="text-zinc-900">{contagem(linhas.length, 'pagamento pendente', 'pagamentos pendentes')}</strong> para {contagem(new Set(linhas.map((l) => l.funcionario_id)).size, 'funcionário', 'funcionários')}, totalizando</p>
            <p className="num mt-2 font-display text-3xl font-bold text-zinc-900">{brl(total)}</p>
          </div>
          <div className="space-y-3 border-t border-zinc-100 p-5">
            <p className="flex items-start gap-2 text-[13px] text-zinc-700"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /> As medições incluídas ficam vinculadas a este fechamento e não podem mais ser corrigidas. Ajustes entram no próximo período.</p>
            <p className="flex items-start gap-2 text-[13px] text-zinc-700"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /> Os pagamentos ficam pendentes até o financeiro marcá-los como realizados.</p>
            <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-[13px] text-zinc-800">
              <input type="checkbox" checked={ciente} onChange={(e) => setCiente(e.target.checked)} className="mt-0.5 h-4 w-4 accent-zinc-900" />
              Revisei os valores por funcionário e confirmo o fechamento.
            </label>
            <p className="text-center text-xs text-zinc-500">Demonstração: o fechamento é simulado localmente. Nenhum pagamento real é feito.</p>
          </div>
          <div className="flex justify-between border-t border-zinc-100 px-5 py-4">
            <Button variant="secondary" onClick={() => setEtapa(1)}><ArrowLeft size={16} aria-hidden /> Voltar</Button>
            <Button variant="primary" disabled={!ciente} loading={confirmar.isPending} onClick={() => confirmar.mutate([{ inicio: periodo.inicio, fim: periodo.fim, obra_ids: obrasSel, periodicidade: per, excluir }])}>Confirmar fechamento</Button>
          </div>
        </Card>
      )}
    </div>
  )
}

export default function FechamentoPage() {
  return (
    <React.Suspense fallback={null}>
      <Conteudo />
    </React.Suspense>
  )
}
