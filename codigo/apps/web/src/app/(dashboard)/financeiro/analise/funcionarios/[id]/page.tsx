'use client'
// Relatório individual de rentabilidade da produção (RN-069 a RN-071).
// Fonte única: getRentabilidadeProducao (uma consulta para a pessoa e outra para a função dela).
import * as React from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { ArrowLeft, Users, UserRound } from 'lucide-react'
import type { GranularidadeProducao, IndicadoresProducao } from '@brain-master/contracts'
import { amostrasDaSerie, matrizCalor, ordenarRanking, producaoPorDia, resumoCaixa } from '@brain-master/demo'
import { Card, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Stat } from '@/components/ui/stat'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { PagamentoStatus } from '@/components/domain/status'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { deltaStat, FiltrosAnalise, Nota, quantidade, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { AvisoProducao, ComponentesCustoCard, CustoPagamentoCard, QuantidadesPorUnidade, StatusRegistro } from '@/components/domain/producao'
import { AreaAcumulada, BoxPlot, ColunasPeriodo, LinhaMargem, MapaCalor, pctFmt, SeletorVisao } from '@/components/charts/producao'
import { useRentabilidadeProducao } from '@/data/hooks'
import { brl, dataCurta, rotuloCurtoPeriodo } from '@/lib/format'
import { cn } from '@/lib/utils'

const GRANULARIDADES: Array<{ value: GranularidadeProducao; label: string }> = [
  { value: 'dia', label: 'Diário' },
  { value: 'semana', label: 'Semanal' },
  { value: 'mes', label: 'Mensal' },
]
const VISOES_SERIE: Array<{ value: 'barras' | 'linhas' | 'tabela'; label: string }> = [
  { value: 'barras', label: 'Barras' },
  { value: 'linhas', label: 'Linhas' },
  { value: 'tabela', label: 'Tabela' },
]
const NOME_GRAN: Record<GranularidadeProducao, string> = { dia: 'dia', semana: 'semana', mes: 'mês' }
const retorno = (v: number | null) => (v === null ? '—' : `${v.toLocaleString('pt-BR')}×`)

export default function FuncionarioRentabilidadePage({ params: rota }: { params: { id: string } }) {
  const { filtroProducao, link, estado, definir } = useFiltroAnalise()
  const params = useSearchParams()
  const pathname = usePathname()
  const granParam = params.get('gran')
  const gran = GRANULARIDADES.some((g) => g.value === granParam) ? (granParam as GranularidadeProducao) : undefined
  const visSerie = VISOES_SERIE.find((v) => v.value === params.get('vserie'))?.value ?? 'barras'
  const comParam = (k: string, v: string) => {
    const q = new URLSearchParams(params.toString())
    q.set(k, v)
    return `${pathname}?${q.toString()}`
  }

  const { data: d, isLoading, error } = useRentabilidadeProducao({ ...filtroProducao, funcao: undefined, funcionario_id: rota.id, ...(gran ? { granularidade: gran } : {}) })
  const f = d?.funcionarios.find((x) => x.funcionario_id === rota.id)
  const cadastro = d?.opcoes.funcionarios.find((x) => x.id === rota.id)
  const funcao = f?.funcao ?? cadastro?.funcao
  // colegas da mesma função, no mesmo período e obra
  const { data: g } = useRentabilidadeProducao({ ...filtroProducao, funcionario_id: undefined, funcao, ...(gran ? { granularidade: gran } : {}) }, { enabled: Boolean(funcao) })
  const grupo = g?.por_funcao.find((x) => x.funcao === funcao)
  const colegas = g?.funcionarios ?? []
  const posMargem = ordenarRanking(colegas, 'margem').findIndex((x) => x.funcionario_id === rota.id) + 1
  const posContrib = ordenarRanking(colegas, 'contribuicao').findIndex((x) => x.funcionario_id === rota.id) + 1
  const caixas = colegas
    .map((c) => ({ c, caixa: resumoCaixa(amostrasDaSerie(c.serie, c.inicio_participacao)) }))
    .filter((x): x is { c: typeof x.c; caixa: NonNullable<typeof x.caixa> } => x.caixa !== null)
    .sort((a, b) => b.caixa.mediana - a.caixa.mediana)
  const calor = React.useMemo(() => matrizCalor(d?.diario ?? []), [d])
  const granAtual = d?.filtro.granularidade ?? 'semana'

  if (error) return <ErroCarregar erro={error} />

  const colunasComparacao: Array<{ rotulo: string; ind?: IndicadoresProducao; sub?: string }> = [
    { rotulo: 'Período', ind: f, sub: d ? `${dataCurta(d.filtro.inicio)} a ${dataCurta(d.filtro.fim)}` : undefined },
    { rotulo: 'Acumulado', ind: f?.acumulado, sub: f?.inicio_participacao ? `desde ${dataCurta(f.inicio_participacao)}` : undefined },
    ...(estado.tipo === 'acumulado' ? [] : [{ rotulo: d?.comparacao.tipo === 'ano_anterior' ? 'Mesmo período do ano anterior' : 'Período anterior', ind: f?.anterior, sub: d ? `${dataCurta(d.comparacao.inicio)} a ${dataCurta(d.comparacao.fim)}` : undefined }]),
  ]

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link href={link('/financeiro/analise/funcionarios')} aria-label="Voltar para rentabilidade por funcionário"><ArrowLeft size={16} aria-hidden /></Link>
          </Button>
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">{f?.nome ?? cadastro?.nome ?? 'Carregando…'}</h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-zinc-600">
              {funcao}
              {f && !f.ativo && <Badge tone="neutral">Inativo</Badge>}
              {f && <span>· {f.medicoes} medições vigentes · {f.dias_com_producao} dias com produção</span>}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {funcao && (
            <Button asChild variant="secondary" size="sm">
              <Link href={link('/financeiro/analise/funcionarios', { funcao, funcionario_id: undefined })}><Users size={15} aria-hidden /> Comparar com a função</Link>
            </Button>
          )}
          <Button asChild variant="secondary" size="sm"><Link href={`/funcionarios/${rota.id}`}><UserRound size={15} aria-hidden /> Abrir cadastro</Link></Button>
        </div>
      </div>

      <FiltrosAnalise dados={d} fixo="funcionario" />
      <AvisoProducao />

      <section aria-label="Indicadores do funcionário" className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Produção atribuída" loading={isLoading} value={brl(f?.producao ?? 0)} delta={f && d && estado.tipo !== 'acumulado' ? deltaStat(f.producao, f.anterior.producao, false, d.comparacao.tipo) : undefined} hint="valor de cobrança do que executou" />
        <Stat label="Custo incorrido" loading={isLoading} value={brl(f?.custo_incorrido ?? 0)} delta={f && d && estado.tipo !== 'acumulado' ? deltaStat(f.custo_incorrido, f.anterior.custo_incorrido, true, d.comparacao.tipo) : undefined} hint="mão de obra devida pela produção" />
        <Stat emphasis label="Contribuição" loading={isLoading} value={brl(f?.contribuicao ?? 0)} hint="produção − custo incorrido" />
        <Stat label="Margem" loading={isLoading} value={pctFmt(f?.margem ?? null)} hint={f ? `retorno sobre custo ${retorno(f.retorno_sobre_custo)}${f.variacao_margem !== null ? ` · ${f.variacao_margem > 0 ? '+' : ''}${f.variacao_margem.toLocaleString('pt-BR')} p.p. vs. anterior` : ''}` : undefined} />
      </section>

      <Card className="mt-6">
        <CardHeader title="Período, acumulado e comparação" description="Mesmas fórmulas nas três colunas. O acumulado começa na primeira produção da pessoa." />
        <div className="overflow-x-auto px-5 pb-5 pt-3">
          {!f ? (
            <CardLoading altura="h-40" />
          ) : (
            <table className="w-full min-w-[520px] text-[13px]">
              <thead>
                <tr className="border-b border-zinc-200 text-left text-xs text-zinc-500">
                  <th className="py-2 pr-3 font-medium">Indicador</th>
                  {colunasComparacao.map((c) => (
                    <th key={c.rotulo} className="py-2 pl-3 text-right font-medium">
                      <span className="block text-zinc-800">{c.rotulo}</span>
                      {c.sub && <span className="num font-normal">{c.sub}</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {(
                  [
                    ['Produção atribuída', (i: IndicadoresProducao) => brl(i.producao)],
                    ['Custo incorrido', (i: IndicadoresProducao) => brl(i.custo_incorrido)],
                    ['Contribuição', (i: IndicadoresProducao) => brl(i.contribuicao)],
                    ['Margem', (i: IndicadoresProducao) => pctFmt(i.margem)],
                    ['Retorno sobre custo', (i: IndicadoresProducao) => retorno(i.retorno_sobre_custo)],
                    ['Pagamentos realizados (caixa)', (i: IndicadoresProducao) => brl(i.pagamentos_realizados)],
                    ['Medições vigentes', (i: IndicadoresProducao) => String(i.medicoes)],
                  ] as Array<[string, (i: IndicadoresProducao) => string]>
                ).map(([rotulo, fmt]) => (
                  <tr key={rotulo}>
                    <td className={cn('py-2 pr-3 text-zinc-700', rotulo === 'Contribuição' && 'font-semibold text-zinc-900')}>{rotulo}</td>
                    {colunasComparacao.map((c) => (
                      <td key={c.rotulo} className={cn('num py-2 pl-3 text-right text-zinc-900', rotulo === 'Contribuição' && 'font-semibold')}>{c.ind ? fmt(c.ind) : '—'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <CustoPagamentoCard ind={f} />
        <ComponentesCustoCard c={f ? { mao_obra_producao: f.custo_incorrido, encargos: null, beneficios: null, horas_extras: null, outros_atribuiveis: null } : undefined} />
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Histórico"
          description={`Produção e custo incorrido por ${NOME_GRAN[granAtual]}. Clique em um intervalo para filtrar o período.`}
        />
        <div className="flex flex-wrap gap-2 px-5 pt-3">
          <SeletorVisao rotulo="Intervalo do histórico" opcoes={GRANULARIDADES} atual={granAtual} href={(v) => comParam('gran', v)} />
          <SeletorVisao rotulo="Forma do histórico" opcoes={VISOES_SERIE} atual={visSerie} href={(v) => comParam('vserie', v)} />
        </div>
        <div className="px-3 pb-4 pt-3 sm:px-5" data-testid={`historico-${visSerie}`}>
          {!f ? (
            <CardLoading altura="h-60" />
          ) : visSerie === 'tabela' ? (
            <DataTable
              rows={f.serie}
              rowKey={(p) => p.chave}
              rotulo="intervalos"
              dense
              porPagina={20}
              columns={[
                { key: 'i', header: 'Intervalo', cell: (p) => <span className="num">{p.rotulo}{p.parcial ? '*' : ''}</span> },
                { key: 'p', header: 'Produção', align: 'right', cell: (p) => <span className="num">{brl(p.producao)}</span> },
                { key: 'c', header: 'Custo incorrido', align: 'right', cell: (p) => <span className="num">{brl(p.custo_incorrido)}</span> },
                { key: 'k', header: 'Contribuição', align: 'right', cell: (p) => <span className="num font-semibold">{brl(p.contribuicao)}</span> },
                { key: 'm', header: 'Margem', align: 'right', cell: (p) => <span className="num">{pctFmt(p.margem)}</span> },
                { key: 'pa', header: 'Produção acumulada', align: 'right', hideOnMobile: true, cell: (p) => <span className="num">{brl(p.producao_acumulada)}</span> },
                { key: 'ka', header: 'Contribuição acumulada', align: 'right', hideOnMobile: true, cell: (p) => <span className="num">{brl(p.contribuicao_acumulada)}</span> },
              ]}
            />
          ) : (
            <ColunasPeriodo serie={f.serie} modo={visSerie} onSelecionar={(p) => definir({ tipo: 'personalizado', de: p.inicio, ate: p.fim })} />
          )}
          {f && (
            <p className="mt-3 text-xs text-zinc-600" data-testid="totais-historico">
              Soma do histórico: produção <strong className="num text-zinc-900">{brl(f.serie.reduce((s, p) => s + Math.round(p.producao * 100), 0) / 100)}</strong> · custo incorrido <strong className="num text-zinc-900">{brl(f.serie.reduce((s, p) => s + Math.round(p.custo_incorrido * 100), 0) / 100)}</strong>
            </p>
          )}
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={`Margem por ${NOME_GRAN[granAtual]}`} description={grupo ? `Linha cinza: margem da função ${funcao} no período.` : 'Percentual em gráfico próprio.'} />
          <div className="px-3 pb-4 pt-2 sm:px-5">{f ? <LinhaMargem serie={f.serie} comparacao={grupo && grupo.funcionarios > 1 ? { rotulo: `Função (${pctFmt(grupo.margem)})`, valor: grupo.margem } : undefined} /> : <CardLoading altura="h-40" />}</div>
        </Card>
        <Card>
          <CardHeader title="Produção e custo acumulados" description="Dentro do período filtrado." />
          <div className="px-3 pb-4 pt-2 sm:px-5">{f ? <AreaAcumulada serie={f.serie} altura={200} /> : <CardLoading altura="h-40" />}</div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Dias com produção" description="Mais escuro, mais produção. Clique para abrir o dia." />
          <div className="px-5 pb-5 pt-4">{d ? <MapaCalor semanas={calor.semanas} max={calor.max} onSelecionarDia={(dia) => definir({ tipo: 'diario', dia })} /> : <CardLoading altura="h-40" />}</div>
        </Card>
        <Card>
          <CardHeader title={`Comparação com a função ${funcao ?? ''}`} description="Colegas da mesma função, no mesmo período e obra." />
          <div className="px-5 pb-5 pt-4">
            {!g || !f ? (
              <CardLoading altura="h-40" />
            ) : colegas.length < 2 ? (
              <p className="py-6 text-center text-sm text-zinc-500">É a única pessoa desta função com produção no recorte. Não há com quem comparar.</p>
            ) : (
              <>
                <dl className="mb-4 grid grid-cols-2 gap-3 text-[13px] sm:grid-cols-4">
                  <div><dt className="text-zinc-500">Margem da função</dt><dd className="num font-semibold text-zinc-900">{pctFmt(grupo?.margem ?? null)}</dd></div>
                  <div><dt className="text-zinc-500">Posição na margem</dt><dd className="num font-semibold text-zinc-900">{posMargem}º de {colegas.length}</dd></div>
                  <div><dt className="text-zinc-500">Posição na contribuição</dt><dd className="num font-semibold text-zinc-900">{posContrib}º de {colegas.length}</dd></div>
                  <div><dt className="text-zinc-500">Produção por dia</dt><dd className="num font-semibold text-zinc-900">{producaoPorDia(f) === null ? '—' : brl(producaoPorDia(f)!)}</dd></div>
                </dl>
                {caixas.length ? (
                  <>
                    <BoxPlot linhas={caixas.map(({ c, caixa }) => ({ chave: c.funcionario_id, rotulo: c.funcionario_id === rota.id ? `${c.nome} (este)` : c.nome, destaque: c.funcionario_id === rota.id, href: c.funcionario_id === rota.id ? undefined : link(`/financeiro/analise/funcionarios/${c.funcionario_id}`), caixa }))} />
                    <p className="mt-2 text-xs text-zinc-500">Produção por {NOME_GRAN[g.filtro.granularidade]} completo de cada colega. Só quem tem pelo menos 5 intervalos aparece.</p>
                  </>
                ) : (
                  <p className="text-xs text-zinc-500">Período curto demais para mostrar a distribuição (mínimo de 5 intervalos completos).</p>
                )}
              </>
            )}
          </div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Serviços executados" description="Produtividade e custo por unidade só se comparam dentro do mesmo serviço." />
        <div className="mt-3">
          <DataTable
            rows={f?.servicos}
            loading={isLoading}
            rowKey={(s) => `${s.servico_id}|${s.obra_id}`}
            rotulo="serviços"
            dense
            empty={{ title: 'Sem produção no período' }}
            columns={[
              { key: 's', header: 'Serviço', cell: (s) => <div className="min-w-[140px]"><p className="font-medium text-zinc-900">{s.servico}</p><p className="text-xs text-zinc-500">{s.categoria}</p></div> },
              { key: 'o', header: 'Obra', hideOnMobile: true, cell: (s) => <button type="button" onClick={() => definir({ obra_id: s.obra_id })} className="text-left text-[13px] text-zinc-700 hover:text-brand-700 hover:underline">{s.obra}</button> },
              { key: 'q', header: 'Quantidade', align: 'right', cell: (s) => <span className="num">{quantidade(s.quantidade, s.unidade)}</span> },
              { key: 'qd', header: 'Por dia', align: 'right', hideOnMobile: true, cell: (s) => <span className="num">{s.quantidade_por_dia === null ? '—' : `${s.quantidade_por_dia.toLocaleString('pt-BR')} ${s.unidade}`}</span> },
              { key: 'cu', header: 'Custo por unidade', align: 'right', hideOnMobile: true, cell: (s) => <span className="num">{s.custo_por_unidade === null ? '—' : `${brl(s.custo_por_unidade)}/${s.unidade}`}</span> },
              { key: 'p', header: 'Produção', align: 'right', cell: (s) => <span className="num">{brl(s.producao)}</span> },
              { key: 'c', header: 'Custo incorrido', align: 'right', hideOnMobile: true, cell: (s) => <span className="num">{brl(s.custo_incorrido)}</span> },
              { key: 'm', header: 'Margem', align: 'right', cell: (s) => <span className="num">{pctFmt(s.margem)}</span> },
            ]}
          />
        </div>
        {f && <p className="px-5 pb-4 pt-2 text-xs text-zinc-500">Total produzido: <QuantidadesPorUnidade itens={f.quantidades} />. Clique na obra para filtrar o relatório por ela.</p>}
      </Card>

      <Card className="mt-6">
        <CardHeader title="Registros de produção" description="Todas as medições do período. Só as vigentes entram nos números; as demais aparecem com o motivo." />
        <div className="mt-3">
          <DataTable
            rows={d?.registros}
            loading={isLoading}
            rowKey={(r) => r.medicao_id}
            rowClassName={(r) => (r.entra_no_calculo ? undefined : 'text-zinc-500')}
            rotulo="registros"
            dense
            porPagina={15}
            empty={{ title: 'Nenhuma medição no período' }}
            columns={[
              { key: 'd', header: 'Data', cell: (r) => <div className="min-w-[92px]"><p className="num">{dataCurta(r.data)}</p><p className="num text-xs text-zinc-500">nº {r.numero} · {r.periodo_referencia}</p></div> },
              { key: 'o', header: 'Obra · contrato', hideOnMobile: true, cell: (r) => <div className="min-w-[140px]"><p>{r.obra}</p><p className="text-xs text-zinc-500">{r.contrato}</p></div> },
              { key: 's', header: 'Serviço', cell: (r) => <div className="min-w-[140px]"><p>{r.servico}</p><p className="num text-xs text-zinc-500">{quantidade(r.quantidade, r.unidade)}</p></div> },
              { key: 'pr', header: 'Preço produção · custo', align: 'right', hideOnMobile: true, cell: (r) => <div className="num"><p>{r.preco_producao === null ? '—' : r.preco_producao.toLocaleString('pt-BR', { maximumFractionDigits: 10 })}</p><p className="text-xs text-zinc-500">{r.preco_custo.toLocaleString('pt-BR', { maximumFractionDigits: 10 })}</p></div> },
              { key: 'p', header: 'Produção · custo', align: 'right', cell: (r) => <div className={cn('num', !r.entra_no_calculo && 'line-through')}><p>{brl(r.producao)}</p><p className="text-xs text-zinc-500">{brl(r.custo_incorrido)}</p></div> },
              { key: 'resp', header: 'Responsável', hideOnMobile: true, cell: (r) => <span className="text-[13px]">{r.responsavel}</span> },
              { key: 'st', header: 'Situação', cell: (r) => <StatusRegistro r={r} /> },
            ]}
          />
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Pagamentos" description="Saídas de caixa (pela data do pagamento) e fechamentos pendentes. Não somam ao custo." />
          <div className="mt-3">
            <DataTable
              rows={d?.pagamentos}
              loading={isLoading}
              rowKey={(p) => p.id}
              rotulo="pagamentos"
              dense
              empty={{ title: 'Nenhum pagamento no recorte' }}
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
        <Card>
          <CardHeader title="Obras" description="Produção no período. Clique para filtrar." />
          <ul className="divide-y divide-zinc-100 px-5 pb-2 pt-2">
            {(f?.obras ?? []).map((o) => (
              <li key={o.obra_id} className="flex items-center justify-between gap-3 py-3 text-[13px]">
                <button type="button" onClick={() => definir({ obra_id: o.obra_id })} className="truncate text-left font-medium text-zinc-900 hover:text-brand-700 hover:underline">{o.obra}</button>
                <span className="num shrink-0 text-zinc-700">{brl(o.producao)}</span>
              </li>
            ))}
            {d && !f?.obras.length && <li className="py-6 text-center text-sm text-zinc-500">Sem produção no período.</li>}
          </ul>
          {estado.obra_id && (
            <div className="px-5 pb-4">
              <button type="button" onClick={() => definir({ obra_id: '' })} className="text-xs font-semibold text-brand-700 hover:underline">Ver todas as obras</button>
            </div>
          )}
        </Card>
      </div>
      <Nota className="mt-4">Preço de produção = valor de cobrança ÷ quantidade (até 10 casas). Preço de custo = valor unitário pago, gravado na medição. Medições corrigidas contam só pela versão vigente.</Nota>
    </>
  )
}
