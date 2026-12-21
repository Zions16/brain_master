import { expect, it } from 'vitest'
import { percentual, validarObra } from '../src'
it('distingue zero de ausência e valida o intervalo sem arredondar', () => {
  expect(percentual('0')).toBe(0)
  expect(percentual('33,25')).toBe(33.25)
  expect(percentual('100.00')).toBe(100)
  for (const n of ['', ' ', '-1', '1e2', '0.001', '100,01', '101'])
    expect(() => percentual(n)).toThrow()
})
it('normaliza a obra e rejeita datas inválidas', () => {
  expect(validarObra({ nome: ' Norte ', cidade: '' })).toEqual({ nome: 'Norte' })
  for (const data_prev_fim of ['2026-02-29', '2026-01-01', '01/10/26'])
    expect(() => validarObra({ nome: 'Sul', data_inicio: '2026-02-01', data_prev_fim })).toThrow()
})
