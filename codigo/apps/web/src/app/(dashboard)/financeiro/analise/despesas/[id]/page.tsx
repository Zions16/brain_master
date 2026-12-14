'use client'
import Link from 'next/link'
import { Card, CardHeader } from '@/components/ui/card'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { CabecalhoDetalhe, Nota, StatusDespesa, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, dataCurta } from '@/lib/format'

export default function DespesaLancamentoPage({ params }: { params: { id: string } }) {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (error) return <ErroCarregar erro={error} />
  const id = decodeURIComponent(params.id)
  const x = d?.despesas.find((v) => v.id === id)
  const lista = '/financeiro/analise/despesas'

  return (
    <>
      <CabecalhoDetalhe titulo="Lançamento de despesa" voltar={lista} rotuloVoltar="Despesas" />
      {isLoading || !d ? (
        <CardLoading altura="h-48" />
      ) : !x ? (
        <Card className="p-5">
          <p className="text-sm text-zinc-700">
            Este lançamento não está no período filtrado. Ajuste o período em <Link className="font-semibold text-brand-700 hover:underline" href={link(lista)}>Despesas</Link>.
          </p>
        </Card>
      ) : (
        <Card>
          <CardHeader title={x.descricao} description={`${x.categoria === 'administrativa' ? 'Administrativa' : 'Operacional'} · ${x.subcategoria}`} action={<StatusDespesa status={x.status} />} />
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 px-5 pb-5 pt-3 text-[13px] sm:grid-cols-2">
            <Campo rotulo="Valor"><span className="num text-base font-semibold text-zinc-900">{brl(x.valor)}</span></Campo>
            <Campo rotulo="Categoria">
              <Link className="font-medium text-brand-700 hover:underline" href={link(lista, { cat: x.categoria, sub: x.subcategoria })}>
                {x.categoria === 'administrativa' ? 'Administrativa' : 'Operacional'} · {x.subcategoria}
              </Link>
            </Campo>
            <Campo rotulo="Data de competência">{dataCurta(x.competencia)}</Campo>
            <Campo rotulo="Vencimento">{dataCurta(x.vencimento)}</Campo>
            <Campo rotulo="Data de pagamento">{x.data_pagamento ? dataCurta(x.data_pagamento) : 'Não paga'}</Campo>
            <Campo rotulo="Fornecedor">
              <Link className="font-medium text-brand-700 hover:underline" href={link(lista, { forn: x.fornecedor })}>{x.fornecedor}</Link>
            </Campo>
            <Campo rotulo="Responsável pelo lançamento">{x.responsavel}</Campo>
            <Campo rotulo="Obra relacionada">{x.obra ?? 'Nenhuma: despesa da empresa, rateada pela receita nas obras'}</Campo>
            <Campo rotulo="Comprovante">{x.comprovante ?? 'Não disponível na demonstração'}</Campo>
            <Campo rotulo="Identificador"><span className="num text-zinc-600">{x.id}</span></Campo>
          </dl>
          <div className="border-t border-zinc-100 px-5 py-4">
            <Nota>Entra no resultado de {dataCurta(x.competencia)} (competência). O pagamento muda só o status: o valor não é somado de novo.</Nota>
          </div>
        </Card>
      )}
    </>
  )
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-zinc-500">{rotulo}</dt>
      <dd className="mt-0.5 text-zinc-800">{children}</dd>
    </div>
  )
}
