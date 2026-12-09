import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { aceitarConviteSchema, criarConviteSchema } from '@brain-master/validators'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { responderErro } from '../../lib/erros'
import { emitirSessao } from '../auth/auth.controller'
import * as service from './convites.service'

function invalida(reply: FastifyReply, message: string) {
  return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message })
}

const limitePublico = {
  rateLimit: {
    max: 20,
    timeWindow: '15 minutes',
    errorResponseBuilder: () => ({ statusCode: 429, code: 'MUITAS_TENTATIVAS', error: 'Too Many Requests', message: 'Muitas tentativas. Aguarde alguns minutos.' }),
  },
}

export async function convitesRoutes(app: FastifyInstance) {
  // ── Públicas (quem recebeu o e-mail) ───────────────────────────────────────
  app.get<{ Querystring: { token?: string } }>('/consultar', { config: limitePublico }, async (request, reply) => {
    const token = request.query.token ?? ''
    if (token.length < 20 || token.length > 200) return invalida(reply, 'Token inválido')
    try {
      return reply.send({ data: await service.consultarConvite(token) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })

  app.post('/aceitar', { config: limitePublico }, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = aceitarConviteSchema.safeParse(request.body)
    if (!body.success) return invalida(reply, body.error.errors[0]?.message ?? 'Dados inválidos')
    try {
      const usuario = await service.aceitarConvite(body.data)
      return reply.status(201).send({ data: await emitirSessao(reply, usuario, 'usuario') })
    } catch (err) {
      return responderErro(reply, err)
    }
  })

  // ── Gestor ─────────────────────────────────────────────────────────────────
  const gestor = { preHandler: [autenticar, exigir('usuarios.gerenciar')] }

  app.get('/', gestor, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      return reply.send({ data: await service.listarConvites(request.usuario.empresa_id) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })

  app.post('/', gestor, async (request: FastifyRequest, reply: FastifyReply) => {
    const body = criarConviteSchema.safeParse(request.body)
    if (!body.success) return invalida(reply, body.error.errors[0]?.message ?? 'Dados inválidos')
    try {
      return reply.status(201).send({ data: await service.criarConvite(request.usuario, body.data) })
    } catch (err) {
      return responderErro(reply, err)
    }
  })

  app.delete<{ Params: { id: string } }>('/:id', gestor, async (request, reply) => {
    try {
      await service.revogarConvite(request.usuario.empresa_id, request.params.id)
      return reply.status(204).send()
    } catch (err) {
      return responderErro(reply, err)
    }
  })
}
