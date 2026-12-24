import { periodoCaixa, movimentoCaixa } from '../src'
import { expect, it } from 'vitest'
import { resultadoObras, moeda, valorEmCentavos, type LancamentoFinanceiro } from '../src'
const obras = ['a', 'b', 'c'].map((id) => ({
  id,
  total_cobranca_producao: 10,
  total_custo_producao: 4,
}))
const item: LancamentoFinanceiro = {
  id: '1',
  obra_id: null,
  categoria: 'administrativa',
  centavos: 100,
  competencia: '2026-01-01',
  vencimento: '2026-02-01',
  baixa: '2026-02-05',
  descricao: 'Teste',
}
it('rateia por categoria e fecha os centavos mesmo com empate', () => {
  const r = resultadoObras(obras, [item])
  expect(r.obras.map((o) => Number(o.administrativa))).toEqual([34, 33, 33])
  expect(moeda(r.obras[0]!.resultado)).toBe('R$ 5,66')
  expect(r.obras[0]!.margem).toBe('60,0%')
  expect(Number(resultadoObras([], [item]).semRateio)).toBe(100)
})
it('separa competência, faturamento e caixa sem repetir baixas', () => {
  const r = resultadoObras(obras, [
    item,
    { ...item, id: '2', obra_id: 'b', categoria: 'material', baixa: null },
    { ...item, id: '3', obra_id: 'a', categoria: 'fatura', centavos: 220 },
  ])
  expect(Number(r.pagar)).toBe(100)
  expect(Number(r.recebido)).toBe(220)
  expect(Number(r.obras[1]!.custo)).toBe(500)
  expect(
    r.meses.map(([k, m]) => [
      k,
      Number(m.entradas - m.saidas),
      Number(m.despesas),
      Number(m.emitido),
    ])
  ).toEqual([
    ['2026-02', 120, 0, 0],
    ['2026-01', 0, 200, 220],
  ])
  expect(valorEmCentavos('10,01')).toBe(1001)
  for (const v of ['0', '1,234', '-1', '1e2']) expect(() => valorEmCentavos(v)).toThrow()
})
it('lança pagamentos em caixa sem repetir mão de obra no resultado', () => {
  const r = resultadoObras(obras, [item], [{ dia: '2026-02-15', centavos: '12345' }])
  expect(moeda(r.saldo)).toBe('−R$ 124,45')
  expect(Number(r.meses[0]![1].saidas)).toBe(12445)
  expect(r.obras).toEqual(resultadoObras(obras, [item]).obras)
})
it('não estima impostos e distingue competência e pagamento', () => {
  expect(resultadoObras(obras, []).impostos).toBeNull()
  const r = resultadoObras(obras, [
    { ...item, categoria: 'imposto' },
    { ...item, id: '2', obra_id: 'a', categoria: 'imposto', baixa: null },
  ])
  expect(Number(r.impostos)).toBe(200)
  expect(Number(r.impostoEmpresa)).toBe(100)
  expect(Number(r.obras[0]!.imposto)).toBe(100)
  expect(Number(r.resultadoEmpresa)).toBe(1800)
  expect(Number(r.meses[1]![1].impostos)).toBe(200)
  expect(Number(r.saidas)).toBe(100)
  expect(Number(r.pagar)).toBe(100)
})
it('compara períodos inclusivos, trata ano bissexto e datas inválidas', () => {
  const p = periodoCaixa('2026-05-02', '2026-02-30', '2026-05-02', false)
  expect([p.de, p.ate, p.anteriorDe, p.anteriorAte]).toEqual([
    '2026-04-01',
    '2026-05-02',
    '2026-02-28',
    '2026-03-31',
  ])
  expect(periodoCaixa('2024-03-01', '2024-02-29', '2024-02-29', true).anteriorDe).toBe('2023-02-28')
  const x = movimentoCaixa(
    [item, { ...item, baixa: null }],
    [
      { dia: '2026-02-01', centavos: '200' },
      { dia: '2026-02-06', centavos: '1000' },
    ],
    '2026-02-01',
    '2026-02-05'
  )
  expect(Number(x.saldo)).toBe(-300)
})
