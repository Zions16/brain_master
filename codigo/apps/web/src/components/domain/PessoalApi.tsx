import { usePessoal } from '@/data/pessoal-api'
import { reaisPessoais, mesVizinho } from '@brain-master/api-client'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'
const data = (v: string) => v.split('-').reverse().join('/')
export function PessoalApi({ aba = 'resumo' }: { aba?: 'resumo' | 'medicoes' | 'pagamentos' }) {
  const { mes, trocar, consulta: q, atual } = usePessoal()
  const d = q.data
  const titulo =
    aba === 'medicoes'
      ? 'Minhas medições'
      : aba === 'pagamentos'
        ? 'Meus pagamentos'
        : 'Minha produção'
  return (
    <div className="mx-auto max-w-3xl space-y-4 text-sm">
      <PageHeader title={titulo} />
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={mes === '1000-01'} onClick={() => trocar(mesVizinho(mes, -1))}>
          Mês anterior
        </Button>
        <p>{mes.split('-').reverse().join('/')}</p>
        <Button disabled={mes >= atual} onClick={() => trocar(mesVizinho(mes, 1))}>
          Próximo mês
        </Button>
      </div>
      {q.error ? (
        <Button onClick={() => q.refetch()}>Falha ao carregar. Tentar novamente</Button>
      ) : q.isLoading ? (
        <p>Carregando produção…</p>
      ) : !d ? (
        <p>Acesso exclusivo do funcionário.</p>
      ) : (
        <>
          {aba !== 'pagamentos' && (
            <>
              <article className="space-y-2 rounded-xl border bg-white p-4 break-words [&>p:first-child]:font-semibold">
                <p>Produção aprovada · {reaisPessoais(d.aprovado)}</p>
                <p>Aguardando aprovação · {reaisPessoais(d.pendente)}</p>
                <p>Os valores de produção são brutos.</p>
              </article>
              <p>Medições do mês</p>
              {!d.medicoes.length && <p>Nenhuma medição neste mês.</p>}
              {d.medicoes.map((m) => (
                <article
                  className="space-y-2 rounded-xl border bg-white p-4 break-words [&>p:first-child]:font-semibold"
                  key={m.id}
                >
                  <p>
                    {m.obra} · {data(m.data)}
                  </p>
                  <p>
                    {m.servico} · {m.quantidade.replace(/\.?0+$/, '').replace('.', ',')} {m.unidade}
                  </p>
                  <p>
                    {m.status === 'ativa'
                      ? 'Aprovada'
                      : m.status === 'pendente_aprovacao'
                        ? 'Aguardando aprovação'
                        : m.status}{' '}
                    · {reaisPessoais(m.valor)}
                  </p>
                </article>
              ))}
            </>
          )}
          {aba !== 'medicoes' && (
            <>
              <p>Pagamentos com período encerrado no mês</p>
              {!d.pagamentos.length && <p>Nenhum pagamento para este período.</p>}
              {d.pagamentos.map((p) => (
                <article
                  className="space-y-2 rounded-xl border bg-white p-4 break-words [&>p:first-child]:font-semibold"
                  key={p.id}
                >
                  <p>
                    {p.obra} · {data(p.periodo_inicio)} a {data(p.periodo_fim)}
                  </p>
                  <p>Valor bruto · {reaisPessoais(p.valor)}</p>
                  <p>
                    {p.status === 'realizado' ? 'Realizado' : 'Pendente'}{' '}
                    {p.data_pagamento && data(p.data_pagamento)}
                  </p>
                </article>
              ))}
            </>
          )}
        </>
      )}
    </div>
  )
}
