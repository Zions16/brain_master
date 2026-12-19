'use client'
import { MODO_DEMONSTRACAO } from '@/data'
import { PainelCampoApi } from '@/components/domain/PainelCampoApi'
import Link from 'next/link'
import { Building2, CheckCircle2, ClipboardList, Clock3, Plus, Ruler, ThumbsDown, Users } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState, Progress } from '@/components/ui/misc'
import { ColumnChart } from '@/components/charts/Charts'
import { colunasMedicao } from '@/components/domain/medicoes'
import { ObraStatus } from '@/components/domain/status'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { usePainelEngenheiro } from '@/data/hooks'
import { brl, primeiroNome, relativo, contagem } from '@/lib/format'
import { useAuthStore } from '@/store/auth'

export default function EngenheiroPage() {
  return MODO_DEMONSTRACAO ? <PainelDemo /> : <PainelCampoApi />
}

function PainelDemo() {
  const nome = useAuthStore((s) => s.usuario?.nome ?? '')
  const { data: d, isLoading, error } = usePainelEngenheiro()
  if (error) return <ErroCarregar erro={error} />
  const ativas = (d?.obras ?? []).filter((o) => o.status === 'ativa')
  return (
    <div className="animate-fade-in">
      <PageHeader
        title={`Olá, ${primeiroNome(nome)}`}
        description="Suas obras, as medições de hoje e o que ainda aguarda aprovação do gestor."
        actions={<Button asChild variant="primary" size="lg"><Link href="/medicoes/nova"><Plus size={18} aria-hidden /> Registrar medição</Link></Button>}
      />
      <section className="stagger grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Obras vinculadas" icon={Building2} loading={isLoading} value={ativas.length} hint="em andamento" />
        <Stat label="Medições hoje" icon={Ruler} loading={isLoading} value={d?.hoje.length} hint={d ? brl(d.hoje.reduce((a, m) => a + m.valor_calculado, 0)) : undefined} />
        <Stat label="Aguardando aprovação" icon={Clock3} loading={isLoading} value={d?.aguardando.length} hint="enviadas ao gestor" />
        <Stat label="Equipe em campo" icon={Users} loading={isLoading} value={d?.equipe} hint={`${d?.solicitacoes ?? 0} solicitações de material`} />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {isLoading && <><CardLoading altura="h-32" /><CardLoading altura="h-32" /></>}
            {ativas.map((o) => (
              <Link key={o.id} href={`/obras/${o.id}`} className="group rounded-xl border border-zinc-200 bg-white p-5 shadow-card transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-zinc-300">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="num text-xs font-semibold text-zinc-500">{o.codigo}</p><p className="truncate font-semibold text-zinc-900 group-hover:underline">{o.nome}</p></div>
                  <ObraStatus status={o.status} />
                </div>
                <div className="mt-4 flex justify-between text-xs"><span className="text-zinc-600">Avanço físico</span><span className="num font-semibold text-zinc-900">{o.avanco_fisico}%</span></div>
                <Progress value={o.avanco_fisico} className="mt-1.5" label={`Avanço de ${o.nome}`} />
                <p className="mt-3 text-xs text-zinc-500">{contagem(o.equipe_ativa, 'pessoa', 'pessoas')} · {contagem(o.pendentes_aprovacao, 'medição pendente', 'medições pendentes')}</p>
              </Link>
            ))}
          </div>

          <Card>
            <CardHeader title="Medições de hoje" action={<Button asChild variant="ghost" size="sm"><Link href="/medicoes">Todas</Link></Button>} />
            <div className="mt-3">
              <DataTable rows={d?.hoje} loading={isLoading} rowKey={(m) => m.id} href={(m) => `/medicoes/${m.id}`} columns={colunasMedicao()} empty={{ title: 'Nenhuma medição registrada hoje', description: 'Registre a produção do dia pelo botão acima.', icon: Ruler, action: <Button asChild variant="primary" size="sm"><Link href="/medicoes/nova">Registrar medição</Link></Button> }} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          {d ? (
            <Card>
              <CardHeader title="Produção das suas obras" description="Últimas 6 semanas, medições aprovadas." />
              <div className="px-3 pb-4 pt-2"><ColumnChart data={d.semana} x="rotulo" y="valor" nome="Produção" altura={180} destacarUltimo /></div>
            </Card>
          ) : <CardLoading altura="h-40" />}
          <Card>
            <CardHeader title="Aguardando o gestor" icon={Clock3} />
            {d && d.aguardando.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="Nada pendente" compact />
            ) : (
              <ul className="divide-y divide-zinc-100 px-5 pb-2 pt-2">
                {(d?.aguardando ?? []).slice(0, 6).map((m) => (
                  <li key={m.id}>
                    <Link href={`/medicoes/${m.id}`} className="flex justify-between gap-3 py-2.5 text-[13px] hover:[&_.t]:underline">
                      <span className="min-w-0"><span className="t block truncate font-medium text-zinc-900">#{m.numero} · {m.funcionario_nome}</span><span className="block truncate text-xs text-zinc-500">{m.servico_nome} · {relativo(m.created_at)}</span></span>
                      <span className="num shrink-0 font-semibold text-zinc-900">{brl(m.valor_calculado)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader title="Decisões recentes do gestor" icon={ClipboardList} />
            <ul className="divide-y divide-zinc-100 px-5 pb-2 pt-2">
              {(d?.decididas ?? []).map((h) => (
                <li key={h.id} className="flex gap-2.5 py-2.5 text-[13px]">
                  {h.acao === 'aprovada' ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden /> : <ThumbsDown size={16} className="mt-0.5 shrink-0 text-red-700" aria-hidden />}
                  <span className="min-w-0"><span className="block font-medium text-zinc-900">#{h.medicao.numero} {h.acao === 'aprovada' ? 'aprovada' : 'rejeitada'}</span><span className="block truncate text-xs text-zinc-500">{h.motivo}</span></span>
                </li>
              ))}
              {d && d.decididas.length === 0 && <li className="py-6 text-center text-sm text-zinc-500">Sem decisões recentes.</li>}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  )
}
