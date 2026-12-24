import { describe, expect, it } from 'vitest'
import { calcularAnaliseFinanceira } from '../src/analise-financeira'
import { gerarFinanceiroFicticio } from '../src/financeiro-ficticio'
import { calcularRentabilidadeProducao, intervalosDaSerie, margemProducao, retornoSobreCusto, type EntradaProducao } from '../src/rentabilidade-producao'
import { gerarBaseDemo } from '../src/seed'
import type { Medicao, Pagamento } from '../src/types'

const HOJE = '2026-12-12'
const base = gerarBaseDemo(HOJE)
const obra = { ...base.obras[0]!, id: 'o1', nome: 'Obra Um', codigo: 'OB-1' }
const obra2 = { ...base.obras[1]!, id: 'o2', nome: 'Obra Dois', codigo: 'OB-2' }
const f1 = { ...base.funcionarios[0]!, id: 'f1', nome: 'Ana', funcao: 'Pintora' }
const f2 = { ...base.funcionarios[1]!, id: 'f2', nome: 'Bruno', funcao: 'Pintora' }
const f3 = { ...base.funcionarios[2]!, id: 'f3', nome: 'Caio', funcao: 'Pedreiro' }
const serv = { ...base.servicos[0]!, id: 's1', obra_id: 'o1', unidade_medida: 'M2' as const, nome: 'Pintura' }
const serv2 = { ...base.servicos[1]!, id: 's2', obra_id: 'o2', unidade_medida: 'ML' as const, nome: 'Rodapé' }

// Exemplo da diretriz: 100 m² a R$ 100/m² de produção e R$ 50/m² de custo
function med(id: string, extra: Partial<Medicao>): Medicao {
  return { id, numero: 1, obra_id: 'o1', funcionario_id: 'f1', servico_id: 's1', quantidade: 100, valor_unitario: 50, valor_calculado: 5000, valor_cobranca_calculado: 10000, data: '2026-11-10', medido_por: 'u1', status: 'ativa', created_at: '2026-11-10T10:00:00', ...extra }
}
function pag(id: string, extra: Partial<Pagamento>): Pagamento {
  return { id, obra_id: 'o1', funcionario_id: 'f1', periodo_inicio: '2026-11-01', periodo_fim: '2026-11-15', valor_total: 5000, total_medicoes: 1, status: 'realizado', data_pagamento: '2026-11-20', created_at: '2026-11-16T10:00:00', ...extra }
}
function entrada(e: Partial<EntradaProducao>): EntradaProducao {
  return { origem: 'demonstracao', empresa: { id: base.empresa.id, nome: 'Empresa' }, obras: [obra, obra2], funcionarios: [f1, f2, f3], servicos: [serv, serv2], medicoes: [], pagamentos: [], usuarios: [{ id: 'u1', nome: 'Engenheira Fictícia' }], hoje: HOJE, ...e }
}
const NOV = { inicio: '2026-11-01', fim: '2026-11-30' }
const ana = (r: ReturnType<typeof calcularRentabilidadeProducao>) => r.funcionarios.find((f) => f.funcionario_id === 'f1')!

