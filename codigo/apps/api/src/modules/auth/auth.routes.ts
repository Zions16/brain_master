import { FastifyInstance } from 'fastify'
import { handleLogin, handleRefresh, handleLogout, handleTokenLogin, handleCadastro, handleRenovarSessao } from './auth.controller'
import { autenticar } from '../../middlewares/autenticar'

export async function authRoutes(app: FastifyInstance) {
  app.post('/login', {
    config: {
      rateLimit: {
        max: 5,
        timeWindow: '15 minutes',
        errorResponseBuilder: () => ({
          statusCode: 429,
          code: 'MUITAS_TENTATIVAS',
          error: 'Too Many Requests',
          message: 'Muitas tentativas de login. Tente novamente em 15 minutos.',
        }),
      },
    },
    handler: handleLogin,
  })

  app.post('/cadastro', {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '1 hour',
        errorResponseBuilder: () => ({
          statusCode: 429,
          code: 'MUITAS_TENTATIVAS',
          error: 'Too Many Requests',
          message: 'Muitos cadastros. Tente novamente em 1 hora.',
        }),
      },
    },
    handler: handleCadastro,
  })

  app.post('/token-login', {
    config: {
      rateLimit: {
        max: 10,
        timeWindow: '1 hour',
        errorResponseBuilder: () => ({
          statusCode: 429,
          code: 'MUITAS_TENTATIVAS',
          error: 'Too Many Requests',
          message: 'Muitas tentativas. Tente novamente em 1 hora.',
        }),
      },
    },
    handler: handleTokenLogin,
  })

  app.post('/refresh', {
    config: {
      rateLimit: {
        max: 30,
        timeWindow: '15 minutes',
        errorResponseBuilder: () => ({
          statusCode: 429,
          code: 'MUITAS_TENTATIVAS',
          error: 'Too Many Requests',
          message: 'Muitas tentativas de refresh. Tente novamente em 15 minutos.',
        }),
      },
    },
    handler: handleRefresh,
  })

  // Login por código: renovação do access token com rotação do refresh token (S6)
  app.post('/sessao/renovar', {
    config: {
      rateLimit: {
        max: 30,
        timeWindow: '15 minutes',
        errorResponseBuilder: () => ({
          statusCode: 429,
          code: 'MUITAS_TENTATIVAS',
          error: 'Too Many Requests',
          message: 'Muitas renovações. Tente novamente em 15 minutos.',
        }),
      },
    },
    handler: handleRenovarSessao,
  })

  app.post('/logout', {
    preHandler: [autenticar],
    handler: handleLogout,
  })
}
