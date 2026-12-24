import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { editarEmpresaSchema } from '@brain-master/validators'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { responderErro } from '../../lib/erros'
import * as service from './empresa.service'

export async function empresaRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)

  // Qualquer perfil vê os dados básicos da PRÓPRIA empresa.
  app.get('/', { preHandler: [exigir('empresa.ver')] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      return reply.send({ data: await service.buscarEmpresa(request.usuario.empresa_id) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })

  app.patch('/', { preHandler: [exigir('empresa.gerenciar')] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = editarEmpresaSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
    }
    try {
      return reply.send({ data: await service.editarEmpresa(request.usuario.empresa_id, body.data) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })
}
