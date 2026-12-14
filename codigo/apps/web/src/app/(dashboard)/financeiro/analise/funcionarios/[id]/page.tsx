'use client'
import Link from 'next/link'
import { ArrowLeft, UserRound } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { PagamentoStatus } from '@/components/domain/status'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoContribuicao, FiltrosAnalise, Nota, pctOuTraco, quantidade, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, dataCurta, rotuloCurtoPeriodo } from '@/lib/format'

export default function FuncionarioRentabilidadePage({ params }: { params: { id: string } }) {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira({ ...filtro, funcionario_id: params.id })
  if (error) return <ErroCarregar erro={error} />
  const f = d?.funcionarios.find((x) => x.funcionario_id === params.id)
  const nome = f?.nome ?? d?.opcoes.funcionarios.find((x) => x.id === params.id)?.nome

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Button asChild variant="ghost" size="sm"><Link href={link('/financeiro/analise/funcionarios')} aria-label="Voltar para rentabilidade por funcionário"><ArrowLeft size={16} aria-hidden /></Link></Button>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">{nome ?? 'Carregando…'}</h2>
            {f && <p className="mt-0.5 text-[13px] text-zinc-600">{f.funcao} · {f.medicoes} medições vigentes no período</p>}
          </div>
        </div>
        <Button asChild variant="secondary" size="sm"><Link href={`/funcionarios/${params.id}`}><UserRound size={15} aria-hidden /> Abrir cadastro</Link></Button>
      </div>

      <FiltrosAnalise dados={d} fixo="funcionario" />
      <AvisoContribuicao />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Receita atribuída à produção" loading={isLoading} value={f ? brl(f.receita_atribuida) : brl(0)} hint="valor de cobrança das medições vigentes" />
        <Stat label="Valor pago" loading={isLoading} value={f ? brl(f.valor_pago) : brl(0)} hint={f ? `pendente ${brl(f.valor_pendente)} (não conta como pago)` : undefined} />
        <Stat label="Custos diretos associados" loading={isLoading} value={f ? brl(f.custo_mao_obra + f.custos_diretos_alocados) : brl(0)} hint={f ? `mão de obra ${brl(f.custo_mao_obra)} + rateio ${brl(f.custos_diretos_alocados)}` : undefined} />
        <Stat emphasis label="Contribuição bruta estimada" loading={isLoading} value={f ? brl(f.contribuicao_bruta) : brl(0)} hint={f ? `margem ${pctOuTraco(f.margem_contribuicao)}` : undefined} />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Serviços executados" description="Quantidade vigente no período (até 6 casas) e receita atribuída." />
          <div className="mt-3">
            {isLoading ? (
              <CardLoading altura="h-40" />
            ) : (
              <DataTable
                rows={f?.servicos ?? []}
                rowKey={(s) => s.servico_id}
                rotulo="serviços"
                dense
                empty={{ title: 'Sem produção no período' }}
                columns={[
                  { key: 's', header: 'Serviço', cell: (s) => <span className="font-medium text-zinc-900">{s.servico}</span> },
                  { key: 'q', header: 'Quantidade produzida', align: 'right', cell: (s) => <span className="num">{quantidade(s.quantidade, s.unidade)}</span> },
                  { key: 'r', header: 'Receita atribuída', align: 'right', cell: (s) => <span className="num font-medium">{brl(s.receita)}</span> },
                ]}
              />
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Obras em que trabalhou" description="No período filtrado." />
          <ul className="divide-y divide-zinc-100 px-5 pb-2 pt-2">
            {(f?.obras ?? []).map((o) => (
              <li key={o.obra_id}>
                <Link href={link(`/financeiro/analise/obras/${o.obra_id}`)} className="block py-3 text-[13px] font-medium text-zinc-900 hover:underline">{o.obra}</Link>
              </li>
            ))}
            {d && !f && <li className="py-6 text-center text-sm text-zinc-500">Sem produção no período.</li>}
          </ul>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Pagamentos" description="Realizados (pela data do pagamento) e pendentes (pelo fim do período) dentro do filtro." />
        <div className="mt-3">
          <DataTable
            rows={d?.pagamentos.historico}
            loading={isLoading}
            rowKey={(p) => p.id}
            rotulo="pagamentos"
            dense
            empty={{ title: 'Nenhum pagamento no período' }}
            columns={[
              { key: 'per', header: 'Período', cell: (p) => <span className="num">{rotuloCurtoPeriodo(p.periodo_inicio, p.periodo_fim)}</span> },
              { key: 'o', header: 'Obra', cell: (p) => p.obra },
              { key: 'st', header: 'Status', cell: (p) => <PagamentoStatus status={p.status} /> },
              { key: 'd', header: 'Pago em', hideOnMobile: true, cell: (p) => (p.data_pagamento ? dataCurta(p.data_pagamento) : 'Ainda não pago') },
              { key: 'v', header: 'Valor', align: 'right', cell: (p) => <span className="num font-medium">{brl(p.valor)}</span> },
            ]}
          />
        </div>
      </Card>
      <Nota className="mt-4">Receita atribuída usa o preço de cobrança gravado em cada medição no momento do registro. Medições corrigidas contam só pela versão vigente.</Nota>
    </>
  )
}
