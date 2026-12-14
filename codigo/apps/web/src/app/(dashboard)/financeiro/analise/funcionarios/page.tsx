'use client'
// Painel de rentabilidade por funcionário (RN-069 a RN-071). Fonte única: getRentabilidadeProducao.
// Todas as visualizações (barras, dispersão, rosca, tabela, empilhadas, mapa de calor, box plot)
// leem a mesma resposta; nenhum número é recalculado na tela.
import * as React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Card, CardHeader } from '@/components/ui/card'
import { Stat } from '@/components/ui/stat'
import { Select } from '@/components/ui/form'
import { DataTable } from '@/components/ui/data-table'
import { CardLoading, ErroCarregar } from '@/components/domain/shared'
import { deltaStat, FiltrosAnalise, Nota, useFiltroAnalise } from '@/components/domain/analise-financeira'
import { AvisoProducao, ComponentesCustoCard, CustoPagamentoCard, NotaMargens, QuantidadesPorUnidade } from '@/components/domain/producao'
import { AreaAcumulada, BarrasEmpilhadas, BarrasRanking, BoxPlot, ColunasPeriodo, DispersaoCustoProducao, DispersaoProdutividade, LinhaMargem, MapaCalor, pctFmt, Rosca, SeletorVisao } from '@/components/charts/producao'
import { useRentabilidadeProducao } from '@/data/hooks'
import { brl } from '@/lib/format'
import { cn } from '@/lib/utils'
import {
  amostrasDaSerie,
  custoPorUnidade,
  difMargemFuncao,
  empilhadoPorCategoria,
  fatiasParticipacao,
  lerOrdem,
  lerVisualizacao,
  linhasVisao,
  matrizCalor,
  ORDENS_RANKING,
  ordenarRanking,
  pontosProdutividade,
  producaoPorDia,
  resumoCaixa,
  servicosComparaveis,
  totaisVisao,
  VISUALIZACOES,
  type OrdemRanking,
} from '@brain-master/demo'
import type { ProducaoFuncionario } from '@brain-master/contracts'

const pp = (v: number | null) => (v === null ? '—' : `${v > 0 ? '+' : ''}${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} p.p.`)

function valorDoRanking(f: ProducaoFuncionario, ordem: OrdemRanking): { valor: number | null; formato: (v: number) => string; vazio?: string } {
  switch (ordem) {
    case 'margem':
      return { valor: f.margem, formato: (v) => pctFmt(v), vazio: 'sem produção' }
    case 'producao':
      return { valor: f.producao, formato: brl }
    case 'produtividade':
      return { valor: producaoPorDia(f), formato: (v) => `${brl(v)}/dia`, vazio: 'sem dias' }
    case 'custo_unidade': {
      const cu = custoPorUnidade(f)
      return { valor: cu?.valor ?? null, formato: (v) => `${brl(v)}/${cu?.unidade ?? ''}`, vazio: 'várias unidades' }
    }
    case 'variacao':
      return { valor: f.variacao_margem, formato: (v) => pp(v), vazio: 'sem base' }
    default:
      return { valor: f.contribuicao, formato: brl }
  }
}

