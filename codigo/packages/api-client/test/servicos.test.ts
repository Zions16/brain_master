import { describe, expect, it, vi } from 'vitest'
import { criarClienteApi, criarServicos, exibirPreco, precoTexto } from '../src'

describe('Preços do catálogo', () => {
  it('preserva dez casas sem passar por ponto flutuante', () => {
    expect(precoTexto('9898989898,1234567891')).toBe('9898989898.1234567891')
    expect(exibirPreco('9898989898.1234567891')).toBe('R$ 9898989898,1234567891')
    expect(exibirPreco('15.1000000000')).toBe('R$ 15,10')
    for (const v of ['0', '1,00000000001', '-1', '1.500,90', '1e2']) expect(() => precoTexto(v)).toThrow()
  })
  it('omite o preço inalterado e exige motivo', async () => {
    const buscar = vi.fn(
      async (_url: unknown, _opts?: RequestInit) => new Response(JSON.stringify({ data: { id: 's' } }))
    )
    const api = criarServicos(criarClienteApi({ baseUrl: '/api/proxy', fetch: buscar }))
    expect(() => api.reajustar('o', 's', '99', '', ' ')).toThrow()
    expect(buscar).not.toHaveBeenCalled()
    await api.reajustar('o', 's', '', '99,021', 'Revisão')
    expect(JSON.parse(String(buscar.mock.calls[0]?.[1]?.body))).toEqual({ valor_cobranca: '99.021', motivo: 'Revisão' })
  })
})
