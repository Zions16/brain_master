// S3 (JWT_SECRET obrigatório), tokens inválidos/expirados e S6 (códigos com
// hash, bloqueio por tentativas, sessões revogáveis com rotação).
import { spawnSync } from 'child_process'
import path from 'path'
import { createSigner } from 'fast-jwt'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { carregarConfig, ErroConfiguracao } from '../../src/lib/config'
import { hashCodigoAcesso } from '../../src/lib/codigo-acesso'
import { JWT_AUDIENCIA, JWT_EMISSOR } from '../../src/middlewares/autenticar'
import { bancoServiceRole, chamar, fecharApp, loginCodigo, loginEmail, novoIp, obterApp } from './apoio'
import { ALFA, SEGREDO_CODIGO_TESTE } from './dados'

const V1 = '/api/v1'
const SEGREDO_FORTE = 'a3f9c2e17b4d8f6a0c5e2b9d7f1a4c8e6b3d0f9a2c7e5b1d8f4a6c0e3b9d2f7a'
const SEGREDO_FORTE_2 = '7d1e9b3f5a2c8e0b6d4f1a9c3e7b5d2f8a0c6e4b1d9f3a7c5e2b8d0f6a4c1e93'
const baseEnv = { SUPABASE_URL: 'http://127.0.0.1:54321', SUPABASE_SERVICE_KEY: 'chave-de-servico-local' }

afterAll(fecharApp)

describe('S3 — configuração obrigatória', () => {
  it('sem JWT_SECRET a configuração é recusada (fora de teste)', () => {
    expect(() => carregarConfig({ ...baseEnv, NODE_ENV: 'production', CODIGO_ACESSO_SEGREDO: SEGREDO_FORTE })).toThrow(ErroConfiguracao)
    expect(() => carregarConfig({ ...baseEnv, NODE_ENV: 'development', CODIGO_ACESSO_SEGREDO: SEGREDO_FORTE })).toThrow(/JWT_SECRET não definido/)
  })

  it('o antigo segredo padrão e valores de exemplo são recusados', () => {
    for (const fraco of ['brain-master-dev-secret', 'troque-por-string-aleatoria-longa']) {
      expect(() => carregarConfig({ ...baseEnv, NODE_ENV: 'production', JWT_SECRET: fraco, CODIGO_ACESSO_SEGREDO: SEGREDO_FORTE })).toThrow(ErroConfiguracao)
    }
  })

  it('segredo com menos de 32 bytes ou sem variedade é recusado', () => {
    expect(() => carregarConfig({ ...baseEnv, NODE_ENV: 'production', JWT_SECRET: 'curto-demais-123', CODIGO_ACESSO_SEGREDO: SEGREDO_FORTE })).toThrow(/32 bytes/)
    expect(() => carregarConfig({ ...baseEnv, NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(64), CODIGO_ACESSO_SEGREDO: SEGREDO_FORTE })).toThrow(/variedade/)
  })

  it('o segredo de TESTE do seed é recusado fora de NODE_ENV=test', () => {
    expect(() => carregarConfig({ ...baseEnv, NODE_ENV: 'production', JWT_SECRET: SEGREDO_FORTE, CODIGO_ACESSO_SEGREDO: SEGREDO_CODIGO_TESTE })).toThrow(/TESTE/)
  })

  it('JWT_SECRET e CODIGO_ACESSO_SEGREDO iguais são recusados', () => {
    expect(() => carregarConfig({ ...baseEnv, NODE_ENV: 'production', JWT_SECRET: SEGREDO_FORTE, CODIGO_ACESSO_SEGREDO: SEGREDO_FORTE })).toThrow(/diferentes/)
  })

  it('a mensagem de erro nunca contém o valor do segredo', () => {
    try {
      carregarConfig({ ...baseEnv, NODE_ENV: 'production', JWT_SECRET: 'segredo-fraco-xyz', CODIGO_ACESSO_SEGREDO: SEGREDO_FORTE })
    } catch (e) {
      expect((e as Error).message).not.toContain('segredo-fraco-xyz')
    }
  })

  it('configuração válida é aceita', () => {
    const c = carregarConfig({ ...baseEnv, NODE_ENV: 'production', JWT_SECRET: SEGREDO_FORTE, CODIGO_ACESSO_SEGREDO: SEGREDO_FORTE_2 })
    expect(c.jwtSecret).toBe(SEGREDO_FORTE)
  })

  it('o SERVIDOR não inicia sem JWT_SECRET (processo real, sai com código 1)', () => {
    const raizApi = path.resolve(__dirname, '../..')
    const r = spawnSync(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: raizApi,
      env: { PATH: process.env.PATH, NODE_ENV: 'production', ...baseEnv, CODIGO_ACESSO_SEGREDO: SEGREDO_FORTE, PORT: '0', DOTENV_CONFIG_PATH: '/dev/null' },
      encoding: 'utf8',
      timeout: 60_000,
    })
    expect(r.status).toBe(1)
    expect(r.stderr).toMatch(/A API não vai iniciar: JWT_SECRET não definido/)
  }, 90_000)
})

