'use client'
import { Banknote, CircleDashed, Clock3, HardHat } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { RankingBars } from '@/components/charts/Charts'
import { ErroCarregar } from '@/components/domain/shared'
import { AvisoRateio, CabecalhoDetalhe, FiltrosAnalise, Nota, quantidade, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, dataCurta } from '@/lib/format'

export default function MaoDeObraPage() {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (error) return <ErroCarregar erro={error} />
  const linhas = d?.mao_obra
  const soma = (k: 'valor_produzido' | 'valor_pago' | 'valor_pendente' | 'valor_em_aberto') => (linhas ? Math.round(linhas.reduce((s, l) => s + Math.round(l[k] * 100), 0)) / 100 : 0)
  const porFunc = new Map<string, { label: string; valor: number; href: string }>()
  for (const l of linhas ?? []) {
    const g = porFunc.get(l.funcionario_id) ?? { label: l.funcionario, valor: 0, href: link(`/financeiro/analise/funcionarios/${l.funcionario_id}`) }
    g.valor = Math.round((g.valor + l.valor_produzido) * 100) / 100
    porFunc.set(l.funcionario_id, g)
  }

  return (
    <>
      <CabecalhoDetalhe titulo="Mão de obra" descricao="Produção aprovada e vigente de cada funcionário, por obra e serviço, e a situação do pagamento." voltar="/financeiro/analise/custos" rotuloVoltar="Custos" />
      <FiltrosAnalise dados={d} />
      <AvisoRateio dados={d} />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat emphasis label="Valor produzido" icon={HardHat} loading={isLoading} value={brl(soma('valor_produzido'))} hint="custo de mão de obra do período" />
        <Stat label="Já pago" icon={Banknote} loading={isLoading} value={brl(soma('valor_pago'))} hint="coberto por pagamento realizado" />
        <Stat href={link('/financeiro/analise/pagamentos?status=pendente')} label="Pendente" icon={Clock3} loading={isLoading} value={brl(soma('valor_pendente'))} hint="fechado e ainda não pago" />
        <Stat label="Em aberto" icon={CircleDashed} loading={isLoading} value={brl(soma('valor_em_aberto'))} hint="ainda não entrou em fechamento" />
      </section>

      <Card className="mt-6">
        <CardHeader title="Produção por funcionário" description="Clique no nome para ver o histórico de produção e pagamentos." />
        <div className="px-5 pb-5 pt-4">
          <RankingBars data={Array.from(porFunc.values()).sort((a, b) => b.valor - a.valor).slice(0, 12)} />
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Lançamentos de produção" description="Uma linha por funcionário, obra e serviço no período." />
        <div className="mt-3">
          <DataTable
            rows={linhas}
            loading={isLoading}
            rowKey={(l) => `${l.funcionario_id}|${l.obra_id}|${l.servico_id}`}
            href={(l) => link(`/financeiro/analise/funcionarios/${l.funcionario_id}`)}
            porPagina={15}
            columns={[
              { key: 'f', header: 'Funcionário', cell: (l) => <div className="min-w-[140px]"><p className="font-medium text-zinc-900">{l.funcionario}</p><p className="text-xs text-zinc-500">{l.funcao}</p></div> },
              { key: 'o', header: 'Obra', cell: (l) => <span className="text-[13px] text-zinc-700">{l.obra}</span> },
              { key: 's', header: 'Serviço', cell: (l) => <span className="text-[13px] text-zinc-700">{l.servico}</span> },
              { key: 'q', header: 'Quantidade', align: 'right', cell: (l) => <span className="num">{quantidade(l.quantidade, l.unidade)}</span> },
              { key: 'v', header: 'Produzido', align: 'right', cell: (l) => <span className="num font-semibold">{brl(l.valor_produzido)}</span> },
              { key: 'p', header: 'Pago', align: 'right', cell: (l) => <span className="num">{brl(l.valor_pago)}</span> },
              { key: 'pe', header: 'Pendente', align: 'right', cell: (l) => <span className="num">{brl(l.valor_pendente)}</span> },
              { key: 'a', header: 'Em aberto', align: 'right', cell: (l) => <span className="num">{brl(l.valor_em_aberto)}</span> },
              { key: 'per', header: 'Período', hideOnMobile: true, cell: (l) => <span className="num text-xs text-zinc-600">{dataCurta(l.primeira_data)} a {dataCurta(l.ultima_data)}</span> },
            ]}
          />
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <Nota>
          A situação vem do pagamento que cobre a data da medição (mesmo funcionário e obra): realizado = pago, pendente = pendente, sem pagamento = em aberto. Por isso &quot;Já pago&quot; aqui pode diferir de &quot;Pagamentos realizados&quot;, que conta pela data em que o dinheiro saiu.
        </Nota>
      </Card>
    </>
  )
}
