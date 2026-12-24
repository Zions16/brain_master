import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { exigirObra } from '../../lib/acesso'
import {
  handleCalcularPagamento,
  handleListarPagamentos,
  handleCriarPagamento,
  handleRealizarPagamento,
  handleCancelarPagamento,
} from './pagamentos.controller'

export async function pagamentosRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)

  // rota estática /calcular registrada antes de /:id para evitar conflito
  app.get('/:obraId/pagamentos/calcular', {
    preHandler: [exigir('pagamentos.ver'), exigirObra('pagamentos.ver')],
    handler: handleCalcularPagamento,
  })
  app.get('/:obraId/pagamentos', {
    preHandler: [exigir('pagamentos.ver'), exigirObra('pagamentos.ver')],
    handler: handleListarPagamentos,
  })
  app.post('/:obraId/pagamentos', {
    preHandler: [exigir('pagamentos.gerenciar'), exigirObra('pagamentos.gerenciar')],
    handler: handleCriarPagamento,
  })
  app.patch('/:obraId/pagamentos/:id/realizar', {
    preHandler: [exigir('pagamentos.gerenciar'), exigirObra('pagamentos.gerenciar')],
    handler: handleRealizarPagamento,
  })
  app.patch('/:obraId/pagamentos/:id/cancelar', {
    preHandler: [exigir('pagamentos.gerenciar'), exigirObra('pagamentos.gerenciar')],
    handler: handleCancelarPagamento,
  })
}
