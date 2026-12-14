import { describe, expect, it } from 'vitest'
import type { ResumoFinanceiro } from '@brain-master/contracts'
import { calcularAnaliseFinanceira, type EntradaAnalise } from '../src/analise-financeira'
import { gerarFinanceiroFicticio } from '../src/financeiro-ficticio'
import { gerarBaseDemo } from '../src/seed'
import { blocosDespesas, composicaoCustos, degrausCascata, evolucaoPorObra, pagamentosPorStatus } from '../src/visao-financeira'

const HOJE = '2026-12-12'
const base = gerarBaseDemo(HOJE)
const fin = gerarFinanceiroFicticio(base, HOJE)
const entrada: EntradaAnalise = { origem: 'demonstracao', empresa: { id: base.empresa.id, nome: base.empresa.nome }, obras: base.obras, funcionarios: base.funcionarios, servicos: base.servicos, medicoes: base.medicoes, pagamentos: base.pagamentos, ...fin, hoje: HOJE }
const PER = { inicio: '2026-07-01', fim: HOJE }
const a = calcularAnaliseFinanceira(entrada, PER)
const cent = (v: number) => Math.round(v * 100)

describe('cascata do resultado', () => {
  it('saldos intermediários fecham com o resumo e com os números aprovados', () => {
    const { degraus, confere } = degrausCascata(a.resumo)
    expect(confere).toBe(true)
    expect(degraus.map((d) => d.chave)).toEqual(['receita', 'mao_obra', 'materiais', 'outros', 'lucro_bruto', 'administrativas', 'operacionais', 'resultado'])
    const bruto = degraus.find((d) => d.chave === 'lucro_bruto')!
    expect(bruto.ate).toBe(121061.67) // valor histórico aprovado
    expect(degraus.at(-1)!.ate).toBe(a.resumo.resultado_antes_impostos)
    // cada dedução começa onde a anterior terminou
    for (let i = 1; i < degraus.length; i++) if (degraus[i]!.tipo === 'deducao') expect(degraus[i]!.de).toBe(degraus[i - 1]!.ate)
  })

  it('exemplo manual, com resultado negativo e sem impostos', () => {
    const s = { receita_medida: 1000, custo_mao_obra: 400, custo_materiais: 300, custo_outros_diretos: 100, custos_diretos: 800, lucro_bruto: 200, despesas_administrativas: 150, despesas_operacionais: 100, resultado_antes_impostos: -50 } as ResumoFinanceiro
    const { degraus, confere } = degrausCascata(s)
    expect(confere).toBe(true)
    expect(degraus.map((d) => [d.de, d.ate])).toEqual([[0, 1000], [1000, 600], [600, 300], [300, 200], [0, 200], [200, 50], [50, -50], [0, -50]])
    expect(degrausCascata({ ...s, resultado_antes_impostos: -40 }).confere).toBe(false)
  })
})

describe('despesas, custos e pagamentos', () => {
  it('mapa de blocos: soma das subcategorias = total do painel, sem repetir valor', () => {
    const { blocos, total, confere } = blocosDespesas(a.painel_despesas)
    expect(confere).toBe(true)
    expect(total).toBe(a.painel_despesas.total)
    for (const b of blocos) expect(b.filhos.reduce((t, f) => t + cent(f.valor), 0)).toBe(cent(b.valor))
    const adm = blocos.find((b) => b.categoria === 'administrativa')!
    expect(adm.valor).toBe(a.resumo.despesas_administrativas)
  })

  it('composição dos custos = custos diretos', () => {
    const { partes, confere } = composicaoCustos(a.resumo)
    expect(confere).toBe(true)
    expect(partes.map((p) => p.chave)).toEqual(['mao-de-obra', 'materiais', 'outros'])
  })

  it('pagamentos por status: pago + pendente = total; atraso não é inventado', () => {
    const st = pagamentosPorStatus(a.pagamentos)
    expect(st.confere).toBe(true)
    expect(st.pago.valor).toBe(a.resumo.pagamentos_realizados)
    expect(st.pendente.valor).toBe(a.resumo.pagamentos_pendentes)
    expect(st.atrasado).toBeNull()
    expect(st.pago.qtd + st.pendente.qtd).toBe(a.pagamentos.historico.length)
  })

  it('séries mensais: partes somam o total de cada mês', () => {
    for (const m of a.mensal) {
      expect(cent(m.custo_mao_obra) + cent(m.custo_materiais) + cent(m.custo_outros_diretos)).toBe(cent(m.custos_diretos))
      expect(cent(m.despesas_administrativas) + cent(m.despesas_operacionais)).toBe(cent(m.despesas_indiretas))
    }
  })
})

describe('obras', () => {
  it('evolução por obra: soma das obras em cada mês = série da empresa; soma dos meses = obra', () => {
    for (const campo of ['lucro_bruto', 'receita_medida', 'custos_diretos'] as const) {
      const ev = evolucaoPorObra(a, campo)
      expect(ev.confere).toBe(true)
    }
    for (const o of a.obras) {
      const soma = a.mensal_obras.filter((x) => x.obra_id === o.obra_id).reduce((t, x) => t + cent(x.lucro_bruto), 0)
      expect(soma).toBe(cent(o.lucro_bruto))
    }
  })
})

describe('isolamento entre empresas (RN-067)', () => {
  it('despesa e custo de outra empresa não entram no mapa de blocos nem na cascata', () => {
    const d0 = fin.despesas[0]!
    const intrusa = { ...d0, id: 'intrusa', empresa_id: 'outra-empresa', competencia: '2026-10-10', valor: 99999, obra_id: undefined }
    const b = calcularAnaliseFinanceira({ ...entrada, despesas: [...fin.despesas, intrusa] }, PER)
    expect(b.painel_despesas.total).toBe(a.painel_despesas.total)
    expect(blocosDespesas(b.painel_despesas).total).toBe(blocosDespesas(a.painel_despesas).total)
    expect(degrausCascata(b.resumo).degraus.at(-1)!.ate).toBe(a.resumo.resultado_antes_impostos)
  })
})
