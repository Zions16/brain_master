import { Lancamentos } from './Lancamentos'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { consultarResumoFinanceiro } from '@/data/financeiro-api'
import { reaisPessoais } from '@brain-master/api-client'
import { useSessao as useUsuario } from '@/lib/sessao'
import { Tela, Cabecalho, T, Botao, Cartao } from '@/components/ui'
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
  if (!acesso) return <T>Acesso restrito à equipe financeira.</T>
  return (
    <Tela abas>
      <Cabecalho titulo="Financeiro" />
      <T>
        Acumulado de todas as datas. A cobrança calculada pelas medições ativas não confirma
        recebimento. Pagamentos são valores brutos registrados.
      </T>
      <Botao titulo="Atualizar resumo" desabilitado={q.isFetching} onPress={atualizar} />
      {!q.error && q.data && (
        <Lancamentos
          key={u?.id + ':' + u?.empresa_id}
          escopo={u?.id + ':' + u?.empresa_id}
          obras={q.data}
        />
      )}
      {q.isLoading && <T>Consultando obras…</T>}
      {q.error && <T>Não foi possível atualizar os dados. Tente novamente.</T>}
      {!q.error && q.data?.length === 0 && <T>Nenhuma obra cadastrada.</T>}
      {!q.error &&
        q.data?.map((o) => (
          <Cartao key={o.id}>
            <T>{o.nome}</T>
            <T>
              Medições ativas · {o.total_medicoes} · Funcionários · {o.total_funcionarios}
            </T>
            {(
              [
                ['Custo de produção', o.total_custo_producao],
                ['Cobrança calculada', o.total_cobranca_producao],
                ['Pagamentos pendentes', o.total_pendente],
                ['Pagamentos realizados', o.total_pago],
              ] as const
            ).map(([label, v]) => (
              <T key={label}>
                {label} · {reaisPessoais(v.toFixed(2))}
              </T>
            ))}
          </Cartao>
        ))}
    </Tela>
  )
}
