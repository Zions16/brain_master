'use client'
import * as React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ClipboardList } from 'lucide-react'
import type { RentabilidadeObra } from '@brain-master/contracts'
import { evolucaoPorObra } from '@brain-master/demo'
import { Card, CardHeader } from '@/components/ui/card'
import { Select } from '@/components/ui/form'
import { ColunasComparadas, corDaObra, LinhasPorObra } from '@/components/charts/financeiro'
import { BarrasEmpilhadas, BarrasRanking, SeletorVisao } from '@/components/charts/producao'
import { DataTable } from '@/components/ui/data-table'
import { ObraStatus } from '@/components/domain/status'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { AvisoRateio, FiltrosAnalise, Nota, pctOuTraco, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, brlCompact } from '@/lib/format'
import { cn } from '@/lib/utils'

type OrdemObra = 'lucro_bruto' | 'margem' | 'resultado_apos_despesas'
const ORDENS_OBRA: Array<{ value: OrdemObra; label: string }> = [
  { value: 'lucro_bruto', label: 'Lucro bruto (R$)' },
  { value: 'margem', label: 'Margem bruta (%)' },
  { value: 'resultado_apos_despesas', label: 'Resultado após despesas atribuídas (R$)' },
]
const encurtar = (t: string) => (t.length > 18 ? `${t.slice(0, 17)}…` : t)

