import Fastify, { type FastifyError } from 'fastify'
import fastifyJwt from '@fastify/jwt'
import { Sentry } from './lib/sentry'
import { config } from './lib/config'
import { paraRespostaDeErro } from './lib/app-error'
import { ACCESS_TOKEN_TTL_SEGUNDOS } from './lib/sessao'
import { supabase } from './lib/supabase'
import { JWT_AUDIENCIA, JWT_EMISSOR } from './middlewares/autenticar'
import { pluginCors } from './plugins/cors'
import { pluginHelmet } from './plugins/helmet'
import { pluginRateLimit } from './plugins/rateLimit'
import { authRoutes } from './modules/auth/auth.routes'
import { obrasRoutes } from './modules/obras/obras.routes'
import { funcionariosRoutes } from './modules/funcionarios/funcionarios.routes'
import { engenheirosRoutes } from './modules/engenheiros/engenheiros.routes'
import { servicosRoutes } from './modules/servicos/servicos.routes'
import { medicoesRoutes } from './modules/medicoes/medicoes.routes'
import { medicoesGlobalRoutes } from './modules/medicoes/medicoes.global.routes'
import { relatoriosRoutes } from './modules/relatorios/relatorios.routes'
import { pagamentosRoutes } from './modules/pagamentos/pagamentos.routes'
import { billingRoutes } from './modules/billing/billing.routes'
import { empresaRoutes } from './modules/empresa/empresa.routes'
import { usuariosRoutes } from './modules/usuarios/usuarios.routes'
import { convitesRoutes } from './modules/convites/convites.routes'
import { importacoesRoutes } from './modules/importacoes/importacoes.routes'

const VERSAO_API = process.env.npm_package_version ?? '0.1.0'

export async function buildApp() {
  // S3: valida segredos e variáveis obrigatórias ANTES de qualquer registro.
  // Lança (e a API não sobe) se JWT_SECRET/CODIGO_ACESSO_SEGREDO faltarem ou forem fracos.
  const cfg = config()

  const app = Fastify({
    // N proxies confiáveis → confia nos N primeiros saltos (mesma regra do proxy-addr)
    trustProxy: typeof cfg.trustProxy === 'number' ? (_endereco: string, salto: number) => salto < (cfg.trustProxy as number) : cfg.trustProxy,
    logger: !cfg.ehTeste
      ? {
          redact: [
            'req.headers.authorization',
            'req.headers.cookie',
            'body.password',
            'body.senha',
            'body.token',
            'body.codigo',
            'body.refresh_token',
            'body.nova_senha',
            'query.token',
          ],
          level: 'info',
        }
      : false,
  })

  await pluginHelmet(app)
  await pluginCors(app)
  await pluginRateLimit(app)
  await app.register(fastifyJwt, {
    secret: cfg.jwtSecret,
    sign: {
      algorithm: 'HS256',
      iss: JWT_EMISSOR,
      aud: JWT_AUDIENCIA,
      // Texto, não número: no @fastify/jwt um número é lido em SEGUNDOS.
      expiresIn: `${ACCESS_TOKEN_TTL_SEGUNDOS}s`,
    },
    verify: {
      algorithms: ['HS256'],
      allowedIss: JWT_EMISSOR,
      allowedAud: JWT_AUDIENCIA,
    },
  })

  app.register(authRoutes, { prefix: '/api/v1/auth' })
  app.register(obrasRoutes, { prefix: '/api/v1/obras' })
  app.register(funcionariosRoutes, { prefix: '/api/v1/funcionarios' })
  app.register(engenheirosRoutes, { prefix: '/api/v1/engenheiros' })
  app.register(servicosRoutes, { prefix: '/api/v1/obras' })
  app.register(medicoesRoutes, { prefix: '/api/v1/obras' })
  app.register(medicoesGlobalRoutes, { prefix: '/api/v1/medicoes' })
  app.register(relatoriosRoutes, { prefix: '/api/v1/relatorios' })
  app.register(pagamentosRoutes, { prefix: '/api/v1/obras' })
  app.register(billingRoutes, { prefix: '/api/v1/billing' })
  app.register(empresaRoutes, { prefix: '/api/v1/empresa' })
  app.register(usuariosRoutes, { prefix: '/api/v1/usuarios' })
  app.register(convitesRoutes, { prefix: '/api/v1/convites' })
  app.register(importacoesRoutes, { prefix: '/api/v1/importacoes' })

  // Liveness: responde 200 mesmo com o banco fora (para não reiniciar o
  // container em loop quando o Supabase FREE pausa), mas informa o estado.
  app.get('/health', async () => {
    const { error } = await supabase.from('empresa').select('id', { head: true, count: 'exact' }).limit(1)
    return { status: 'ok', versao: VERSAO_API, banco: error ? 'indisponivel' : 'ok' }
  })

  app.setNotFoundHandler((_request, reply) => {
    return reply.status(404).send({ statusCode: 404, code: 'NAO_ENCONTRADO', error: 'Not Found', message: 'Rota não encontrada' })
  })

  app.setErrorHandler((error: FastifyError, _request, reply) => {
    const corpo = paraRespostaDeErro(error)
    if (corpo.statusCode >= 500) {
      Sentry.captureException(error)
      app.log.error(error)
    }
    return reply.status(corpo.statusCode).send(corpo)
  })

  return app
}
