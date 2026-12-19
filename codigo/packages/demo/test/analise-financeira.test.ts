import { describe, expect, it } from 'vitest'
import { calcularAnaliseFinanceira, distribuir, FiltroInvalidoError, menosUmAno, pagamentosUnicos, statusDespesa, type DespesaEntrada, type EntradaAnalise } from '../src/analise-financeira'
import { gerarFinanceiroFicticio } from '../src/financeiro-ficticio'
import { gerarBaseDemo } from '../src/seed'
import type { Medicao, Pagamento } from '../src/types'

const HOJE = '2026-12-12'
const base = gerarBaseDemo(HOJE)
const obra = { ...base.obras[0]!, id: 'o1', nome: 'Obra Um', valor_contrato: 100_000 }
const obra2 = { ...base.obras[1]!, id: 'o2', nome: 'Obra Dois', valor_contrato: 50_000 }
const f1 = { ...base.funcionarios[0]!, id: 'f1', nome: 'Ana' }
const f2 = { ...base.funcionarios[1]!, id: 'f2', nome: 'Bruno' }
const serv = { ...base.servicos[0]!, id: 's1', obra_id: 'o1', unidade_medida: 'M2' as const }

function med(id: string, extra: Partial<Medicao>): Medicao {
  return { id, numero: 1, obra_id: 'o1', funcionario_id: 'f1', servico_id: 's1', quantidade: 1, valor_unitario: 10, valor_calculado: 10, valor_cobranca_calculado: 20, data: '2026-11-10', medido_por: 'u', status: 'ativa', created_at: '2026-11-10T10:00:00', ...extra }
}
function pag(id: string, extra: Partial<Pagamento>): Pagamento {
  return { id, obra_id: 'o1', funcionario_id: 'f1', periodo_inicio: '2026-11-01', periodo_fim: '2026-11-15', valor_total: 100, total_medicoes: 1, status: 'realizado', data_pagamento: '2026-11-20', created_at: '2026-11-16T10:00:00', ...extra }
}
function entrada(e: Partial<EntradaAnalise>): EntradaAnalise {
  return { origem: 'demonstracao', empresa: { id: base.empresa.id, nome: 'Empresa' }, obras: [obra, obra2], funcionarios: [f1, f2], servicos: [serv], medicoes: [], pagamentos: [], custos: [], despesas: [], faturas: [], hoje: HOJE, ...e }
}
function desp(id: string, extra: Partial<DespesaEntrada>): DespesaEntrada {
  return { id, empresa_id: base.empresa.id, categoria: 'administrativa', subcategoria: 'Escritório', descricao: 'escritório', valor: 300, competencia: '2026-11-05', vencimento: '2026-11-05', data_pagamento: '2026-11-05', fornecedor: 'Fornecedor X', responsavel: 'Ana', comprovante: null, ...extra }
}
const NOV = { inicio: '2026-11-01', fim: '2026-11-30' }

describe('medições vigentes (RN-061)', () => {
  it('soma só a última versão aprovada de uma cadeia corrigida', () => {
    const r = calcularAnaliseFinanceira(entrada({
      medicoes: [
        med('v1', { status: 'corrigida', substituida_por_id: 'v2', quantidade: 10, valor_calculado: 280, valor_cobranca_calculado: 520 }),
        med('v2', { status: 'corrigida', substitui_id: 'v1', substituida_por_id: 'v3', quantidade: 12, valor_calculado: 336, valor_cobranca_calculado: 624 }),
        med('v3', { status: 'ativa', substitui_id: 'v2', quantidade: 11, valor_calculado: 308, valor_cobranca_calculado: 572 }),
      ],
    }), NOV)
    expect(r.resumo.receita_medida).toBe(572)
    expect(r.resumo.custo_mao_obra).toBe(308)
    expect(r.funcionarios[0]!.servicos[0]!.quantidade).toBe(11)
  })

  it('ignora pendentes, canceladas e uma versão ativa que já tem substituta', () => {
    const r = calcularAnaliseFinanceira(entrada({
      medicoes: [
        med('a', { status: 'pendente_aprovacao' }),
        med('b', { status: 'cancelada' }),
        med('c', { status: 'ativa', substituida_por_id: 'd' }),
        med('d', { status: 'ativa', valor_cobranca_calculado: 50 }),
      ],
    }), NOV)
    expect(r.resumo.receita_medida).toBe(50)
  })
})