export default function RentabilidadeObrasPage() {
  const { filtro, link } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  const params = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const ordemParam = params.get('ordem')
  const ordem: OrdemObra = ORDENS_OBRA.some((o) => o.value === ordemParam) ? (ordemParam as OrdemObra) : 'lucro_bruto'
  const vis = params.get('vis') === 'tabela' ? 'tabela' : 'barras'
  const comParam = (k: string, v: string) => {
    const q = new URLSearchParams(params.toString())
    q.set(k, v)
    return `${pathname}?${q.toString()}`
  }
  const abrir = (id: string) => router.push(link(`/financeiro/analise/obras/${id}`))
  const ordenadas = React.useMemo(() => [...(d?.obras ?? [])].sort((a, b) => (b[ordem] ?? -Infinity) - (a[ordem] ?? -Infinity)), [d, ordem])
  const evolucao = React.useMemo(() => (d ? evolucaoPorObra(d) : undefined), [d])
  const valorOrdem = (o: RentabilidadeObra) => (ordem === 'margem' ? o.margem : o[ordem])
  if (error) return <ErroCarregar erro={error} />
  const total = d?.obras.reduce(
    (s, o) => ({ medido: s.medido + o.valor_medido, recebido: s.recebido + o.valor_recebido, custos: s.custos + o.custo_mao_obra + o.custo_materiais + o.custo_outros, lucro: s.lucro + o.lucro_bruto }),
    { medido: 0, recebido: 0, custos: 0, lucro: 0 },
  )

  return (
    <>
      <FiltrosAnalise dados={d} />
      <AvisoRateio dados={d} />

      <Card>
        <CardHeader title="Comparação de rentabilidade" description="Qual obra deixa mais resultado? Clique numa obra para abrir o relatório." />
        <div className="flex flex-wrap items-end gap-3 px-5 pt-3">
          <SeletorVisao opcoes={[{ value: 'barras', label: 'Barras' }, { value: 'tabela', label: 'Tabela' }]} atual={vis} href={(v) => comParam('vis', v)} />
          <label className="block">
            <span className="sr-only">Ordenar por</span>
            <Select aria-label="Ordenar por" value={ordem} onChange={(e) => router.replace(comParam('ordem', e.target.value), { scroll: false })} className="h-9">
              {ORDENS_OBRA.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </Select>
          </label>
        </div>
        <div className="px-5 pb-5 pt-4" data-testid={`obras-${vis}`}>
          {!d ? (
            <CardLoading altura="h-56" />
          ) : vis === 'barras' ? (
            <BarrasRanking
              itens={ordenadas.map((o) => {
                const v = valorOrdem(o)
                return { chave: o.obra_id, rotulo: o.obra, sub: o.codigo, valor: v, vazio: 'sem receita', texto: v === null ? undefined : ordem === 'margem' ? pctOuTraco(v) : brl(v), href: link(`/financeiro/analise/obras/${o.obra_id}`) }
              })}
            />
          ) : (
            <DataTable
              rows={ordenadas}
              rowKey={(o) => o.obra_id}
              href={(o) => link(`/financeiro/analise/obras/${o.obra_id}`)}
              rotulo="obras"
              dense
              columns={[
                { key: 'o', header: 'Obra', cell: (o) => <span className="font-medium text-zinc-900">{o.obra}</span> },
                { key: 'lb', header: 'Lucro bruto', align: 'right', cell: (o) => <span className="num">{brl(o.lucro_bruto)}</span> },
                { key: 'mg', header: 'Margem bruta', align: 'right', cell: (o) => <span className="num">{pctOuTraco(o.margem)}</span> },
                { key: 'rs', header: 'Após despesas', align: 'right', cell: (o) => <span className="num">{brl(o.resultado_apos_despesas)}</span> },
              ]}
            />
          )}
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Receita × custos diretos" description="Quanto cada obra mediu e quanto custou no período. Clique para abrir." />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            {d ? (
              <ColunasComparadas
                layout="barras"
                dados={d.obras.map((o) => ({ rotulo: encurtar(o.obra), receita: o.valor_medido, custos: Math.round((o.custo_mao_obra + o.custo_materiais + o.custo_outros) * 100) / 100 }))}
                series={[
                  { key: 'receita', nome: 'Receita medida', cor: '#2563eb' },
                  { key: 'custos', nome: 'Custos diretos', cor: '#ea580c' },
                ]}
                onSelecionar={(i) => d.obras[i] && abrir(d.obras[i]!.obra_id)}
              />
            ) : (
              <CardLoading />
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Composição dos custos por obra" description="Mão de obra, materiais e outros custos diretos. Clique para abrir." />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            {d ? (
              <BarrasEmpilhadas
                linhas={d.obras.map((o) => ({ chave: o.obra_id, rotulo: encurtar(o.obra), valores: { 'Mão de obra': o.custo_mao_obra, Materiais: o.custo_materiais, 'Outros custos diretos': o.custo_outros } }))}
                categorias={['Mão de obra', 'Materiais', 'Outros custos diretos']}
                onSelecionar={abrir}
              />
            ) : (
              <CardLoading />
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Evolução do lucro bruto por obra" description="Mês a mês. Passe o mouse na legenda para destacar; clique para abrir a obra. * mês parcial." />
          <div className="px-3 pb-4 pt-2 sm:px-5" data-testid="evolucao-obras">
            {d && evolucao ? (
              <LinhasPorObra linhas={evolucao.linhas} obras={evolucao.obras.map((o) => ({ ...o, cor: corDaObra(o.obra_id, d.opcoes.obras) }))} onSelecionar={abrir} />
            ) : (
              <CardLoading />
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Orçado × realizado" description="Comparação com o orçamento de custos de cada obra." />
          <div className="flex flex-col items-center px-6 pb-8 pt-8 text-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500"><ClipboardList size={18} aria-hidden /></span>
            <p className="mt-3 text-sm font-medium text-zinc-900">Nenhum orçamento cadastrado</p>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">As obras têm o valor do contrato, mas não um orçamento de custos por categoria. Quando houver, este quadro compara orçado e realizado. Nada é estimado.</p>
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Rentabilidade por obra" description="Ordenada pelo lucro bruto do período." />
        <div className="mt-3">
          <DataTable
            rows={d?.obras}
            loading={isLoading}
            rowKey={(o) => o.obra_id}
            href={(o) => link(`/financeiro/analise/obras/${o.obra_id}`)}
            rotulo="obras"
            dense
            columns={[
              { key: 'obra', header: 'Obra', cell: (o) => <div className="min-w-[180px]"><p className="font-medium text-zinc-900">{o.obra}</p><p className="mt-0.5 flex items-center gap-2 text-xs text-zinc-500">{o.codigo} <ObraStatus status={o.status} /></p></div> },
              { key: 'contr', header: 'Contratado', align: 'right', cell: (o) => <span className="num">{brlCompact(o.valor_contratado)}</span> },
              { key: 'med', header: 'Medido', align: 'right', cell: (o) => <span className="num">{brl(o.valor_medido)}</span> },
              { key: 'rec', header: 'Recebido', align: 'right', cell: (o) => <span className="num">{brl(o.valor_recebido)}</span> },
              { key: 'mo', header: 'Mão de obra', align: 'right', cell: (o) => <span className="num">{brl(o.custo_mao_obra)}</span> },
              { key: 'mat', header: 'Materiais', align: 'right', cell: (o) => <span className="num">{brl(o.custo_materiais)}</span> },
              { key: 'out', header: 'Outros diretos', align: 'right', cell: (o) => <span className="num">{brl(o.custo_outros)}</span> },
              { key: 'lb', header: 'Lucro bruto', align: 'right', cell: (o) => <span className={cn('num font-semibold', o.lucro_bruto < 0 ? 'text-red-700' : 'text-zinc-900')}>{brl(o.lucro_bruto)}</span> },
              { key: 'mg', header: 'Margem', align: 'right', cell: (o) => <span className="num">{pctOuTraco(o.margem)}</span> },
            ]}
          />
        </div>
        {total && (
          <dl className="grid grid-cols-2 gap-px border-t border-zinc-100 bg-zinc-100 sm:grid-cols-4">
            {[
              ['Medido no período', total.medido],
              ['Recebido no período', total.recebido],
              ['Custos diretos', total.custos],
              ['Lucro bruto', total.lucro],
            ].map(([k, v]) => (
              <div key={k as string} className="bg-white px-5 py-3">
                <dt className="text-xs text-zinc-500">{k}</dt>
                <dd className="num mt-0.5 text-sm font-semibold text-zinc-900">{brl(v as number)}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>
      <Nota className="mt-4">Contratado é o valor total do contrato de cada obra. As demais colunas são do período filtrado. Despesas indiretas da empresa não entram no lucro bruto por obra.</Nota>
    </>
  )
}
