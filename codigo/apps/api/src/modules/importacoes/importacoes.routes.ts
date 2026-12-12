import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { descartarImportacaoSchema, enviarImportacaoSchema } from '@brain-master/validators'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { responderErro } from '../../lib/erros'
import * as service from './importacoes.service'

function invalida(reply: FastifyReply, message: string) {
  return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message })
}

// 20 MB em base64 (+33%) com folga para o JSON.
const LIMITE_CORPO_ENVIO = 28 * 1024 * 1024

export async function importacoesRoutes(app: FastifyInstance) {
  app.post(
    '/',
    { preHandler: [autenticar, exigir('importacao.enviar')], bodyLimit: LIMITE_CORPO_ENVIO },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = enviarImportacaoSchema.safeParse(request.body)
      if (!body.success) return invalida(reply, body.error.errors[0]?.message ?? 'Dados inválidos')
      try {
        return reply.status(201).send({ data: await service.enviar(request.usuario, body.data) })
      } catch (err) {
        return responderErro(reply, err)
      }
    },
  )

  app.get('/', { preHandler: [autenticar, exigir('importacao.ver')] }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      return reply.send({ data: await service.listar(request.usuario.empresa_id) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })

  app.get<{ Params: { id: string } }>('/:id', { preHandler: [autenticar, exigir('importacao.ver')] }, async (request, reply) => {
    try {
      return reply.send({ data: await service.obter(request.usuario.empresa_id, request.params.id) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })

  app.post<{ Params: { id: string } }>('/:id/descartar', { preHandler: [autenticar, exigir('importacao.decidir')] }, async (request, reply) => {
    const body = descartarImportacaoSchema.safeParse(request.body)
    if (!body.success) return invalida(reply, body.error.errors[0]?.message ?? 'Dados inválidos')
    try {
      return reply.send({ data: await service.descartar(request.usuario, request.params.id, body.data) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })
}