describe('Tokens inválidos e expirados são rejeitados', () => {
  const rota = `${V1}/obras`

  it('sem token → 401 TOKEN_AUSENTE', async () => {
    const r = await chamar('GET', rota)
    expect(r.status).toBe(401)
    expect(r.corpo.code).toBe('TOKEN_AUSENTE')
  })

  it('token malformado → 401 TOKEN_INVALIDO', async () => {
    const r = await chamar('GET', rota, { token: 'isto-nao-e-um-jwt' })
    expect(r.status).toBe(401)
    expect(r.corpo.code).toBe('TOKEN_INVALIDO')
  })

  it('token da API assinado com OUTRO segredo → 401 TOKEN_INVALIDO', async () => {
    const assinar = createSigner({ key: SEGREDO_FORTE, iss: JWT_EMISSOR, aud: JWT_AUDIENCIA, expiresIn: 60_000 })
    const falso = assinar({ sub: ALFA.gestor.id, empresa_id: ALFA.empresa, nome: 'x', perfil: 'GESTOR', sid: '00000000-0000-4000-8000-000000000000', tipo: 'usuario' })
    const r = await chamar('GET', rota, { token: falso })
    expect(r.status).toBe(401)
    expect(r.corpo.code).toBe('TOKEN_INVALIDO')
  })

  it('token com alg "none" → 401 TOKEN_INVALIDO', async () => {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const semAssinatura = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ iss: JWT_EMISSOR, aud: JWT_AUDIENCIA, sub: ALFA.gestor.id, empresa_id: ALFA.empresa, perfil: 'GESTOR', sid: 'x', tipo: 'usuario', exp: Math.floor(Date.now() / 1000) + 600 })}.`
    const r = await chamar('GET', rota, { token: semAssinatura })
    expect(r.status).toBe(401)
    expect(r.corpo.code).toBe('TOKEN_INVALIDO')
  })

  it('token da API EXPIRADO (assinado com o segredo certo) → 401 TOKEN_EXPIRADO', async () => {
    const sessao = await loginCodigo(ALFA.eng1.codigo)
    const app = await obterApp()
    const umaHoraAtras = Date.now() - 2 * 60 * 60 * 1000
    const expirado = app.jwt.sign(
      { sub: ALFA.eng1.id, empresa_id: ALFA.empresa, nome: 'Engenheiro Alfa 1', perfil: 'ENGENHEIRO', sid: sessao.usuario.sessao_id, tipo: 'usuario' },
      { clockTimestamp: umaHoraAtras, expiresIn: '1m' },
    )
    const r = await chamar('GET', `${V1}/obras/minhas`, { token: expirado })
    expect(r.status).toBe(401)
    expect(r.corpo.code).toBe('TOKEN_EXPIRADO')
  })

  it('token do Supabase inválido → 401', async () => {
    const r = await chamar('GET', rota, { token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.assinatura-invalida' })
    expect(r.status).toBe(401)
  })
})

describe('S6 — códigos de acesso', () => {
  it('o banco guarda só o hash; o código em texto não existe em nenhuma coluna', async () => {
    const db = bancoServiceRole()
    const { data } = await db.from('funcionario').select('*').eq('id', ALFA.func1.id).single()
    expect(data).not.toHaveProperty('token_acesso')
    expect(data!.codigo_acesso_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(JSON.stringify(data)).not.toContain(ALFA.func1.codigo)
    expect(data!.codigo_acesso_hash).toBe(hashCodigoAcesso(ALFA.func1.codigo, SEGREDO_CODIGO_TESTE))
  })

  it('login por código devolve access (1 h) e refresh token, e aceita minúsculas', async () => {
    const s = await loginCodigo(ALFA.func1.codigo.toLowerCase())
    expect(s.expires_in).toBe(3600)
    expect(s.refresh_token).toMatch(/^[0-9a-f-]{36}\.[A-Za-z0-9_-]{40,}$/)
    expect(s.usuario).toMatchObject({ id: ALFA.func1.id, perfil: 'FUNCIONARIO', empresa_id: ALFA.empresa })
  })

  it('o access token emitido vale exatamente 1 hora (exp - iat = 3600 s)', async () => {
    const s = await loginCodigo(ALFA.func1.codigo)
    const payload = JSON.parse(Buffer.from(s.access_token.split('.')[1]!, 'base64url').toString()) as { iat: number; exp: number; iss: string; aud: string; sid: string }
    expect(payload.exp - payload.iat).toBe(3600)
    expect(payload).toMatchObject({ iss: JWT_EMISSOR, aud: JWT_AUDIENCIA, sid: s.usuario.sessao_id })
  })

  it('formato antigo (5 caracteres) é recusado', async () => {
    const r = await chamar('POST', `${V1}/auth/token-login`, { corpo: { token: 'FUN-ABCDE' }, ip: novoIp() })
    expect(r.status).toBe(400)
  })

  it('5 códigos errados bloqueiam o IP (429), mesmo com um código certo depois', async () => {
    const ip = novoIp()
    for (let i = 0; i < 5; i++) {
      const r = await chamar('POST', `${V1}/auth/token-login`, { corpo: { token: 'FUN-ZZZZZZZZ' }, ip })
      expect(r.status).toBe(401)
      expect(r.corpo.code).toBe('CODIGO_ACESSO_INVALIDO')
    }
    const bloqueado = await chamar('POST', `${V1}/auth/token-login`, { corpo: { token: ALFA.func1.codigo }, ip })
    expect(bloqueado.status).toBe(429)
    expect(bloqueado.corpo.code).toBe('MUITAS_TENTATIVAS')
    // outro IP continua conseguindo entrar
    const outro = await chamar('POST', `${V1}/auth/token-login`, { corpo: { token: ALFA.func1.codigo }, ip: novoIp() })
    expect(outro.status).toBe(200)
  })

  it('a tentativa é registrada sem o IP em claro', async () => {
    const db = bancoServiceRole()
    const { data } = await db.from('tentativa_acesso').select('chave').limit(5)
    for (const t of data ?? []) expect(t.chave).toMatch(/^[0-9a-f]{64}$/)
  })

  it('gestor recebe o código uma única vez ao cadastrar; a listagem não o mostra', async () => {
    const gestor = await loginEmail(ALFA.gestor.email)
    const criado = await chamar('POST', `${V1}/funcionarios`, {
      token: gestor,
      corpo: { nome: 'Funcionário Criado no Teste', tipo_pagamento: 'POR_PRODUCAO', obra_id: ALFA.obraNorte },
    })
    expect(criado.status).toBe(201)
    const novo = criado.corpo.data as { id: string; codigo_acesso: string }
    expect(novo.codigo_acesso).toMatch(/^FUN-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/)

    const detalhe = await chamar('GET', `${V1}/funcionarios/${novo.id}`, { token: gestor })
    expect(JSON.stringify(detalhe.corpo)).not.toContain(novo.codigo_acesso)
    expect(detalhe.corpo.data).not.toHaveProperty('codigo_acesso_hash')

    // e o código recebido funciona
    const s = await loginCodigo(novo.codigo_acesso)
    expect(s.usuario.id).toBe(novo.id)
  })
})

describe('S6 — sessões revogáveis', () => {
  it('refresh renova com rotação; o refresh antigo, se reutilizado, encerra a sessão', async () => {
    const s = await loginCodigo(ALFA.func2.codigo)
    const renovada = await chamar('POST', `${V1}/auth/sessao/renovar`, { corpo: { refresh_token: s.refresh_token } })
    expect(renovada.status).toBe(200)
    const nova = renovada.corpo.data as { access_token: string; refresh_token: string }
    expect(nova.refresh_token).not.toBe(s.refresh_token)

    // reuso do refresh antigo = vazamento → sessão revogada
    const reuso = await chamar('POST', `${V1}/auth/sessao/renovar`, { corpo: { refresh_token: s.refresh_token } })
    expect(reuso.status).toBe(401)
    expect(reuso.corpo.code).toBe('SESSAO_REVOGADA')

    // e o access token da sessão deixa de valer na hora
    const depois = await chamar('GET', `${V1}/funcionarios/me`, { token: nova.access_token })
    expect(depois.status).toBe(401)
    expect(depois.corpo.code).toBe('SESSAO_REVOGADA')
  })

  it('logout revoga a sessão: o mesmo access token é recusado em seguida', async () => {
    const s = await loginCodigo(ALFA.eng2.codigo)
    expect((await chamar('GET', `${V1}/obras/minhas`, { token: s.access_token })).status).toBe(200)
    expect((await chamar('POST', `${V1}/auth/logout`, { token: s.access_token })).status).toBe(204)
    const r = await chamar('GET', `${V1}/obras/minhas`, { token: s.access_token })
    expect(r.status).toBe(401)
    expect(r.corpo.code).toBe('SESSAO_REVOGADA')
  })

  it('regenerar o código invalida o código antigo e encerra as sessões abertas', async () => {
    const gestor = await loginEmail(ALFA.gestor.email)
    const antes = await loginCodigo(ALFA.func3.codigo)

    const r = await chamar('POST', `${V1}/funcionarios/${ALFA.func3.id}/regenerar-codigo`, { token: gestor })
    expect(r.status).toBe(200)
    const novoCodigo = (r.corpo.data as { codigo_acesso: string }).codigo_acesso
    expect(novoCodigo).not.toBe(ALFA.func3.codigo)

    const sessaoAntiga = await chamar('GET', `${V1}/funcionarios/me`, { token: antes.access_token })
    expect(sessaoAntiga.corpo.code).toBe('SESSAO_REVOGADA')

    const codigoAntigo = await chamar('POST', `${V1}/auth/token-login`, { corpo: { token: ALFA.func3.codigo }, ip: novoIp() })
    expect(codigoAntigo.status).toBe(401)

    expect((await loginCodigo(novoCodigo)).usuario.id).toBe(ALFA.func3.id)
  })

  it('funcionário desativado no banco não renova a sessão nem entra de novo', async () => {
    const gestor = await loginEmail(ALFA.gestor.email)
    const criado = await chamar('POST', `${V1}/funcionarios`, {
      token: gestor,
      corpo: { nome: 'Funcionário Para Desativar', tipo_pagamento: 'POR_PRODUCAO', obra_id: ALFA.obraNorte },
    })
    const f = criado.corpo.data as { id: string; codigo_acesso: string }
    const s = await loginCodigo(f.codigo_acesso)
    await bancoServiceRole().from('funcionario').update({ ativo: false }).eq('id', f.id)

    const renovar = await chamar('POST', `${V1}/auth/sessao/renovar`, { corpo: { refresh_token: s.refresh_token } })
    expect(renovar.status).toBe(401)
    const entrar = await chamar('POST', `${V1}/auth/token-login`, { corpo: { token: f.codigo_acesso }, ip: novoIp() })
    expect(entrar.status).toBe(401)
  })

  it('o engenheiro não usa o refresh de um funcionário para virar outra pessoa', async () => {
    const s = await loginCodigo(ALFA.eng1.codigo)
    const adulterado = s.refresh_token.replace(/\.[^.]+$/, '.' + 'A'.repeat(43))
    const r = await chamar('POST', `${V1}/auth/sessao/renovar`, { corpo: { refresh_token: adulterado } })
    expect(r.status).toBe(401)
  })
})

beforeAll(async () => {
  await obterApp()
})
