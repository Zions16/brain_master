// Rentabilidade da produção por funcionário (RN-069 a RN-071). Função pura.
//
// - Produção atribuída = valor de cobrança das medições VIGENTES que a pessoa executou, na data de
//   execução. Cada medição é de uma pessoa com a quantidade dela: um serviço feito em equipe nunca
//   é atribuído inteiro a várias pessoas (a soma por pessoa fecha com a soma por serviço).
// - Custo incorrido = mão de obra devida por essa produção (valor_calculado), na data de execução.
//   Encargos, benefícios e horas extras não existem na base: ficam null ("não informado").
// - Pagamento realizado é outra grandeza (caixa, pela data do pagamento) e nunca soma ao custo.
// - Contribuição = produção - custo incorrido. Sem rateio de materiais nem de despesas da empresa.
// - Margem só com produção positiva; retorno sobre custo só com custo positivo.
// - Valores em centavos inteiros, quantidades em milionésimos. Empresa isolada (RN-067).
import type {
  FiltroRentabilidadeProducao,
  GranularidadeProducao,
  GrupoFuncao,
  IndicadoresProducao,
  PagamentoProducao,
  PontoProducao,
  ProducaoFuncionario,
  RegistroProducao,
  RentabilidadeProducao,
  ServicoProducao,
  TipoComparacao,
} from '@brain-master/contracts'
import {
  centavos,
  FiltroInvalidoError,
  margemPercentual,
  medicaoVigente,
  menosUmAno,
  pagamentosUnicos,
  primeiraProducao,
  situacaoMedicao,
  soDaEmpresa,
  validarJanela,
  type EntradaAnalise,
} from './analise-financeira'
import { addDays, diffDays, entre, inicioDaSemana, parseISODate, ultimoDiaDoMes } from './dates'
import { UNIDADE_LABEL } from './format'
import { rotuloPeriodo } from './rules'
import type { Funcionario, Medicao, Pagamento } from './types'

export type EntradaProducao = Pick<EntradaAnalise, 'origem' | 'empresa' | 'obras' | 'funcionarios' | 'servicos' | 'medicoes' | 'pagamentos' | 'hoje'> & {
  /** para mostrar quem registrou a medição */
  usuarios: Array<{ id: string; nome: string }>
}

interface Janela {
  inicio: string
  fim: string
}