describe('fórmulas (RN-069)', () => {
  it('exemplo da diretriz: produção 10.000, custo 5.000, contribuição 5.000, margem 50%, retorno 2,0', () => {
    const r = calcularRentabilidadeProducao(entrada({ medicoes: [med('m1', {})] }), NOV)
    const a = ana(r)
    expect(a.producao).toBe(10000)
    expect(a.custo_incorrido).toBe(5000)
    expect(a.contribuicao).toBe(5000)
    expect(a.margem).toBe(50)
    expect(a.retorno_sobre_custo).toBe(2)
    expect(a.quantidades).toEqual([{ unidade: 'm²', quantidade: 100 }])
    expect(a.servicos[0]!.custo_por_unidade).toBe(50)
  })

  it('divisão por zero: sem produção não há margem; sem custo não há retorno', () => {
    expect(margemProducao(0, 0)).toBeNull()
    expect(retornoSobreCusto(1000, 0)).toBeNull()
    const r = calcularRentabilidadeProducao(entrada({ medicoes: [med('m1', { valor_calculado: 0 })] }), NOV)
    expect(ana(r).retorno_sobre_custo).toBeNull()
    expect(ana(r).margem).toBe(100)
    const semNada = r.funcionarios.find((f) => f.funcionario_id === 'f2')!
    expect(semNada.producao).toBe(0)
    expect(semNada.margem).toBeNull()
    expect(semNada.retorno_sobre_custo).toBeNull()
  })

  it('estorno (produção negativa) entra com sinal e deixa a margem indefinida', () => {
    const r = calcularRentabilidadeProducao(entrada({ medicoes: [med('m1', { valor_cobranca_calculado: 1000, valor_calculado: 600 }), med('m2', { quantidade: -20, valor_cobranca_calculado: -2000, valor_calculado: -1000 })] }), NOV)
    expect(ana(r).producao).toBe(-1000)
    expect(ana(r).custo_incorrido).toBe(-400)
    expect(ana(r).margem).toBeNull()
    expect(ana(r).retorno_sobre_custo).toBeNull()
  })

  it('só medições vigentes: corrigida, cancelada e pendente ficam fora, mas aparecem nos registros', () => {
    const r = calcularRentabilidadeProducao(
      entrada({
        medicoes: [
          med('v1', { status: 'corrigida', substituida_por_id: 'v2', valor_cobranca_calculado: 9999 }),
          med('v2', { substitui_id: 'v1', valor_cobranca_calculado: 8000, valor_calculado: 4000 }),
          med('c', { status: 'cancelada' }),
          med('p', { status: 'pendente_aprovacao' }),
        ],
      }),
      { ...NOV, funcionario_id: 'f1' },
    )
    expect(ana(r).producao).toBe(8000)
    expect(r.registros).toHaveLength(4)
    expect(r.registros.filter((x) => x.entra_no_calculo).map((x) => x.medicao_id)).toEqual(['v2'])
    expect(r.registros.find((x) => x.medicao_id === 'v1')!.motivo_fora).toBe('Substituída por uma correção')
    expect(r.registros.find((x) => x.medicao_id === 'p')!.motivo_fora).toBe('Aguardando aprovação')
    expect(r.registros[0]!.responsavel).toBe('Engenheira Fictícia')
    expect(r.registros.find((x) => x.medicao_id === 'v2')!.preco_producao).toBe(80)
  })
})

describe('custo incorrido × pagamento realizado (RN-070)', () => {
  it('o custo é da data de execução; o pagamento é outro indicador e não soma de novo', () => {
    const e = entrada({ medicoes: [med('m1', { data: '2026-11-10' })], pagamentos: [pag('p1', { periodo_inicio: '2026-11-01', periodo_fim: '2026-11-15', data_pagamento: '2026-12-02' })] })
    const nov = ana(calcularRentabilidadeProducao(e, NOV))
    expect(nov.custo_incorrido).toBe(5000)
    expect(nov.situacao_custo).toEqual({ pago: 5000, pendente: 0, em_aberto: 0 })
    expect(nov.pagamentos_realizados).toBe(0)
    const dez = ana(calcularRentabilidadeProducao(e, { inicio: '2026-12-01', fim: '2026-12-12' }))
    expect(dez.custo_incorrido).toBe(0)
    expect(dez.pagamentos_realizados).toBe(5000)
  })

  it('pendente não é pago, e a rentabilidade existe mesmo sem pagamento', () => {
    const r = calcularRentabilidadeProducao(entrada({ medicoes: [med('m1', {}), med('m2', { data: '2026-11-20' })], pagamentos: [pag('p1', { status: 'pendente', data_pagamento: undefined })] }), NOV)
    expect(ana(r).situacao_custo).toEqual({ pago: 0, pendente: 5000, em_aberto: 5000 })
    expect(ana(r).pagamentos_realizados).toBe(0)
    expect(ana(r).contribuicao).toBe(10000)
    const s = ana(r).situacao_custo
    expect(s.pago + s.pendente + s.em_aberto).toBe(ana(r).custo_incorrido)
  })

  it('itens de custo não informados ficam null, sem estimativa', () => {
    const r = calcularRentabilidadeProducao(entrada({ medicoes: [med('m1', {})] }), NOV)
    expect(r.componentes_custo).toEqual({ mao_obra_producao: 5000, encargos: null, beneficios: null, horas_extras: null, outros_atribuiveis: null })
  })
})

