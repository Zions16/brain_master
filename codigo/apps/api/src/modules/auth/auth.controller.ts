// Controllers de autenticação (ADR-010). A API emite todos os tokens.
import { FastifyRequest, FastifyReply } from 'fastify'
import '@fastify/jwt'
import {
  loginSchema,
  tokenLoginSchema,
  cadastroSchema,
  renovarSessaoSchema,
  recuperarSenhaSchema,
  redefinirSenhaSchema,
} from '@brain-master/validators'
import type { SessaoEmitida } from '@brain-master/contracts'
import type { UsuarioSession } from '@brain-master/shared/tipos'
import * as authService from './auth.service'
import { responderErro } from '../../lib/erros'
import { AppError } from '../../lib/app-error'
import { prefixoDoCodigo } from '../../lib/codigo-acesso'
import { ACCESS_TOKEN_TTL_SEGUNDOS, criarSessao, renovarSessao, revogarSessao, revogarSessoesDe } from '../../lib/sessao'
import { MAX_FALHAS, MAX_FALHAS_POR_IP_LOGIN, chaveDe, chaveDoIp, estaBloqueado, registrarTentativa } from '../../lib/tentativas'
import type { PayloadTokenApi } from '../../middlewares/autenticar'
import { ipDoCliente } from '../../lib/ip-cliente'

