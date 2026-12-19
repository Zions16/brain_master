// Hotfix de segurança (2026-12-10).
// P0 — pelo caminho real de ataque (REST do Supabase com a chave pública e o
//      token do próprio usuário) não há escrita direta; a leitura sob RLS segue.
// P1 — o mesmo trabalho (medição) não é pago duas vezes: repetição, períodos
//      sobrepostos e requisições SIMULTÂNEAS (pela API e direto no banco).
// D1 (2026-12-11) — correção gera nova versão; só a aprovada é paga.
// D3 (2026-12-11) — toda recusa por medição já vinculada: 409 MEDICOES_JA_PAGAS.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { bancoServiceRole, chamar, fecharApp, loginEmail } from './apoio'
import { ALFA, BETA, SENHA_TESTE } from './dados'

const V1 = '/api/v1'
const d = (n: string) => `d0000000-0000-4000-8000-0000000000${n}`

// Fevereiro/2027: funcionário 2 da Alfa, Obra Norte (fluxo pela API)
const FEV = { m03: d('03'), m10: d('10'), m20: d('20') }
// Março/2027: funcionário 3 da Alfa, Obra Sul (concorrência direto no banco)
const MAR = { m05: d('35'), m15: d('45') }
// Abril/2027: funcionário 1 da Alfa, Obra Norte, Alvenaria R$ 28,00 (D1)
const ABR = { m05: d('55'), m12: d('65') }

let gestorA: string
let financeiroA: string
let gestorB: string

function medicao(id: string, obra: string, func: string, servico: string, data: string, valor: number, quantidade = 1) {
  return { id, obra_id: obra, funcionario_id: func, servico_id: servico, data, quantidade, valor_calculado: valor, medido_por: ALFA.gestor.id, status: 'ativa' }
}

async function vinculosVigentes(medicaoIds: string[]): Promise<Array<{ medicao_id: string; pagamento_id: string }>> {
  const { data, error } = await bancoServiceRole()
    .from('pagamento_medicao').select('medicao_id, pagamento_id').in('medicao_id', medicaoIds).eq('vigente', true)
  if (error) throw new Error(error.message)
  return data ?? []
}

beforeAll(async () => {
  const { error } = await bancoServiceRole().from('medicao').insert([
    medicao(FEV.m03, ALFA.obraNorte, ALFA.func2.id, ALFA.servicoNorte, '2027-02-03', 50),
    medicao(FEV.m10, ALFA.obraNorte, ALFA.func2.id, ALFA.servicoNorte, '2027-02-10', 70),
    medicao(FEV.m20, ALFA.obraNorte, ALFA.func2.id, ALFA.servicoNorte, '2027-02-20', 30),
    medicao(MAR.m05, ALFA.obraSul, ALFA.func3.id, ALFA.servicoSul, '2027-03-05', 10),
    medicao(MAR.m15, ALFA.obraSul, ALFA.func3.id, ALFA.servicoSul, '2027-03-15', 20),
    medicao(ABR.m05, ALFA.obraNorte, ALFA.func1.id, ALFA.servicoNorte, '2027-04-05', 280, 10),
    medicao(ABR.m12, ALFA.obraNorte, ALFA.func1.id, ALFA.servicoNorte, '2027-04-12', 56, 2),
  ])
  if (error) throw new Error(`seed do teste: ${error.message}`)
  gestorA = await loginEmail(ALFA.gestor.email)
  financeiroA = await loginEmail(ALFA.financeiro.email)
  gestorB = await loginEmail(BETA.gestor.email)
})
afterAll(fecharApp)

