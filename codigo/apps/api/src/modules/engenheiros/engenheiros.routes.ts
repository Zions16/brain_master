import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import {
  handleListarEngenheiros,
  handleCriarEngenheiro,
  handleRegenerarToken,
} from './engenheiros.controller'

export async function engenheirosRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)

  app.get('/', { preHandler: [exigir('engenheiros.gerenciar')], handler: handleListarEngenheiros })
  app.post('/', { preHandler: [exigir('engenheiros.gerenciar')], handler: handleCriarEngenheiro })
  app.post('/:id/regenerar-token', { preHandler: [exigir('engenheiros.gerenciar')], handler: handleRegenerarToken })
}
