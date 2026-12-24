import { describe, expect, it, vi } from 'vitest'
import { criarClienteApi, criarEquipe, dadosEquipe } from '../src'

describe('Equipe em modo API', () => {
  it('normaliza reais e recusa valores negativos ou frações de centavo', () => {
    expect(dadosEquipe(' Ana ', ' Pintora ', 'DIARIA', '95,05')).toEqual({
      nome: 'Ana',
      funcao: 'Pintora',
      tipo_pagamento: 'DIARIA',
      valor_base: 95.05,
    })
    for (const valor of ['-10', '0', '1,005', '1e3']) {
      expect(() => dadosEquipe('Ana', '', 'HORA', valor)).toThrow()
    }
  })
  it('não envia empresa, autor ou obra em uma edição de cadastro', async () => {
    const buscar = vi.fn(async (_url: unknown, _opts?: RequestInit) => new Response(JSON.stringify({ data: {} })))
    const equipe = criarEquipe(criarClienteApi({ baseUrl: '/api/proxy', fetch: buscar }))
    await equipe.editar('pessoa', dadosEquipe('Ana', 'Pintora', 'POR_PRODUCAO', ''))
    expect(buscar.mock.calls[0]?.[0]).toBe('/api/proxy/api/v1/funcionarios/pessoa')
    expect(JSON.parse(String(buscar.mock.calls[0]?.[1]?.body))).toEqual({
      nome: 'Ana',
      funcao: 'Pintora',
      tipo_pagamento: 'POR_PRODUCAO',
    })
  })
})
