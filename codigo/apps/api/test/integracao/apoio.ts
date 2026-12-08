// Apoio aos testes de integração: app real (Fastify inject), logins e chamadas.
import { randomInt } from 'crypto'
import type { FastifyInstance } from 'fastify'
import { createClient } from '@supabase/supabase-js'
import { buildApp } from '../../src/app'
import { SENHA_TESTE } from './dados'

let app: FastifyInstance | null = null

export async function obterApp(): Promise<FastifyInstance> {
  if (!app) {
    app = await buildApp()
    await app.ready()
  }
  return app
}

export async function fecharApp(): Promise<void> {
  if (app) await app.close()
  app = null
}

/** Cliente com a service_role — o mesmo poder que a API tem sobre o banco. */
export function bancoServiceRole() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export interface Resposta {
  status: number
  corpo: Record<string, unknown> & { data?: unknown; code?: string; message?: string; statusCode?: number }
}

const ipsUsados = new Set<string>()
/**
 * IP de origem exclusivo (aleatório), para o bloqueio por tentativas de um
 * teste não afetar outro — inclusive entre arquivos, que compartilham o banco.
 */
export function novoIp(): string {
  for (;;) {
    const ip = `10.${randomInt(1, 255)}.${randomInt(1, 255)}.${randomInt(1, 255)}`
    if (!ipsUsados.has(ip)) {
      ipsUsados.add(ip)
      return ip
    }
  }
}

export async function chamar(
  metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  url: string,
  opcoes: { token?: string; corpo?: unknown; ip?: string; headers?: Record<string, string> } = {},
): Promise<Resposta> {
  const a = await obterApp()
  const r = await a.inject({
    method: metodo,
    url,
    headers: {
      ...(opcoes.token ? { authorization: `Bearer ${opcoes.token}` } : {}),
      ...(opcoes.headers ?? {}),
    },
    payload: opcoes.corpo as Record<string, unknown> | undefined,
    remoteAddress: opcoes.ip ?? '127.0.0.1',
  })
  let corpo: Resposta['corpo'] = {}
  try {
    corpo = r.body ? (JSON.parse(r.body) as Resposta['corpo']) : {}
  } catch {
    corpo = { bruto: r.body }
  }
  return { status: r.statusCode, corpo }
}

const cacheTokens = new Map<string, string>()

/** Login por e-mail e senha (Supabase Auth local) pela própria API. */
export async function loginEmail(email: string): Promise<string> {
  const emCache = cacheTokens.get(email)
  if (emCache) return emCache
  const r = await chamar('POST', '/api/v1/auth/login', { corpo: { email, senha: SENHA_TESTE }, ip: novoIp() })
  if (r.status !== 200) throw new Error(`login ${email} falhou: ${r.status} ${JSON.stringify(r.corpo)}`)
  const token = (r.corpo.data as { access_token: string }).access_token
  cacheTokens.set(email, token)
  return token
}

export interface SessaoCodigo {
  access_token: string
  refresh_token: string
  expires_in: number
  usuario: { id: string; empresa_id: string; perfil: string; sessao_id: string }
}

/** Login por código de acesso (FUN/ENG). Cada chamada cria uma sessão nova. */
export async function loginCodigo(codigo: string, ip = novoIp()): Promise<SessaoCodigo> {
  const r = await chamar('POST', '/api/v1/auth/token-login', { corpo: { token: codigo }, ip })
  if (r.status !== 200) throw new Error(`login por código ${codigo} falhou: ${r.status} ${JSON.stringify(r.corpo)}`)
  return r.corpo.data as SessaoCodigo
}

export function lista<T = Record<string, unknown>>(r: Resposta): T[] {
  return (r.corpo.data ?? []) as T[]
}
