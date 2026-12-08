import { FastifyRequest } from 'fastify'
import { createClient } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { config } from '../lib/config'
import { AppError } from '../lib/app-error'
import { buscarSessaoAtiva } from '../lib/sessao'
import { ehPerfil } from '@brain-master/permissoes'
import { UsuarioSession } from '@brain-master/shared/tipos'

declare module 'fastify' {
  interface FastifyRequest {
    usuario: UsuarioSession
  }
}

/** Emissor e audiência dos tokens assinados pela própria API (login por código). */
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

// Cliente isolado exclusivamente para verificação de JWT do Supabase Auth.
// Nunca usado para queries de banco — evita que auth.getUser() polua
// a sessão do cliente de serviço e ative RLS nas queries seguintes.
let authVerifyClient: ReturnType<typeof createClient> | null = null
function clienteVerificacao() {
  if (!authVerifyClient) {
    const c = config()
    authVerifyClient = createClient(c.supabaseUrl, c.supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  }
  return authVerifyClient
}

const tokenInvalido = () => new AppError(401, 'TOKEN_INVALIDO', 'Token inválido')

/** Lê o `iss` SEM confiar no token, só para escolher o verificador. */
function emissorNaoVerificado(token: string): string | null {
  const partes = token.split('.')
  if (partes.length !== 3) return null
  try {
    const payload = JSON.parse(Buffer.from(partes[1] ?? '', 'base64url').toString('utf8')) as { iss?: unknown }
    return typeof payload.iss === 'string' ? payload.iss : null
  } catch {
    return null
  }
}

async function autenticarTokenDaApi(request: FastifyRequest, token: string): Promise<void> {
  let payload: PayloadTokenApi
  try {
    // algoritmos, emissor e audiência são fixados no registro do @fastify/jwt (app.ts)
    payload = request.server.jwt.verify<PayloadTokenApi>(token)
  } catch (e) {
    const codigo = (e as { code?: string }).code
    if (codigo === 'FAST_JWT_EXPIRED') throw new AppError(401, 'TOKEN_EXPIRADO', 'Sessão expirada. Renove o acesso.')
    throw tokenInvalido()
  }

  if (!payload.sid || !payload.sub || !payload.empresa_id || !ehPerfil(payload.perfil)) throw tokenInvalido()

  const sessao = await buscarSessaoAtiva(payload.sid)
  const sujeito = payload.tipo === 'funcionario' ? sessao?.funcionario_id : sessao?.usuario_id
  if (!sessao || sessao.empresa_id !== payload.empresa_id || sujeito !== payload.sub) {
    throw new AppError(401, 'SESSAO_REVOGADA', 'Sessão encerrada. Entre novamente com o seu código.')
  }

  request.usuario = {
    id: payload.sub,
    empresa_id: payload.empresa_id,
    nome: payload.nome,
    perfil: payload.perfil,
    sessao_id: payload.sid,
  }
}

async function autenticarTokenSupabase(request: FastifyRequest, token: string): Promise<void> {
  const { data: authData, error: authError } = await clienteVerificacao().auth.getUser(token)
  if (authError || !authData.user) {
    if (/expired/i.test(authError?.message ?? '')) throw new AppError(401, 'TOKEN_EXPIRADO', 'Sessão expirada. Entre novamente.')
    throw tokenInvalido()
  }

  const { data: usuario, error: usuarioError } = await supabase
    .from('usuario')
    .select('id, empresa_id, nome, perfil')
    .eq('id', authData.user.id)
    .single()

  if (usuarioError || !usuario) {
    throw new AppError(401, 'NAO_AUTENTICADO', 'Usuário não encontrado')
  }

  request.usuario = usuario as UsuarioSession
}

/**
 * preHandler de autenticação. Aceita:
 *  - token da própria API (login por código FUN/ENG): JWT HS256 com
 *    iss/aud fixos + sessão ativa no banco (revogação imediata);
 *  - token do Supabase Auth (login por e-mail e senha).
 */
export async function autenticar(request: FastifyRequest): Promise<void> {
  const authHeader = request.headers.authorization
  if (!authHeader?.startsWith('Bearer ') || authHeader.length <= 7) {
    throw new AppError(401, 'TOKEN_AUSENTE', 'Token não fornecido')
  }
  const token = authHeader.slice(7).trim()

  if (emissorNaoVerificado(token) === JWT_EMISSOR) {
    await autenticarTokenDaApi(request, token)
    return
  }
  await autenticarTokenSupabase(request, token)
}