describe('pagamentos (RN-062)', () => {
  it('não conta o mesmo pagamento duas vezes nem cancelados', () => {
    const p = pag('p1', {})
    const { lista, duplicados } = pagamentosUnicos([p, { ...p }, pag('p2', {}), pag('p3', { status: 'cancelado' })])
    expect(lista).toHaveLength(1)
    expect(duplicados).toBe(2)
    const r = calcularAnaliseFinanceira(entrada({ pagamentos: [p, { ...p }, pag('p2', {}), pag('p3', { status: 'cancelado' })] }), NOV)
    expect(r.resumo.pagamentos_realizados).toBe(100)
    expect(r.pagamentos.duplicados_ignorados).toBe(2)
  })

  it('pendente nunca conta como realizado; realizado vale pela data do pagamento', () => {
    const r = calcularAnaliseFinanceira(entrada({
      pagamentos: [
        pag('p1', { status: 'pendente', data_pagamento: undefined, valor_total: 70, periodo_inicio: '2026-11-16', periodo_fim: '2026-11-30' }),
        pag('p2', { data_pagamento: '2026-12-02', valor_total: 40, periodo_inicio: '2026-10-16', periodo_fim: '2026-10-31' }),
        pag('p3', { valor_total: 100 }),
      ],
    }), NOV)
    expect(r.resumo.pagamentos_realizados).toBe(100)
    expect(r.resumo.pagamentos_pendentes).toBe(70)
    expect(r.pagamentos.qtd_pago).toBe(1)
    expect(r.pagamentos.qtd_pendente).toBe(1)
  })
})

