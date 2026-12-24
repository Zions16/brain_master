import Fastify from 'fastify'
import { expect, it, vi } from 'vitest'
import { relatoriosRoutes } from './relatorios.routes'

const rpc = vi.hoisted(() => vi.fn())
const from = vi.hoisted(() => vi.fn())

it('exige confirmação, valor decimal, justificativa e permissão financeira', async () => {
  const app = Fastify()
  app.register(relatoriosRoutes)
  const uuid = '1bd82c53-01c1-4d37-8afa-ab7d00735312'
  const url = '/folha/lotes/' + uuid + '/aprovar'
  const item = { funcionario_id: uuid, conta_id: uuid, desconto: '1.00' }
  const headers = { perfil: 'GESTOR' }
  const payload = { origem: uuid, itens: [item], confirmacao: {} }
  const post = { method: 'POST' as const, url, headers, payload }
  expect((await app.inject({ ...post, headers: { perfil: 'FUNCIONARIO' } })).statusCode).toBe(403)
  expect((await app.inject(post)).statusCode).toBe(400)
  for (const desconto of ['0.001', '-1.00', '1,00']) {
    expect((await app.inject({ ...post, payload: { ...payload, itens: [{ ...item, desconto, motivo: 'Teste' }] } })).statusCode).toBe(400)
  }
  expect((await app.inject({ ...post, payload: { origem: uuid, itens: [{ ...item, desconto: '0.00' }] } })).statusCode).toBe(400)
  await app.close()
})
vi.mock('../../lib/supabase', () => ({ supabase: { rpc, from } }))

it('isola o histórico, valida filtros e pagina sem devolver o registro extra', async () => {
  const app = Fastify()
  app.register(relatoriosRoutes)
  const get = (perfil: string, filtro: string) =>
    app.inject({ url: '/folha/lotes?' + filtro, headers: { perfil } })
  expect((await get('ENGENHEIRO', '')).statusCode).toBe(403)
  for (const filtro of ['mes=2026-00', 'pagina=0', 'empresa_id=B']) {
    expect((await get('GESTOR', filtro)).statusCode).toBe(400)
  }
  expect(from).not.toHaveBeenCalled()
  const consulta = {
    gte: vi.fn().mockReturnThis(), lte: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    range: vi.fn().mockResolvedValueOnce({ data: Array(26).fill({ total_bruto: '123.45' }) })
      .mockResolvedValueOnce({ error: { message: 'interno' } }),
  }
  from.mockReturnValue(consulta)
  const resposta = await get('FINANCEIRO', 'mes=2026-12&pagina=2')
  expect(consulta.eq.mock.calls).toEqual([['empresa_id', 'A']])
  expect(consulta.gte).toHaveBeenCalledWith('inicio', '2026-12-01')
  expect(consulta.lte).toHaveBeenCalledWith('inicio', '2026-12-31')
  expect(consulta.range).toHaveBeenCalledWith(25, 50)
  expect(resposta.headers['cache-control']).toBe('no-store')
  expect(resposta.json().data.lotes).toHaveLength(25)
  expect(resposta.json().data.tem_mais).toBe(true)
  expect((await get('GESTOR', '')).statusCode).toBe(500)
  await app.close()
})
vi.mock('../../middlewares/autenticar', () => ({
  autenticar: async (req: { usuario: unknown, headers: { perfil: string } }) => {
    req.usuario = { empresa_id: 'A', id: 'autor', perfil: req.headers.perfil }
  },
}))

it('restringe a prévia por perfil e usa apenas a empresa autenticada', async () => {
  const app = Fastify()
  app.register(relatoriosRoutes)
  const consultar = (perfil: string, mes = '2026-12') =>
    app.inject({ url: '/folha/previa?empresa_id=B&mes=' + mes, headers: { perfil } })
  for (const perfil of ['FUNCIONARIO', 'COMPRAS', 'ENGENHEIRO']) {
    expect((await consultar(perfil)).statusCode).toBe(403)
  }
  expect((await consultar('GESTOR', '2026-13')).statusCode).toBe(400)
  expect(rpc).not.toHaveBeenCalled()
  rpc.mockResolvedValueOnce({ data: { total_bruto: '10.00' } })
  expect((await consultar('FINANCEIRO')).json().data.total_bruto).toBe('10.00')
  expect(rpc).toHaveBeenCalledWith('bm_previa_folha_mensal', { p_empresa: 'A', p_inicio: '2026-12-01' })
  rpc.mockResolvedValueOnce({ error: { message: 'interno' } })
  expect((await consultar('GESTOR')).statusCode).toBe(500)
  const url = '/folha/lotes'
  const payload = { chave: '1bd82c53-01c1-4d37-8afa-ab7d00735312', mes: '2026-12',
    banco_ispb: '00000000', previa: { total_bruto: '10.00', funcionarios: [{ nome: 'Teste' }] } }
  const headers = { perfil: 'GESTOR' }
  const post = { method: 'POST' as const, url, headers, payload }
  expect((await app.inject({ ...post, headers: { perfil: 'COMPRAS' } })).statusCode).toBe(403)
  expect((await app.inject({ ...post, payload: { ...payload, banco_ispb: 'invalido' } })).statusCode).toBe(400)
  rpc.mockResolvedValueOnce({ error: { code: 'P0001' } })
  expect((await app.inject(post)).statusCode).toBe(409)
  rpc.mockResolvedValueOnce({ data: 'lote' })
  expect((await app.inject(post)).json().data.lote_id).toBe('lote')
  expect(rpc).toHaveBeenLastCalledWith('bm_fechar_folha', expect.objectContaining({ p_empresa: 'A', p_autor: 'autor', p_banco: '00000000' }))
  const bancos = (await app.inject({ url: '/folha/instituicoes', headers })).json().data
  expect(bancos).toContainEqual(expect.objectContaining({ ispb: '00000000', codigo: '001', modalidades_homologadas: [] }))
  await app.close()
})
