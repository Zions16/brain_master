// Motor da análise financeira (RN-060 a RN-064). Função pura: recebe os
// registros e o filtro e devolve o contrato AnaliseFinanceira. Não sabe se os
// dados são fictícios ou reais; quem chama informa a origem.
//
// Regras que este arquivo garante:
// - Só medições VIGENTES entram (status ativa e sem substituta): versões
//   corrigidas, canceladas e pendentes de aprovação nunca são somadas.
// - Pagamento cancelado fica fora; pendente nunca conta como realizado; o mesmo
//   pagamento (ou um registro repetido para o mesmo funcionário, obra e período)
//   é contado uma vez só.
// - Custos, despesas e faturas com o mesmo id entram uma vez só.
// - Despesa entra pela competência; o pagamento muda só o status, nunca soma de novo (RN-065).
// - Impostos não são lançados nem estimados: o resultado é "antes dos impostos" (RN-066).
// - Registros de outra empresa são descartados antes de qualquer soma (RN-067).
// - Valores somados em centavos inteiros; quantidades em milionésimos (6 casas).
import type {
  AnaliseFinanceira,
  CategoriaDespesa,
  DespesaDetalhada,
  GrupoDespesa,
  LinhaMaoObra,
  PainelDespesas,
  TipoComparacao,
  FiltroAnaliseFinanceira,
  LancamentoCusto,
  MesFinanceiro,
  PagamentoAnalise,
  RentabilidadeFuncionario,
  RentabilidadeObra,
  ResumoFinanceiro,
} from '@brain-master/contracts'
import { addDays, diffDays, entre, parseISODate, toISODate } from './dates'
import { UNIDADE_LABEL } from './format'
import { rotuloPeriodo } from './rules'
import type { Funcionario, Medicao, Obra, Pagamento, Servico } from './types'

export interface FaturaCliente {
  id: string
  obra_id: string
  /** mês medido, AAAA-MM-01 */
  competencia: string
  emitida_em: string
  valor: number
  recebida_em?: string
}

/** Despesa como vem da fonte: o status é derivado da data de hoje. */
export type DespesaEntrada = Omit<DespesaDetalhada, 'obra' | 'status'> & { empresa_id: string }

export interface EntradaAnalise {
  origem: AnaliseFinanceira['origem']
  empresa: { id: string; nome: string }
  obras: Obra[]
  funcionarios: Funcionario[]
  servicos: Servico[]
  medicoes: Medicao[]
  pagamentos: Pagamento[]
  custos: Omit<LancamentoCusto, 'obra'>[]
  despesas: DespesaEntrada[]
  faturas: FaturaCliente[]
  /** AAAA-MM-DD: referência para o status das despesas (a pagar × atrasada) */
  hoje: string
}

export class FiltroInvalidoError extends Error {}

const ISO = /^\d{4}-\d{2}-\d{2}$/
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export const centavos = (v: number): number => Math.round(v * 100)
const reais = (c: number): number => c / 100
const micro = (q: number): number => Math.round(q * 1_000_000)
const margem = (lucro: number, receita: number): number | null => (receita === 0 ? null : Math.round((lucro / receita) * 1000) / 10)
export { margem as margemPercentual }
const rateio = (c: number, parte: number, todo: number): number => (todo === 0 ? 0 : Math.round((c * parte) / todo))

/** Divide `total` centavos pelos pesos sem perder nem criar centavo (maiores restos). */
export function distribuir(total: number, pesos: Map<string, number>): Map<string, number> {
  const out = new Map<string, number>()
  const soma = Array.from(pesos.values()).reduce((s, v) => s + v, 0)
  if (soma === 0 || total === 0) return out
  const partes = Array.from(pesos.entries()).map(([k, p]) => {
    const exato = (total * p) / soma
    return { k, base: Math.floor(exato), resto: exato - Math.floor(exato) }
  })
  let sobra = total - partes.reduce((s, x) => s + x.base, 0)
  partes.sort((a, b) => b.resto - a.resto || (a.k < b.k ? -1 : 1))
  for (const x of partes) {
    out.set(x.k, x.base + (sobra > 0 ? 1 : 0))
    if (sobra > 0) sobra -= 1
  }
  return out
}