describe('resultado', () => {
  const e = entrada({
    medicoes: [med('m1', { valor_calculado: 400, valor_cobranca_calculado: 1000 }), med('m2', { obra_id: 'o2', funcionario_id: 'f2', valor_calculado: 300, valor_cobranca_calculado: 1000 })],
    custos: [
      { id: 'c1', data: '2026-11-15', obra_id: 'o1', categoria: 'material', descricao: 'x', valor: 150 },
      { id: 'c2', data: '2026-11-15', obra_id: 'o1', categoria: 'outros', descricao: 'y', valor: 50 },
      { id: 'c3', data: '2026-10-15', obra_id: 'o1', categoria: 'material', descricao: 'fora', valor: 999 },
    ],
    despesas: [desp('d1', {})],
    faturas: [{ id: 'f', obra_id: 'o1', competencia: '2026-10-01', emitida_em: '2026-11-05', valor: 800, recebida_em: '2026-12-03' }],
  })

  it('lucro bruto, despesas, lucro líquido e margens', () => {
    const r = calcularAnaliseFinanceira(e, NOV).resumo
    expect(r.receita_contratada).toBe(150_000)
    expect(r.receita_medida).toBe(2000)
    expect(r.custos_diretos).toBe(900)
    expect(r.lucro_bruto).toBe(1100)
    expect(r.despesas_indiretas).toBe(300)
    expect(r.resultado_antes_impostos).toBe(800)
    expect(r.margem_bruta).toBe(55)
    expect(r.margem_antes_impostos).toBe(40)
    expect(r.receita_faturada).toBe(800)
    expect(r.receita_recebida).toBe(0)
  })

  it('filtro por obra rateia as despesas pela receita', () => {
    const r = calcularAnaliseFinanceira(e, { ...NOV, obra_id: 'o1' })
    expect(r.valores_rateados).toBe(true)
    expect(r.resumo.receita_contratada).toBe(100_000)
    expect(r.resumo.despesas_indiretas).toBe(150)
    expect(r.resumo.resultado_antes_impostos).toBe(1000 - 600 - 150)
  })

  it('funcionário: contribuição bruta estimada, sem contrato e sem chamar de lucro líquido', () => {
    const r = calcularAnaliseFinanceira(e, { ...NOV, funcionario_id: 'f1' })
    expect(r.resumo.receita_contratada).toBeNull()
    const ana = r.funcionarios.find((x) => x.funcionario_id === 'f1')!
    expect(ana.receita_atribuida).toBe(1000)
    expect(ana.custo_mao_obra).toBe(400)
    expect(ana.custos_diretos_alocados).toBe(200)
    expect(ana.contribuicao_bruta).toBe(400)
    expect(r.funcionarios).toHaveLength(1)
  })

  it('custo, despesa e fatura repetidos (mesmo id) entram uma vez só', () => {
    const repetida = { ...e, custos: [...e.custos, e.custos[0]!], despesas: [...e.despesas, e.despesas[0]!], faturas: [...e.faturas, e.faturas[0]!] }
    const r = calcularAnaliseFinanceira(repetida, NOV)
    expect(r.resumo.custo_materiais).toBe(150)
    expect(r.resumo.despesas_indiretas).toBe(300)
    expect(r.resumo.receita_faturada).toBe(800)
    expect(r.lancamentos.filter((l) => l.id === 'c1')).toHaveLength(1)
  })

  it('receita contratada é a soma dos contratos e não muda com faturas recebidas', () => {
    const dez = { inicio: '2026-12-01', fim: '2026-12-31' }
    const r = calcularAnaliseFinanceira(e, dez).resumo
    expect(r.receita_recebida).toBe(800)
    expect(r.receita_contratada).toBe(150_000)
    const semFatura = calcularAnaliseFinanceira({ ...e, faturas: [] }, dez).resumo
    expect(semFatura.receita_recebida).toBe(0)
    expect(semFatura.receita_contratada).toBe(150_000)
  })

  it('marca o mês incompleto como parcial, sem mudar os valores', () => {
    const r = calcularAnaliseFinanceira(e, { inicio: '2026-10-01', fim: '2026-11-12' })
    expect(r.mensal.map((m) => [m.parcial, m.dias_considerados, m.dias_no_mes])).toEqual([
      [false, 31, 31],
      [true, 12, 30],
    ])
    const soNov = calcularAnaliseFinanceira(e, { inicio: '2026-11-01', fim: '2026-11-12' }).resumo
    expect(r.mensal[1]!.receita_medida).toBe(soNov.receita_medida)
  })

  it('comparação com o mesmo período do ano anterior', () => {
    const r = calcularAnaliseFinanceira(e, { ...NOV, comparar: 'ano_anterior' })
    expect(r.comparacao.tipo).toBe('ano_anterior')
    expect([r.comparacao.inicio, r.comparacao.fim]).toEqual(['2025-11-01', '2025-11-30'])
    expect(r.comparacao.resumo.receita_medida).toBe(0)
    expect(menosUmAno('2028-02-29')).toBe('2027-02-28')
  })

  it('despesa entra pela competência; o pagamento posterior não soma de novo', () => {
    const pagaEmDez = { ...e, despesas: [desp('d1', { vencimento: '2026-12-10', data_pagamento: '2026-12-10' })] }
    expect(calcularAnaliseFinanceira(pagaEmDez, NOV).resumo.despesas_indiretas).toBe(300)
    expect(calcularAnaliseFinanceira(pagaEmDez, { inicio: '2026-12-01', fim: '2026-12-31' }).resumo.despesas_indiretas).toBe(0)
  })

  it('administrativas + operacionais = indiretas; impostos nunca são estimados', () => {
    const duas = { ...e, despesas: [desp('d1', {}), desp('d2', { categoria: 'operacional', valor: 100 })] }
    const r = calcularAnaliseFinanceira(duas, NOV).resumo
    expect([r.despesas_administrativas, r.despesas_operacionais, r.despesas_indiretas]).toEqual([300, 100, 400])
    expect(r.impostos).toBeNull()
    expect(r.resultado_antes_impostos).toBe(r.lucro_bruto - 400)
  })

  it('despesa ligada a uma obra vai inteira para ela; a da empresa é rateada', () => {
    const ligadas = { ...e, despesas: [desp('d1', {}), desp('d2', { obra_id: 'o2', valor: 100 })] }
    const r = calcularAnaliseFinanceira(ligadas, NOV)
    expect(r.obras.find((o) => o.obra_id === 'o1')!.despesas_atribuidas).toBe(150)
    expect(r.obras.find((o) => o.obra_id === 'o2')!.despesas_atribuidas).toBe(250)
    expect(calcularAnaliseFinanceira(ligadas, { ...NOV, obra_id: 'o2' }).resumo.despesas_indiretas).toBe(250)
  })

  it('comparação usa o período anterior de mesmo tamanho', () => {
    const r = calcularAnaliseFinanceira(e, NOV)
    expect(r.comparacao.fim).toBe('2026-10-31')
    expect(r.comparacao.inicio).toBe('2026-10-02')
    expect(r.comparacao.resumo.custo_materiais).toBe(999)
  })
})

