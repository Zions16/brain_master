import { describe, expect, it } from 'vitest'
import { escreverFiltro, estadoPadrao, filtroDaAnalise, intervaloDoPeriodo, lerFiltro, rotuloDoTipo } from '../src/filtro-periodo'

const HOJE = '2026-12-14'
const url = (q: string) => new URLSearchParams(q)

describe('filtro de período na URL (RN-068)', () => {
  it('padrão: trimestre atual até hoje', () => {
    const e = estadoPadrao(HOJE)
    expect(e.tipo).toBe('trimestral')
    expect(intervaloDoPeriodo(e, HOJE)).toEqual({ inicio: '2026-10-01', fim: HOJE, em_andamento: true })
    expect(rotuloDoTipo(e)).toBe('4º trimestre de 2026')
  })

  it('mensal, trimestral, semestral e anual resolvem o intervalo certo', () => {
    const r = (q: string) => intervaloDoPeriodo(lerFiltro(url(q), HOJE), HOJE)
    expect(r('periodo=mensal&ano=2026&mes=2')).toEqual({ inicio: '2026-02-01', fim: '2026-02-28', em_andamento: false })
    expect(r('periodo=mensal&ano=2024&mes=2').fim).toBe('2024-02-29')
    expect(r('periodo=trimestral&ano=2026&tri=3')).toEqual({ inicio: '2026-07-01', fim: '2026-09-30', em_andamento: false })
    expect(r('periodo=semestral&ano=2026&sem=2')).toEqual({ inicio: '2026-07-01', fim: HOJE, em_andamento: true })
    expect(r('periodo=anual&ano=2025')).toEqual({ inicio: '2025-01-01', fim: '2025-12-31', em_andamento: false })
    expect(r('periodo=personalizado&de=2026-08-24&ate=2026-11-30')).toEqual({ inicio: '2026-08-24', fim: '2026-11-30', em_andamento: false })
  })

  it('valores inválidos caem no padrão sem quebrar', () => {
    const e = lerFiltro(url('periodo=xyz&ano=abc&mes=13&tri=9&cmp=qualquer'), HOJE)
    expect(e).toEqual(estadoPadrao(HOJE))
    expect(lerFiltro(url('periodo=personalizado&de=2026-12-01&ate=2026-11-01'), HOJE).tipo).toBe('trimestral')
  })

  it('escrever e ler devolvem o mesmo estado (link compartilhável)', () => {
    const e = { ...estadoPadrao(HOJE), tipo: 'mensal' as const, mes: 11, comparar: 'ano_anterior' as const, obra_id: 'obra-galpao', funcionario_id: 'f-1' }
    const q = escreverFiltro(e)
    expect(q).toBe('periodo=mensal&ano=2026&mes=11&cmp=ano_anterior&obra=obra-galpao&func=f-1')
    const lido = lerFiltro(url(q), HOJE)
    expect(filtroDaAnalise(lido, HOJE)).toEqual({ inicio: '2026-11-01', fim: '2026-11-30', obra_id: 'obra-galpao', funcionario_id: 'f-1', comparar: 'ano_anterior' })
  })
})
