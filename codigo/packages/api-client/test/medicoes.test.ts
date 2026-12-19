import { expect, it } from 'vitest'
import { quantidadeMedida } from '../src'
it('não arredonda quantidade inválida', () => {
  expect(quantidadeMedida('0,000001')).toBe(0.000001)
  expect(quantidadeMedida('99999')).toBe(99999)
  for (const n of ['0', '-2', '1e2', '99999.1', '1.1234567'])
    expect(() => quantidadeMedida(n)).toThrow()
})
