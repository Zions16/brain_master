import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { supabase } from '../../lib/supabase'
import { exigir } from '../../middlewares/autorizar'
import { handleListarPendentesAprovacao } from './medicoes.controller'

export async function medicoesGlobalRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)
  app.get('/pendentes/contagem', { preHandler: [exigir('aprovacoes.listar')] }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const { count, error } = await supabase.from('medicao')
      .select('id,obra:obra_id!inner(empresa_id)', { count: 'exact', head: true })
      .eq('obra.empresa_id', req.usuario.empresa_id)
      .eq('status', 'pendente_aprovacao')
    if (error || count === null) return reply.code(500).send({ code: 'CONTAGEM_INDISPONIVEL', message: 'Não foi possível contar as aprovações.' })
    return { data: { aprovacoes: count } }
  })

  app.get('/pendentes', { preHandler: [exigir('aprovacoes.listar')], handler: handleListarPendentesAprovacao })
}