describe('P0 — escrita direta pela REST do Supabase (chave pública + token do usuário)', () => {
  // Um login direto por perfil: o GoTrue local limita 30 logins por IP em 5 min.
  const clientes = new Map<string, SupabaseClient>()
  async function clienteDireto(email: string): Promise<SupabaseClient> {
    const emCache = clientes.get(email)
    if (emCache) return emCache
    const anon = process.env.SUPABASE_ANON_KEY
    if (!anon) throw new Error('SUPABASE_ANON_KEY ausente (supabase status)')
    const c = createClient(process.env.SUPABASE_URL!, anon, { auth: { autoRefreshToken: false, persistSession: false } })
    const { error } = await c.auth.signInWithPassword({ email, password: SENHA_TESTE })
    if (error) throw new Error(`login direto ${email}: ${error.message}`)
    clientes.set(email, c)
    return c
  }

  it('gestor NÃO insere medição com valor livre (antes era aceito)', async () => {
    const c = await clienteDireto(ALFA.gestor.email)
    const { error } = await c.from('medicao').insert(
      medicao(d('99'), ALFA.obraNorte, ALFA.func1.id, ALFA.servicoNorte, '2027-02-01', 987654.32))
    expect(error?.code).toBe('42501')
  })

  it('gestor NÃO altera valor de medição nem pagamento, e não cria obra', async () => {
    const c = await clienteDireto(ALFA.gestor.email)
    expect((await c.from('medicao').update({ valor_calculado: 1 }).eq('id', ALFA.medicaoFunc1)).error?.code).toBe('42501')
    expect((await c.from('pagamento').update({ valor_total: 1 }).eq('id', ALFA.pagamentoPendente)).error?.code).toBe('42501')
    expect((await c.from('obra').insert({ empresa_id: ALFA.empresa, nome: 'Obra direta' })).error?.code).toBe('42501')
    expect((await c.from('servico').update({ valor_pagamento: 999 }).eq('id', ALFA.servicoNorte)).error?.code).toBe('42501')
  })

  it('financeiro NÃO cria pagamento direto nem chama a função de pagamento', async () => {
    const c = await clienteDireto(ALFA.financeiro.email)
    const ins = await c.from('pagamento').insert({
      obra_id: ALFA.obraNorte, funcionario_id: ALFA.func1.id, periodo_inicio: '2027-02-01', periodo_fim: '2027-02-28', valor_total: 555555.55, status: 'pendente',
    })
    expect(ins.error?.code).toBe('42501')
    const rpc = await c.rpc('bm_criar_pagamento', {
      p_obra_id: ALFA.obraNorte, p_funcionario_id: ALFA.func1.id, p_inicio: '2026-11-01', p_fim: '2026-11-30',
    })
    expect(rpc.error?.code).toBe('42501')
  })

  it('leitura sob RLS continua: gestor lê a própria obra e não lê a Beta', async () => {
    const c = await clienteDireto(ALFA.gestor.email)
    const proprias = await c.from('medicao').select('id').eq('obra_id', ALFA.obraNorte)
    expect(proprias.error).toBeNull()
    expect((proprias.data ?? []).length).toBeGreaterThan(0)
    const alheias = await c.from('medicao').select('id').eq('obra_id', BETA.obra)
    expect(alheias.data ?? []).toHaveLength(0)
  })
})

