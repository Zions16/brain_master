// O gerenciador de sessão do @brain-master/api-client (o mesmo que o app
// mobile usa no modo api) contra a API REAL — fetch adaptado para inject.
import { afterAll, describe, expect, it } from 'vitest'
import { ApiError, criarGestorSessao, type ArmazenamentoSessao } from '@brain-master/api-client'
import { fecharApp, novoIp, obterApp } from './apoio'
import { ALFA, SENHA_TESTE } from './dados'

afterAll(fecharApp)

/** fetch que entrega a requisição ao Fastify (sem rede), com IP de origem fixo. */
function fetchDaApi(ip = novoIp()): typeof fetch {
  return (async (url: string | URL | Request, init?: RequestInit) => {
    const app = await obterApp()
    const u = new URL(String(url))
    const r = await app.inject({
      method: (init?.method ?? 'GET') as 'GET',
      url: u.pathname + u.search,
      headers: init?.headers as Record<string, string>,
      payload: init?.body as string | undefined,
      remoteAddress: ip,
    })
    return new Response(r.statusCode === 204 ? null : r.body, { status: r.statusCode, headers: { 'Content-Type': 'application/json' } })
  }) as typeof fetch
}

/** Armazenamento em memória no lugar do SecureStore. */
function armazenamento(): ArmazenamentoSessao & { valor: string | null } {
  return {
    valor: null,
    async lerRefresh() { return this.valor },
    async gravarRefresh(t) { this.valor = t },
    async apagarRefresh() { this.valor = null },
  }
}

describe('gestor de sessão (api-client) contra a API real', () => {
  it('entra com e-mail, carrega o perfil e sai; o refresh some do armazenamento', async () => {
    const arm = armazenamento()
    const s = criarGestorSessao({ baseUrl: 'http://api.local', armazenamento: arm, fetch: fetchDaApi(), aparelho: 'teste' })
    const u = await s.entrarComEmail(ALFA.gestor.email, SENHA_TESTE)
    expect(u).toMatchObject({ id: ALFA.gestor.id, perfil: 'GESTOR' })
    expect(arm.valor).toMatch(/^[0-9a-f-]{36}\./)
    expect((await s.eu()).empresa.id).toBe(ALFA.empresa)
    await s.sair()
    expect(arm.valor).toBeNull()
    expect(s.temSessao()).toBe(false)
  })

  it('reabre o app: restaura a sessão só com o refresh guardado (rotação)', async () => {
    const arm = armazenamento()
    const primeira = criarGestorSessao({ baseUrl: 'http://api.local', armazenamento: arm, fetch: fetchDaApi() })
    await primeira.entrarComCodigo(ALFA.func1.codigo)
    const refreshAntes = arm.valor

    // "fechou e abriu o app": novo gestor, sem access token em memória
    const segunda = criarGestorSessao({ baseUrl: 'http://api.local', armazenamento: arm, fetch: fetchDaApi() })
    expect(await segunda.restaurar()).toBe(true)
    expect(arm.valor).not.toBe(refreshAntes)
    expect((await segunda.eu()).perfil).toBe('FUNCIONARIO')
  })

  it('várias requisições com token expirado renovam UMA vez (sem disparar reuso)', async () => {
    const arm = armazenamento()
    const base = fetchDaApi()
    let tokenExpirado: string | null = null
    let renovacoes = 0
    // até a primeira renovação, toda requisição autenticada sai com um access EXPIRADO
    const fetchComExpirado = (async (url: string | URL | Request, init?: RequestInit) => {
      if (String(url).endsWith('/auth/sessao/renovar')) {
        renovacoes++
        tokenExpirado = null
      }
      const headers = { ...(init?.headers as Record<string, string>) }
      if (tokenExpirado && headers.Authorization) headers.Authorization = `Bearer ${tokenExpirado}`
      return base(url, { ...init, headers })
    }) as typeof fetch

    const s = criarGestorSessao({ baseUrl: 'http://api.local', armazenamento: arm, fetch: fetchComExpirado })
    await s.entrarComEmail(ALFA.financeiro.email, SENHA_TESTE)
    const eu = await s.eu()

    const app = await obterApp()
    tokenExpirado = app.jwt.sign(
      { sub: eu.id, empresa_id: eu.empresa.id, nome: eu.nome, perfil: eu.perfil, sid: eu.sessao_id, tipo: 'usuario' },
      { clockTimestamp: Date.now() - 2 * 3600_000, expiresIn: '1m' },
    )
    const resultados = await Promise.all([s.eu(), s.eu(), s.eu()])
    expect(resultados.every((r) => r.id === ALFA.financeiro.id)).toBe(true)
    expect(renovacoes).toBe(1)
  })

  it('sessão revogada em outro lugar: o app é avisado e limpa o refresh', async () => {
    const arm = armazenamento()
    let motivo: ApiError | null = null
    const s = criarGestorSessao({ baseUrl: 'http://api.local', armazenamento: arm, fetch: fetchDaApi(), aoEncerrar: (e) => (motivo = e) })
    await s.entrarComEmail(ALFA.compras.email, SENHA_TESTE)

    // outro aparelho encerra todas as sessões
    const outro = criarGestorSessao({ baseUrl: 'http://api.local', armazenamento: armazenamento(), fetch: fetchDaApi() })
    await outro.entrarComEmail(ALFA.compras.email, SENHA_TESTE)
    await outro.cliente.post('/api/v1/auth/sessoes/encerrar-todas')

    await expect(s.eu()).rejects.toMatchObject({ code: 'SESSAO_REVOGADA' })
    expect(motivo).not.toBeNull()
    expect(arm.valor).toBeNull()
  })

  it('credencial errada vira ApiError com o code do contrato', async () => {
    const s = criarGestorSessao({ baseUrl: 'http://api.local', armazenamento: armazenamento(), fetch: fetchDaApi() })
    await expect(s.entrarComEmail(ALFA.gestor.email, 'senha-errada-1')).rejects.toMatchObject({ name: 'ApiError', code: 'CREDENCIAIS_INVALIDAS' })
    await expect(s.entrarComCodigo('FUN-ZZZZZZZZ')).rejects.toMatchObject({ code: 'CODIGO_ACESSO_INVALIDO' })
  })

  it('recuperação de senha pelo cliente responde igual exista ou não o e-mail', async () => {
    const s = criarGestorSessao({ baseUrl: 'http://api.local', armazenamento: armazenamento(), fetch: fetchDaApi() })
    await expect(s.recuperarSenha('fantasma@teste.local')).resolves.toBeUndefined()
    await expect(s.recuperarSenha(ALFA.eng1.email)).resolves.toBeUndefined()
  })
})
