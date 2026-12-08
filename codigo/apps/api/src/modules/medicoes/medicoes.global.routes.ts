import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { handleListarPendentesAprovacao } from './medicoes.controller'

export async function medicoesGlobalRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)

  app.get('/pendentes', { preHandler: [exigir('aprovacoes.listar')], handler: handleListarPendentesAprovacao })
}
