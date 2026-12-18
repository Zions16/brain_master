import { describe, expect, it, vi } from 'vitest'
import { OPERACOES_DEMO, OPERACOES_REPOSITORIO } from '@brain-master/contracts'
import { ApiError, criarClienteApi, criarRepositorioApi } from '../src'

function resposta(status: number, corpo?: unknown): Response {
  return new Response(corpo === undefined ? null : JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('criarClienteApi', () => {
  it('monta a URL, envia o token e desembrulha { data }', async () => {
    const fetchMock = vi.fn(async () => resposta(200, { data: { ok: true } }))
    const api = criarClienteApi({ baseUrl: 'https://api.teste/', obterToken: () => 'abc', fetch: fetchMock })
    const r = await api.get<{ ok: boolean }>('/api/v1/obras', { query: { status: 'ativa', vazio: undefined } })
    expect(r).toEqual({ ok: true })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.teste/api/v1/obras?status=ativa')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer abc')
  })

  it('envia corpo JSON em POST', async () => {
    const fetchMock = vi.fn(async () => resposta(201, { data: { id: '1' } }))
    const api = criarClienteApi({ baseUrl: 'https://api.teste', fetch: fetchMock })
    await api.post('/x', { nome: 'Obra' })
    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1]
    expect(init.method).toBe('POST')
    expect(init.body).toBe(JSON.stringify({ nome: 'Obra' }))
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json')
  })

  it('converte o erro da API em ApiError com o code do contrato', async () => {
    const api = criarClienteApi({
      baseUrl: 'https://api.teste',
      fetch: async () => resposta(403, { statusCode: 403, code: 'OBRA_NAO_VINCULADA', message: 'Sem vínculo' }),
    })
    await expect(api.get('/x')).rejects.toMatchObject({ name: 'ApiError', statusCode: 403, code: 'OBRA_NAO_VINCULADA', message: 'Sem vínculo' })
  })

  it('usa código padrão quando a API antiga não manda `code`', async () => {
    const api = criarClienteApi({ baseUrl: 'https://api.teste', fetch: async () => resposta(404, { statusCode: 404, message: 'Obra não encontrada' }) })
    await expect(api.get('/x')).rejects.toMatchObject({ code: 'NAO_ENCONTRADO', message: 'Obra não encontrada' })
  })

  it('falha de rede vira API_INDISPONIVEL', async () => {
    const api = criarClienteApi({ baseUrl: 'https://api.teste', fetch: async () => { throw new TypeError('fetch failed') } })
    await expect(api.get('/x')).rejects.toMatchObject({ code: 'API_INDISPONIVEL', statusCode: 0 })
  })

  it('502/503/504 viram SERVICO_INDISPONIVEL', async () => {
    for (const status of [502, 503, 504]) {
      const api = criarClienteApi({ baseUrl: 'https://api.teste', fetch: async () => resposta(status) })
      await expect(api.get('/x')).rejects.toMatchObject({ code: 'SERVICO_INDISPONIVEL', statusCode: status })
    }
  })

  it('respeita o timeout e responde TEMPO_ESGOTADO', async () => {
    const lento: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
      })
    const api = criarClienteApi({ baseUrl: 'https://api.teste', fetch: lento, timeoutMs: 20 })
    await expect(api.get('/x')).rejects.toMatchObject({ code: 'TEMPO_ESGOTADO' })
  })

  it('401 com TOKEN_EXPIRADO renova a sessão uma vez e repete a requisição', async () => {
    let chamada = 0
    const fetchMock = vi.fn(async () => {
      chamada++
      return chamada === 1
        ? resposta(401, { statusCode: 401, code: 'TOKEN_EXPIRADO', message: 'expirado' })
        : resposta(200, { data: 'ok' })
    })
    const renovarSessao = vi.fn(async () => true)
    const api = criarClienteApi({ baseUrl: 'https://api.teste', fetch: fetchMock, renovarSessao })
    await expect(api.get('/x')).resolves.toBe('ok')
    expect(renovarSessao).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('401 sem renovação chama aoNaoAutenticado e não entra em laço', async () => {
    const aoNaoAutenticado = vi.fn()
    const renovarSessao = vi.fn(async () => true)
    const fetchMock = vi.fn(async () => resposta(401, { statusCode: 401, code: 'TOKEN_EXPIRADO', message: 'expirado' }))
    const api = criarClienteApi({ baseUrl: 'https://api.teste', fetch: fetchMock, renovarSessao, aoNaoAutenticado })
    await expect(api.get('/x')).rejects.toBeInstanceOf(ApiError)
    expect(renovarSessao).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(aoNaoAutenticado).toHaveBeenCalledTimes(1)
  })
})

describe('criarRepositorioApi (Sprint 1: estrutura sem integração)', () => {
  const repo = criarRepositorioApi(criarClienteApi({ baseUrl: 'https://api.teste', fetch: async () => resposta(200, {}) }))

  it('consulta a contagem no servidor sem transferir a fila', async () => {
    const buscar = vi.fn(async () => resposta(200, { data: { aprovacoes: 3 } }))
    const api = criarRepositorioApi(criarClienteApi({ baseUrl: '/api/proxy', fetch: buscar }))
    expect(await api.contarPendencias()).toEqual({ aprovacoes: 3 })
    expect(buscar).toHaveBeenCalledWith('/api/proxy/api/v1/medicoes/pendentes/contagem', expect.anything())
  })

  it('expõe o contrato e recusa operações ainda não integradas', async () => {
    for (const op of OPERACOES_REPOSITORIO) {
      const fn = (repo as unknown as Record<string, () => Promise<unknown>>)[op]
      expect(typeof fn, op).toBe('function')
      if (op === 'contarPendencias') continue
      await expect(fn(), op).rejects.toMatchObject({ code: 'NAO_IMPLEMENTADO' })
    }
  })

  it('controles da demo não existem no modo api', async () => {
    for (const op of OPERACOES_DEMO) {
      const fn = (repo as unknown as Record<string, () => Promise<unknown>>)[op]
      await expect(fn(), op).rejects.toMatchObject({ code: 'MODO_DEMO_INDISPONIVEL' })
    }
  })
})
