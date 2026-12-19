import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { supabase } from '../../lib/supabase'
import { podeVerFinanceiro, exigirObra } from '../../lib/acesso'
import {
  handleListarServicos,
  handleHistoricoPrecos,
  handleCriarServico,
  handleEditarServico,
  handleDesativarServico,
} from './servicos.controller'

export async function servicosRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)

  app.get<{ Params: { obraId: string } }>('/:obraId/servicos/catalogo', {
    preHandler: [exigir('servicos.ver'), exigirObra('servicos.ver')],
    handler: async (req, reply) => {
      const campos = 'id,nome,unidade_medida,tipo_cobranca,ativo,valor_pagamento::text'
      const { data, error } = await supabase
        .from('servico')
        .select(podeVerFinanceiro(req.usuario) ? campos + ',valor_cobranca::text' : campos)
        .eq('obra_id', req.params.obraId)
        .order('nome')
        .order('id')
      if (error) return reply.code(500).send({ code: 'CATALOGO_INDISPONIVEL' })
      return reply.header('Cache-Control', 'no-store').send({ data })
    },
  })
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