describe('equipe e funções (RN-071)', () => {
  it('serviço em equipe: cada pessoa recebe só a sua parte e a soma fecha com o serviço', () => {
    const r = calcularRentabilidadeProducao(entrada({ medicoes: [med('a', { quantidade: 60, valor_cobranca_calculado: 6000, valor_calculado: 3000 }), med('b', { funcionario_id: 'f2', quantidade: 40, valor_cobranca_calculado: 4000, valor_calculado: 2000 })] }), NOV)
    const soma = r.funcionarios.reduce((s, f) => s + f.producao, 0)
    expect(soma).toBe(10000)
    expect(r.resumo.producao).toBe(10000)
    expect(ana(r).producao).toBe(6000)
    expect(ana(r).participacao).toBe(60)
  })

  it('filtro por função compara só a mesma função; grupos por função fecham com o total', () => {
    const e = entrada({ medicoes: [med('a', {}), med('b', { funcionario_id: 'f2' }), med('c', { funcionario_id: 'f3', obra_id: 'o2', servico_id: 's2', quantidade: 30 })] })
    const tudo = calcularRentabilidadeProducao(e, NOV)
    expect(tudo.por_funcao.map((g) => [g.funcao, g.funcionarios])).toEqual([['Pedreiro', 1], ['Pintora', 2]])
    expect(tudo.por_funcao.reduce((s, g) => s + g.producao, 0)).toBe(tudo.resumo.producao)
    const pintoras = calcularRentabilidadeProducao(e, { ...NOV, funcao: 'Pintora' })
    expect(pintoras.funcionarios.map((f) => f.funcionario_id).sort()).toEqual(['f1', 'f2'])
    expect(pintoras.resumo.producao).toBe(20000)
  })

  it('unidades diferentes não se somam', () => {
    const r = calcularRentabilidadeProducao(entrada({ medicoes: [med('a', {}), med('c', { obra_id: 'o2', servico_id: 's2', quantidade: 30 })] }), NOV)
    expect(ana(r).quantidades).toEqual([{ unidade: 'm', quantidade: 30 }, { unidade: 'm²', quantidade: 100 }])
  })
})

