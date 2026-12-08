// S7 vista pela API (service_role) + infraestrutura (health, formato de erro).
import { afterAll, describe, expect, it } from 'vitest'
import { bancoServiceRole, chamar, fecharApp, loginEmail } from './apoio'
import { ALFA, BETA } from './dados'

afterAll(fecharApp)

describe('S7 — imutabilidade garantida pelo banco, mesmo com a service_role', () => {
  const db = () => bancoServiceRole()

  it('medição não pode ser apagada', async () => {
    const { error } = await db().from('medicao').delete().eq('id', ALFA.medicaoFunc1)
    expect(error?.message).toMatch(/RN-002/)
    const { data } = await db().from('medicao').select('id').eq('id', ALFA.medicaoFunc1).single()
    expect(data?.id).toBe(ALFA.medicaoFunc1)
  })

  it('histórico não pode ser alterado nem apagado', async () => {
    const upd = await db().from('medicao_historico').update({ motivo: 'adulterado' }).eq('medicao_id', ALFA.medicaoFunc1)
    expect(upd.error?.message).toMatch(/RN-040/)
    const del = await db().from('medicao_historico').delete().eq('medicao_id', ALFA.medicaoFunc1)
    expect(del.error?.message).toMatch(/RN-040/)
  })

  it('pagamento realizado não pode ser alterado nem apagado', async () => {
    const upd = await db().from('pagamento').update({ valor_total: 1 }).eq('id', BETA.pagamentoRealizado)
    expect(upd.error?.message).toMatch(/RN-041/)
    const volta = await db().from('pagamento').update({ status: 'pendente' }).eq('id', BETA.pagamentoRealizado)
    expect(volta.error?.message).toMatch(/RN-041/)
    const del = await db().from('pagamento').delete().eq('id', BETA.pagamentoRealizado)
    expect(del.error?.message).toMatch(/RN-041/)
    const { data } = await db().from('pagamento').select('valor_total, status').eq('id', BETA.pagamentoRealizado).single()
    expect(data).toEqual({ valor_total: 700, status: 'realizado' })
  })

  it('não existe rota da API para apagar medição', async () => {
    const gestor = await loginEmail(ALFA.gestor.email)
    const r = await chamar('DELETE', `/api/v1/obras/${ALFA.obraNorte}/medicoes/${ALFA.medicaoFunc1}`, { token: gestor })
    expect(r.status).toBe(404)
    expect(r.corpo.code).toBe('NAO_ENCONTRADO')
  })

  it('a tabela de sessões não é acessível com a chave anon', async () => {
    const { createClient } = await import('@supabase/supabase-js')
    const anonKey = process.env.SUPABASE_ANON_KEY
    if (!anonKey) return // CI e local definem; sem a chave, o pgTAP cobre o RLS
    const anon = createClient(process.env.SUPABASE_URL!, anonKey, { auth: { persistSession: false } })
    const { data } = await anon.from('sessao').select('id').limit(1)
    expect(data ?? []).toEqual([])
  })
})

describe('Infraestrutura', () => {
  it('GET /health responde 200 com versão e banco ok', async () => {
    const r = await chamar('GET', '/health')
    expect(r.status).toBe(200)
    expect(r.corpo).toMatchObject({ status: 'ok', banco: 'ok' })
    expect(typeof r.corpo.versao).toBe('string')
  })

  it('rota inexistente usa o formato padrão de erro', async () => {
    const r = await chamar('GET', '/api/v1/nao-existe')
    expect(r.status).toBe(404)
    expect(r.corpo).toEqual({ statusCode: 404, code: 'NAO_ENCONTRADO', error: 'Not Found', message: 'Rota não encontrada' })
  })

  it('erro de validação usa o formato padrão com code', async () => {
    const gestor = await loginEmail(ALFA.gestor.email)
    const r = await chamar('POST', '/api/v1/obras', { token: gestor, corpo: {} })
    expect(r.status).toBe(400)
    expect(r.corpo).toMatchObject({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request' })
    expect(typeof r.corpo.message).toBe('string')
  })

  it('erro de permissão usa o formato padrão com code', async () => {
    const financeiro = await loginEmail(ALFA.financeiro.email)
    const r = await chamar('POST', '/api/v1/obras', { token: financeiro, corpo: { nome: 'x' } })
    expect(r.status).toBe(403)
    expect(r.corpo).toMatchObject({ statusCode: 403, code: 'SEM_PERMISSAO', error: 'Forbidden' })
  })

  it('cabeçalhos de segurança do helmet estão presentes', async () => {
    const { obterApp } = await import('./apoio')
    const app = await obterApp()
    const r = await app.inject({ method: 'GET', url: '/health' })
    expect(r.headers['x-content-type-options']).toBe('nosniff')
    expect(r.headers['strict-transport-security']).toBeDefined()
  })
})