describe('isolamento entre empresas (RN-067)', () => {
  it('descarta obra, funcionário, medição, pagamento, custo e despesa de outra empresa', () => {
    const outraObra = { ...obra, id: 'x1', empresa_id: 'outra', valor_contrato: 999_999 }
    const outroFunc = { ...f1, id: 'fx', empresa_id: 'outra' }
    const limpa = entrada({ medicoes: [med('m1', { valor_calculado: 400, valor_cobranca_calculado: 1000 })] })
    const suja = entrada({
      obras: [obra, obra2, outraObra],
      funcionarios: [f1, f2, outroFunc],
      medicoes: [...limpa.medicoes, med('mx', { obra_id: 'x1', funcionario_id: 'fx', valor_calculado: 5000, valor_cobranca_calculado: 9000 }), med('my', { funcionario_id: 'fx', valor_cobranca_calculado: 7000 })],
      pagamentos: [pag('px', { obra_id: 'x1', funcionario_id: 'fx', valor_total: 5000 })],
      custos: [{ id: 'cx', data: '2026-11-15', obra_id: 'x1', categoria: 'material', descricao: 'x', valor: 800 }],
      despesas: [desp('dx', { empresa_id: 'outra', valor: 700 })],
    })
    const a = calcularAnaliseFinanceira(limpa, NOV)
    const b = calcularAnaliseFinanceira(suja, NOV)
    expect(b.resumo).toEqual(a.resumo)
    expect(b.opcoes.obras.map((o) => o.id)).not.toContain('x1')
    expect(b.funcionarios.map((f) => f.funcionario_id)).not.toContain('fx')
    expect(b.despesas).toHaveLength(0)
    expect(() => calcularAnaliseFinanceira(suja, { ...NOV, obra_id: 'x1' })).toThrow(FiltroInvalidoError)
  })
})

describe('despesas e rateio', () => {
  it('distribuir não perde nem cria centavo', () => {
    const r = distribuir(1000, new Map([['a', 1], ['b', 1], ['c', 1]]))
    expect(Array.from(r.values()).reduce((s, v) => s + v, 0)).toBe(1000)
    expect(distribuir(500, new Map([['a', 0]])).size).toBe(0)
  })

  it('status: paga, a pagar e atrasada pela data de hoje', () => {
    expect(statusDespesa({ vencimento: '2026-12-01', data_pagamento: '2026-12-01' }, HOJE)).toBe('paga')
    expect(statusDespesa({ vencimento: '2026-12-20' }, HOJE)).toBe('a_pagar')
    expect(statusDespesa({ vencimento: '2026-12-01' }, HOJE)).toBe('atrasada')
  })
})

describe('precisão', () => {
  it('soma em centavos sem erro de ponto flutuante e quantidade com 6 casas', () => {
    const r = calcularAnaliseFinanceira(entrada({
      medicoes: [
        med('a', { quantidade: 0.333333, valor_calculado: 0.1, valor_cobranca_calculado: 0.1 }),
        med('b', { quantidade: 0.333333, valor_calculado: 0.2, valor_cobranca_calculado: 0.2 }),
        med('c', { quantidade: 0.333334, valor_calculado: 0.7, valor_cobranca_calculado: 0.7 }),
      ],
    }), NOV)
    expect(r.resumo.receita_medida).toBe(1)
    expect(r.funcionarios[0]!.servicos[0]!.quantidade).toBe(1)
  })
})

describe('filtro', () => {
  it('recusa período invertido, datas inválidas e ids desconhecidos', () => {
    expect(() => calcularAnaliseFinanceira(entrada({}), { inicio: '2026-12-01', fim: '2026-11-01' })).toThrow(FiltroInvalidoError)
    expect(() => calcularAnaliseFinanceira(entrada({}), { inicio: '01/11/2026', fim: '2026-11-30' })).toThrow(FiltroInvalidoError)
    expect(() => calcularAnaliseFinanceira(entrada({}), { ...NOV, obra_id: 'x' })).toThrow(FiltroInvalidoError)
    expect(() => calcularAnaliseFinanceira(entrada({}), { ...NOV, funcionario_id: 'x' })).toThrow(FiltroInvalidoError)
  })
})