describe('tempo: período, acumulado, série e comparação', () => {
  const e = entrada({
    medicoes: [
      med('s1', { data: '2026-11-02', valor_cobranca_calculado: 2500, valor_calculado: 1800 }),
      med('s2', { data: '2026-11-09', valor_cobranca_calculado: 2500, valor_calculado: 1200 }),
      med('s3', { data: '2026-11-16', valor_cobranca_calculado: 2500, valor_calculado: 1000 }),
      med('s4', { data: '2026-11-23', valor_cobranca_calculado: 2500, valor_calculado: 1000 }),
    ],
  })

  it('semana a semana reproduz a tabela da diretriz e o acumulado fecha com o total', () => {
    const r = calcularRentabilidadeProducao(e, { inicio: '2026-11-02', fim: '2026-11-29', granularidade: 'semana' })
    expect(ana(r).serie.map((p) => [p.producao, p.custo_incorrido, p.contribuicao, p.margem])).toEqual([
      [2500, 1800, 700, 28],
      [2500, 1200, 1300, 52],
      [2500, 1000, 1500, 60],
      [2500, 1000, 1500, 60],
    ])
    const ultimo = r.serie.at(-1)!
    expect(ultimo.producao_acumulada).toBe(r.resumo.producao)
    expect(ultimo.custo_acumulado).toBe(r.resumo.custo_incorrido)
    expect(ultimo.margem_acumulada).toBe(r.resumo.margem)
  })

  it('acumulado desde o início começa na primeira produção do recorte', () => {
    const r = calcularRentabilidadeProducao(e, { inicio: '2026-12-12', fim: '2026-12-12', desde_inicio: true })
    expect(r.filtro.inicio).toBe('2026-11-02')
    expect(r.resumo.producao).toBe(10000)
    expect(ana(r).inicio_participacao).toBe('2026-11-02')
  })

  it('resultado do período, acumulado e anterior são separados', () => {
    const r = calcularRentabilidadeProducao(e, { inicio: '2026-11-16', fim: '2026-11-29' })
    expect(ana(r).producao).toBe(5000)
    expect(ana(r).acumulado.producao).toBe(10000)
    expect(ana(r).anterior.producao).toBe(5000)
    expect(ana(r).anterior.margem).toBe(40)
    expect(ana(r).margem).toBe(60)
    expect(ana(r).variacao_margem).toBe(20)
    expect(r.comparacao.inicio).toBe('2026-11-02')
  })

  it('intervalos cortados pelo período ficam marcados como parciais', () => {
    const iv = intervalosDaSerie({ inicio: '2026-11-04', fim: '2026-11-30' }, 'semana')
    expect(iv[0]).toMatchObject({ chave: '2026-11-02', inicio: '2026-11-04', parcial: true })
    expect(iv.at(-1)).toMatchObject({ chave: '2026-11-30', fim: '2026-11-30', parcial: true })
    expect(iv.filter((x) => !x.parcial)).toHaveLength(3)
  })

  it('série diária cobre todos os dias, inclusive sem produção', () => {
    const r = calcularRentabilidadeProducao(e, NOV)
    expect(r.diario).toHaveLength(30)
    expect(r.diario.reduce((s, d) => s + d.producao, 0)).toBe(10000)
  })
})

describe('isolamento e base da demonstração', () => {
  it('produção de outra empresa nunca entra (RN-067)', () => {
    const intrusa = { ...obra, id: 'ox', empresa_id: 'outra-empresa' }
    const r = calcularRentabilidadeProducao(entrada({ obras: [obra, obra2, intrusa], medicoes: [med('a', {}), med('x', { obra_id: 'ox', valor_cobranca_calculado: 99999 })] }), NOV)
    expect(r.resumo.producao).toBe(10000)
  })

  it('com a base fictícia, produção e custo fecham com a análise financeira e os valores históricos', () => {
    const fin = gerarFinanceiroFicticio(base, HOJE)
    const per = { inicio: '2026-07-01', fim: '2026-12-12' }
    const comum = { origem: 'demonstracao' as const, empresa: { id: base.empresa.id, nome: base.empresa.nome }, obras: base.obras, funcionarios: base.funcionarios, servicos: base.servicos, medicoes: base.medicoes, pagamentos: base.pagamentos, hoje: HOJE }
    const prod = calcularRentabilidadeProducao({ ...comum, usuarios: base.usuarios }, per)
    const an = calcularAnaliseFinanceira({ ...comum, ...fin }, per)
    expect(prod.resumo.producao).toBe(an.resumo.receita_medida)
    expect(prod.resumo.custo_incorrido).toBe(an.resumo.custo_mao_obra)
    expect(an.resumo.lucro_bruto).toBe(121061.67)
    const somaPessoas = Math.round(prod.funcionarios.reduce((s, f) => s + Math.round(f.producao * 100), 0)) / 100
    expect(somaPessoas).toBe(prod.resumo.producao)
    // margens parecidas por construção dos preços da demonstração (D3): não há variação artificial
    const margens = prod.funcionarios.filter((f) => f.margem !== null).map((f) => f.margem!)
    expect(Math.max(...margens) - Math.min(...margens)).toBeLessThan(10)
  })
})
