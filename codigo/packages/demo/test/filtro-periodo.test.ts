import { describe, expect, it } from 'vitest'
import { escreverFiltro, estadoPadrao, filtroDaAnalise, filtroDaProducao, intervaloDoPeriodo, lerFiltro, rotuloDoTipo } from '../src/filtro-periodo'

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

describe('diário, semanal, acumulado e função', () => {
  it('diário é um dia; semanal vai de segunda a domingo e para em hoje', () => {
    const d = lerFiltro(url('periodo=diario&dia=2026-12-03'), HOJE)
    expect(intervaloDoPeriodo(d, HOJE)).toEqual({ inicio: '2026-12-03', fim: '2026-12-03', em_andamento: false })
    expect(rotuloDoTipo(d)).toBe('dia 03/12/2026')
    const s = lerFiltro(url('periodo=semanal&dia=2026-12-10'), HOJE)
    expect(intervaloDoPeriodo(s, HOJE)).toEqual({ inicio: '2026-12-07', fim: '2026-12-13', em_andamento: false })
    const atual = lerFiltro(url('periodo=semanal&dia=2026-12-14'), HOJE)
    expect(intervaloDoPeriodo(atual, HOJE)).toEqual({ inicio: '2026-12-14', fim: HOJE, em_andamento: true })
  })

  it('dia no futuro ou inválido volta para hoje', () => {
    expect(lerFiltro(url('periodo=diario&dia=2027-01-01'), HOJE).dia).toBe(HOJE)
    expect(lerFiltro(url('periodo=diario&dia=ontem'), HOJE).dia).toBe(HOJE)
  })

  it('acumulado pede ao cálculo para começar na primeira produção', () => {
    const e = lerFiltro(url('periodo=acumulado&func=f1'), HOJE)
    expect(filtroDaAnalise(e, HOJE)).toMatchObject({ desde_inicio: true, fim: HOJE, funcionario_id: 'f1' })
    expect(escreverFiltro(e)).toBe('periodo=acumulado&func=f1')
  })

  it('função vai na URL e só no filtro da produção', () => {
    const e = lerFiltro(url('periodo=mensal&ano=2026&mes=11&funcao=Pedreiro'), HOJE)
    expect(filtroDaProducao(e, HOJE)).toMatchObject({ inicio: '2026-11-01', fim: '2026-11-30', funcao: 'Pedreiro' })
    expect(filtroDaAnalise(e, HOJE)).not.toHaveProperty('funcao')
    expect(lerFiltro(url(escreverFiltro(e)), HOJE)).toEqual(e)
  })
})