function requisicaoInvalida(reply: FastifyReply, message: string) {
  return reply.status(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', error: 'Bad Request', message })
}

const muitasTentativas = () =>
  new AppError(429, 'MUITAS_TENTATIVAS', 'Muitas tentativas sem sucesso. Aguarde 15 minutos e tente de novo.')

/** Abre uma sessão revogável e devolve os tokens (formato único para todos os logins). */
export async function emitirSessao(
  reply: FastifyReply,
  usuario: UsuarioSession,
  tipo: PayloadTokenApi['tipo'],
  aparelho?: string,
): Promise<SessaoEmitida> {
  const { sessaoId, refreshToken } = await criarSessao({ tipo, id: usuario.id, empresaId: usuario.empresa_id }, aparelho)
  return assinarSessao(reply, usuario, sessaoId, tipo, refreshToken)
}

async function assinarSessao(
  reply: FastifyReply,
  usuario: UsuarioSession,
  sessaoId: string,
  tipo: PayloadTokenApi['tipo'],
  refreshToken: string,
): Promise<SessaoEmitida> {
  const payload: PayloadTokenApi = {
    sub: usuario.id,
    empresa_id: usuario.empresa_id,
    nome: usuario.nome,
    perfil: usuario.perfil,
    sid: sessaoId,
    tipo,
  }
  // emissor, audiência, algoritmo e validade vêm do registro do @fastify/jwt (app.ts)
  const access_token = await reply.jwtSign(payload)
  return {
    access_token,
    refresh_token: refreshToken,
    expires_in: ACCESS_TOKEN_TTL_SEGUNDOS,
    usuario: { id: usuario.id, empresa_id: usuario.empresa_id, nome: usuario.nome, perfil: usuario.perfil, sessao_id: sessaoId },
  }
}

/**
 * Login por e-mail e senha.
 * Bloqueio: 5 falhas por (e-mail + IP) ou 20 por IP em 15 min → 429.
 */
export async function handleLogin(request: FastifyRequest, reply: FastifyReply) {
  const body = loginSchema.safeParse(request.body)
  if (!body.success) {
    return requisicaoInvalida(reply, body.error.errors[0]?.message ?? 'Dados inválidos')
  }
  const { email, senha, aparelho } = body.data
  const ip = ipDoCliente(request)
  const chaveEmail = chaveDe('login-email', `${email}|${ip}`)
  const chaveIp = chaveDe('login-ip', ip)

  try {
    if ((await estaBloqueado(chaveEmail, MAX_FALHAS)) || (await estaBloqueado(chaveIp, MAX_FALHAS_POR_IP_LOGIN))) {
      throw muitasTentativas()
    }

    let usuario: UsuarioSession
    try {
      usuario = await authService.autenticarPorSenha(email, senha)
    } catch (err) {
      if (err instanceof AppError && err.code === 'CREDENCIAIS_INVALIDAS') {
        await Promise.all([registrarTentativa(chaveEmail, false), registrarTentativa(chaveIp, false)])
      }
      throw err
    }
    await registrarTentativa(chaveEmail, true)

    return reply.status(200).send({ data: await emitirSessao(reply, usuario, 'usuario', aparelho) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

/**
 * Login por código de acesso (FUN-XXXXXXXX / ENG-XXXXXXXX) — S6.
 * 5 falhas em 15 min por IP bloqueiam novas tentativas (contadas no banco).
 */
export async function handleTokenLogin(request: FastifyRequest, reply: FastifyReply) {
  const body = tokenLoginSchema.safeParse(request.body)
  if (!body.success) {
    return requisicaoInvalida(reply, body.error.errors[0]?.message ?? 'Código inválido')
  }

  const { token: codigo, aparelho } = body.data
  const chave = chaveDoIp(ipDoCliente(request))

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

    return reply.status(200).send({ data: await emitirSessao(reply, usuario, tipo, aparelho) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

/** Renovação do acesso (todos os logins), com rotação do refresh token. */
export async function handleRenovarSessao(request: FastifyRequest, reply: FastifyReply) {
  const body = renovarSessaoSchema.safeParse(request.body)
  if (!body.success) {
    return requisicaoInvalida(reply, body.error.errors[0]?.message ?? 'refresh_token inválido')
  }

  try {
    const { sessao, refreshToken } = await renovarSessao(body.data.refresh_token)
    const usuario = await authService.buscarSujeitoDaSessao(sessao)
    if (!usuario) {
      await revogarSessao(sessao.id, 'conta ou empresa inativa')
      throw new AppError(401, 'SESSAO_REVOGADA', 'Acesso desativado. Fale com o gestor da empresa.')
    }
    return reply.status(200).send({ data: await assinarSessao(reply, usuario, sessao.id, sessao.sujeito_tipo, refreshToken) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

/** Cadastro público de empresa + gestor. Já devolve a sessão. */
export async function handleCadastro(request: FastifyRequest, reply: FastifyReply) {
  const body = cadastroSchema.safeParse(request.body)
  if (!body.success) {
    return requisicaoInvalida(reply, body.error.errors[0]?.message ?? 'Dados inválidos')
  }

  try {
    const usuario = await authService.cadastrar(body.data)
    return reply.status(201).send({ data: await emitirSessao(reply, usuario, 'usuario') })
  } catch (err) {
    return responderErro(reply, err)
  }
}

/** Perfil autenticado (sem dados sensíveis). */
export async function handleEu(request: FastifyRequest, reply: FastifyReply) {
  try {
    return reply.send({ data: await authService.perfilAutenticado(request.usuario) })
  } catch (err) {
    return responderErro(reply, err)
  }
}

/** Encerra a sessão atual. O access token deixa de valer na hora. */
export async function handleLogout(request: FastifyRequest, reply: FastifyReply) {
  if (request.usuario?.sessao_id) {
    await revogarSessao(request.usuario.sessao_id, 'logout').catch(() => undefined)
  }
  return reply.status(204).send()
}

/** Encerra TODAS as sessões do usuário (ex.: perdeu o celular). */
export async function handleEncerrarTodas(request: FastifyRequest, reply: FastifyReply) {
  try {
    const tipo = request.usuario.perfil === 'FUNCIONARIO' ? 'funcionario' : 'usuario'
    await revogarSessoesDe({ tipo, id: request.usuario.id }, 'encerradas pelo usuário')
    return reply.status(204).send()
  } catch (err) {
    return responderErro(reply, err)
  }
}

/** Pede a recuperação de senha. Resposta idêntica exista ou não o e-mail. */
export async function handleRecuperarSenha(request: FastifyRequest, reply: FastifyReply) {
  const body = recuperarSenhaSchema.safeParse(request.body)
  if (!body.success) {
    return requisicaoInvalida(reply, body.error.errors[0]?.message ?? 'E-mail inválido')
  }
  try {
    const chave = chaveDe('recuperacao', body.data.email)
    // no máximo 5 pedidos por e-mail em 15 min (conta como "falha" para reaproveitar a janela)
    if (!(await estaBloqueado(chave, MAX_FALHAS))) {
      await registrarTentativa(chave, false)
      await authService.solicitarRecuperacao(body.data.email)
    }
  } catch (err) {
    request.log.error(err)
  }
  return reply.status(202).send({
    data: { mensagem: 'Se o e-mail estiver cadastrado, você vai receber as instruções para criar uma nova senha.' },
  })
}

export async function handleRedefinirSenha(request: FastifyRequest, reply: FastifyReply) {
  const body = redefinirSenhaSchema.safeParse(request.body)
  if (!body.success) {
    return requisicaoInvalida(reply, body.error.errors[0]?.message ?? 'Dados inválidos')
  }
  try {
    await authService.redefinirSenha(body.data.token, body.data.nova_senha)
    return reply.status(204).send()
  } catch (err) {
    return responderErro(reply, err)
  }
}
