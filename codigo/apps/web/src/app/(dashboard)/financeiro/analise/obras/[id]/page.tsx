'use client'
import Link from 'next/link'
import { ArrowLeft, Building2 } from 'lucide-react'
import { Card, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/misc'
import { ObraStatus } from '@/components/domain/status'
import { useRouter } from 'next/navigation'
import { GroupedColumns, SERIES } from '@/components/charts/Charts'
import { Rosca } from '@/components/charts/producao'
import { composicaoCustos, type CategoriaCusto } from '@brain-master/demo'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoRateio, FiltrosAnalise, pctOuTraco, useFiltroAnalise, NotaMesParcial, rotularMeses } from '@/components/domain/analise-financeira'
import { DemonstrativoResultado } from '@/components/domain/analise-financeira-blocos'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, dataCurta } from '@/lib/format'

const COR_CUSTO: Record<CategoriaCusto, string> = { 'mao-de-obra': SERIES[0]!, materiais: SERIES[1]!, outros: SERIES[2]! }

export default function ObraRentabilidadePage({ params }: { params: { id: string } }) {
  const { filtro, link } = useFiltroAnalise()
  const router = useRouter()
  const { data: d, isLoading, error } = useAnaliseFinanceira({ ...filtro, obra_id: params.id })
  const custoDa = (c: CategoriaCusto) => link(`/financeiro/analise/custos/${c}`, { obra: params.id })
  if (error) return <ErroCarregar erro={error} />
  const o = d?.obras.find((x) => x.obra_id === params.id) ?? d?.obras[0]
  const r = d?.resumo
  const aReceber = o ? Math.max(0, o.valor_faturado - o.valor_recebido) : 0

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Button asChild variant="ghost" size="sm"><Link href={link('/financeiro/analise/obras')} aria-label="Voltar para rentabilidade por obra"><ArrowLeft size={16} aria-hidden /></Link></Button>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">{o?.obra ?? 'Carregando…'}</h2>
            {o && <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-zinc-600">{o.codigo} · {o.cliente} <ObraStatus status={o.status} /></p>}
          </div>
        </div>
        <Button asChild variant="secondary" size="sm"><Link href={`/obras/${params.id}`}><Building2 size={15} aria-hidden /> Abrir a obra</Link></Button>
      </div>

      <FiltrosAnalise dados={d} fixo="obra" />
      <AvisoRateio dados={d} />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Valor contratado"
          loading={isLoading || !o}
          value={o ? brl(o.valor_contratado) : ''}
          footer={o && (
            <div>
              <div className="mb-1 flex justify-between text-xs text-zinc-500"><span>Medido no período</span><span className="num">{pctOuTraco(o.valor_contratado ? (o.valor_medido / o.valor_contratado) * 100 : null)}</span></div>
              <Progress value={o.valor_contratado ? Math.min(100, (o.valor_medido / o.valor_contratado) * 100) : 0} label="Parcela do contrato medida no período" />
            </div>
          )}
        />
        <Stat label="Medido" loading={isLoading || !o} value={o ? brl(o.valor_medido) : ''} hint="medições vigentes no período" />
        <Stat label="Recebido" loading={isLoading || !o} value={o ? brl(o.valor_recebido) : ''} hint={o ? `faturado ${brl(o.valor_faturado)} · a receber ${brl(aReceber)}` : undefined} />
        <Stat emphasis label="Lucro bruto" loading={isLoading || !o} value={o ? brl(o.lucro_bruto) : ''} hint={o ? `margem ${pctOuTraco(o.margem)}` : undefined} />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        {isLoading || !d ? (
          <div className="xl:col-span-2"><CardLoading /></div>
        ) : (
          <Card className="xl:col-span-2">
            <CardHeader title="Evolução mensal da obra" description="Receita medida, custos diretos e lucro bruto." />
            <div className="px-3 pb-4 pt-2 sm:px-5">
              <GroupedColumns data={rotularMeses(d.mensal)} x="rotulo" series={[{ key: 'receita_medida', nome: 'Receita medida' }, { key: 'custos_diretos', nome: 'Custos diretos' }, { key: 'lucro_bruto', nome: 'Lucro bruto', cor: '#0d9488' }]} />
              <NotaMesParcial mensal={d.mensal} />
            </div>
          </Card>
        )}
        <Card>
          <CardHeader title="Composição financeira" description="Custos diretos da obra; clique numa parte para ver os lançamentos. Despesas da empresa entram rateadas no demonstrativo." />
          {r && (
            <>
              <div className="px-5 pb-2 pt-4" data-testid="rosca-custos-obra">
                {r.custos_diretos > 0 ? (
                  <Rosca
                    centro={{ rotulo: 'Custos diretos', valor: brl(r.custos_diretos) }}
                    fatias={composicaoCustos(r).partes.filter((x) => x.valor > 0).map((x) => ({ chave: x.chave, rotulo: x.rotulo, valor: x.valor, cor: COR_CUSTO[x.chave], href: custoDa(x.chave) }))}
                    onSelecionar={(f) => router.push(custoDa(f.chave as CategoriaCusto))}
                  />
                ) : (
                  <p className="py-6 text-center text-sm text-zinc-500">Nenhum custo direto no período.</p>
                )}
              </div>
              <div className="mt-2 border-t border-zinc-100"><DemonstrativoResultado r={r} /></div>
            </>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Funcionários na obra" description="Produção vigente e contribuição bruta estimada no período." />
        <div className="mt-3">
          <DataTable
            rows={d?.funcionarios}
            loading={isLoading}
            rowKey={(f) => f.funcionario_id}
            href={(f) => link(`/financeiro/analise/funcionarios/${f.funcionario_id}`)}
            rotulo="funcionários"
            dense
            empty={{ title: 'Sem produção no período', description: 'Nenhuma medição vigente desta obra no período filtrado.' }}
            columns={[
              { key: 'n', header: 'Funcionário', cell: (f) => <div><p className="font-medium text-zinc-900">{f.nome}</p><p className="text-xs text-zinc-500">{f.funcao}</p></div> },
              { key: 'r', header: 'Receita atribuída', align: 'right', cell: (f) => <span className="num">{brl(f.receita_atribuida)}</span> },
              { key: 'mo', header: 'Mão de obra', align: 'right', cell: (f) => <span className="num">{brl(f.custo_mao_obra)}</span> },
              { key: 'p', header: 'Pago', align: 'right', hideOnMobile: true, cell: (f) => <span className="num">{brl(f.valor_pago)}</span> },
              { key: 'c', header: 'Contribuição', align: 'right', cell: (f) => <span className="num font-semibold text-zinc-900">{brl(f.contribuicao_bruta)}</span> },
            ]}
          />
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Custos lançados na obra" description="Materiais e outros custos diretos do período (dados fictícios)." />
        <div className="mt-3">
          <DataTable
            rows={d?.lancamentos}
            loading={isLoading}
            rowKey={(l) => l.id}
            rotulo="lançamentos"
            dense
            porPagina={8}
            empty={{ title: 'Nenhum custo lançado no período' }}
            columns={[
              { key: 'd', header: 'Data', cell: (l) => <span className="num whitespace-nowrap">{dataCurta(l.data)}</span> },
              { key: 'c', header: 'Categoria', cell: (l) => <Badge tone={l.categoria === 'material' ? 'brand' : 'neutral'}>{l.categoria === 'material' ? 'Materiais' : 'Outros diretos'}</Badge> },
              { key: 'ds', header: 'Descrição', cell: (l) => l.descricao },
              { key: 'v', header: 'Valor', align: 'right', cell: (l) => <span className="num font-medium">{brl(l.valor)}</span> },
            ]}
          />
        </div>
      </Card>
    </>
  )
}
