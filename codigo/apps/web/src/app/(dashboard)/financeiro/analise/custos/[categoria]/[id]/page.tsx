'use client'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Card, CardHeader } from '@/components/ui/card'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { CabecalhoDetalhe, Nota, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, dataCurta } from '@/lib/format'

const TITULO: Record<string, string> = { materiais: 'Materiais', outros: 'Outros custos diretos' }

export default function CustoLancamentoPage({ params }: { params: { categoria: string; id: string } }) {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (!TITULO[params.categoria]) notFound()
  if (error) return <ErroCarregar erro={error} />
  const id = decodeURIComponent(params.id)
  const l = d?.lancamentos.find((x) => x.id === id)
  const voltar = `/financeiro/analise/custos/${params.categoria}`

  return (
    <>
      <CabecalhoDetalhe titulo="Lançamento de custo" voltar={voltar} rotuloVoltar={TITULO[params.categoria]} />
      {isLoading || !d ? (
        <CardLoading altura="h-48" />
      ) : !l ? (
        <Card className="p-5">
          <p className="text-sm text-zinc-700">Este lançamento não está no período filtrado. Ajuste o período em <Link className="font-semibold text-brand-700 hover:underline" href={link(voltar)}>{TITULO[params.categoria]}</Link>.</p>
        </Card>
      ) : (
        <Card>
          <CardHeader title={l.descricao} description={`${l.obra} · ${dataCurta(l.data)}`} />
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 px-5 pb-5 pt-3 text-[13px] sm:grid-cols-2">
            <Campo rotulo="Valor"><span className="num text-base font-semibold text-zinc-900">{brl(l.valor)}</span></Campo>
            <Campo rotulo="Data">{dataCurta(l.data)}</Campo>
            <Campo rotulo="Categoria">{l.categoria === 'material' ? 'Materiais' : 'Outros custos diretos'}</Campo>
            <Campo rotulo="Obra"><Link className="font-medium text-brand-700 hover:underline" href={link(`/financeiro/analise/obras/${l.obra_id}`)}>{l.obra}</Link></Campo>
            <Campo rotulo="Fornecedor">Não informado (demonstração)</Campo>
            <Campo rotulo="Comprovante">Não disponível na demonstração</Campo>
            <Campo rotulo="Identificador"><span className="num text-zinc-600">{l.id}</span></Campo>
          </dl>
          <div className="border-t border-zinc-100 px-5 py-4"><Nota>Lançamento fictício da demonstração, gerado a partir da receita medida da obra no mês.</Nota></div>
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
