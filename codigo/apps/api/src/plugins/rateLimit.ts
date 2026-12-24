import { createHash } from 'node:crypto'
import type { FastifyInstance } from 'fastify'
import fastifyRateLimit from '@fastify/rate-limit'
import { ipDoCliente } from '../lib/ip-cliente'
import { supabase } from '../lib/supabase'

export interface Limites {
  incrementar(chave: string, segundos: number): Promise<{ usos: number; espera: number }>
  consultar(chave: string): Promise<number>
  expirar(): Promise<void>
}

export const postgres: Limites = {
  async incrementar(chave, segundos) {
    const { data, error } = await supabase.rpc('incrementar_limite', { p_chave: chave, p_segundos: segundos })
    if (error || !Number.isInteger(data?.usos) || !Number.isInteger(data?.espera))
      throw new Error('Limite indisponível')
    return data
  },
  async consultar(chave) {
    const { data, error } = await supabase
      .from('limite_api')
      .select('usos')
      .eq('chave', chave)
      .gt('fim', new Date().toISOString())
      .maybeSingle()
    if (error) throw error
    return data?.usos ?? 0
  },
  async expirar() {
    const { error } = await supabase.from('limite_api').delete().lt('fim', new Date().toISOString())
    if (error) throw error
  },
}

export async function pluginRateLimit(app: FastifyInstance, store: Limites = postgres) {
  await app.register(fastifyRateLimit, { global: false, keyGenerator: ipDoCliente })
  const timer = setInterval(() => {
    void store.expirar().catch(() => app.log.warn('Falha na limpeza dos limites'))
  }, 300_000)
  timer.unref()
  app.addHook('onClose', async () => {
    clearInterval(timer)
  })
  app.addHook('onRequest', async (req, reply) => {
    const rota = req.routeOptions.url
    if (!rota?.startsWith('/api/v1/') || req.method === 'OPTIONS' || rota.endsWith('/health')) return
    const ip = ipDoCliente(req)
    let usuario = ''
    const token = req.headers.authorization
    if (token?.startsWith('Bearer ')) {
      try {
        usuario = app.jwt.verify<{ sub: string }>(token.slice(7)).sub ?? ''
      } catch {
        /* A autenticação da rota continua responsável por negar o acesso. */
      }
    }
    const limites: [string, number, number][] = [['global|' + ip + '|' + usuario, 300, 60]]
    const regra = req.routeOptions.config.rateLimit
    if (regra && typeof regra.max === 'number') {
      limites.push([
        rota.replace(/\/refresh$/, '/sessao/renovar') + '|' + ip,
        regra.max,
        regra.timeWindow === '1 hour' ? 3600 : 900,
      ])
    } else if (rota.includes('/importacoes') && req.method === 'POST') {
      limites.push(['importar|' + ip + '|' + usuario, 10, 60])
    }
    try {
      for (const [id, max, janela] of limites) {
        const chave = createHash('sha256').update(id).digest('hex')
        const { usos, espera } = await store.incrementar(chave, janela)
        if (usos > max)
          return reply.code(429).header('Retry-After', espera).send({
            statusCode: 429,
            code: 'MUITAS_TENTATIVAS',
            error: 'Too Many Requests',
            message: 'Aguarde e tente novamente.',
          })
      }
    } catch {
      return reply.code(503).send({ statusCode: 503, code: 'INDISPONIVEL', message: 'Tente novamente em instantes.' })
    }
  })
}
