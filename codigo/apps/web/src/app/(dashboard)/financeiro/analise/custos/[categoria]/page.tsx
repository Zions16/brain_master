'use client'
import { notFound } from 'next/navigation'
import { Package, Wrench } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { RankingBars } from '@/components/charts/Charts'
import { ErroCarregar } from '@/components/domain/shared'
import { CabecalhoDetalhe, FiltrosAnalise, Nota, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, dataCurta } from '@/lib/format'

const CATEGORIAS_CUSTO = {
  materiais: { categoria: 'material' as const, titulo: 'Materiais', icone: Package },
  outros: { categoria: 'outros' as const, titulo: 'Outros custos diretos', icone: Wrench },
}

export default function CustoCategoriaPage({ params }: { params: { categoria: string } }) {
  const cfg = CATEGORIAS_CUSTO[params.categoria as keyof typeof CATEGORIAS_CUSTO]
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  if (!cfg) notFound()
  if (error) return <ErroCarregar erro={error} />
  const lanc = d?.lancamentos.filter((l) => l.categoria === cfg.categoria)
  const total = lanc ? Math.round(lanc.reduce((s, l) => s + Math.round(l.valor * 100), 0)) / 100 : 0
  const porObra = new Map<string, { label: string; valor: number; href: string }>()
  for (const l of lanc ?? []) {
    const g = porObra.get(l.obra_id) ?? { label: l.obra, valor: 0, href: link(`/financeiro/analise/obras/${l.obra_id}`) }
    g.valor = Math.round((g.valor + l.valor) * 100) / 100
    porObra.set(l.obra_id, g)
  }

  return (
    <>
      <CabecalhoDetalhe titulo={cfg.titulo} descricao="Lançamentos de custo direto ligados às obras no período." voltar="/financeiro/analise/custos" rotuloVoltar="Custos" />
      <FiltrosAnalise dados={d} />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Stat emphasis label={`Total de ${cfg.titulo.toLowerCase()}`} icon={cfg.icone} loading={isLoading} value={brl(total)} />
        <Stat label="Lançamentos" loading={isLoading} value={String(lanc?.length ?? 0)} hint="no período e no recorte filtrado" />
      </section>

      <Card className="mt-6">
        <CardHeader title="Por obra" />
        <div className="px-5 pb-5 pt-4"><RankingBars data={Array.from(porObra.values()).sort((a, b) => b.valor - a.valor)} /></div>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Lançamentos" description="Clique para ver o lançamento." />
        <div className="mt-3">
          <DataTable
            rows={lanc}
            loading={isLoading}
            rowKey={(l) => l.id}
            href={(l) => link(`/financeiro/analise/custos/${params.categoria}/${encodeURIComponent(l.id)}`)}
            porPagina={15}
            columns={[
              { key: 'd', header: 'Data', cell: (l) => <span className="num">{dataCurta(l.data)}</span> },
              { key: 'o', header: 'Obra', cell: (l) => <span className="text-[13px] text-zinc-800">{l.obra}</span> },
              { key: 'ds', header: 'Descrição', cell: (l) => <span className="text-[13px] text-zinc-700">{l.descricao}</span> },
              { key: 'v', header: 'Valor', align: 'right', cell: (l) => <span className="num font-semibold">{brl(l.valor)}</span> },
            ]}
          />
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <Nota>Na demonstração, estes lançamentos são fictícios: gerados por obra e mês a partir de uma participação fixa sobre a receita medida, com variação mensal. Não há fornecedor nem nota fiscal associados.</Nota>
      </Card>
    </>
  )
}
