// Auditoria financeira (Entrega D): telas diferentes, mesmo período → mesmos números.
// Painel do gestor, painel financeiro, relatório, análise financeira e rentabilidade
// por funcionário calculam por caminhos próprios; aqui se confere que fecham entre si.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { definirSessaoDemo, demoRepository } from '../src/repository'
import { addDays, hojeISO } from '../src/dates'

const centavos = (v: number) => Math.round(v * 100)

beforeAll(() => definirSessaoDemo(() => ({ id: 'u-GESTOR', nome: 'Gestor', perfil: 'GESTOR' })))
afterAll(() => definirSessaoDemo(() => null))

describe('reconciliação entre telas', () => {
  const hoje = hojeISO()
  const periodo = { inicio: addDays(hoje, -120), fim: hoje }

  it('relatório × análise: custo da mão de obra e receita medida', async () => {
    const rel = await demoRepository.getRelatorio(periodo)
    const an = await demoRepository.getAnaliseFinanceira(periodo)
    expect(an.resumo.custo_mao_obra).toBeGreaterThan(0)
    expect(centavos(rel.totais.custo)).toBe(centavos(an.resumo.custo_mao_obra))
    expect(centavos(rel.totais.receita)).toBe(centavos(an.resumo.receita_medida))
  })

  it('relatório × análise: mesma conta por obra', async () => {
    const rel = await demoRepository.getRelatorio(periodo)
    const an = await demoRepository.getAnaliseFinanceira(periodo)
    for (const o of an.obras.filter((x) => x.custo_mao_obra > 0)) {
      const r = rel.por_obra.find((x) => x.id === o.obra_id)
      expect(r, o.obra).toBeDefined()
      expect(centavos(r!.custo), o.obra).toBe(centavos(o.custo_mao_obra))
      expect(centavos(r!.receita), o.obra).toBe(centavos(o.valor_medido))
    }
  })

  it('rentabilidade por funcionário × análise: produção = receita medida, custo incorrido = mão de obra', async () => {
    const an = await demoRepository.getAnaliseFinanceira(periodo)
    const rp = await demoRepository.getRentabilidadeProducao(periodo)
    expect(centavos(rp.resumo.producao)).toBe(centavos(an.resumo.receita_medida))
    expect(centavos(rp.resumo.custo_incorrido)).toBe(centavos(an.resumo.custo_mao_obra))
  })

  it('painel financeiro × análise: produção do período = mão de obra do mesmo intervalo', async () => {
    const fin = await demoRepository.getFinanceiro('mensal')
    const fim = fin.periodo.fim < hoje ? fin.periodo.fim : hoje
    const an = await demoRepository.getAnaliseFinanceira({ inicio: fin.periodo.inicio, fim })
    expect(centavos(fin.producao_periodo)).toBe(centavos(an.resumo.custo_mao_obra))
  })

  it('painel do gestor × análise: produção do mês = mão de obra do mês até hoje', async () => {
    const dash = await demoRepository.getDashboard()
    const inicioMes = `${hoje.slice(0, 8)}01`
    const an = await demoRepository.getAnaliseFinanceira({ inicio: inicioMes, fim: hoje })
    expect(dash.producao_mes).toBeGreaterThan(0)
    expect(centavos(dash.producao_mes)).toBe(centavos(an.resumo.custo_mao_obra))
  })

  it('pagamentos: a análise não conta duas vezes o mesmo pagamento e nunca soma pendente no pago', async () => {
    const an = await demoRepository.getAnaliseFinanceira(periodo)
    const p = an.pagamentos
    expect(p.total_pago).toBeGreaterThan(0)
    const pago = p.historico.filter((x) => x.status === 'realizado').reduce((s, x) => s + centavos(x.valor), 0)
    const pendente = p.historico.filter((x) => x.status === 'pendente').reduce((s, x) => s + centavos(x.valor), 0)
    expect(pago).toBe(centavos(p.total_pago))
    expect(pendente).toBe(centavos(p.total_pendente))
    const chaves = p.historico.map((x) => `${x.funcionario_id}|${x.obra_id}|${x.periodo_inicio}|${x.periodo_fim}`)
    expect(new Set(chaves).size).toBe(chaves.length)
    const porObra = p.por_obra.reduce((s, x) => s + centavos(x.pago), 0)
    const porFunc = p.por_funcionario.reduce((s, x) => s + centavos(x.pago), 0)
    expect(porObra).toBe(centavos(p.total_pago))
    expect(porFunc).toBe(centavos(p.total_pago))
  })
})
