import { FastifyRequest, FastifyReply } from 'fastify'
import '@fastify/jwt'
import { loginSchema, tokenLoginSchema, cadastroSchema, renovarSessaoSchema } from '@brain-master/validators'
import type { UsuarioSession } from '@brain-master/shared/tipos'
import * as authService from './auth.service'
import { responderErro } from '../../lib/erros'
import { AppError } from '../../lib/app-error'
import { prefixoDoCodigo } from '../../lib/codigo-acesso'
import { ACCESS_TOKEN_TTL_SEGUNDOS, criarSessao, renovarSessao, revogarSessao } from '../../lib/sessao'
import { chaveDoIp, estaBloqueado, registrarTentativa } from '../../lib/tentativas'
import type { PayloadTokenApi } from '../../middlewares/autenticar'

function requisicaoInvalida(reply: FastifyReply, message: string) {
  return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message })
}

async function assinarAcesso(reply: FastifyReply, usuario: UsuarioSession, sessaoId: string, tipo: PayloadTokenApi['tipo']) {
  const payload: PayloadTokenApi = {
    sub: usuario.id,
    empresa_id: usuario.empresa_id,
    nome: usuario.nome,
    perfil: usuario.perfil,
    sid: sessaoId,
    tipo,
  }
  // emissor, audiência, algoritmo e validade vêm do registro do @fastify/jwt (app.ts)
  return reply.jwtSign(payload)
}

export async function handleLogin(request: FastifyRequest, reply: FastifyReply) {
  const body = loginSchema.safeParse(request.body)

  if (!body.success) {
    return requisicaoInvalida(reply, body.error.errors[0]?.message ?? 'Dados inválidos')
  }

  try {
    const result = await authService.login(body.data)
    return reply.status(200).send({ data: result })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleRefresh(request: FastifyRequest, reply: FastifyReply) {
  const { refresh_token } = (request.body ?? {}) as { refresh_token?: string }

  if (!refresh_token) {
    return requisicaoInvalida(reply, 'refresh_token é obrigatório')
  }

  try {
    const result = await authService.refresh(refresh_token)
    return reply.status(200).send({ data: result })
  } catch (err) {
    return responderErro(reply, err)
  }
}

/**
 * Login por código de acesso (FUN-XXXXXXXX / ENG-XXXXXXXX) — S6.
 * - 5 falhas em 15 min por IP bloqueiam novas tentativas (contadas no banco).
 * - Cria uma sessão revogável; devolve access token (1 h) + refresh token.
 */
export async function handleTokenLogin(request: FastifyRequest, reply: FastifyReply) {
  const body = tokenLoginSchema.safeParse(request.body)
  if (!body.success) {
    return requisicaoInvalida(reply, body.error.errors[0]?.message ?? 'Código inválido')
  }

  const { token: codigo, aparelho } = body.data
  const chave = chaveDoIp(request.ip)

  try {
    if (await estaBloqueado(chave)) {
      throw new AppError(429, 'MUITAS_TENTATIVAS', 'Muitas tentativas com código inválido. Aguarde 15 minutos e tente de novo.')
    }

    const tipo = prefixoDoCodigo(codigo) === 'FUN' ? 'funcionario' : 'usuario'
    const usuario =
      tipo === 'funcionario'
        ? await authService.buscarFuncionarioPorCodigo(codigo)
        : await authService.buscarEngenheiroPorCodigo(codigo)

    if (!usuario) {
      await registrarTentativa(chave, false)
      throw new AppError(401, 'CODIGO_ACESSO_INVALIDO', 'Código de acesso inválido ou desativado')
    }
    await registrarTentativa(chave, true)

    const { sessaoId, refreshToken } = await criarSessao({ tipo, id: usuario.id, empresaId: usuario.empresa_id }, aparelho)
    const access_token = await assinarAcesso(reply, usuario, sessaoId, tipo)

    return reply.status(200).send({
      data: {
        access_token,
        refresh_token: refreshToken,
        expires_in: ACCESS_TOKEN_TTL_SEGUNDOS,
        usuario: { ...usuario, sessao_id: sessaoId },
      },
    })
  } catch (err) {
    return responderErro(reply, err)
  }
}

/** Renovação do acesso por código, com rotação do refresh token. */
export async function handleRenovarSessao(request: FastifyRequest, reply: FastifyReply) {
  const body = renovarSessaoSchema.safeParse(request.body)
  if (!body.success) {
    return requisicaoInvalida(reply, body.error.errors[0]?.message ?? 'refresh_token inválido')
  }

  try {
    const { sessao, refreshToken } = await renovarSessao(body.data.refresh_token)
    const usuario = await authService.buscarSujeitoDaSessao(sessao)
    if (!usuario) {
      await revogarSessao(sessao.id, 'usuário inativo ou removido')
      throw new AppError(401, 'SESSAO_REVOGADA', 'Acesso desativado. Fale com o gestor da obra.')
    }
    const access_token = await assinarAcesso(reply, usuario, sessao.id, sessao.sujeito_tipo)
    return reply.status(200).send({
      data: {
        access_token,
        refresh_token: refreshToken,
        expires_in: ACCESS_TOKEN_TTL_SEGUNDOS,
        usuario: { ...usuario, sessao_id: sessao.id },
      },
    })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleCadastro(request: FastifyRequest, reply: FastifyReply) {
  const body = cadastroSchema.safeParse(request.body)

  if (!body.success) {
    return requisicaoInvalida(reply, body.error.errors[0]?.message ?? 'Dados inválidos')
  }

  try {
    const result = await authService.cadastrar(body.data)
    return reply.status(201).send({ data: result })
  } catch (err) {
    return responderErro(reply, err)
  }
}

export async function handleLogout(request: FastifyRequest, reply: FastifyReply) {
  try {
    if (request.usuario?.sessao_id) {
      // login por código: revoga a sessão (o access token deixa de valer na hora)
      await revogarSessao(request.usuario.sessao_id, 'logout')
    } else {
      const token = request.headers.authorization?.slice(7) ?? ''
      await authService.logout(token)
    }
  } catch {
    // logout é idempotente: responde 204 mesmo se a sessão já não existir
  }
  return reply.status(204).send()
}