const reais = (c: number): number => c / 100
const micro = (q: number): number => Math.round(q * 1_000_000)
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`

/** Margem em %, 1 casa; null sem produção positiva. */
export function margemProducao(contribuicaoC: number, producaoC: number): number | null {
  return producaoC > 0 ? margemPercentual(contribuicaoC, producaoC) : null
}

/** Produção / custo, 2 casas; null sem custo positivo. */
export function retornoSobreCusto(producaoC: number, custoC: number): number | null {
  return custoC > 0 ? Math.round((producaoC / custoC) * 100) / 100 : null
}

/** Granularidade padrão da série: dia até 14 dias, semana até 186, mês acima. */
export function granularidadePadrao(j: Janela): GranularidadeProducao {
  const dias = diffDays(j.fim, j.inicio) + 1
  return dias <= 14 ? 'dia' : dias <= 186 ? 'semana' : 'mes'
}

/** Intervalos da série, cortados pelo período (parcial = cortado). */
export function intervalosDaSerie(j: Janela, g: GranularidadeProducao): Array<Janela & { chave: string; rotulo: string; parcial: boolean }> {
  const comAno = j.inicio.slice(0, 4) !== j.fim.slice(0, 4)
  const out: Array<Janela & { chave: string; rotulo: string; parcial: boolean }> = []
  let cursor = j.inicio
  while (cursor <= j.fim) {
    const ini = g === 'dia' ? cursor : g === 'semana' ? inicioDaSemana(cursor) : `${cursor.slice(0, 7)}-01`
    const fimNatural = g === 'dia' ? ini : g === 'semana' ? addDays(ini, 6) : ultimoDiaDoMes(ini)
    const inicio = ini < j.inicio ? j.inicio : ini
    const fim = fimNatural > j.fim ? j.fim : fimNatural
    const d = parseISODate(ini)
    const rotulo = g === 'dia' ? dm(ini) : g === 'semana' ? `sem. ${dm(ini)}` : `${MESES[d.getMonth()]}${comAno ? `/${String(d.getFullYear()).slice(2)}` : ''}`
    out.push({ chave: ini, rotulo, inicio, fim, parcial: inicio !== ini || fim !== fimNatural })
    cursor = addDays(fimNatural, 1)
  }
  return out
}

interface Contexto {
  pags: Pagamento[]
  unidadeServico: Map<string, string>
}

/** Indicadores de um conjunto de medições vigentes (já recortadas) numa janela. */
function indicadores(ms: Medicao[], ctx: Contexto, j: Janela, pagsDoRecorte: Pagamento[]): IndicadoresProducao {
  let prod = 0
  let custo = 0
  const sit = { pago: 0, pendente: 0, em_aberto: 0 }
  const qtd = new Map<string, number>()
  let n = 0
  for (const m of ms) {
    if (!entre(m.data, j.inicio, j.fim)) continue
    n += 1
    prod += centavos(m.valor_cobranca_calculado)
    const c = centavos(m.valor_calculado)
    custo += c
    const s = situacaoMedicao(m, ctx.pags)
    if (s === 'pago') sit.pago += c
    else if (s === 'pendente') sit.pendente += c
    else sit.em_aberto += c
    const u = ctx.unidadeServico.get(m.servico_id) ?? ''
    qtd.set(u, (qtd.get(u) ?? 0) + micro(m.quantidade))
  }
  const pagos = pagsDoRecorte.filter((p) => p.status === 'realizado' && p.data_pagamento && entre(p.data_pagamento, j.inicio, j.fim)).reduce((s, p) => s + centavos(p.valor_total), 0)
  return {
    producao: reais(prod),
    custo_incorrido: reais(custo),
    contribuicao: reais(prod - custo),
    margem: margemProducao(prod - custo, prod),
    retorno_sobre_custo: retornoSobreCusto(prod, custo),
    situacao_custo: { pago: reais(sit.pago), pendente: reais(sit.pendente), em_aberto: reais(sit.em_aberto) },
    pagamentos_realizados: reais(pagos),
    medicoes: n,
    quantidades: Array.from(qtd.entries())
      .map(([unidade, q]) => ({ unidade, quantidade: q / 1_000_000 }))
      .sort((a, b) => a.unidade.localeCompare(b.unidade, 'pt-BR')),
  }
}

function serie(ms: Medicao[], intervalos: ReturnType<typeof intervalosDaSerie>): PontoProducao[] {
  let ap = 0
  let ac = 0
  return intervalos.map((iv) => {
    let p = 0
    let c = 0
    for (const m of ms) {
      if (!entre(m.data, iv.inicio, iv.fim)) continue
      p += centavos(m.valor_cobranca_calculado)
      c += centavos(m.valor_calculado)
    }
    ap += p
    ac += c
    return {
      chave: iv.chave,
      rotulo: iv.rotulo,
      inicio: iv.inicio,
      fim: iv.fim,
      parcial: iv.parcial,
      producao: reais(p),
      custo_incorrido: reais(c),
      contribuicao: reais(p - c),
      margem: margemProducao(p - c, p),
      producao_acumulada: reais(ap),
      custo_acumulado: reais(ac),
      contribuicao_acumulada: reais(ap - ac),
      margem_acumulada: margemProducao(ap - ac, ap),
    }
  })
}

function janelaAnterior(j: Janela, comparar: TipoComparacao): Janela {
  if (comparar === 'ano_anterior') return { inicio: menosUmAno(j.inicio), fim: menosUmAno(j.fim) }
  const dias = diffDays(j.fim, j.inicio) + 1
  return { inicio: addDays(j.inicio, -dias), fim: addDays(j.inicio, -1) }
}

const MOTIVO_FORA: Record<string, string> = {
  pendente_aprovacao: 'Aguardando aprovação',
  corrigida: 'Substituída por uma correção',
  cancelada: 'Cancelada',
}

export function calcularRentabilidadeProducao(bruta: EntradaProducao, pedido: FiltroRentabilidadeProducao): RentabilidadeProducao {
  const e = soDaEmpresa({ ...bruta, custos: [], despesas: [], faturas: [] })
  const usuarios = new Map(bruta.usuarios.map((u) => [u.id, u.nome]))
  if (pedido.obra_id && !e.obras.some((o) => o.id === pedido.obra_id)) throw new FiltroInvalidoError('Obra não encontrada.')
  if (pedido.funcionario_id && !e.funcionarios.some((f) => f.id === pedido.funcionario_id)) throw new FiltroInvalidoError('Funcionário não encontrado.')

  // pessoas do recorte
  let pessoas: Funcionario[] = e.funcionarios
  if (pedido.funcao) pessoas = pessoas.filter((f) => f.funcao === pedido.funcao)
  if (pedido.funcionario_id) pessoas = pessoas.filter((f) => f.id === pedido.funcionario_id)
  const idsPessoas = new Set(pessoas.map((f) => f.id))
  const naObra = (m: { obra_id: string }) => !pedido.obra_id || m.obra_id === pedido.obra_id

  const vigentes = e.medicoes.filter((m) => medicaoVigente(m) && idsPessoas.has(m.funcionario_id) && naObra(m))
  const inicio = pedido.desde_inicio ? (primeiraProducao(vigentes, { fim: pedido.fim }) ?? pedido.fim) : pedido.inicio
  const j: Janela = { inicio, fim: pedido.fim }
  validarJanela(j)
  const granularidade = pedido.granularidade ?? granularidadePadrao(j)
  const comparar: TipoComparacao = pedido.comparar ?? 'anterior'
  const ant = janelaAnterior(j, comparar)

  const { lista: pags } = pagamentosUnicos(e.pagamentos)
  const pagsRecorte = pags.filter((p) => idsPessoas.has(p.funcionario_id) && naObra(p))
  const servicos = new Map(e.servicos.map((s) => [s.id, s]))
  const nomeObra = new Map(e.obras.map((o) => [o.id, o.nome]))
  const ctx: Contexto = { pags, unidadeServico: new Map(e.servicos.map((s) => [s.id, UNIDADE_LABEL[s.unidade_medida]])) }
  const intervalos = intervalosDaSerie(j, granularidade)
  const doPeriodo = vigentes.filter((m) => entre(m.data, j.inicio, j.fim))

  const resumoBase = indicadores(vigentes, ctx, j, pagsRecorte)
  const totalProducaoC = centavos(resumoBase.producao)

  const funcionarios: ProducaoFuncionario[] = pessoas
    .map((f) => {
      const minhas = vigentes.filter((m) => m.funcionario_id === f.id)
      const noPeriodo = minhas.filter((m) => entre(m.data, j.inicio, j.fim))
      const meusPags = pagsRecorte.filter((p) => p.funcionario_id === f.id)
      const ind = indicadores(minhas, ctx, j, meusPags)
      const anterior = indicadores(minhas, ctx, ant, meusPags)
      const inicioPart = primeiraProducao(minhas, { fim: '9999-12-31' })
      const acumulado = indicadores(minhas, ctx, { inicio: inicioPart && inicioPart < j.inicio ? inicioPart : j.inicio, fim: j.fim }, meusPags)
      const datas = Array.from(new Set(noPeriodo.map((m) => m.data))).sort()

      const porObra = new Map<string, number>()
      const porServ = new Map<string, { q: number; p: number; c: number; dias: Set<string>; obra_id: string }>()
      for (const m of noPeriodo) {
        porObra.set(m.obra_id, (porObra.get(m.obra_id) ?? 0) + centavos(m.valor_cobranca_calculado))
        const k = `${m.servico_id}|${m.obra_id}`
        const g = porServ.get(k) ?? { q: 0, p: 0, c: 0, dias: new Set<string>(), obra_id: m.obra_id }
        g.q += micro(m.quantidade)
        g.p += centavos(m.valor_cobranca_calculado)
        g.c += centavos(m.valor_calculado)
        g.dias.add(m.data)
        porServ.set(k, g)
      }
      const servs: ServicoProducao[] = Array.from(porServ.entries())
        .map(([k, g]) => {
          const s = servicos.get(k.split('|')[0])
          const q = g.q / 1_000_000
          return {
            servico_id: s?.id ?? k.split('|')[0],
            servico: s?.nome ?? '',
            categoria: s?.categoria ?? '',
            obra_id: g.obra_id,
            obra: nomeObra.get(g.obra_id) ?? '',
            unidade: s ? UNIDADE_LABEL[s.unidade_medida] : '',
            quantidade: q,
            producao: reais(g.p),
            custo_incorrido: reais(g.c),
            contribuicao: reais(g.p - g.c),
            margem: margemProducao(g.p - g.c, g.p),
            custo_por_unidade: g.q > 0 ? Math.round((g.c / 100 / q) * 100) / 100 : null,
            quantidade_por_dia: g.dias.size > 0 ? Math.round((q / g.dias.size) * 100) / 100 : null,
            dias_com_producao: g.dias.size,
          }
        })
        .sort((a, b) => b.producao - a.producao)

      return {
        funcionario_id: f.id,
        nome: f.nome,
        funcao: f.funcao,
        ativo: f.ativo,
        ...ind,
        inicio_participacao: inicioPart,
        ultima_producao: minhas.length ? minhas.reduce((a, m) => (m.data > a ? m.data : a), minhas[0].data) : null,
        dias_com_producao: datas.length,
        acumulado,
        anterior,
        variacao_margem: ind.margem !== null && anterior.margem !== null ? Math.round((ind.margem - anterior.margem) * 10) / 10 : null,
        participacao: totalProducaoC > 0 ? Math.round((centavos(ind.producao) / totalProducaoC) * 1000) / 10 : null,
        obras: Array.from(porObra.entries())
          .map(([obra_id, c]) => ({ obra_id, obra: nomeObra.get(obra_id) ?? '', producao: reais(c) }))
          .sort((a, b) => b.producao - a.producao),
        servicos: servs,
        serie: serie(minhas, intervalos),
      }
    })
    // quem não pertence à obra filtrada e não produziu nela fica fora
    .filter((f) => !pedido.obra_id || f.medicoes > 0 || f.acumulado.medicoes > 0)
    .sort((a, b) => b.producao - a.producao || a.nome.localeCompare(b.nome, 'pt-BR'))

  const funcoes = Array.from(new Set(funcionarios.map((f) => f.funcao))).sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const por_funcao: GrupoFuncao[] = funcoes.map((funcao) => {
    const ids = new Set(funcionarios.filter((f) => f.funcao === funcao).map((f) => f.funcionario_id))
    return {
      funcao,
      funcionarios: ids.size,
      ...indicadores(
        vigentes.filter((m) => ids.has(m.funcionario_id)),
        ctx,
        j,
        pagsRecorte.filter((p) => ids.has(p.funcionario_id)),
      ),
    }
  })

  const diario: RentabilidadeProducao['diario'] = []
  for (let d = j.inicio; d <= j.fim; d = addDays(d, 1)) {
    const doDia = doPeriodo.filter((m) => m.data === d)
    diario.push({ data: d, producao: reais(doDia.reduce((s, m) => s + centavos(m.valor_cobranca_calculado), 0)), medicoes: doDia.length })
  }

  // registros e pagamentos do funcionário escolhido
  let registros: RegistroProducao[] = []
  let pagamentos: PagamentoProducao[] = []
  if (pedido.funcionario_id) {
    const obraPorId = new Map(e.obras.map((o) => [o.id, o]))
    registros = e.medicoes
      .filter((m) => m.funcionario_id === pedido.funcionario_id && naObra(m) && entre(m.data, j.inicio, j.fim))
      .sort((a, b) => b.data.localeCompare(a.data) || b.numero - a.numero)
      .map((m) => {
        const s = servicos.get(m.servico_id)
        const vig = medicaoVigente(m)
        const iv = intervalos.find((x) => entre(m.data, x.inicio, x.fim))
        const o = obraPorId.get(m.obra_id)
        return {
          medicao_id: m.id,
          numero: m.numero,
          data: m.data,
          periodo_referencia: iv?.rotulo ?? '',
          obra_id: m.obra_id,
          obra: o?.nome ?? '',
          contrato: o ? `Contrato da obra ${o.codigo}` : '',
          servico_id: m.servico_id,
          servico: s?.nome ?? '',
          unidade: s ? UNIDADE_LABEL[s.unidade_medida] : '',
          quantidade: m.quantidade,
          preco_producao: m.quantidade !== 0 ? Math.round((m.valor_cobranca_calculado / m.quantidade) * 1e10) / 1e10 : null,
          preco_custo: m.valor_unitario,
          producao: m.valor_cobranca_calculado,
          custo_incorrido: m.valor_calculado,
          responsavel: usuarios.get(m.medido_por) ?? 'Não informado',
          status: m.status,
          entra_no_calculo: vig,
          ...(vig ? {} : { motivo_fora: m.substituida_por_id && m.status === 'ativa' ? 'Substituída por uma correção' : (MOTIVO_FORA[m.status] ?? 'Fora do cálculo') }),
          situacao_pagamento: vig ? situacaoMedicao(m, pags) : null,
        }
      })
    pagamentos = pagsRecorte
      .filter((p) => p.funcionario_id === pedido.funcionario_id && (p.status === 'realizado' || p.status === 'pendente'))
      .sort((a, b) => b.periodo_fim.localeCompare(a.periodo_fim))
      .map((p) => ({
        id: p.id,
        obra: nomeObra.get(p.obra_id) ?? '',
        periodo_inicio: p.periodo_inicio,
        periodo_fim: p.periodo_fim,
        status: p.status as 'realizado' | 'pendente',
        ...(p.data_pagamento ? { data_pagamento: p.data_pagamento } : {}),
        valor: p.valor_total,
      }))
  }

  return {
    origem: e.origem,
    empresa: e.empresa,
    filtro: { ...pedido, inicio: j.inicio, fim: j.fim, granularidade },
    periodo_rotulo: rotuloPeriodo(j.inicio, j.fim),
    resumo: {
      ...resumoBase,
      funcionarios_ativos: new Set(doPeriodo.map((m) => m.funcionario_id)).size,
      funcionarios_no_recorte: funcionarios.length,
    },
    comparacao: { tipo: comparar, inicio: ant.inicio, fim: ant.fim, rotulo: rotuloPeriodo(ant.inicio, ant.fim), resumo: indicadores(vigentes, ctx, ant, pagsRecorte) },
    componentes_custo: { mao_obra_producao: resumoBase.custo_incorrido, encargos: null, beneficios: null, horas_extras: null, outros_atribuiveis: null },
    serie: serie(vigentes, intervalos),
    diario,
    por_funcao,
    funcionarios,
    registros,
    pagamentos,
    opcoes: {
      obras: e.obras.map((o) => ({ id: o.id, nome: o.nome })),
      funcionarios: e.funcionarios
        .filter((f) => e.medicoes.some((m) => m.funcionario_id === f.id))
        .map((f) => ({ id: f.id, nome: f.nome, funcao: f.funcao }))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      funcoes: Array.from(new Set(e.funcionarios.map((f) => f.funcao))).sort((a, b) => a.localeCompare(b, 'pt-BR')),
    },
  }
}