describe('P1 — o mesmo trabalho não é pago duas vezes (API)', () => {
  const rota = `${V1}/obras/${ALFA.obraNorte}/pagamentos`
  const quinzena = { funcionario_id: ALFA.func2.id, periodo_inicio: '2027-02-01', periodo_fim: '2027-02-15' }
  let pagamentoQuinzena: string
  let pagamentoParcial: string

  it('prévia mostra só o que está a pagar', async () => {
    const r = await chamar('GET', `${rota}/calcular?inicio=2027-02-01&fim=2027-02-28`, { token: gestorA })
    expect(r.status).toBe(200)
    const f2 = (r.corpo.data as Array<{ funcionario_id: string; valor_total: number; total_medicoes: number }>)
      .find((c) => c.funcionario_id === ALFA.func2.id)
    expect(f2).toMatchObject({ valor_total: 150, total_medicoes: 3 })
  })

  it('6 requisições SIMULTÂNEAS iguais criam exatamente 1 pagamento', async () => {
    const respostas = await Promise.all(Array.from({ length: 6 }, () => chamar('POST', rota, { token: gestorA, corpo: quinzena })))
    const criados = respostas.filter((r) => r.status === 201)
    expect(criados).toHaveLength(1)
    const recusados = respostas.filter((r) => r.status === 409)
    expect(recusados).toHaveLength(5)
    // D3: um único código para "medições já vinculadas", seja qual for a corrida
    for (const r of recusados) expect(r.corpo.code).toBe('MEDICOES_JA_PAGAS')
    const p = criados[0]!.corpo.data as { id: string; valor_total: number }
    expect(Number(p.valor_total)).toBe(120)
    pagamentoQuinzena = p.id
    const v = await vinculosVigentes([FEV.m03, FEV.m10])
    expect(v).toHaveLength(2)
    expect(new Set(v.map((x) => x.pagamento_id))).toEqual(new Set([pagamentoQuinzena]))
  })

  it('reenviar a mesma requisição depois é recusado com 409 MEDICOES_JA_PAGAS (antes: CONFLITO)', async () => {
    const r = await chamar('POST', rota, { token: gestorA, corpo: quinzena })
    expect(r.status).toBe(409)
    expect(r.corpo.code).toBe('MEDICOES_JA_PAGAS')
  })

  it('período TOTALMENTE sobreposto (mês inteiro) só leva a medição ainda não paga', async () => {
    const r = await chamar('POST', rota, { token: financeiroA, corpo: { ...quinzena, periodo_fim: '2027-02-28' } })
    expect(r.status).toBe(201)
    const p = r.corpo.data as { id: string; valor_total: number }
    expect(Number(p.valor_total)).toBe(30)
    pagamentoParcial = p.id
  })

  it('período PARCIALMENTE sobreposto sem medição nova é recusado com código próprio', async () => {
    const r = await chamar('POST', rota, { token: gestorA, corpo: { ...quinzena, periodo_inicio: '2027-02-10', periodo_fim: '2027-02-25' } })
    expect(r.status).toBe(409)
    expect(r.corpo.code).toBe('MEDICOES_JA_PAGAS')
  })

  it('prévia não mostra mais nada a pagar para o funcionário', async () => {
    const r = await chamar('GET', `${rota}/calcular?inicio=2027-02-01&fim=2027-02-28`, { token: gestorA })
    const f2 = (r.corpo.data as Array<{ funcionario_id: string }>).find((c) => c.funcionario_id === ALFA.func2.id)
    expect(f2).toBeUndefined()
  })

  it('4 realizações SIMULTÂNEAS do mesmo pagamento: só 1 passa', async () => {
    const respostas = await Promise.all(Array.from({ length: 4 }, () =>
      chamar('PATCH', `${rota}/${pagamentoQuinzena}/realizar`, { token: financeiroA, corpo: { forma_pagamento: 'PIX' } })))
    expect(respostas.filter((r) => r.status === 200)).toHaveLength(1)
    expect(respostas.filter((r) => r.status === 400)).toHaveLength(3)
    const ok = respostas.find((r) => r.status === 200)!.corpo.data as { status: string; valor_total: number }
    expect(ok).toMatchObject({ status: 'realizado' })
    expect(Number(ok.valor_total)).toBe(120)
  })

  it('medição de pagamento realizado não é corrigida nem cancelada (409, sem histórico)', async () => {
    const banco = bancoServiceRole()
    const antes = (await banco.from('medicao_historico').select('id', { count: 'exact', head: true }).eq('medicao_id', FEV.m03)).count
    const corr = await chamar('PATCH', `${V1}/obras/${ALFA.obraNorte}/medicoes/${FEV.m03}/corrigir`, {
      token: gestorA, corpo: { quantidade: 5, motivo: 'tentativa de alterar medição já paga' },
    })
    expect(corr.status).toBe(409)
    expect(corr.corpo.code).toBe('MEDICAO_JA_PAGA')
    const canc = await chamar('PATCH', `${V1}/obras/${ALFA.obraNorte}/medicoes/${FEV.m03}/cancelar`, {
      token: gestorA, corpo: { motivo: 'tentativa de relançar trabalho já pago' },
    })
    expect(canc.status).toBe(409)
    const depois = (await banco.from('medicao_historico').select('id', { count: 'exact', head: true }).eq('medicao_id', FEV.m03)).count
    expect(depois).toBe(antes)
    const m = (await banco.from('medicao').select('valor_calculado, status').eq('id', FEV.m03).single()).data
    expect(m).toMatchObject({ status: 'ativa' })
    expect(Number(m!.valor_calculado)).toBe(50)
  })

  it('pagamento cancelado libera as medições para um único novo pagamento', async () => {
    const c = await chamar('PATCH', `${rota}/${pagamentoParcial}/cancelar`, { token: gestorA, corpo: { motivo: 'lançado em duplicidade' } })
    expect(c.status).toBe(200)
    const realizarCancelado = await chamar('PATCH', `${rota}/${pagamentoParcial}/realizar`, { token: gestorA, corpo: { forma_pagamento: 'PIX' } })
    expect(realizarCancelado.status).toBe(400)
    const novo = await chamar('POST', rota, { token: gestorA, corpo: { ...quinzena, periodo_inicio: '2027-02-16', periodo_fim: '2027-02-28' } })
    expect(novo.status).toBe(201)
    expect(Number((novo.corpo.data as { valor_total: number }).valor_total)).toBe(30)
    expect(await vinculosVigentes([FEV.m20])).toHaveLength(1)
  })

  it('isolamento: gestor da Beta não cria pagamento na obra da Alfa', async () => {
    const r = await chamar('POST', rota, { token: gestorB, corpo: quinzena })
    expect(r.status).toBe(404)
  })
})

