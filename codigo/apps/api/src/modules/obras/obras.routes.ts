import { lancamentos } from './lancamentos'
import { FastifyInstance } from 'fastify'
import { supabase } from '../../lib/supabase'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { exigirObra } from '../../lib/acesso'
import {
  handleListarObras,
  handleListarMinhasObras,
  handleBuscarObra,
  handleCriarObra,
  handleEditarObra,
  handleMudarStatusObra,
  handleResumoObras,
  handleResumoFuncionariosObra,
  handleListarMembros,
  handleAdicionarMembro,
  handleRemoverMembro,
} from './obras.controller'

export async function obrasRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)
  lancamentos(app)

  // Permissões: matriz única em @brain-master/permissoes. Escopo (empresa /
  // obras vinculadas / próprio) conferido por exigirObra antes do handler.
  app.get('/', { preHandler: [exigir('obras.listar')], handler: handleListarObras })
  app.get('/painel-engenheiro', { preHandler: [exigir('painel.engenheiro')] }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store')
    const { data, error } = await supabase.rpc('bm_painel_engenheiro', {
      p_usuario: request.usuario.id, p_empresa: request.usuario.empresa_id,
    })
    if (error || !data) return reply.code(500).send({ code: 'ERRO_INTERNO', message: 'Falha ao carregar o painel.' })
    return { data }
  })
  app.get('/minhas', { preHandler: [exigir('obras.listar_vinculadas')], handler: handleListarMinhasObras })
  app.get('/resumo', { preHandler: [exigir('obras.listar')], handler: handleResumoObras })
  app.post('/', { preHandler: [exigir('obras.gerenciar')], handler: handleCriarObra })
  app.get('/:id', { preHandler: [exigir('obras.ver'), exigirObra('obras.ver', 'id')], handler: handleBuscarObra })
  app.patch('/:id', { preHandler: [exigir('obras.gerenciar')], handler: handleEditarObra })
  app.patch('/:id/status', { preHandler: [exigir('obras.gerenciar')], handler: handleMudarStatusObra })

  // Resumo financeiro por funcionário da obra
  app.get('/:id/funcionarios/resumo', {
    preHandler: [exigir('obras.equipe_resumo'), exigirObra('obras.equipe_resumo', 'id')],
    handler: handleResumoFuncionariosObra,
  })

  // Membros (engenheiros vinculados)
  app.get('/:id/membros', { preHandler: [exigir('obras.gerenciar')], handler: handleListarMembros })
  app.post('/:id/membros', { preHandler: [exigir('obras.gerenciar')], handler: handleAdicionarMembro })
  app.delete('/:id/membros/:userId', { preHandler: [exigir('obras.gerenciar')], handler: handleRemoverMembro })
}
