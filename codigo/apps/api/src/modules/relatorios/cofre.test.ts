import { it, expect, vi, afterEach } from 'vitest'
import { randomBytes } from 'node:crypto'
import { proteger, abrir } from './cofre'
afterEach(() => {
  vi.unstubAllEnvs()
})
it('recusa chave ausente, adulteração e troca de empresa', () => {
  vi.stubEnv('FOLHA_CHAVE_V1', '')
  expect(() => proteger('A', 'teste')).toThrow()
  vi.stubEnv('FOLHA_CHAVE_V1', randomBytes(32).toString('hex'))
  const a = proteger('A', '00001234'),
    b = proteger('A', '00001234')
  expect(a.protegido).not.toBe(b.protegido)
  expect(a.indice_conta).toBe(b.indice_conta)
  expect(abrir('A', a.protegido)).toBe('00001234')
  expect(() => abrir('B', a.protegido)).toThrow()
  expect(() => abrir('A', a.protegido.slice(0, -3))).toThrow()
})