describe('D1 — correção gera nova versão; só a versão aprovada é paga (API)', () => {
  const rotaMed = `${V1}/obras/${ALFA.obraNorte}/medicoes`
  const rotaPag = `${V1}/obras/${ALFA.obraNorte}/pagamentos`
  const abril = { funcionario_id: ALFA.func1.id, periodo_inicio: '2027-04-01', periodo_fim: '2027-04-30' }
  let nova: { id: string; status: string; substitui_id: string; valor_calculado: number; quantidade: number }

  it('corrigir devolve a NOVA versão pendente de aprovação; a original é preservada', async () => {
    const r = await chamar('PATCH', `${rotaMed}/${ABR.m05}/corrigir`, {
      token: gestorA, corpo: { quantidade: 12, motivo: 'Recontagem no local: eram 12 m²' },
    })
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    nova = r.corpo.data as typeof nova
    expect(nova.id).not.toBe(ABR.m05)
    expect(nova).toMatchObject({ status: 'pendente_aprovacao', substitui_id: ABR.m05 })
    expect(Number(nova.valor_calculado)).toBe(336)

    const orig = (await bancoServiceRole().from('medicao').select('status, quantidade, valor_calculado').eq('id', ABR.m05).single()).data
    expect(orig).toMatchObject({ status: 'corrigida' })
    expect(Number(orig!.quantidade)).toBe(10)
    expect(Number(orig!.valor_calculado)).toBe(280)

    const g = await chamar('GET', `${rotaMed}/${ABR.m05}`, { token: gestorA })
    expect(g.corpo.data).toMatchObject({ id: ABR.m05, status: 'corrigida', substituida_por_id: nova.id })
  })

  // Quantidades 5..9: o teste seguinte corrige a versão vencedora para 4, que nunca pode ser a dela.
  it('5 correções SIMULTÂNEAS da mesma medição geram exatamente 1 versão', async () => {
    const respostas = await Promise.all(Array.from({ length: 5 }, (_, i) => chamar('PATCH', `${rotaMed}/${ABR.m12}/corrigir`, {
      token: gestorA, corpo: { quantidade: 5 + i, motivo: `Correção concorrente número ${i}` },
    })))
    expect(respostas.filter((r) => r.status === 200)).toHaveLength(1)
    const recusadas = respostas.filter((r) => r.status !== 200)
    expect(recusadas).toHaveLength(4)
    for (const r of recusadas) {
      expect(r.status).toBe(409)
      expect(r.corpo.code).toBe('MEDICAO_SUBSTITUIDA')
    }
    const { data } = await bancoServiceRole().from('medicao').select('id').eq('substitui_id', ABR.m12)
    expect(data ?? []).toHaveLength(1)
  })

  it('antes da aprovação nenhuma versão é paga', async () => {
    const prev = await chamar('GET', `${rotaPag}/calcular?inicio=2027-04-01&fim=2027-04-30`, { token: gestorA })
    expect((prev.corpo.data as Array<{ funcionario_id: string }>).find((c) => c.funcionario_id === ALFA.func1.id)).toBeUndefined()
    const r = await chamar('POST', rotaPag, { token: gestorA, corpo: abril })
    expect(r.status).toBe(400)
  })

  it('a versão original não pode ser corrigida nem cancelada de novo', async () => {
    const corr = await chamar('PATCH', `${rotaMed}/${ABR.m05}/corrigir`, { token: gestorA, corpo: { quantidade: 20, motivo: 'tentar corrigir a original de novo' } })
    expect(corr.status).toBe(409)
    expect(corr.corpo.code).toBe('MEDICAO_SUBSTITUIDA')
    const canc = await chamar('PATCH', `${rotaMed}/${ABR.m05}/cancelar`, { token: gestorA, corpo: { motivo: 'tentar cancelar a original corrigida' } })
    expect(canc.status).toBe(409)
    expect(canc.corpo.code).toBe('MEDICAO_SUBSTITUIDA')
  })

  it('aprovada, só a versão corrigida entra no pagamento', async () => {
    const ap = await chamar('PATCH', `${rotaMed}/${nova.id}/aprovar`, { token: gestorA, corpo: {} })
    expect(ap.status, JSON.stringify(ap.corpo)).toBe(200)
    expect(ap.corpo.data).toMatchObject({ status: 'ativa' })

    const r = await chamar('POST', rotaPag, { token: gestorA, corpo: abril })
    expect(r.status, JSON.stringify(r.corpo)).toBe(201)
    const p = r.corpo.data as { id: string; valor_total: number }
    expect(Number(p.valor_total)).toBe(336) // não 280 (original) nem 616 (as duas)
    const v = await vinculosVigentes([ABR.m05, nova.id])
    expect(v).toEqual([{ medicao_id: nova.id, pagamento_id: p.id }])
  })

  it('reenviar o mesmo período depois: 409 MEDICOES_JA_PAGAS (a versão da outra medição ainda não foi aprovada)', async () => {
    const r = await chamar('POST', rotaPag, { token: gestorA, corpo: abril })
    expect(r.status).toBe(409)
    expect(r.corpo.code).toBe('MEDICOES_JA_PAGAS')
  })

  it('histórico completo: as duas versões, com motivo e autor', async () => {
    const h = await chamar('GET', `${rotaMed}/${nova.id}/historico`, { token: gestorA })
    expect(h.status).toBe(200)
    const linhas = (h.corpo.data as Array<{ medicao_id: string; campo_alterado: string; valor_anterior: string; valor_novo: string; motivo: string }>)
    const resumo = linhas.map((l) => `${l.medicao_id === ABR.m05 ? 'original' : 'nova'}:${l.campo_alterado}:${l.valor_anterior}>${l.valor_novo}`).sort()
    expect(resumo).toEqual([
      'nova:status:>pendente_aprovacao',
      'nova:status:pendente_aprovacao>ativa',
      `nova:substitui_id:${ABR.m05}>${nova.id}`,
      'original:quantidade:10.000000>12',
      'original:status:ativa>corrigida',
      `original:substituida_por:${ABR.m05}>${nova.id}`,
      'original:valor_calculado:280.00>336.00',
    ])
    // o mesmo histórico a partir da versão original
    const h2 = await chamar('GET', `${rotaMed}/${ABR.m05}/historico`, { token: gestorA })
    expect((h2.corpo.data as unknown[]).length).toBe(linhas.length)
  })

  it('correções SUCESSIVAS: v2 corrigida de novo gera v3; só a v3 aprovada é paga', async () => {
    const banco = bancoServiceRole()
    const v2 = (await banco.from('medicao').select('id').eq('substitui_id', ABR.m12).single()).data!.id as string

    const r = await chamar('PATCH', `${rotaMed}/${v2}/corrigir`, { token: gestorA, corpo: { quantidade: 4, motivo: 'Segunda correção da mesma medição' } })
    expect(r.status, JSON.stringify(r.corpo)).toBe(200)
    const v3 = r.corpo.data as { id: string; substitui_id: string; status: string; valor_calculado: number }
    expect(v3).toMatchObject({ substitui_id: v2, status: 'pendente_aprovacao' })
    expect(Number(v3.valor_calculado)).toBe(112) // 4 × R$ 28,00 (preço da original)

    // reativação manual pela API: versões encerradas não são aprovadas
    for (const antiga of [ABR.m12, v2]) {
      const ap = await chamar('PATCH', `${rotaMed}/${antiga}/aprovar`, { token: gestorA, corpo: {} })
      expect(ap.status).toBe(400)
      const corr = await chamar('PATCH', `${rotaMed}/${antiga}/corrigir`, { token: gestorA, corpo: { quantidade: 9, motivo: 'corrigir versão encerrada' } })
      expect(corr.corpo.code).toBe('MEDICAO_SUBSTITUIDA')
    }

    expect((await chamar('PATCH', `${rotaMed}/${v3.id}/aprovar`, { token: gestorA, corpo: {} })).status).toBe(200)
    const pag = await chamar('POST', rotaPag, { token: gestorA, corpo: abril })
    expect(pag.status, JSON.stringify(pag.corpo)).toBe(201)
    expect(Number((pag.corpo.data as { valor_total: number }).valor_total)).toBe(112)
    const v = await vinculosVigentes([ABR.m12, v2, v3.id])
    expect(v.map((x) => x.medicao_id)).toEqual([v3.id])

    const h = await chamar('GET', `${rotaMed}/${ABR.m12}/historico`, { token: gestorA })
    const ids = new Set((h.corpo.data as Array<{ medicao_id: string }>).map((l) => l.medicao_id))
    expect(ids).toEqual(new Set([ABR.m12, v2, v3.id]))
  })

  it('isolamento: gestor da Beta não corrige medição da Alfa', async () => {
    const r = await chamar('PATCH', `${rotaMed}/${nova.id}/corrigir`, { token: gestorB, corpo: { quantidade: 1, motivo: 'tentativa de outra empresa' } })
    expect([403, 404]).toContain(r.status)
  })
})

