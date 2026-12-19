import { FastifyInstance } from 'fastify'
import {
  handleLogin,
  handleLogout,
  handleTokenLogin,
  handleCadastro,
  handleRenovarSessao,
  handleEu,
  handleEncerrarTodas,
  handleRecuperarSenha,
  handleRedefinirSenha,
} from './auth.controller'
import { autenticar } from '../../middlewares/autenticar'

/** Limite por IP em memória (1ª barreira); o bloqueio real por tentativas fica no banco. */
function limite(max: number, janela: string, message: string) {
  return {
    rateLimit: {
      max,
      timeWindow: janela,
      errorResponseBuilder: () => ({ statusCode: 429, code: 'MUITAS_TENTATIVAS', error: 'Too Many Requests', message }),
    },
  }
}

export async function authRoutes(app: FastifyInstance) {
  // ── Públicas ───────────────────────────────────────────────────────────────
  app.post('/login', { config: limite(30, '15 minutes', 'Muitas tentativas de login. Tente novamente em 15 minutos.'), handler: handleLogin })
  app.post('/cadastro', { config: limite(10, '1 hour', 'Muitos cadastros. Tente novamente em 1 hora.'), handler: handleCadastro })
  app.post('/token-login', { config: limite(10, '1 hour', 'Muitas tentativas. Tente novamente em 1 hora.'), handler: handleTokenLogin })

  // Renovação (todos os logins). /refresh é o nome antigo, mantido como alias.
  const renovar = { config: limite(60, '15 minutes', 'Muitas renovações. Tente novamente em 15 minutos.'), handler: handleRenovarSessao }
  app.post('/sessao/renovar', renovar)
  app.post('/refresh', renovar)

  app.post('/senha/recuperar', { config: limite(10, '15 minutes', 'Muitos pedidos. Tente novamente em 15 minutos.'), handler: handleRecuperarSenha })
  app.post('/senha/redefinir', { config: limite(10, '15 minutes', 'Muitas tentativas. Tente novamente em 15 minutos.'), handler: handleRedefinirSenha })

  // ── Autenticadas ───────────────────────────────────────────────────────────
  app.get('/eu', { preHandler: [autenticar], handler: handleEu })
  app.post('/logout', { preHandler: [autenticar], handler: handleLogout })
  app.post('/sessoes/encerrar-todas', { preHandler: [autenticar], handler: handleEncerrarTodas })
}
