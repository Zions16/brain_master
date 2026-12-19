import { FastifyRequest, FastifyReply } from 'fastify'
import { omitir } from '../../lib/objeto'
import { criarServicoSchema, editarServicoSchema } from '@brain-master/validators'
import * as servicosService from './servicos.service'
import { responderErro } from '../../lib/erros'
import { podeVerFinanceiro } from '../../lib/acesso'

type ObraParams = { obraId: string }
type ServicoParams = { obraId: string; id: string }

export async function handleListarServicos(request: FastifyRequest<{ Params: ObraParams }>, reply: FastifyReply) {
  try {
    const servicos = await servicosService.listarServicos(request.params.obraId, request.usuario.empresa_id)
    // Preço de cobrança (receita da empresa) só para GESTOR e FINANCEIRO
    if (!podeVerFinanceiro(request.usuario)) {
      return reply.send({ data: servicos.map((s) => omitir(s, 'valor_cobranca')) })
    }
    return reply.send({ data: servicos })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleCriarServico(request: FastifyRequest<{ Params: ObraParams }>, reply: FastifyReply) {
  const body = criarServicoSchema.safeParse(request.body)
  if (!body.success) {
    return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
  }
  try {
    const servico = await servicosService.salvarServico(null, body.data, request.params.obraId, request.usuario.empresa_id, request.usuario.id)
    return reply.status(201).send({ data: servico })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleEditarServico(request: FastifyRequest<{ Params: ServicoParams }>, reply: FastifyReply) {
  const body = editarServicoSchema.safeParse(request.body)
  if (!body.success) {
    return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
  }
  try {
    const servico = await servicosService.salvarServico(request.params.id, body.data, request.params.obraId, request.usuario.empresa_id, request.usuario.id)
    return reply.send({ data: servico })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleDesativarServico(request: FastifyRequest<{ Params: ServicoParams }>, reply: FastifyReply) {
  try {
    await servicosService.desativarServico(request.params.id, request.params.obraId, request.usuario.empresa_id)
    return reply.status(204).send()
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleHistoricoPrecos(request: FastifyRequest<{ Params: ServicoParams }>, reply: FastifyReply) {
  if (!podeVerFinanceiro(request.usuario)) return reply.code(403).send({ code: 'SEM_PERMISSAO' })
  try {
    const data = await servicosService.historicoPrecos(request.params.id, request.params.obraId, request.usuario.empresa_id)
    return reply.header('Cache-Control', 'no-store').send({ data })
  } catch (err) {
    return responderErro(reply, err)
  }
}
