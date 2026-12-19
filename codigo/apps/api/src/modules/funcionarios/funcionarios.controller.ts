import { omitir } from '../../lib/objeto'
import { FastifyRequest, FastifyReply } from 'fastify'
import { criarFuncionarioSchema, editarFuncionarioSchema, producaoQuerySchema } from '@brain-master/validators'
import * as funcionariosService from './funcionarios.service'
import { responderErro } from '../../lib/erros'
import { obrasPermitidasParaListar, podeVerFinanceiro } from '../../lib/acesso'

export async function handleListarFuncionarios(
  request: FastifyRequest<{ Querystring: { obra_id?: string } }>,
  reply: FastifyReply,
) {
  try {
    const obrasPermitidas = await obrasPermitidasParaListar(request.usuario, 'funcionarios.listar')
    const funcionarios = await funcionariosService.listarFuncionarios(
      request.usuario.empresa_id,
      request.query.obra_id,
      obrasPermitidas,
    )
    return reply.send({ data: funcionarios })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleBuscarFuncionario(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  try {
    const funcionario = await funcionariosService.buscarFuncionario(request.params.id, request.usuario.empresa_id)
    if (request.usuario.perfil === 'ENGENHEIRO') {
      const dados = { ...funcionario }
      delete dados.obra_id
      return reply.send({ data: dados })
    }
    return reply.send({ data: funcionario })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleCriarFuncionario(request: FastifyRequest, reply: FastifyReply) {
  const body = criarFuncionarioSchema.safeParse(request.body)
  if (!body.success) {
    return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
  }
  try {
    const funcionario = await funcionariosService.criarFuncionario(body.data, request.usuario.empresa_id, request.usuario.id)
    return reply.status(201).send({ data: funcionario })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleEditarFuncionario(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  const body = editarFuncionarioSchema.safeParse(request.body)
  if (!body.success) {
    return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
  }
  try {
    const funcionario = await funcionariosService.editarFuncionario(request.params.id, body.data, request.usuario.empresa_id)
    return reply.send({ data: funcionario })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleBuscarMeuPerfil(request: FastifyRequest, reply: FastifyReply) {
  try {
    // Fix DT-001: usa ID do JWT (sub = funcionario.id para perfil FUNCIONARIO).
    // Não usa nome para evitar colisão entre funcionários com mesmo nome.
    const funcionario = await funcionariosService.buscarMeuPerfil(
      request.usuario.id,
      request.usuario.empresa_id,
    )
    return reply.send({ data: funcionario })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleListarMedicoesDoFuncionario(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  try {
    const medicoes = await funcionariosService.listarMedicoesDoFuncionario(
      request.params.id,
      request.usuario.empresa_id,
      request.usuario.id,
      request.usuario.perfil,
    )
    return reply.send({ data: podeVerFinanceiro(request.usuario) ? medicoes :
      medicoes.map(m => omitir(m as typeof m & { valor_cobranca_calculado?: unknown }, 'valor_cobranca_calculado')) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleListarPagamentosDoFuncionario(
  request: FastifyRequest<{ Params: { id: string } }>,
  reply: FastifyReply,
) {
  try {
    const pagamentos = await funcionariosService.listarPagamentosDoFuncionario(
      request.params.id,
      request.usuario.empresa_id,
      request.usuario.id,
      request.usuario.perfil,
    )
    return reply.send({ data: pagamentos })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleCalcularProducao(
  request: FastifyRequest<{ Params: { id: string }; Querystring: { inicio?: string; fim?: string } }>,
  reply: FastifyReply,
) {
  const query = producaoQuerySchema.safeParse(request.query)
  if (!query.success) {
    return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: query.error.errors[0]?.message ?? 'Parâmetros inválidos' })
  }
  try {
    const producao = await funcionariosService.calcularProducao(
      request.params.id,
      request.usuario.empresa_id,
      query.data.inicio,
      query.data.fim,
      request.usuario.id,
      request.usuario.perfil,
    )
    return reply.send({ data: producao })
  } catch (err) {
    return responderErro(reply, err)
  }
}

/** Gera um novo código de acesso (o anterior deixa de valer e as sessões são encerradas). */
export async function handleRegenerarCodigo(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  try {
    const funcionario = await funcionariosService.regenerarCodigoFuncionario(request.params.id, request.usuario.empresa_id)
    return reply.send({ data: funcionario })
  } catch (err) {
    return responderErro(reply, err)
  }
}

/** Revoga o código de acesso (o funcionário não entra mais até um novo código). */
export async function handleRevogarCodigo(request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  try {
    await funcionariosService.revogarCodigoFuncionario(request.params.id, request.usuario.empresa_id)
    return reply.status(204).send()
  } catch (err) {
    return responderErro(reply, err)
  }
}