describe('base fictícia completa', () => {
  const e: EntradaAnalise = { origem: 'demonstracao', empresa: { id: base.empresa.id, nome: base.empresa.nome }, obras: base.obras, funcionarios: base.funcionarios, servicos: base.servicos, medicoes: base.medicoes, pagamentos: base.pagamentos, ...gerarFinanceiroFicticio(base, HOJE) }
  const r = calcularAnaliseFinanceira(e, { inicio: '2026-07-01', fim: HOJE })
  const c = (v: number) => Math.round(v * 100)

  it('obras, meses e funcionários fecham com o resumo', () => {
    expect(r.obras.reduce((s, o) => s + c(o.valor_medido), 0)).toBe(c(r.resumo.receita_medida))
    expect(r.mensal.reduce((s, m) => s + c(m.receita_medida), 0)).toBe(c(r.resumo.receita_medida))
    expect(r.mensal.reduce((s, m) => s + c(m.resultado_antes_impostos), 0)).toBe(c(r.resumo.resultado_antes_impostos))
    expect(r.funcionarios.reduce((s, f) => s + c(f.receita_atribuida), 0)).toBe(c(r.resumo.receita_medida))
    expect(r.pagamentos.historico.filter((p) => p.status === 'realizado').reduce((s, p) => s + c(p.valor), 0)).toBe(c(r.resumo.pagamentos_realizados))
  })

  it('recebido ≤ faturado ≤ medido e margens plausíveis', () => {
    expect(r.resumo.receita_recebida).toBeLessThanOrEqual(r.resumo.receita_faturada)
    expect(r.resumo.receita_faturada).toBeLessThanOrEqual(r.resumo.receita_medida)
    expect(r.resumo.margem_bruta!).toBeGreaterThan(0)
    expect(r.resumo.resultado_antes_impostos).toBeLessThan(r.resumo.lucro_bruto)
  })

  it('valores históricos não mudaram com o detalhamento das despesas', () => {
    expect(r.resumo.lucro_bruto).toBe(121_061.67)
    expect(r.resumo.despesas_indiretas).toBe(86_800)
    expect(r.resumo.resultado_antes_impostos).toBe(34_261.67)
    expect(r.resumo.margem_antes_impostos).toBe(6)
  })

  it('reconciliação: categorias, obras, painel de despesas e mão de obra fecham com o resumo', () => {
    const s = r.resumo
    expect(c(s.despesas_administrativas) + c(s.despesas_operacionais)).toBe(c(s.despesas_indiretas))
    expect(c(s.lucro_bruto) - c(s.despesas_indiretas)).toBe(c(s.resultado_antes_impostos))
    expect(r.obras.reduce((t, o) => t + c(o.despesas_atribuidas), 0)).toBe(c(s.despesas_indiretas))
    expect(r.obras.reduce((t, o) => t + c(o.resultado_apos_despesas), 0)).toBe(c(s.resultado_antes_impostos))
    expect(c(r.painel_despesas.total)).toBe(c(s.despesas_indiretas))
    expect(r.painel_despesas.por_categoria.reduce((t, g) => t + c(g.valor), 0)).toBe(c(s.despesas_indiretas))
    expect(c(r.painel_despesas.pago) + c(r.painel_despesas.pendente)).toBe(c(r.painel_despesas.total))
    expect(r.mao_obra.reduce((t, l) => t + c(l.valor_produzido), 0)).toBe(c(s.custo_mao_obra))
    for (const l of r.mao_obra) expect(c(l.valor_pago) + c(l.valor_pendente) + c(l.valor_em_aberto)).toBe(c(l.valor_produzido))
    expect(r.despesas.some((d) => d.status === 'atrasada')).toBe(true)
    expect(r.despesas.every((d) => d.fornecedor.includes('(fictício)') && d.comprovante === null)).toBe(true)
  })

  it('a correção de medições da base não infla a receita', () => {
    const vigentes = base.medicoes.filter((m) => m.status === 'ativa' && !m.substituida_por_id && m.data >= '2026-07-01')
    expect(c(r.resumo.receita_medida)).toBe(vigentes.reduce((s, m) => s + c(m.valor_cobranca_calculado), 0))
    expect(base.medicoes.some((m) => m.status === 'corrigida')).toBe(true)
  })
})
