'use client'
import { Card, CardHeader } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { GroupedColumns } from '@/components/charts/Charts'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoContribuicao, AvisoRateio, FiltrosAnalise, pctOuTraco, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl } from '@/lib/format'
import { cn } from '@/lib/utils'

export default function RentabilidadeFuncionariosPage() {
  const { filtro } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (error) return <ErroCarregar erro={error} />

  return (
    <>
      <FiltrosAnalise dados={d} />
      <AvisoContribuicao />
      <AvisoRateio dados={d} />

      {isLoading || !d ? (
        <CardLoading />
      ) : (
        <Card>
          <CardHeader title="Receita atribuída × contribuição bruta" description="Os 10 funcionários com maior contribuição no período." />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            <GroupedColumns
              altura={280}
              data={d.funcionarios.slice(0, 10).map((f) => ({ nome: f.nome.split(' ')[0] ?? f.nome, receita: f.receita_atribuida, mao: f.custo_mao_obra, contrib: f.contribuicao_bruta }))}
              x="nome"
              series={[
                { key: 'receita', nome: 'Receita atribuída' },
                { key: 'mao', nome: 'Mão de obra' },
                { key: 'contrib', nome: 'Contribuição bruta', cor: '#0d9488' },
              ]}
            />
          </div>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title="Rentabilidade por funcionário" description={d ? `Período ${d.periodo_rotulo}. Clique para ver serviços, obras e pagamentos.` : undefined} />
        <div className="mt-3">
          <DataTable
            rows={d?.funcionarios}
            loading={isLoading}
            rowKey={(f) => f.funcionario_id}
            href={(f) => `/financeiro/analise/funcionarios/${f.funcionario_id}`}
            rotulo="funcionários"
            dense
            empty={{ title: 'Sem produção no período' }}
            columns={[
              { key: 'n', header: 'Funcionário', cell: (f) => <div className="min-w-[160px]"><p className="font-medium text-zinc-900">{f.nome}</p><p className="text-xs text-zinc-500">{f.funcao}</p></div> },
              { key: 'o', header: 'Obras', hideOnMobile: true, cell: (f) => <span className="text-[13px] text-zinc-700">{f.obras.map((o) => o.obra).join(', ')}</span> },
              { key: 's', header: 'Serviços', align: 'right', hideOnMobile: true, cell: (f) => <span className="num">{f.servicos.length}</span> },
              { key: 'r', header: 'Receita atribuída', align: 'right', cell: (f) => <span className="num">{brl(f.receita_atribuida)}</span> },
              { key: 'p', header: 'Valor pago', align: 'right', cell: (f) => <span className="num">{brl(f.valor_pago)}</span> },
              { key: 'cd', header: 'Custos alocados', align: 'right', hideOnMobile: true, cell: (f) => <span className="num">{brl(f.custos_diretos_alocados)}</span> },
              { key: 'c', header: 'Contribuição bruta', align: 'right', cell: (f) => <span className={cn('num font-semibold', f.contribuicao_bruta < 0 ? 'text-red-700' : 'text-zinc-900')}>{brl(f.contribuicao_bruta)}</span> },
              { key: 'm', header: 'Margem', align: 'right', cell: (f) => <span className="num">{pctOuTraco(f.margem_contribuicao)}</span> },
            ]}
          />
        </div>
      </Card>
    </>
  )
}