/** Mesmo dia um ano antes (29/02 vira 28/02). */
export function menosUmAno(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number) as [number, number, number]
  const ultimo = new Date(a - 1, m, 0).getDate()
  return toISODate(new Date(a - 1, m - 1, Math.min(d, ultimo)))
}

export function statusDespesa(d: Pick<DespesaEntrada, 'vencimento' | 'data_pagamento'>, hoje: string): DespesaDetalhada['status'] {
  if (d.data_pagamento && d.data_pagamento <= hoje) return 'paga'
  return d.vencimento < hoje ? 'atrasada' : 'a_pagar'
}

/** Período válido: datas AAAA-MM-DD, início antes do fim, no máximo dois anos. */
export function validarJanela(j: { inicio: string; fim: string }): void {
  if (!ISO.test(j.inicio) || !ISO.test(j.fim)) throw new FiltroInvalidoError('Período inválido: use datas AAAA-MM-DD.')
  if (j.inicio > j.fim) throw new FiltroInvalidoError('O início do período deve ser anterior ao fim.')
  if (diffDays(j.fim, j.inicio) > 731) throw new FiltroInvalidoError('O período máximo é de dois anos.')
}

/** Acumulado (RN-068): data da primeira medição vigente do recorte até o fim, ou null se não houver. */
export function primeiraProducao(medicoes: Medicao[], r: { fim: string; obra_id?: string; funcionario_id?: string }, funcionarios?: Set<string>): string | null {
  let menor: string | null = null
  for (const m of medicoes) {
    if (!medicaoVigente(m) || m.data > r.fim) continue
    if (r.obra_id && m.obra_id !== r.obra_id) continue
    if (r.funcionario_id && m.funcionario_id !== r.funcionario_id) continue
    if (funcionarios && !funcionarios.has(m.funcionario_id)) continue
    if (menor === null || m.data < menor) menor = m.data
  }
  return menor
}

/** RN-067 — só registros da empresa do filtro; o resto é descartado antes das somas. */
export function soDaEmpresa(e: EntradaAnalise): EntradaAnalise {
  const emp = e.empresa.id
  const obras = e.obras.filter((o) => o.empresa_id === emp)
  const idsObras = new Set(obras.map((o) => o.id))
  const funcionarios = e.funcionarios.filter((f) => f.empresa_id === emp)
  const idsFunc = new Set(funcionarios.map((f) => f.id))
  return {
    ...e,
    obras,
    funcionarios,
    servicos: e.servicos.filter((s) => idsObras.has(s.obra_id)),
    medicoes: e.medicoes.filter((m) => idsObras.has(m.obra_id) && idsFunc.has(m.funcionario_id)),
    pagamentos: e.pagamentos.filter((p) => idsObras.has(p.obra_id) && idsFunc.has(p.funcionario_id)),
    custos: e.custos.filter((c) => idsObras.has(c.obra_id)),
    faturas: e.faturas.filter((f) => idsObras.has(f.obra_id)),
    despesas: e.despesas.filter((d) => d.empresa_id === emp && (!d.obra_id || idsObras.has(d.obra_id))),
  }
}

/** RN-061 — medição que entra em receita e custo: aprovada e não substituída. */
export function medicaoVigente(m: Pick<Medicao, 'status' | 'substituida_por_id'>): boolean {
  return m.status === 'ativa' && !m.substituida_por_id
}

/** RN-062 — pagamentos válidos, sem cancelados e sem repetição. */
export function pagamentosUnicos(pagamentos: Pagamento[]): { lista: Pagamento[]; duplicados: number } {
  const porId = new Map<string, Pagamento>()
  for (const p of pagamentos) if (p.status !== 'cancelado' && !porId.has(p.id)) porId.set(p.id, p)
  const porChave = new Map<string, Pagamento>()
  let duplicados = pagamentos.filter((p) => p.status !== 'cancelado').length - porId.size
  porId.forEach((p) => {
    const chave = `${p.funcionario_id}|${p.obra_id}|${p.periodo_inicio}|${p.periodo_fim}`
    const atual = porChave.get(chave)
    if (!atual) porChave.set(chave, p)
    else {
      duplicados += 1
      // um realizado prevalece sobre um pendente repetido
      if (atual.status !== 'realizado' && p.status === 'realizado') porChave.set(chave, p)
    }
  })
  return { lista: Array.from(porChave.values()), duplicados }
}

