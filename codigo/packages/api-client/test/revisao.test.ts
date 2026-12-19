import { it, expect } from 'vitest'
import { prepararRevisao } from '../src'
it('soma adiantamento e desconto em centavos e impede líquido zero', () => {
  const previa = {
    funcionarios: [{ funcionario_id: 'a', nome: 'Ana', bruto: '1.00', obras: [] }],
    total_bruto: '1.00',
  }
  const fazer = (desconto: string, motivo = 'Vale') =>
    prepararRevisao(previa, 'empresa', {
      a: { conta_id: 'x', desconto, adiantamento: '0,20', motivo },
    })
  expect(fazer('0,10').itens[0]).toMatchObject({ desconto: '0.30', adiantamento: '0.20' })
  for (const n of ['-1', '0.801', '0.80', '1e3']) expect(() => fazer(n)).toThrow()
  expect(() => fazer('', ' ')).toThrow()
})
