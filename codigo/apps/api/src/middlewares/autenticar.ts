// Autenticação (ADR-010): a API emite TODOS os tokens — e-mail/senha e códigos
// FUN/ENG. Tokens do Supabase Auth não são aceitos.
//
// Cada requisição confere:
//   1. assinatura HS256, emissor, audiência e expiração (fixados no app.ts);
//   2. a sessão no banco (não revogada, não expirada, do mesmo dono e empresa);
//   3. conta ativa e empresa ativa;
//   4. o perfil ATUAL no banco (uma mudança de perfil vale na hora).
import { FastifyRequest } from 'fastify'
import { AppError } from '../lib/app-error'
import { buscarSessaoAtiva, revogarSessao } from '../lib/sessao'
import { ehPerfil } from '@brain-master/permissoes'
import { UsuarioSession } from '@brain-master/shared/tipos'

declare module 'fastify' {
  interface FastifyRequest {
    usuario: UsuarioSession
  }
}

/** Emissor e audiência dos tokens assinados pela API. */
export const JWT_EMISSOR = 'brain-master-api'
export const JWT_AUDIENCIA = 'brain-master-app'

export interface PayloadTokenApi {
  sub: string
  empresa_id: string
  nome: string
  perfil: string
  /** id da sessão revogável (tabela `sessao`) */
  sid: string
  tipo: 'usuario' | 'funcionario'
}

const tokenInvalido = () => new AppError(401, 'TOKEN_INVALIDO', 'Token inválido')
const sessaoRevogada = () => new AppError(401, 'SESSAO_REVOGADA', 'Sessão encerrada. Entre novamente.')

export async function autenticar(request: FastifyRequest): Promise<void> {
  const authHeader = request.headers.authorization
  if (!authHeader?.startsWith('Bearer ') || authHeader.length <= 7) {
    throw new AppError(401, 'TOKEN_AUSENTE', 'Token não fornecido')
  }
  const token = authHeader.slice(7).trim()

  let payload: PayloadTokenApi
  try {
    // algoritmos, emissor e audiência são fixados no registro do @fastify/jwt (app.ts)
    payload = request.server.jwt.verify<PayloadTokenApi>(token)
  } catch (e) {
    const codigo = (e as { code?: string }).code
    if (codigo === 'FAST_JWT_EXPIRED') throw new AppError(401, 'TOKEN_EXPIRADO', 'Sessão expirada. Renove o acesso.')
    throw tokenInvalido()
  }

  if (!payload.sid || !payload.sub || !payload.empresa_id || (payload.tipo !== 'usuario' && payload.tipo !== 'funcionario')) {
    throw tokenInvalido()
  }

  const sessao = await buscarSessaoAtiva(payload.sid)
  const dono = payload.tipo === 'funcionario' ? sessao?.funcionario_id : sessao?.usuario_id
  if (!sessao || sessao.sujeito_tipo !== payload.tipo || sessao.empresa_id !== payload.empresa_id || dono !== payload.sub) {
    throw sessaoRevogada()
  }
  if (!sessao.conta_ativa) {
    await revogarSessao(sessao.id, 'conta desativada')
    throw new AppError(401, 'CONTA_INATIVA', 'Seu acesso foi desativado. Fale com o gestor da empresa.')
  }
  if (sessao.empresa_status !== 'ativo') {
    throw new AppError(403, 'EMPRESA_INATIVA', 'O acesso desta empresa está suspenso.')
  }
  if (!ehPerfil(sessao.perfil_atual)) throw sessaoRevogada()

  request.usuario = {
    id: payload.sub,
    empresa_id: sessao.empresa_id,
    nome: sessao.nome_atual ?? payload.nome,
    perfil: sessao.perfil_atual,
    sessao_id: sessao.id,
  }
}