/** Lançamentos únicos por id: um custo, despesa ou fatura repetido não é somado de novo. */
export function unicosPorId<T extends { id: string }>(lista: T[]): T[] {
  const vistos = new Set<string>()
  return lista.filter((x) => (vistos.has(x.id) ? false : (vistos.add(x.id), true)))
}

interface Janela {
  inicio: string
  fim: string
}

interface Escopo {
  obras: Obra[]
  funcionarioId?: string
}

interface PorObra {
  obra: Obra
  receitaObra: number
  medido: number
  mao: number
  materiais: number
  outros: number
  faturado: number
  recebido: number
  pago: number
  pendente: number
  /** despesas atribuídas (ligadas à obra + rateio das da empresa), por categoria */
  despAdm: number
  despOper: number
}

interface Calculo {
  resumo: ResumoFinanceiro
  porObra: PorObra[]
  pagos: Pagamento[]
  pendentes: Pagamento[]
  medicoes: Medicao[]
  receitaPorFuncObra: Map<string, Map<string, number>>
  receitaObra: Map<string, number>
}

function calcularJanela(e: EntradaAnalise, pags: Pagamento[], escopo: Escopo, j: Janela): Calculo {
  const idsObras = new Set(escopo.obras.map((o) => o.id))
  const fid = escopo.funcionarioId
  const todas = e.medicoes.filter((m) => medicaoVigente(m) && entre(m.data, j.inicio, j.fim))

  // receita de todas as obras (para ratear despesas) e por funcionário em cada obra
  const receitaObra = new Map<string, number>()
  const receitaPorFuncObra = new Map<string, Map<string, number>>()
  for (const m of todas) {
    const c = centavos(m.valor_cobranca_calculado)
    receitaObra.set(m.obra_id, (receitaObra.get(m.obra_id) ?? 0) + c)
    const mapa = receitaPorFuncObra.get(m.funcionario_id) ?? new Map<string, number>()
    mapa.set(m.obra_id, (mapa.get(m.obra_id) ?? 0) + c)
    receitaPorFuncObra.set(m.funcionario_id, mapa)
  }

  const medicoes = todas.filter((m) => idsObras.has(m.obra_id) && (!fid || m.funcionario_id === fid))
  const pagos = pags.filter((p) => p.status === 'realizado' && !!p.data_pagamento && entre(p.data_pagamento, j.inicio, j.fim) && idsObras.has(p.obra_id) && (!fid || p.funcionario_id === fid))
  const pendentes = pags.filter((p) => p.status === 'pendente' && entre(p.periodo_fim, j.inicio, j.fim) && idsObras.has(p.obra_id) && (!fid || p.funcionario_id === fid))

  // RN-065: despesa pela competência. Ligadas a uma obra vão para ela; as da empresa são
  // divididas entre as obras pela receita medida, sem perder centavo.
  const despJ = e.despesas.filter((d) => entre(d.competencia, j.inicio, j.fim))
  const pesos = new Map(e.obras.map((o) => [o.id, receitaObra.get(o.id) ?? 0]))
  const atribuidas = (cat: CategoriaDespesa) => {
    const daCat = despJ.filter((d) => d.categoria === cat)
    const empresa = daCat.filter((d) => !d.obra_id).reduce((s, d) => s + centavos(d.valor), 0)
    const porObraCat = distribuir(empresa, pesos)
    for (const d of daCat) if (d.obra_id) porObraCat.set(d.obra_id, (porObraCat.get(d.obra_id) ?? 0) + centavos(d.valor))
    return { total: daCat.reduce((s, d) => s + centavos(d.valor), 0), porObra: porObraCat }
  }
  const adm = atribuidas('administrativa')
  const oper = atribuidas('operacional')

  const porObra: PorObra[] = escopo.obras.map((o) => {
    const ro = receitaObra.get(o.id) ?? 0
    const medido = fid ? (receitaPorFuncObra.get(fid)?.get(o.id) ?? 0) : ro
    // filtro por funcionário: custos da obra rateados pela participação dele na receita da obra
    const parte = (c: number) => (fid ? rateio(c, medido, ro) : c)
    const custoObra = (cat: LancamentoCusto['categoria']) =>
      e.custos.filter((x) => x.obra_id === o.id && x.categoria === cat && entre(x.data, j.inicio, j.fim)).reduce((s, x) => s + centavos(x.valor), 0)
    const fatObra = e.faturas.filter((f) => f.obra_id === o.id)
    return {
      obra: o,
      receitaObra: ro,
      medido,
      mao: medicoes.filter((m) => m.obra_id === o.id).reduce((s, m) => s + centavos(m.valor_calculado), 0),
      materiais: parte(custoObra('material')),
      outros: parte(custoObra('outros')),
      faturado: parte(fatObra.filter((f) => entre(f.emitida_em, j.inicio, j.fim)).reduce((s, f) => s + centavos(f.valor), 0)),
      recebido: parte(fatObra.filter((f) => f.recebida_em && entre(f.recebida_em, j.inicio, j.fim)).reduce((s, f) => s + centavos(f.valor), 0)),
      pago: pagos.filter((p) => p.obra_id === o.id).reduce((s, p) => s + centavos(p.valor_total), 0),
      pendente: pendentes.filter((p) => p.obra_id === o.id).reduce((s, p) => s + centavos(p.valor_total), 0),
      despAdm: parte(adm.porObra.get(o.id) ?? 0),
      despOper: parte(oper.porObra.get(o.id) ?? 0),
    }
  })

  const soma = (k: keyof Omit<PorObra, 'obra'>) => porObra.reduce((s, x) => s + x[k], 0)
  const medido = soma('medido')
  const mao = soma('mao')
  const materiais = soma('materiais')
  const outros = soma('outros')
  const diretos = mao + materiais + outros
  // empresa inteira: todas as despesas, mesmo sem receita para ratear; recorte: só as atribuídas
  const recorte = !!fid || escopo.obras.length !== e.obras.length
  const despAdm = recorte ? soma('despAdm') : adm.total
  const despOper = recorte ? soma('despOper') : oper.total
  const despesas = despAdm + despOper
  const bruto = medido - diretos
  const liquido = bruto - despesas

  return {
    resumo: {
      receita_contratada: fid ? null : reais(escopo.obras.reduce((s, o) => s + centavos(o.valor_contrato), 0)),
      receita_medida: reais(medido),
      receita_faturada: reais(soma('faturado')),
      receita_recebida: reais(soma('recebido')),
      custo_mao_obra: reais(mao),
      custo_materiais: reais(materiais),
      custo_outros_diretos: reais(outros),
      custos_diretos: reais(diretos),
      pagamentos_realizados: reais(soma('pago')),
      pagamentos_pendentes: reais(soma('pendente')),
      lucro_bruto: reais(bruto),
      despesas_indiretas: reais(despesas),
      despesas_administrativas: reais(despAdm),
      despesas_operacionais: reais(despOper),
      impostos: null,
      resultado_antes_impostos: reais(liquido),
      margem_bruta: margem(bruto, medido),
      margem_antes_impostos: margem(liquido, medido),
    },
    porObra,
    pagos,
    pendentes,
    medicoes,
    receitaPorFuncObra,
    receitaObra,
  }
}

