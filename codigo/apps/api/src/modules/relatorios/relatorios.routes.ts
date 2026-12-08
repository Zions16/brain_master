import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { handleFechamentoPeriodo } from './relatorios.controller'

export async function relatoriosRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)

  app.get('/fechamento', { preHandler: [exigir('relatorios.ver')], handler: handleFechamentoPeriodo })
}