describe('P1 — concorrência real no PostgreSQL, sem a API no meio', () => {
  it('8 chamadas simultâneas com períodos sobrepostos: cada medição em no máximo 1 pagamento', async () => {
    const banco = bancoServiceRole()
    const periodos = [
      ['2027-03-01', '2027-03-31'], ['2027-03-01', '2027-03-10'], ['2027-03-10', '2027-03-31'], ['2027-03-01', '2027-03-31'],
      ['2027-03-05', '2027-03-15'], ['2027-03-01', '2027-03-20'], ['2027-03-14', '2027-03-16'], ['2027-03-01', '2027-03-31'],
    ]
    const resultados = await Promise.all(periodos.map(([inicio, fim]) => banco.rpc('bm_criar_pagamento', {
      p_obra_id: ALFA.obraSul, p_funcionario_id: ALFA.func3.id, p_inicio: inicio, p_fim: fim,
    })))

    const ok = resultados.filter((r) => !r.error)
    const falhas = resultados.filter((r) => r.error)
    // toda recusa é de regra (nunca erro bruto de unicidade ou 500)
    for (const f of falhas) expect(f.error!.message).toMatch(/^BM_MEDICOES_JA_PAGAS/)
    expect(ok.length).toBeGreaterThanOrEqual(1)
    expect(ok.length).toBeLessThanOrEqual(2)

    const total = ok.reduce((s, r) => s + Number((r.data as { valor_total: number }).valor_total), 0)
    expect(total).toBe(30) // 10 + 20, cada medição uma única vez

    const v = await vinculosVigentes([MAR.m05, MAR.m15])
    expect(v).toHaveLength(2)
  })
})