function mesesDa(j: Janela): Janela[] {
  const out: Janela[] = []
  const a = parseISODate(j.inicio)
  let cursor = new Date(a.getFullYear(), a.getMonth(), 1)
  while (toISODate(cursor) <= j.fim) {
    const ini = toISODate(cursor)
    const fimMes = toISODate(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0))
    out.push({ inicio: ini < j.inicio ? j.inicio : ini, fim: fimMes > j.fim ? j.fim : fimMes })
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
  }
  return out
}

function rotuloMes(iso: string, comAno: boolean): string {
  const d = parseISODate(iso)
  return comAno ? `${MESES[d.getMonth()]}/${String(d.getFullYear()).slice(2)}` : MESES[d.getMonth()]
}

export function calcularAnaliseFinanceira(bruta: EntradaAnalise, pedido: FiltroAnaliseFinanceira): AnaliseFinanceira {
  const e: EntradaAnalise = soDaEmpresa({ ...bruta, custos: unicosPorId(bruta.custos), despesas: unicosPorId(bruta.despesas), faturas: unicosPorId(bruta.faturas) })
  const filtro: FiltroAnaliseFinanceira = pedido.desde_inicio ? { ...pedido, inicio: primeiraProducao(e.medicoes, pedido) ?? pedido.fim } : pedido
  validarJanela(filtro)
  const obras = filtro.obra_id ? e.obras.filter((o) => o.id === filtro.obra_id) : e.obras
  if (filtro.obra_id && obras.length === 0) throw new FiltroInvalidoError('Obra não encontrada.')
  if (filtro.funcionario_id && !e.funcionarios.some((f) => f.id === filtro.funcionario_id)) throw new FiltroInvalidoError('Funcionário não encontrado.')

  const escopo: Escopo = { obras, funcionarioId: filtro.funcionario_id }
  const { lista: pags, duplicados } = pagamentosUnicos(e.pagamentos)
  const janela = { inicio: filtro.inicio, fim: filtro.fim }
  const atual = calcularJanela(e, pags, escopo, janela)

  const comparar: TipoComparacao = filtro.comparar ?? 'anterior'
  const dias = diffDays(filtro.fim, filtro.inicio) + 1
  const antFim = comparar === 'ano_anterior' ? menosUmAno(filtro.fim) : addDays(filtro.inicio, -1)
  const antIni = comparar === 'ano_anterior' ? menosUmAno(filtro.inicio) : addDays(filtro.inicio, -dias)
  const anterior = calcularJanela(e, pags, escopo, { inicio: antIni, fim: antFim })

  const meses = mesesDa(janela)
  const comAno = parseISODate(filtro.inicio).getFullYear() !== parseISODate(filtro.fim).getFullYear()
  const mensal_obras: AnaliseFinanceira['mensal_obras'] = []
  const mensal: MesFinanceiro[] = meses.map((m) => {
    const calc = calcularJanela(e, pags, escopo, m)
    const r = calc.resumo
    for (const x of calc.porObra) {
      const diretos = x.mao + x.materiais + x.outros
      mensal_obras.push({ mes: `${m.inicio.slice(0, 7)}-01`, obra_id: x.obra.id, receita_medida: reais(x.medido), custos_diretos: reais(diretos), lucro_bruto: reais(x.medido - diretos) })
    }
    const a = parseISODate(m.inicio)
    const diasNoMes = new Date(a.getFullYear(), a.getMonth() + 1, 0).getDate()
    const diasConsiderados = diffDays(m.fim, m.inicio) + 1
    return {
      mes: `${m.inicio.slice(0, 7)}-01`,
      rotulo: rotuloMes(m.inicio, comAno),
      receita_medida: r.receita_medida,
      custos_diretos: r.custos_diretos,
      custo_mao_obra: r.custo_mao_obra,
      custo_materiais: r.custo_materiais,
      custo_outros_diretos: r.custo_outros_diretos,
      despesas_indiretas: r.despesas_indiretas,
      despesas_administrativas: r.despesas_administrativas,
      despesas_operacionais: r.despesas_operacionais,
      lucro_bruto: r.lucro_bruto,
      resultado_antes_impostos: r.resultado_antes_impostos,
      pago: r.pagamentos_realizados,
      pendente: r.pagamentos_pendentes,
      parcial: diasConsiderados < diasNoMes,
      dias_considerados: diasConsiderados,
      dias_no_mes: diasNoMes,
    }
  })

  const nomeObra = new Map(e.obras.map((o) => [o.id, o.nome]))
  const nomeFunc = new Map(e.funcionarios.map((f) => [f.id, f.nome]))

  const obrasLinhas: RentabilidadeObra[] = atual.porObra
    .filter((x) => !filtro.funcionario_id || x.medido > 0 || x.pago > 0 || x.pendente > 0)
    .map((x) => {
      const diretos = x.mao + x.materiais + x.outros
      return {
        obra_id: x.obra.id,
        obra: x.obra.nome,
        codigo: x.obra.codigo,
        cliente: x.obra.cliente,
        status: x.obra.status,
        valor_contratado: x.obra.valor_contrato,
        valor_medido: reais(x.medido),
        valor_faturado: reais(x.faturado),
        valor_recebido: reais(x.recebido),
        custo_mao_obra: reais(x.mao),
        custo_materiais: reais(x.materiais),
        custo_outros: reais(x.outros),
        lucro_bruto: reais(x.medido - diretos),
        margem: margem(x.medido - diretos, x.medido),
        despesas_atribuidas: reais(x.despAdm + x.despOper),
        resultado_apos_despesas: reais(x.medido - diretos - x.despAdm - x.despOper),
        margem_resultado: margem(x.medido - diretos - x.despAdm - x.despOper, x.medido),
        pago: reais(x.pago),
        pendente: reais(x.pendente),
      }
    })
    .sort((a, b) => b.lucro_bruto - a.lucro_bruto)

  // custos diretos não-mão-de-obra de cada obra na janela (sem rateio por funcionário)
  const custoObraTotal = new Map<string, number>()
  for (const c of e.custos) if (entre(c.data, filtro.inicio, filtro.fim)) custoObraTotal.set(c.obra_id, (custoObraTotal.get(c.obra_id) ?? 0) + centavos(c.valor))

  const servicoPorId = new Map(e.servicos.map((s) => [s.id, s]))
  const idsFuncs = new Set(atual.medicoes.map((m) => m.funcionario_id).concat(atual.pagos.map((p) => p.funcionario_id), atual.pendentes.map((p) => p.funcionario_id)))
  const funcionarios: RentabilidadeFuncionario[] = e.funcionarios
    .filter((f) => idsFuncs.has(f.id))
    .map((f) => {
      const meds = atual.medicoes.filter((m) => m.funcionario_id === f.id)
      const receita = meds.reduce((s, m) => s + centavos(m.valor_cobranca_calculado), 0)
      const mao = meds.reduce((s, m) => s + centavos(m.valor_calculado), 0)
      const servicos = new Map<string, { q: number; r: number }>()
      for (const m of meds) {
        const s = servicos.get(m.servico_id) ?? { q: 0, r: 0 }
        s.q += micro(m.quantidade)
        s.r += centavos(m.valor_cobranca_calculado)
        servicos.set(m.servico_id, s)
      }
      const obrasDele = Array.from(new Set(meds.map((m) => m.obra_id)))
      let alocados = 0
      for (const oid of obrasDele) {
        const rf = atual.receitaPorFuncObra.get(f.id)?.get(oid) ?? 0
        alocados += rateio(custoObraTotal.get(oid) ?? 0, rf, atual.receitaObra.get(oid) ?? 0)
      }
      const contribuicao = receita - mao - alocados
      return {
        funcionario_id: f.id,
        nome: f.nome,
        funcao: f.funcao,
        obras: obrasDele.map((oid) => ({ obra_id: oid, obra: nomeObra.get(oid) ?? '' })),
        servicos: Array.from(servicos.entries())
          .map(([sid, v]) => {
            const s = servicoPorId.get(sid)
            return { servico_id: sid, servico: s?.nome ?? '', unidade: s ? UNIDADE_LABEL[s.unidade_medida] : '', quantidade: v.q / 1_000_000, receita: reais(v.r) }
          })
          .sort((a, b) => b.receita - a.receita),
        medicoes: meds.length,
        receita_atribuida: reais(receita),
        custo_mao_obra: reais(mao),
        valor_pago: reais(atual.pagos.filter((p) => p.funcionario_id === f.id).reduce((s, p) => s + centavos(p.valor_total), 0)),
        valor_pendente: reais(atual.pendentes.filter((p) => p.funcionario_id === f.id).reduce((s, p) => s + centavos(p.valor_total), 0)),
        custos_diretos_alocados: reais(alocados),
        contribuicao_bruta: reais(contribuicao),
        margem_contribuicao: margem(contribuicao, receita),
      }
    })
    .sort((a, b) => b.contribuicao_bruta - a.contribuicao_bruta)

  const paraAnalise = (p: Pagamento): PagamentoAnalise => ({
    id: p.id,
    funcionario_id: p.funcionario_id,
    funcionario: nomeFunc.get(p.funcionario_id) ?? '',
    obra_id: p.obra_id,
    obra: nomeObra.get(p.obra_id) ?? '',
    periodo_inicio: p.periodo_inicio,
    periodo_fim: p.periodo_fim,
    valor: p.valor_total,
    status: p.status === 'realizado' ? 'realizado' : 'pendente',
    data_pagamento: p.data_pagamento,
  })
  const historico = [...atual.pagos, ...atual.pendentes]
    .map(paraAnalise)
    .sort((a, b) => ((b.data_pagamento ?? b.periodo_fim) > (a.data_pagamento ?? a.periodo_fim) ? 1 : -1))
  const agrupar = <K extends 'obra_id' | 'funcionario_id'>(k: K) => {
    const mapa = new Map<string, { pago: number; pendente: number }>()
    for (const p of historico) {
      const g = mapa.get(p[k]) ?? { pago: 0, pendente: 0 }
      if (p.status === 'realizado') g.pago += centavos(p.valor)
      else g.pendente += centavos(p.valor)
      mapa.set(p[k], g)
    }
    return Array.from(mapa.entries()).map(([id, g]) => ({ id, pago: reais(g.pago), pendente: reais(g.pendente) })).sort((a, b) => b.pago + b.pendente - (a.pago + a.pendente))
  }

  const idsEscopo = new Set(obras.map((o) => o.id))
  const despesasDetalhadas: DespesaDetalhada[] = e.despesas
    .filter((d) => entre(d.competencia, filtro.inicio, filtro.fim) && (!d.obra_id || idsEscopo.has(d.obra_id)))
    .map(({ empresa_id: _empresa, ...d }) => ({ ...d, obra: d.obra_id ? nomeObra.get(d.obra_id) : undefined, status: statusDespesa(d, e.hoje) }))
    .sort((a, b) => (a.competencia < b.competencia ? 1 : a.competencia > b.competencia ? -1 : a.id < b.id ? -1 : 1))

  const temMedicao = new Set(e.medicoes.map((m) => m.funcionario_id))
  return {
    origem: e.origem,
    empresa: e.empresa,
    filtro: { ...filtro },
    periodo_rotulo: rotuloPeriodo(filtro.inicio, filtro.fim),
    valores_rateados: !!filtro.funcionario_id || !!filtro.obra_id,
    resumo: atual.resumo,
    comparacao: { tipo: comparar, inicio: antIni, fim: antFim, rotulo: rotuloPeriodo(antIni, antFim), resumo: anterior.resumo },
    mensal,
    mensal_obras,
    obras: obrasLinhas,
    funcionarios,
    pagamentos: {
      total_pago: atual.resumo.pagamentos_realizados,
      total_pendente: atual.resumo.pagamentos_pendentes,
      qtd_pago: atual.pagos.length,
      qtd_pendente: atual.pendentes.length,
      duplicados_ignorados: duplicados,
      por_obra: agrupar('obra_id').map((g) => ({ obra_id: g.id, obra: nomeObra.get(g.id) ?? '', pago: g.pago, pendente: g.pendente })),
      por_funcionario: agrupar('funcionario_id').map((g) => ({ funcionario_id: g.id, funcionario: nomeFunc.get(g.id) ?? '', pago: g.pago, pendente: g.pendente })),
      historico,
    },
    lancamentos: e.custos
      .filter((c) => entre(c.data, filtro.inicio, filtro.fim) && obras.some((o) => o.id === c.obra_id))
      .map((c) => ({ ...c, obra: nomeObra.get(c.obra_id) ?? '' }))
      .sort((a, b) => (a.data < b.data ? 1 : -1)),
    despesas: despesasDetalhadas,
    painel_despesas: painelDespesas(despesasDetalhadas, meses, comAno),
    mao_obra: linhasMaoObra(atual.medicoes, pags, e, nomeObra),
    opcoes: {
      obras: e.obras.map((o) => ({ id: o.id, nome: o.nome })),
      funcionarios: e.funcionarios.filter((f) => temMedicao.has(f.id)).map((f) => ({ id: f.id, nome: f.nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    },
  }
}

function agruparDespesas(lista: DespesaDetalhada[], chave: (d: DespesaDetalhada) => string, rotulo: (d: DespesaDetalhada) => string): GrupoDespesa[] {
  const mapa = new Map<string, GrupoDespesa>()
  for (const d of lista) {
    const k = chave(d)
    const g = mapa.get(k) ?? { chave: k, rotulo: rotulo(d), valor: 0, qtd: 0, pago: 0, pendente: 0 }
    const c = centavos(d.valor)
    g.valor += c
    g.qtd += 1
    if (d.status === 'paga') g.pago += c
    else g.pendente += c
    mapa.set(k, g)
  }
  return Array.from(mapa.values())
    .map((g) => ({ ...g, valor: reais(g.valor), pago: reais(g.pago), pendente: reais(g.pendente) }))
    .sort((a, b) => b.valor - a.valor || a.rotulo.localeCompare(b.rotulo, 'pt-BR'))
}

const ROTULO_CATEGORIA: Record<CategoriaDespesa, string> = { administrativa: 'Administrativas', operacional: 'Operacionais' }

function painelDespesas(lista: DespesaDetalhada[], meses: Janela[], comAno: boolean): PainelDespesas {
  const soma = (f: (d: DespesaDetalhada) => boolean) => reais(lista.filter(f).reduce((s, d) => s + centavos(d.valor), 0))
  return {
    total: soma(() => true),
    pago: soma((d) => d.status === 'paga'),
    pendente: soma((d) => d.status !== 'paga'),
    atrasado: soma((d) => d.status === 'atrasada'),
    por_categoria: agruparDespesas(lista, (d) => d.categoria, (d) => ROTULO_CATEGORIA[d.categoria]),
    por_subcategoria: agruparDespesas(lista, (d) => `${d.categoria}|${d.subcategoria}`, (d) => d.subcategoria).map((g) => ({ ...g, categoria: g.chave.split('|')[0] as CategoriaDespesa })),
    por_fornecedor: agruparDespesas(lista, (d) => d.fornecedor, (d) => d.fornecedor),
    por_obra: agruparDespesas(lista, (d) => d.obra_id ?? 'empresa', (d) => d.obra ?? 'Despesa geral da empresa (sem obra)'),
    mensal: meses.map((m) => ({
      mes: `${m.inicio.slice(0, 7)}-01`,
      rotulo: rotuloMes(m.inicio, comAno),
      administrativa: soma((d) => d.categoria === 'administrativa' && entre(d.competencia, m.inicio, m.fim)),
      operacional: soma((d) => d.categoria === 'operacional' && entre(d.competencia, m.inicio, m.fim)),
    })),
  }
}

/** Situação do pagamento de uma medição: pelo pagamento (não cancelado) do mesmo funcionário e obra que cobre a data. */
export function situacaoMedicao(m: Medicao, pags: Pagamento[]): 'pago' | 'pendente' | 'em_aberto' {
  const p = pags.find((x) => x.funcionario_id === m.funcionario_id && x.obra_id === m.obra_id && entre(m.data, x.periodo_inicio, x.periodo_fim))
  return !p ? 'em_aberto' : p.status === 'realizado' ? 'pago' : 'pendente'
}

function linhasMaoObra(medicoes: Medicao[], pags: Pagamento[], e: EntradaAnalise, nomeObra: Map<string, string>): LinhaMaoObra[] {
  const func = new Map(e.funcionarios.map((f) => [f.id, f]))
  const serv = new Map(e.servicos.map((s) => [s.id, s]))
  const mapa = new Map<string, { m: Medicao; q: number; n: number; prod: number; pago: number; pend: number; aberto: number; ini: string; fim: string }>()
  for (const m of medicoes) {
    const k = `${m.funcionario_id}|${m.obra_id}|${m.servico_id}`
    const g = mapa.get(k) ?? { m, q: 0, n: 0, prod: 0, pago: 0, pend: 0, aberto: 0, ini: m.data, fim: m.data }
    const c = centavos(m.valor_calculado)
    g.q += micro(m.quantidade)
    g.n += 1
    g.prod += c
    const sit = situacaoMedicao(m, pags)
    if (sit === 'pago') g.pago += c
    else if (sit === 'pendente') g.pend += c
    else g.aberto += c
    if (m.data < g.ini) g.ini = m.data
    if (m.data > g.fim) g.fim = m.data
    mapa.set(k, g)
  }
  return Array.from(mapa.values())
    .map((g) => {
      const f = func.get(g.m.funcionario_id)
      const s = serv.get(g.m.servico_id)
      return {
        funcionario_id: g.m.funcionario_id,
        funcionario: f?.nome ?? '',
        funcao: f?.funcao ?? '',
        obra_id: g.m.obra_id,
        obra: nomeObra.get(g.m.obra_id) ?? '',
        servico_id: g.m.servico_id,
        servico: s?.nome ?? '',
        unidade: s ? UNIDADE_LABEL[s.unidade_medida] : '',
        quantidade: g.q / 1_000_000,
        medicoes: g.n,
        valor_produzido: reais(g.prod),
        valor_pago: reais(g.pago),
        valor_pendente: reais(g.pend),
        valor_em_aberto: reais(g.aberto),
        primeira_data: g.ini,
        ultima_data: g.fim,
      }
    })
    .sort((a, b) => b.valor_produzido - a.valor_produzido || a.funcionario.localeCompare(b.funcionario, 'pt-BR'))
}
