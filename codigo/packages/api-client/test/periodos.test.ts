import { it, expect } from 'vitest'
import { periodosFolha } from '../src'
it('fecha quinzenas inclusive no dia bissexto', () => {
  expect(periodosFolha('2028-02', 'quinzenal').map((p) => p.rotulo)).toEqual([
    '01/02/2028 a 15/02/2028',
    '16/02/2028 a 29/02/2028',
  ])
})
it('atribui a semana ao mês da segunda-feira', () => {
  expect(periodosFolha('2026-12', 'semanal').at(-1)?.rotulo).toBe('28/12/2026 a 03/01/2027')
  expect(periodosFolha('2027-01', 'semanal')[0]?.valor).toBe('2027-01-04')
})
