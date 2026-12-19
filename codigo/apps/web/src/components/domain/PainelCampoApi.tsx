import { useCampo } from '@/data/painel-campo'
import Link from 'next/link'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/misc'
export function PainelCampoApi() {
  const q = useCampo()
  const d = q.data
  return (
    <div className="space-y-5 text-sm">
      <PageHeader title="Painel de campo" description="Produção e equipe das suas obras" />
      <Button disabled={q.isFetching} onClick={() => q.refetch()}>
        Atualizar painel
      </Button>
      {q.error ? (
        <p>Não foi possível carregar o painel. Tente atualizar.</p>
      ) : q.isLoading ? (
        <p>Carregando obras…</p>
      ) : !d ? (
        <p>Acesso exclusivo do engenheiro.</p>
      ) : !d.obras.length ? (
        <p>Nenhuma obra vinculada em aberto.</p>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border bg-white p-4">
              <p className="text-zinc-600">Obras vinculadas</p>
              <strong className="text-2xl">{d.obras.length}</strong>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <p className="text-zinc-600">Medições hoje</p>
              <strong className="text-2xl">{d.hoje}</strong>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <p className="text-zinc-600">Aguardando aprovação</p>
              <strong className="text-2xl">{d.pendentes}</strong>
            </div>
            <div className="rounded-xl border bg-white p-4">
              <p className="text-zinc-600">Equipe em campo</p>
              <strong className="text-2xl">{d.equipe}</strong>
            </div>
          </section>
          <section className="grid gap-4 md:grid-cols-2">
            {d.obras.map((o) => (
              <article
                className="space-y-3 rounded-xl border bg-white p-5 break-words [&>p:first-child]:font-semibold"
                key={o.id}
              >
                <p>{o.nome}</p>
                <p>
                  {o.status} · Equipe {o.equipe} · Pendências {o.pendentes}
                </p>
                <p>
                  Avanço físico ·{' '}
                  {o.avanco_fisico == null
                    ? 'Não informado'
                    : String(o.avanco_fisico).replace('.', ',') + '%'}
                </p>
                {o.avanco_fisico != null && <Progress value={o.avanco_fisico} label={o.nome} />}
                <Button asChild variant="primary">
                  <Link href={'/medicoes/nova?obra=' + o.id}>Registrar medição</Link>
                </Button>
              </article>
            ))}
          </section>
          <article className="space-y-3 rounded-xl border bg-white p-5 break-words [&>p:first-child]:font-semibold">
            <p>Hoje e pendências · 12 mais recentes</p>
            {!d.recentes.length && <p>Sem lançamentos hoje ou pendências.</p>}
            {d.recentes.map((m) => (
              <p key={m.id}>
                {m.data.split('-').reverse().join('/')} · {m.obra} · {m.funcionario} · {m.servico} ·{' '}
                {String(m.quantidade).replace('.', ',')} {m.unidade} ·{' '}
                {m.status === 'ativa' ? 'Aprovada' : 'Aguardando aprovação'}
              </p>
            ))}
            <Link className="block underline" href="/medicoes">
              Ver medições
            </Link>
          </article>
          <article className="space-y-3 rounded-xl border bg-white p-5 break-words [&>p:first-child]:font-semibold">
            <p>Produção aprovada por semana</p>
            {d.semanas.map((s) => (
              <p key={s.inicio}>
                Semana de {s.inicio.split('-').reverse().join('/')} · R$ {s.total.replace('.', ',')}
              </p>
            ))}
          </article>
          <article className="space-y-3 rounded-xl border bg-white p-5 break-words [&>p:first-child]:font-semibold">
            <p>Últimas decisões sobre suas medições</p>
            {!d.decisoes.length && <p>Nenhuma decisão registrada.</p>}
            {d.decisoes.map((r, i) => (
              <p key={r.data_alteracao + i}>
                {r.obra} · {r.funcionario} · {r.situacao === 'ativa' ? 'Aprovada' : 'Cancelada'} ·{' '}
                {r.motivo}
              </p>
            ))}
          </article>
        </>
      )}
    </div>
  )
}
