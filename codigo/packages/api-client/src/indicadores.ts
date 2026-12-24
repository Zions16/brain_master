import type { LancamentoFinanceiro } from './obras'
import { movimentoCaixa } from './caixa'
import { resultadoObras } from './resultado'
type Vinculo = { obra_id: string; funcionario_id: string }
export type ContratoComparavel = {
  id: string
  obra_id: string
  numero: string
  data_inicio: string | null
  previsto: string | null
  realizado: { dia: string | null; centavos: string }[]
}
export type BaseFinanceira = {
  contratos: ContratoComparavel[]
  itens: LancamentoFinanceiro[]
  folha: { dia: string; centavos: string }[]
  duplicados: number
  sem_data: number
  obras: { id: string; nome: string }[]
  pessoas: { id: string; nome: string; funcao: string | null }[]
  pagamentos: (Vinculo & {
    status: 'pendente' | 'realizado'
    periodo_inicio: string
    periodo_fim: string
    data_pagamento: string | null
    centavos: string
  })[]
  producao: (Vinculo & {
    data: string
    receita: string
    custo: string
    situacao: 'aberto' | 'pendente' | 'realizado'
  })[]
}
export function indicadores(d: BaseFinanceira, de: string, ate: string, obra = '') {
  const dentro = (dia: string) => dia >= de && dia <= ate
  const pertence = (x: { obra_id: string | null }) => !obra || obra === x.obra_id
  const itens = d.itens.filter(pertence)
  const base = new Map(
    d.obras.map((o) => [o.id, { id: o.id, custo: BigInt(0), receita: BigInt(0) }])
  )
  for (const m of d.producao) {
    const o = base.get(m.obra_id)
    if (o && dentro(m.data)) {
      o.custo += BigInt(m.custo)
      o.receita += BigInt(m.receita)
    }
  }
  const r = resultadoObras(
    Array.from(base.values(), (o) => ({
      id: o.id,
      total_custo_producao: Number(o.custo) / 100,
      total_cobranca_producao: Number(o.receita) / 100,
    })),
    d.itens.filter((x) => dentro(x.competencia))
  )
  const linhas = r.obras.filter((o) => !obra || o.id === obra)
  const soma = (
    k:
      | 'receita'
      | 'custo'
      | 'bruto'
      | 'fatura'
      | 'resultado'
      | 'imposto'
      | 'material'
      | 'outro'
      | 'mao'
      | 'administrativa'
      | 'operacional'
  ) => linhas.reduce((v, o) => v + o[k], BigInt(0))
  const folha = d.pagamentos.filter(pertence)
  const caixa = movimentoCaixa(
    itens,
    folha.flatMap((p) =>
      p.status === 'realizado' && p.data_pagamento
        ? [{ dia: p.data_pagamento, centavos: p.centavos }]
        : []
    ),
    de,
    ate
  )
  const pendente = folha.reduce(
    (s, p) => (p.status === 'pendente' && dentro(p.periodo_fim) ? s + BigInt(p.centavos) : s),
    BigInt(0)
  )
  const receita = soma('receita'),
    bruto = soma('bruto'),
    resultado = obra ? soma('resultado') : r.resultadoEmpresa
  const impostos = obra ? soma('imposto') || null : r.impostos
  const margem =
    receita > BigInt(0)
      ? ((100 * Number(bruto)) / Number(receita)).toFixed(1).replace('.', ',') + '%'
      : '—'
  return {
    ...caixa,
    receita,
    bruto,
    margem,
    resultado,
    impostos,
    pendente,
    faturado: soma('fatura'),
    mao: soma('mao'),
    materiais: soma('material'),
    outros: soma('outro'),
    custos: soma('custo'),
    indiretas: soma('administrativa') + soma('operacional') + (obra ? BigInt(0) : r.semRateio),
  }
}

export function rentabilidade(dados: BaseFinanceira, inicio: string, fim: string, obra: string) {
  const dentro = (dia: string) => dia >= inicio && dia <= fim
  const pessoas = new Map(
    dados.pessoas.map((p) => [
      p.id,
      {
        ...p,
        funcao: p.funcao?.trim() || 'Função não informada',
        receita: BigInt(0),
        custo: BigInt(0),
        pago: BigInt(0),
        pendente: BigInt(0),
        aberto: BigInt(0),
        realizado: BigInt(0),
        temMovimento: false,
      },
    ])
  )
  for (const medicao of dados.producao) {
    if (!dentro(medicao.data) || (obra && medicao.obra_id !== obra)) continue
    const pessoa = pessoas.get(medicao.funcionario_id)
    if (!pessoa) continue
    const custo = BigInt(medicao.custo)
    pessoa.receita += BigInt(medicao.receita)
    pessoa.custo += custo
    pessoa[medicao.situacao] += custo
    pessoa.temMovimento = true
  }
  for (const pagamento of dados.pagamentos) {
    if (
      pagamento.status !== 'realizado' ||
      !pagamento.data_pagamento ||
      !dentro(pagamento.data_pagamento) ||
      (obra && pagamento.obra_id !== obra)
    )
      continue
    const pessoa = pessoas.get(pagamento.funcionario_id)
    if (!pessoa) continue
    pessoa.pago += BigInt(pagamento.centavos)
    pessoa.temMovimento = true
  }
  return Array.from(pessoas.values())
    .filter((p) => p.temMovimento)
    .map((p) => {
      const contribuicao = p.receita - p.custo
      const margem =
        p.receita > BigInt(0)
          ? ((100 * Number(contribuicao)) / Number(p.receita)).toFixed(1).replace('.', ',') + '%'
          : '—'
      const retorno =
        p.custo > BigInt(0)
          ? (Number(p.receita) / Number(p.custo)).toFixed(2).replace('.', ',') + '×'
          : '—'
      return { ...p, contribuicao, margem, retorno }
    })
}
export function compararContrato(contrato: ContratoComparavel, ate: string) {
  const realizado = contrato.realizado.reduce(
    (total, x) => (x.dia && x.dia <= ate ? total + BigInt(x.centavos) : total),
    BigInt(0)
  )
  const previsto = contrato.previsto === null ? null : BigInt(contrato.previsto)
  return { realizado, previsto, saldo: previsto === null ? null : previsto - realizado }
}
