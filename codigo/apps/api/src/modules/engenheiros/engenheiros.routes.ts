import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import {
  handleListarEngenheiros,
  handleCriarEngenheiro,
  handleRegenerarToken,
  handleRevogarCodigo,
} from './engenheiros.controller'

export async function engenheirosRoutes(app: FastifyInstance) {
  app.addHook('onRequest', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store')
  })
  app.addHook('preHandler', autenticar)

  app.get('/', { preHandler: [exigir('engenheiros.gerenciar')], handler: handleListarEngenheiros })
  app.post('/', { preHandler: [exigir('engenheiros.gerenciar')], handler: handleCriarEngenheiro })
  app.post('/:id/regenerar-token', { preHandler: [exigir('engenheiros.gerenciar')], handler: handleRegenerarToken })
  app.post('/:id/revogar-codigo', { preHandler: [exigir('engenheiros.gerenciar')], handler: handleRevogarCodigo })
}
