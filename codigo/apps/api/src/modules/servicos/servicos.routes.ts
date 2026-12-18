import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { exigirObra } from '../../lib/acesso'
import {
  handleListarServicos,
  handleHistoricoPrecos,
  handleCriarServico,
  handleEditarServico,
  handleDesativarServico,
} from './servicos.controller'

export async function servicosRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)

  app.get('/:obraId/servicos', {
    // COMPRAS não vê preços de mão de obra (RN-033); escopo por obra (RN-031/RN-032)
    preHandler: [exigir('servicos.ver'), exigirObra('servicos.ver')],
    handler: handleListarServicos,
  })
  app.get('/:obraId/servicos/:id/precos', {
    preHandler: [exigir('servicos.ver'), exigirObra('servicos.ver')],
    handler: handleHistoricoPrecos,
  })
  app.post('/:obraId/servicos', {
    preHandler: [exigir('servicos.gerenciar'), exigirObra('servicos.gerenciar')],
    handler: handleCriarServico,
  })
  app.patch('/:obraId/servicos/:id', {
    preHandler: [exigir('servicos.gerenciar'), exigirObra('servicos.gerenciar')],
    handler: handleEditarServico,
  })
  app.delete('/:obraId/servicos/:id', {
    preHandler: [exigir('servicos.gerenciar'), exigirObra('servicos.gerenciar')],
    handler: handleDesativarServico,
  })
}
