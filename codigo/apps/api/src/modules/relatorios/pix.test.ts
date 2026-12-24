import { it, expect } from 'vitest'
import { pix } from './pix'
it('valida os cinco formatos Pix', () => {
  for (const [tipo, valor] of [
    ['CPF', '52998224725'],
    ['CNPJ', '11222333000181'],
    ['Telefone', '+5581999999999'],
    ['E-mail', 'teste@example.org'],
    ['Aleatória', '123e4567-e89b-42d3-a456-426655440000'],
  ]) {
    expect(pix.safeParse({ tipo, valor }).success).toBe(true)
    expect(pix.safeParse({ tipo, valor: '11111111111' }).success).toBe(false)
  }
})
