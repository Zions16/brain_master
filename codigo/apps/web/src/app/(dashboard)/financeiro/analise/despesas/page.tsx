'use client'
import Link from 'next/link'
import { AlertTriangle, Banknote, Building, Clock3, Receipt, Truck, X } from 'lucide-react'
import type { DespesaDetalhada } from '@brain-master/contracts'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { DataTable } from '@/components/ui/data-table'
import { useRouter } from 'next/navigation'
import { RankingBars } from '@/components/charts/Charts'
import { ColunasComparadas, ColunasEmpilhadasMes, COR_CATEGORIA_DESPESA, MapaBlocos } from '@/components/charts/financeiro'
import { SeletorVisao } from '@/components/charts/producao'
import { blocosDespesas } from '@brain-master/demo'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { CabecalhoDetalhe, FiltrosAnalise, Nota, NotaMesParcial, StatusDespesa, useFiltroAnalise, useParametro } from '@/components/domain/analise-financeira'
import { useAnaliseFinanceira } from '@/data/hooks'
import { brl, dataCurta } from '@/lib/format'

const CATEGORIA_LABEL = { administrativa: 'Administrativa', operacional: 'Operacional' } as const
const SERIES_DESPESA = '#2563eb'

export default function DespesasPage() {
  const { filtro, link, definir, estado } = useFiltroAnalise()
  const { data: d, isLoading, error } = useAnaliseFinanceira(filtro)
  const router = useRouter()
  const vdesp = useParametro('vdesp') === 'tabela' ? 'tabela' : 'mapa'
  const cat = useParametro('cat')
  const sub = useParametro('sub')
  const forn = useParametro('forn')
  const status = useParametro('status')
  if (error) return <ErroCarregar erro={error} />
  const p = d?.painel_despesas
  const aqui = '/financeiro/analise/despesas'
  const atuais = { cat, sub, forn, status, vdesp: vdesp === 'tabela' ? 'tabela' : '' }
  const mapa = p ? blocosDespesas(p) : undefined
  const r = d?.resumo
  const ant = d?.comparacao.resumo
  // link para esta página com um recorte trocado (vazio remove)
  const recorte = (troca: Partial<typeof atuais>) => link(aqui, { ...atuais, ...troca })
  const lista = d?.despesas.filter(
    (x: DespesaDetalhada) =>
      (!cat || x.categoria === cat) && (!sub || x.subcategoria === sub) && (!forn || x.fornecedor === forn) && (!status || (status === 'pendente' ? x.status !== 'paga' : x.status === status)),
  )
  const totalLista = lista ? Math.round(lista.reduce((s, x) => s + Math.round(x.valor * 100), 0)) / 100 : 0
  const ativos = [
    cat && { rotulo: CATEGORIA_LABEL[cat as keyof typeof CATEGORIA_LABEL] ?? cat, remover: recorte({ cat: '', sub: '' }) },
    sub && { rotulo: sub, remover: recorte({ sub: '' }) },
    forn && { rotulo: forn, remover: recorte({ forn: '' }) },
    status && { rotulo: status === 'pendente' ? 'Pendentes' : status === 'paga' ? 'Pagas' : status === 'atrasada' ? 'Atrasadas' : status, remover: recorte({ status: '' }) },
  ].filter(Boolean) as Array<{ rotulo: string; remover: string }>

  return (
    <>
      <CabecalhoDetalhe titulo="Despesas indiretas" descricao="Gastos da empresa fora da execução das obras, pela data de competência." />
      <FiltrosAnalise dados={d} />

      <section className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat emphasis label="Total no período" icon={Receipt} loading={isLoading} value={p ? brl(p.total) : ''} hint={d?.valores_rateados ? 'lançamentos inteiros; o resultado usa a parte rateada' : undefined} />
        <Stat href={recorte({ cat: 'administrativa', sub: '' })} label="Administrativas" icon={Building} loading={isLoading} value={p ? brl(p.por_categoria.find((g) => g.chave === 'administrativa')?.valor ?? 0) : ''} />
        <Stat href={recorte({ cat: 'operacional', sub: '' })} label="Operacionais" icon={Truck} loading={isLoading} value={p ? brl(p.por_categoria.find((g) => g.chave === 'operacional')?.valor ?? 0) : ''} />
        <Stat href={recorte({ status: 'paga' })} label="Pagas" icon={Banknote} loading={isLoading} value={p ? brl(p.pago) : ''} />
        <Stat href={recorte({ status: 'pendente' })} label="A pagar" icon={p && p.atrasado > 0 ? AlertTriangle : Clock3} loading={isLoading} value={p ? brl(p.pendente) : ''} hint={p && p.atrasado > 0 ? `${brl(p.atrasado)} atrasado` : 'nada atrasado'} />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Onde estão as despesas" description="Área proporcional ao valor, por categoria e subcategoria. Clique para ver os lançamentos." />
          <div className="px-5 pt-3">
            <SeletorVisao rotulo="Forma das despesas" opcoes={[{ value: 'mapa', label: 'Mapa' }, { value: 'tabela', label: 'Tabela' }]} atual={vdesp} href={(v) => recorte({ vdesp: v === 'tabela' ? 'tabela' : '' })} />
          </div>
          <div className="px-3 pb-5 pt-3 sm:px-5" data-testid={`despesas-${vdesp}`}>
            {!p || !mapa ? (
              <CardLoading altura="h-72" />
            ) : !mapa.blocos.length ? (
              <p className="py-10 text-center text-sm text-zinc-500">Nenhuma despesa no período.</p>
            ) : vdesp === 'mapa' ? (
              <MapaBlocos blocos={mapa.blocos} onSelecionar={(c, s) => router.push(recorte({ cat: c, sub: s }))} />
            ) : (
              <ul className="divide-y divide-zinc-100">
                {p.por_subcategoria.map((g) => (
                  <li key={g.chave}>
                    <Link href={recorte({ cat: g.categoria, sub: g.rotulo })} className="flex items-center justify-between gap-3 py-2.5 text-[13px] hover:text-brand-700">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-zinc-900">{g.rotulo}</span>
                        <span className="text-xs text-zinc-500">{CATEGORIA_LABEL[g.categoria]} · {g.qtd} lançamentos</span>
                      </span>
                      <span className="num shrink-0 font-semibold text-zinc-900">{brl(g.valor)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {mapa && mapa.blocos.length > 0 && (
              <p className="mt-3 text-xs text-zinc-600" data-testid="total-despesas-visao">
                Total da visualização: <strong className="num text-zinc-900">{brl(mapa.total)}</strong>
              </p>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Comparação entre períodos" description={d && estado.tipo !== 'acumulado' ? `Contra ${d.comparacao.rotulo}. Pela competência; com filtro de obra, a parte atribuída.` : undefined} />
          <div className="px-3 pb-4 pt-3 sm:px-5">
            {estado.tipo === 'acumulado' ? (
              <p className="py-10 text-center text-sm text-zinc-500">O acumulado desde o início não tem período de comparação. Escolha um mês, trimestre ou outro período.</p>
            ) : r && ant ? (
              <ColunasComparadas
                dados={[
                  { rotulo: 'Administrativas', atual: r.despesas_administrativas, anterior: ant.despesas_administrativas, cat: 'administrativa' },
                  { rotulo: 'Operacionais', atual: r.despesas_operacionais, anterior: ant.despesas_operacionais, cat: 'operacional' },
                ]}
                series={[
                  { key: 'anterior', nome: 'Comparação', cor: '#a1a1aa' },
                  { key: 'atual', nome: 'Período', cor: SERIES_DESPESA },
                ]}
                onSelecionar={(i) => router.push(recorte({ cat: i === 0 ? 'administrativa' : 'operacional', sub: '' }))}
              />
            ) : (
              <CardLoading altura="h-56" />
            )}
          </div>
        </Card>
      </div>

      {isLoading || !d || !p ? (
        <div className="mt-6"><CardLoading /></div>
      ) : (
        <Card className="mt-6">
          <CardHeader title="Evolução mensal: administrativas × operacionais" description="Pela competência. Clique em um mês para ver só aquele mês." />
          <div className="px-3 pb-4 pt-2 sm:px-5">
            <ColunasEmpilhadasMes
              dados={p.mensal.map((m, i) => ({ ...m, rotulo: d.mensal[i]?.parcial ? `${m.rotulo}*` : m.rotulo }))}
              series={[
                { key: 'administrativa', nome: 'Administrativas', cor: COR_CATEGORIA_DESPESA.administrativa },
                { key: 'operacional', nome: 'Operacionais', cor: COR_CATEGORIA_DESPESA.operacional },
              ]}
              onSelecionar={(i) => {
                const m = p.mensal[i]
                if (m) definir({ tipo: 'mensal', ano: Number(m.mes.slice(0, 4)), mes: Number(m.mes.slice(5, 7)) })
              }}
            />
            <NotaMesParcial mensal={d.mensal} />
          </div>
        </Card>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Por fornecedor" description="Clique para filtrar os lançamentos." />
          <div className="px-5 pb-5 pt-4">{p && <RankingBars data={p.por_fornecedor.map((g) => ({ label: g.rotulo, valor: g.valor, href: recorte({ forn: g.rotulo }) }))} />}</div>
        </Card>
        <Card>
          <CardHeader title="Por obra" description="Despesas sem obra são despesas gerais da empresa e entram no resultado das obras por rateio. Clique numa obra para abrir o relatório." />
          <div className="px-5 pb-5 pt-4">{p && <RankingBars data={p.por_obra.map((g) => ({ label: g.rotulo, valor: g.valor, href: g.chave === 'empresa' ? undefined : link(`/financeiro/analise/obras/${g.chave}`) }))} />}</div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Lançamentos"
          description={lista ? `${lista.length} lançamentos · ${brl(totalLista)}` : undefined}
          action={
            ativos.length > 0 ? (
              <div className="flex flex-wrap justify-end gap-1.5">
                {ativos.map((a) => (
                  <Link key={a.rotulo} href={a.remover} className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-200" aria-label={`Remover filtro ${a.rotulo}`}>
                    {a.rotulo} <X size={12} aria-hidden />
                  </Link>
                ))}
              </div>
            ) : undefined
          }
        />
        <div className="mt-3">
          <DataTable
            rows={lista}
            loading={isLoading}
            rowKey={(x) => x.id}
            href={(x) => link(`${aqui}/${encodeURIComponent(x.id)}`)}
            porPagina={15}
            empty={{ title: 'Nenhuma despesa neste recorte', description: 'Mude o período ou remova um filtro.' }}
            columns={[
              { key: 'c', header: 'Competência', cell: (x) => <span className="num">{dataCurta(x.competencia)}</span> },
              { key: 'ds', header: 'Descrição', cell: (x) => <div className="min-w-[180px]"><p className="font-medium text-zinc-900">{x.subcategoria}</p><p className="text-xs text-zinc-500">{CATEGORIA_LABEL[x.categoria]}</p></div> },
              { key: 'f', header: 'Fornecedor', cell: (x) => <span className="text-[13px] text-zinc-700">{x.fornecedor}</span> },
              { key: 'o', header: 'Obra', hideOnMobile: true, cell: (x) => <span className="text-[13px] text-zinc-600">{x.obra ?? 'Despesa geral da empresa'}</span> },
              { key: 'st', header: 'Status', cell: (x) => <StatusDespesa status={x.status} /> },
              { key: 'v', header: 'Valor', align: 'right', cell: (x) => <span className="num font-semibold">{brl(x.valor)}</span> },
            ]}
          />
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <Nota>
          Despesas fictícias da demonstração: os valores e as datas de competência são os mesmos desde a primeira versão; fornecedores (marcados &quot;fictício&quot;), vencimentos e status foram acrescentados para o detalhamento. A despesa entra no resultado pela competência; pagar depois muda só o status.
        </Nota>
      </Card>
    </>
  )
}
