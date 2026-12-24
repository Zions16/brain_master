import { Lancamentos } from './Lancamentos'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { consultarResumoFinanceiro } from '@/data/financeiro-api'
import { reaisPessoais } from '@brain-master/api-client'
import { useAuthStore as useUsuario } from '@/store/auth'
import Link from 'next/link'
export function FinanceiroApi() {
  const u = useUsuario((s) => s.usuario)
  const acesso = u?.perfil === 'GESTOR' || u?.perfil === 'FINANCEIRO'
  const cache = useQueryClient()
  const atualizar = () =>
    Promise.all([
      q.refetch(),
      cache.invalidateQueries({ queryKey: ['lancamentos', u?.id + ':' + u?.empresa_id] }),
    ])
  const q = useQuery({
    queryKey: ['financeiroObras', u?.empresa_id, u?.id, u?.perfil],
    enabled: acesso,
    gcTime: 0,
    retry: false,
    queryFn: consultarResumoFinanceiro,
  })
  if (!acesso) return <p>Acesso restrito à equipe financeira.</p>
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-xl font-semibold">Financeiro por obra</h1>
      <Link className="text-sm underline" href="/financeiro/pagamentos">
        Histórico da folha
      </Link>
      <p>
        Acumulado de todas as datas. A cobrança calculada pelas medições ativas não confirma
        recebimento. Pagamentos são valores brutos registrados.
      </p>
      <button
        className="block rounded-lg border bg-white px-3 py-2 text-sm"
        disabled={q.isFetching}
        onClick={atualizar}
      >
        Atualizar resumo
      </button>
      {!q.error && q.data && (
        <Lancamentos
          key={u?.id + ':' + u?.empresa_id}
          escopo={u?.id + ':' + u?.empresa_id}
          obras={q.data}
        />
      )}
      {q.isLoading && <p>Consultando obras…</p>}
      {q.error && <p>Não foi possível atualizar os dados. Tente novamente.</p>}
      {!q.error && q.data?.length === 0 && <p>Nenhuma obra cadastrada.</p>}
      {!q.error &&
        q.data?.map((o) => (
          <article
            key={o.id}
            className="space-y-2 rounded-xl border bg-white p-4 text-sm break-words"
          >
            <h2 className="text-base font-semibold">{o.nome}</h2>
            <p>
              Medições ativas · {o.total_medicoes} · Funcionários · {o.total_funcionarios}
            </p>
            {(
              [
                ['Custo de produção', o.total_custo_producao],
                ['Cobrança calculada', o.total_cobranca_producao],
                ['Pagamentos pendentes', o.total_pendente],
                ['Pagamentos realizados', o.total_pago],
              ] as const
            ).map(([label, v]) => (
              <div key={label} className="flex flex-wrap justify-between gap-2">
                <span>{label}</span>
                <strong>{reaisPessoais(v.toFixed(2))}</strong>
              </div>
            ))}
          </article>
        ))}
    </div>
  )
}