export default function RentabilidadeFuncionariosPage() {
  const { filtroProducao, link, estado, definir } = useFiltroAnalise()
  const { data: d, isLoading, error } = useRentabilidadeProducao(filtroProducao)
  const params = useSearchParams()
  const pathname = usePathname()
  const router = useRouter()
  const ordem = lerOrdem(params.get('ordem'))
  const vis = lerVisualizacao(params.get('vis'))
  const comParam = (k: string, v: string) => {
    const q = new URLSearchParams(params.toString())
    q.set(k, v)
    return `${pathname}?${q.toString()}`
  }
  const abrir = (id: string) => router.push(link(`/financeiro/analise/funcionarios/${id}`))

  const linhas = React.useMemo(() => (d ? linhasVisao(d.funcionarios) : []), [d])
  const totais = totaisVisao(linhas)
  const ranking = React.useMemo(() => (d ? ordenarRanking(d.funcionarios, ordem) : []), [d, ordem])
  const comparaveis = React.useMemo(() => (d ? servicosComparaveis(d.funcionarios) : []), [d])
  const servSel = comparaveis.find((s) => s.servico_id === params.get('serv')) ?? comparaveis[0]
  const calor = React.useMemo(() => matrizCalor(d?.diario ?? []), [d])
  const caixas = React.useMemo(
    () =>
      (d?.funcionarios ?? [])
        .map((f) => ({ f, caixa: resumoCaixa(amostrasDaSerie(f.serie, f.inicio_participacao)) }))
        .filter((x): x is { f: ProducaoFuncionario; caixa: NonNullable<typeof x.caixa> } => x.caixa !== null)
        .sort((a, b) => b.caixa.mediana - a.caixa.mediana),
    [d],
  )
  const semCaixa = (d?.funcionarios.length ?? 0) - caixas.length
  const empilhado = React.useMemo(() => empilhadoPorCategoria((d?.funcionarios ?? []).slice(0, 10)), [d])
  const participacao = fatiasParticipacao(linhas)
  const r = d?.resumo
  const cmp = d?.comparacao
  const granularidade = d?.filtro.granularidade === 'dia' ? 'dia' : d?.filtro.granularidade === 'mes' ? 'mês' : 'semana'

  if (error) return <ErroCarregar erro={error} />

  return (
    <>
      <FiltrosAnalise dados={d} />
      <AvisoProducao />

      <section aria-label="Indicadores do período" className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Produção atribuída" loading={isLoading} value={brl(r?.producao ?? 0)} delta={r && cmp && estado.tipo !== 'acumulado' ? deltaStat(r.producao, cmp.resumo.producao, false, cmp.tipo) : undefined} hint={r ? `${r.medicoes} medições vigentes` : undefined} />
        <Stat label="Custo incorrido" loading={isLoading} value={brl(r?.custo_incorrido ?? 0)} delta={r && cmp && estado.tipo !== 'acumulado' ? deltaStat(r.custo_incorrido, cmp.resumo.custo_incorrido, true, cmp.tipo) : undefined} hint="mão de obra devida pela produção" />
        <Stat emphasis label="Contribuição" loading={isLoading} value={brl(r?.contribuicao ?? 0)} hint="produção − custo incorrido" />
        <Stat label="Margem ponderada" loading={isLoading} value={pctFmt(r?.margem ?? null)} hint={r ? `retorno sobre custo ${r.retorno_sobre_custo === null ? '—' : `${r.retorno_sobre_custo.toLocaleString('pt-BR')}×`}` : undefined} />
      </section>
      <section aria-label="Equipe e quantidades" className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Stat label="Funcionários com produção" loading={isLoading} value={r ? `${r.funcionarios_ativos} de ${r.funcionarios_no_recorte}` : '—'} hint="no recorte filtrado" />
        <Stat label="Pagamentos realizados" loading={isLoading} value={brl(r?.pagamentos_realizados ?? 0)} hint="saída de caixa no período (não é custo)" />
        <Stat label="Quantidade produzida" loading={isLoading} value={<span className="text-base leading-snug"><QuantidadesPorUnidade itens={r?.quantidades ?? []} /></span>} hint="por unidade, sem somar unidades diferentes" />
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <CustoPagamentoCard ind={r} />
        <ComponentesCustoCard c={d?.componentes_custo} />
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Comparação entre funcionários"
          description="A mesma base em quatro formas. Clique em um funcionário para abrir o relatório individual."
        />
        <div className="px-5 pt-3">
          <SeletorVisao opcoes={VISUALIZACOES} atual={vis} href={(v) => comParam('vis', v)} />
        </div>
        <div className="px-5 pb-5 pt-4" data-testid={`visao-${vis}`}>
          {isLoading || !d ? (
            <CardLoading altura="h-64" />
          ) : vis === 'barras' ? (
            <>
              <div className="mb-4 flex flex-wrap items-end gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-zinc-600">Ordenar por</span>
                  <Select value={ordem} onChange={(e) => router.replace(comParam('ordem', e.target.value), { scroll: false })} className="h-9">
                    {ORDENS_RANKING.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </Select>
                </label>
                {ordem === 'custo_unidade' && <p className="pb-2 text-xs text-zinc-500">Só compara quem produziu em uma única unidade; os demais ficam no fim.</p>}
              </div>
              <BarrasRanking
                itens={ranking.map((f) => {
                  const v = valorDoRanking(f, ordem)
                  return { chave: f.funcionario_id, rotulo: f.nome, sub: f.funcao, valor: v.valor, vazio: v.vazio, texto: v.valor === null ? undefined : v.formato(v.valor), href: link(`/financeiro/analise/funcionarios/${f.funcionario_id}`) }
                })}
              />
            </>
          ) : vis === 'dispersao' ? (
            <>
              <DispersaoCustoProducao pontos={linhas} onSelecionar={(p) => abrir(p.funcionario_id)} destacarFuncao={estado.funcao || undefined} />
              <p className="mt-2 text-xs text-zinc-500">Cada ponto é um funcionário. Quanto mais acima e à esquerda, mais produção para o mesmo custo.</p>
            </>
          ) : vis === 'rosca' ? (
            <>
              <Rosca
                centro={{ rotulo: 'Produção', valor: brl(totais.producao) }}
                fatias={participacao.fatias.map((f) => ({ chave: f.chave, rotulo: f.rotulo, valor: f.valor, neutra: !f.funcionario_id, href: f.funcionario_id ? link(`/financeiro/analise/funcionarios/${f.funcionario_id}`) : undefined }))}
                onSelecionar={(f) => f.chave !== 'outros' && abrir(f.chave)}
              />
              <p className="mt-3 text-xs text-zinc-500">Participação na produção: os cinco maiores e o restante somado em “Outros”, para a rosca continuar legível.{participacao.fora.length > 0 && ` ${participacao.fora.length} funcionário(s) com produção negativa (estornos) não entram na rosca; veja a tabela.`}</p>
            </>
          ) : (
            <DataTable
              rows={linhas}
              rowKey={(l) => l.funcionario_id}
              href={(l) => link(`/financeiro/analise/funcionarios/${l.funcionario_id}`)}
              rotulo="funcionários"
              dense
              columns={[
                { key: 'n', header: 'Funcionário', cell: (l) => <span className="font-medium text-zinc-900">{l.nome}</span> },
                { key: 'f', header: 'Função', hideOnMobile: true, cell: (l) => l.funcao },
                { key: 'p', header: 'Produção', align: 'right', cell: (l) => <span className="num">{brl(l.producao)}</span> },
                { key: 'c', header: 'Custo incorrido', align: 'right', cell: (l) => <span className="num">{brl(l.custo_incorrido)}</span> },
                { key: 'k', header: 'Contribuição', align: 'right', cell: (l) => <span className="num font-semibold">{brl(l.contribuicao)}</span> },
                { key: 'm', header: 'Margem', align: 'right', cell: (l) => <span className="num">{pctFmt(l.margem)}</span> },
              ]}
            />
          )}
          {d && (
            <p className="mt-4 border-t border-zinc-100 pt-3 text-xs text-zinc-600" data-testid="totais-visao">
              Total da visualização: produção <strong className="num text-zinc-900">{brl(totais.producao)}</strong> · custo incorrido <strong className="num text-zinc-900">{brl(totais.custo_incorrido)}</strong> · contribuição <strong className="num text-zinc-900">{brl(totais.contribuicao)}</strong>
            </p>
          )}
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Por função" description="Compare pessoas dentro da mesma função. Clique para filtrar." />
        <div className="mt-3">
          <DataTable
            rows={d?.por_funcao}
            loading={isLoading}
            rowKey={(g) => g.funcao}
            onRowClick={(g) => definir({ funcao: g.funcao, funcionario_id: '' })}
            rowClassName={(g) => (g.funcao === estado.funcao ? 'bg-brand-50/60' : undefined)}
            rotulo="funções"
            dense
            columns={[
              { key: 'f', header: 'Função', cell: (g) => <span className="font-medium text-zinc-900">{g.funcao}</span> },
              { key: 'n', header: 'Pessoas', align: 'right', cell: (g) => <span className="num">{g.funcionarios}</span> },
              { key: 'p', header: 'Produção', align: 'right', cell: (g) => <span className="num">{brl(g.producao)}</span> },
              { key: 'c', header: 'Custo incorrido', align: 'right', hideOnMobile: true, cell: (g) => <span className="num">{brl(g.custo_incorrido)}</span> },
              { key: 'k', header: 'Contribuição', align: 'right', cell: (g) => <span className="num font-semibold">{brl(g.contribuicao)}</span> },
              { key: 'm', header: 'Margem', align: 'right', cell: (g) => <span className="num">{pctFmt(g.margem)}</span> },
              { key: 'q', header: 'Quantidade', hideOnMobile: true, cell: (g) => <span className="text-[13px] text-zinc-700"><QuantidadesPorUnidade itens={g.quantidades} /></span> },
            ]}
          />
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title={`Produção e custo incorrido por ${granularidade}`} description="Clique em uma barra para ver só aquele intervalo. * intervalo cortado pelo período." />
          <div className="px-3 pb-4 pt-2 sm:px-5">{d ? <ColunasPeriodo serie={d.serie} onSelecionar={(p) => definir({ tipo: 'personalizado', de: p.inicio, ate: p.fim })} /> : <CardLoading altura="h-60" />}</div>
        </Card>
        <Card>
          <CardHeader title="Produção e custo acumulados" description="A distância entre as duas áreas é a contribuição acumulada." />
          <div className="px-3 pb-4 pt-2 sm:px-5">{d ? <AreaAcumulada serie={d.serie} /> : <CardLoading altura="h-60" />}</div>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader title={`Margem por ${granularidade}`} description="Em gráfico próprio: percentual e reais não dividem o mesmo eixo." />
        <div className="px-3 pb-4 pt-2 sm:px-5">{d ? <LinhaMargem serie={d.serie} comparacao={{ rotulo: 'Margem do período', valor: d.resumo.margem }} /> : <CardLoading altura="h-40" />}</div>
        <div className="px-5 pb-5">{d && <NotaMargens margens={d.funcionarios.map((f) => f.margem)} />}</div>
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Produção por dia" description="Cada quadrado é um dia; mais escuro, mais produção. Clique para abrir o dia." />
          <div className="px-5 pb-5 pt-4">{d ? <MapaCalor semanas={calor.semanas} max={calor.max} onSelecionarDia={(dia) => definir({ tipo: 'diario', dia })} /> : <CardLoading altura="h-40" />}</div>
        </Card>
        <Card>
          <CardHeader title={`Regularidade: produção por ${granularidade}`} description={`Distribuição da produção de cada pessoa por ${granularidade} completo, desde a primeira produção.`} />
          <div className="px-5 pb-5 pt-4">
            {!d ? (
              <CardLoading altura="h-40" />
            ) : caixas.length ? (
              <>
                <BoxPlot linhas={caixas.map(({ f, caixa }) => ({ chave: f.funcionario_id, rotulo: f.nome, href: link(`/financeiro/analise/funcionarios/${f.funcionario_id}`), caixa }))} />
                <p className="mt-3 text-xs text-zinc-500">Caixa = metade central dos {granularidade === 'mês' ? 'meses' : granularidade === 'dia' ? 'dias' : 'intervalos'}; traço = mediana; linhas = menor e maior valor.{semCaixa > 0 && ` ${semCaixa} funcionário(s) com menos de 5 intervalos completos ficam fora.`}</p>
              </>
            ) : (
              <p className="py-8 text-center text-sm text-zinc-500">Período curto demais: são precisos pelo menos 5 intervalos completos por pessoa. Escolha um período maior.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Produtividade física × custo por unidade" description="Só entre quem executou o mesmo serviço, na mesma unidade." />
          <div className="px-3 pb-4 pt-3 sm:px-5">
            {!d ? (
              <CardLoading altura="h-60" />
            ) : servSel ? (
              <>
                <label className="mb-3 block max-w-md">
                  <span className="mb-1 block text-xs font-medium text-zinc-600">Serviço</span>
                  <Select value={servSel.servico_id} onChange={(e) => router.replace(comParam('serv', e.target.value), { scroll: false })} className="h-9">
                    {comparaveis.map((s) => <option key={s.servico_id} value={s.servico_id}>{s.servico} · {s.obra} ({s.pessoas} pessoas)</option>)}
                  </Select>
                </label>
                <DispersaoProdutividade pontos={pontosProdutividade(d.funcionarios, servSel.servico_id)} onSelecionar={(p) => abrir(p.funcionario_id)} />
                <p className="mt-2 text-xs text-zinc-500">Os eixos começam perto dos valores, não no zero, para separar os pontos: leia os números dos eixos antes de comparar distâncias. O custo por unidade muda quando o preço pago mudou ao longo do tempo (sem retroatividade).</p>
              </>
            ) : (
              <p className="py-8 text-center text-sm text-zinc-500">Nenhum serviço foi executado por mais de uma pessoa no recorte.</p>
            )}
          </div>
        </Card>
        <Card>
          <CardHeader title="Produção por tipo de serviço" description="Os 10 maiores produtores do recorte. Clique para abrir o relatório." />
          <div className="px-3 pb-4 pt-2 sm:px-5">{d ? <BarrasEmpilhadas linhas={empilhado.linhas.map((l) => ({ chave: l.funcionario_id, rotulo: l.nome.split(' ')[0] ?? l.nome, valores: l.valores }))} categorias={empilhado.categorias} onSelecionar={abrir} /> : <CardLoading altura="h-60" />}</div>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader title="Rentabilidade por funcionário" description={d ? `Período ${d.periodo_rotulo}. “vs. função” compara a margem com a da própria função.` : undefined} />
        <div className="mt-3">
          <DataTable
            rows={ranking}
            loading={isLoading}
            rowKey={(f) => f.funcionario_id}
            href={(f) => link(`/financeiro/analise/funcionarios/${f.funcionario_id}`)}
            rotulo="funcionários"
            dense
            empty={{ title: 'Sem produção no período' }}
            columns={[
              { key: 'n', header: 'Funcionário', cell: (f) => <div className="min-w-[150px]"><p className="font-medium text-zinc-900">{f.nome}</p><p className="text-xs text-zinc-500">{f.funcao}</p></div> },
              { key: 'p', header: 'Produção', align: 'right', cell: (f) => <span className="num">{brl(f.producao)}</span> },
              { key: 'c', header: 'Custo incorrido', align: 'right', cell: (f) => <span className="num">{brl(f.custo_incorrido)}</span> },
              { key: 'k', header: 'Contribuição', align: 'right', cell: (f) => <span className={cn('num font-semibold', f.contribuicao < 0 ? 'text-red-700' : 'text-zinc-900')}>{brl(f.contribuicao)}</span> },
              { key: 'm', header: 'Margem', align: 'right', cell: (f) => <span className="num">{pctFmt(f.margem)}</span> },
              { key: 'vf', header: 'vs. função', align: 'right', hideOnMobile: true, cell: (f) => <span className="num text-zinc-700">{d ? pp(difMargemFuncao(f, d.por_funcao)) : '—'}</span> },
              { key: 'r', header: 'Retorno', align: 'right', hideOnMobile: true, cell: (f) => <span className="num">{f.retorno_sobre_custo === null ? '—' : `${f.retorno_sobre_custo.toLocaleString('pt-BR')}×`}</span> },
              { key: 'pd', header: 'Produção/dia', align: 'right', hideOnMobile: true, cell: (f) => <span className="num">{producaoPorDia(f) === null ? '—' : brl(producaoPorDia(f)!)}</span> },
              { key: 'pg', header: 'Pago no período', align: 'right', hideOnMobile: true, cell: (f) => <span className="num">{brl(f.pagamentos_realizados)}</span> },
              { key: 'ap', header: 'A pagar do custo', align: 'right', hideOnMobile: true, cell: (f) => <span className="num">{brl(Math.round((f.situacao_custo.pendente + f.situacao_custo.em_aberto) * 100) / 100)}</span> },
            ]}
          />
        </div>
      </Card>
      <Nota className="mt-4">Produção usa o preço de cobrança gravado em cada medição. Só medições vigentes entram: corrigidas contam pela nova versão; pendentes e canceladas ficam fora. Funcionários da mesma equipe recebem apenas a própria parte, registrada na medição de cada um.</Nota>
    </>
  )
}
