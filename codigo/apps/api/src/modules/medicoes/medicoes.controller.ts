import { FastifyRequest, FastifyReply } from 'fastify'
import { omitir } from '../../lib/objeto'
import { criarMedicaoSchema, corrigirMedicaoSchema, cancelarMedicaoSchema, aprovarMedicaoSchema } from '@brain-master/validators'
import * as medicoesService from './medicoes.service'
import { notificarMedicaoRegistrada } from '../../lib/notifications'
import { responderErro } from '../../lib/erros'
import { erros } from '../../lib/app-error'
import { garantirAcessoFuncionario, podeVerFinanceiro } from '../../lib/acesso'
import type { UsuarioSession } from '@brain-master/shared/tipos'

/** Valor de cobrança é receita da empresa: só GESTOR e FINANCEIRO veem (RN-032/RN-033). */
function semCobranca<T extends object>(usuario: UsuarioSession, m: T): T {
  if (podeVerFinanceiro(usuario)) return m
  return omitir(m as T & { valor_cobranca_calculado?: unknown }, 'valor_cobranca_calculado') as T
}

export async function handleListarPendentesAprovacao(request: FastifyRequest, reply: FastifyReply) {
  try {
    const pendentes = await medicoesService.listarPendentesAprovacao(request.usuario.empresa_id)
    return reply.send({ data: pendentes })
  } catch (err) {
    return responderErro(reply, err)
  }
}

type ObraParams = { obraId: string }
type MedicaoParams = { obraId: string; id: string }

export async function handleListarMedicoes(request: FastifyRequest<{ Params: ObraParams }>, reply: FastifyReply) {
  try {
    // RN-032: o funcionário só recebe as próprias medições
    const somenteFuncionario = request.usuario.perfil === 'FUNCIONARIO' ? request.usuario.id : undefined
    const medicoes = await medicoesService.listarMedicoes(request.params.obraId, request.usuario.empresa_id, somenteFuncionario)
    return reply.send({ data: medicoes.map((m) => semCobranca(request.usuario, m)) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleBuscarMedicao(request: FastifyRequest<{ Params: MedicaoParams }>, reply: FastifyReply) {
  try {
    const medicao = await medicoesService.buscarMedicao(request.params.id, request.params.obraId, request.usuario.empresa_id)
    // RN-032: medição de outro funcionário
    if (request.usuario.perfil === 'FUNCIONARIO' && medicao.funcionario_id !== request.usuario.id) {
      throw erros.registroDeOutroFuncionario()
    }
    return reply.send({ data: semCobranca(request.usuario, medicao) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleRegistrarMedicao(request: FastifyRequest<{ Params: ObraParams }>, reply: FastifyReply) {
  const body = criarMedicaoSchema.safeParse(request.body)
  if (!body.success) {
    return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
  }
  try {
    // ENGENHEIRO só registra para funcionários alocados nas obras vinculadas a ele
    await garantirAcessoFuncionario(request.usuario, body.data.funcionario_id, 'medicoes.registrar')
    const medicao = await medicoesService.registrarMedicao(
      body.data,
      request.params.obraId,
      request.usuario.empresa_id,
      request.usuario.id,
      request.usuario.perfil,
    )

    if (medicao.status === 'pendente_aprovacao') {
      void notificarMedicaoRegistrada({
        medicaoId: medicao.id,
        obraId: request.params.obraId,
        empresaId: request.usuario.empresa_id,
      })
    }

    return reply.status(201).send({ data: semCobranca(request.usuario, medicao) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleCorrigirMedicao(request: FastifyRequest<{ Params: MedicaoParams }>, reply: FastifyReply) {
  const body = corrigirMedicaoSchema.safeParse(request.body)
  if (!body.success) {
    return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
  }
  try {
    const medicao = await medicoesService.corrigirMedicao(
      request.params.id,
      body.data,
      request.params.obraId,
      request.usuario.empresa_id,
      request.usuario.id,
    )
    return reply.send({ data: semCobranca(request.usuario, medicao) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleAprovarMedicao(request: FastifyRequest<{ Params: MedicaoParams }>, reply: FastifyReply) {
  const body = aprovarMedicaoSchema.safeParse(request.body ?? {})
  if (!body.success) {
    return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
  }
  try {
    const medicao = await medicoesService.aprovarMedicao(
      request.params.id,
      request.params.obraId,
      request.usuario.empresa_id,
      request.usuario.id,
      body.data.observacao_gestor,
    )
    return reply.send({ data: semCobranca(request.usuario, medicao) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleCancelarMedicao(request: FastifyRequest<{ Params: MedicaoParams }>, reply: FastifyReply) {
  const body = cancelarMedicaoSchema.safeParse(request.body)
  if (!body.success) {
    return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
  }
  try {
    const medicao = await medicoesService.cancelarMedicao(
      request.params.id,
      body.data,
      request.params.obraId,
      request.usuario.empresa_id,
      request.usuario.id,
    )
    return reply.send({ data: semCobranca(request.usuario, medicao) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleRejeitarMedicao(request: FastifyRequest<{ Params: MedicaoParams }>, reply: FastifyReply) {
  const body = cancelarMedicaoSchema.safeParse(request.body)
  if (!body.success) {
    return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message: body.error.errors[0]?.message ?? 'Dados inválidos' })
  }
  try {
    const medicao = await medicoesService.rejeitarMedicao(
      request.params.id,
      body.data.motivo,
      request.params.obraId,
      request.usuario.empresa_id,
      request.usuario.id,
    )
    return reply.send({ data: semCobranca(request.usuario, medicao) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleBuscarHistorico(request: FastifyRequest<{ Params: MedicaoParams }>, reply: FastifyReply) {
  try {
    const historico = await medicoesService.buscarHistorico(
      request.params.id,
      request.params.obraId,
      request.usuario.empresa_id,
    )
    return reply.send({ data: historico })
  } catch (err) {
    return responderErro(reply, err)
  }
}
