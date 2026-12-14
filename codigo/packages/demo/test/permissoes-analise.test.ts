import { afterAll, describe, expect, it } from 'vitest'
import type { Perfil } from '@brain-master/contracts'
import { definirSessaoDemo, demoRepository, DemoError } from '../src/repository'

const FILTRO = { inicio: '2026-10-01', fim: '2026-12-12' }
const comPerfil = (perfil: Perfil) => definirSessaoDemo(() => ({ id: `u-${perfil}`, nome: perfil, perfil }))

afterAll(() => definirSessaoDemo(() => null))

describe('análise financeira: quem pode ver (RN-033)', () => {
  it.each(['GESTOR', 'FINANCEIRO'] as Perfil[])('%s vê os números, identificados como demonstração', async (perfil) => {
    comPerfil(perfil)
    const r = await demoRepository.getAnaliseFinanceira(FILTRO)
    expect(r.origem).toBe('demonstracao')
    expect(r.resumo.impostos).toBeNull()
  })

  it.each(['ENGENHEIRO', 'FUNCIONARIO', 'COMPRAS'] as Perfil[])('%s recebe 403 e nenhum valor', async (perfil) => {
    comPerfil(perfil)
    await expect(demoRepository.getAnaliseFinanceira(FILTRO)).rejects.toMatchObject({ status: 403 })
    await expect(demoRepository.getAnaliseFinanceira(FILTRO)).rejects.toBeInstanceOf(DemoError)
  })

  it('sem sessão, nada é devolvido', async () => {
    definirSessaoDemo(() => null)
    await expect(demoRepository.getAnaliseFinanceira(FILTRO)).rejects.toMatchObject({ status: 403 })
  })
})
