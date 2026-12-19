import { expect, it } from 'vitest'
import { percentual } from '../src'
it('distingue zero de ausência e valida o intervalo sem arredondar', () => {
  expect(percentual('0')).toBe(0)
  expect(percentual('33,25')).toBe(33.25)
  expect(percentual('100.00')).toBe(100)
  for (const n of ['', ' ', '-1', '1e2', '0.001', '100,01', '101'])
    expect(() => percentual(n)).toThrow()
})
