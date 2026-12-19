import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { editarUsuarioSchema } from '@brain-master/validators'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { responderErro } from '../../lib/erros'
import * as service from './usuarios.service'

type ComId = FastifyRequest<{ Params: { id: string } }>

export async function usuariosRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)
  // Só GESTOR gerencia usuários, sempre da própria empresa (matriz: usuarios.gerenciar).
  app.addHook('preHandler', exigir('usuarios.gerenciar'))

  app.get('/', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      return reply.send({ data: await service.listarUsuarios(request.usuario.empresa_id) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })

  app.get('/:id', async (request: ComId, reply: FastifyReply) => {
    try {
      return reply.send({ data: await service.buscarUsuario(request.params.id, request.usuario.empresa_id) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })

  app.patch('/:id', async (request: ComId, reply: FastifyReply) => {
    const body = editarUsuarioSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
    }
    try {
      return reply.send({ data: await service.editarUsuario(request.usuario, request.params.id, body.data) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })
}
