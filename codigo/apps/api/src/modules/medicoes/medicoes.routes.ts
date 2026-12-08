import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { exigirObra } from '../../lib/acesso'
import {
  handleListarMedicoes,
  handleBuscarMedicao,
  handleRegistrarMedicao,
  handleCorrigirMedicao,
  handleAprovarMedicao,
  handleRejeitarMedicao,
  handleCancelarMedicao,
  handleBuscarHistorico,
} from './medicoes.controller'

// COMPRAS não vê medições (RN-033); ENGENHEIRO só obras vinculadas (RN-031);
// FUNCIONARIO só as próprias medições (RN-032) — ver @brain-master/permissoes.
const ver = [exigir('medicoes.ver'), exigirObra('medicoes.ver')]

export async function medicoesRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)

  app.get('/:obraId/medicoes', { preHandler: ver, handler: handleListarMedicoes })
  app.post('/:obraId/medicoes', { preHandler: [exigir('medicoes.registrar'), exigirObra('medicoes.registrar')], handler: handleRegistrarMedicao })

  // rotas estáticas de sub-ação antes de /:id para evitar conflito
  app.patch('/:obraId/medicoes/:id/corrigir', { preHandler: [exigir('medicoes.corrigir'), exigirObra('medicoes.corrigir')], handler: handleCorrigirMedicao })
  app.patch('/:obraId/medicoes/:id/aprovar', { preHandler: [exigir('aprovacoes.decidir'), exigirObra('aprovacoes.decidir')], handler: handleAprovarMedicao })
  app.patch('/:obraId/medicoes/:id/rejeitar', { preHandler: [exigir('aprovacoes.decidir'), exigirObra('aprovacoes.decidir')], handler: handleRejeitarMedicao })
  app.patch('/:obraId/medicoes/:id/cancelar', { preHandler: [exigir('medicoes.cancelar'), exigirObra('medicoes.cancelar')], handler: handleCancelarMedicao })
  app.get('/:obraId/medicoes/:id/historico', { preHandler: [exigir('medicoes.historico'), exigirObra('medicoes.historico')], handler: handleBuscarHistorico })

  app.get('/:obraId/medicoes/:id', { preHandler: ver, handler: handleBuscarMedicao })
}
