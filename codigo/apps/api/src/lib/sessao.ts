// Sessões revogáveis do login por código (S6).
//
// - Cada login por código cria uma linha em `sessao`.
// - O access token (JWT, 1 h) leva `sid`; `autenticar` confere a sessão a cada
//   requisição, então revogar tem efeito imediato.
// - O refresh token é `<sid>.<segredo>`; no banco fica só SHA-256(segredo).
//   Renovar troca o segredo (rotação). Apresentar um segredo antigo de uma
//   sessão válida indica vazamento: a sessão inteira é revogada.
import { createHash, randomBytes, timingSafeEqual } from 'crypto'
import { omitir } from './objeto'
import { supabase } from './supabase'
import { AppError } from './app-error'

export const ACCESS_TOKEN_TTL_SEGUNDOS = 60 * 60 // 1 h (regras/seguranca.md)
export const SESSAO_TTL_DIAS = 30

export type SujeitoSessao =
  | { tipo: 'usuario'; id: string; empresaId: string }
  | { tipo: 'funcionario'; id: string; empresaId: string }

export interface SessaoAtiva {
  id: string
  empresa_id: string
  sujeito_tipo: 'usuario' | 'funcionario'
  usuario_id: string | null
  funcionario_id: string | null
}

/** Sessão + estado atual do dono e da empresa (lidos do banco a cada requisição). */
export interface SessaoValidada extends SessaoAtiva {
  empresa_status: string
  /** perfil ATUAL no banco (usuario) ou FUNCIONARIO */
  perfil_atual: string | null
  conta_ativa: boolean
  nome_atual: string | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function sha256(valor: string): string {
  return createHash('sha256').update(valor).digest('hex')
}

function novoSegredo(): string {
  return randomBytes(32).toString('base64url')
}

export async function criarSessao(sujeito: SujeitoSessao, aparelho?: string): Promise<{ sessaoId: string; refreshToken: string }> {
  const segredo = novoSegredo()
  const expiraEm = new Date(Date.now() + SESSAO_TTL_DIAS * 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await supabase
    .from('sessao')
    .insert({
      empresa_id: sujeito.empresaId,
      sujeito_tipo: sujeito.tipo,
      usuario_id: sujeito.tipo === 'usuario' ? sujeito.id : null,
      funcionario_id: sujeito.tipo === 'funcionario' ? sujeito.id : null,
      refresh_hash: sha256(segredo),
      aparelho: aparelho?.slice(0, 120) ?? null,
      expira_em: expiraEm,
    })
    .select('id')
    .single()
  if (error || !data) throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível iniciar a sessão')
  return { sessaoId: data.id as string, refreshToken: `${data.id}.${segredo}` }
}

/**
 * Sessão válida (não revogada, não expirada) com o estado atual da conta e da
 * empresa, numa única consulta. null se não existir/revogada/expirada.
 */
export async function buscarSessaoAtiva(sessaoId: string): Promise<SessaoValidada | null> {
  if (!UUID.test(sessaoId)) return null
  const { data, error } = await supabase
    .from('sessao')
    .select(
      'id, empresa_id, sujeito_tipo, usuario_id, funcionario_id, ' +
        'empresa:empresa_id!inner(status), usuario:usuario_id(ativo, perfil, nome), funcionario:funcionario_id(ativo, nome)',
    )
    .eq('id', sessaoId)
    .is('revogada_em', null)
    .gt('expira_em', new Date().toISOString())
    .maybeSingle()
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível validar a sessão')
  if (!data) return null

  const linha = data as unknown as SessaoAtiva & {
    empresa: { status: string } | null
    usuario: { ativo: boolean; perfil: string; nome: string } | null
    funcionario: { ativo: boolean; nome: string } | null
  }
  const dono = linha.sujeito_tipo === 'funcionario' ? linha.funcionario : linha.usuario
  return {
    id: linha.id,
    empresa_id: linha.empresa_id,
    sujeito_tipo: linha.sujeito_tipo,
    usuario_id: linha.usuario_id,
    funcionario_id: linha.funcionario_id,
    empresa_status: linha.empresa?.status ?? 'desconhecido',
    perfil_atual: linha.sujeito_tipo === 'funcionario' ? 'FUNCIONARIO' : (linha.usuario?.perfil ?? null),
    conta_ativa: dono?.ativo === true,
    nome_atual: dono?.nome ?? null,
  }
}

export async function revogarSessao(sessaoId: string, motivo: string): Promise<void> {
  await supabase
    .from('sessao')
    .update({ revogada_em: new Date().toISOString(), motivo_revogacao: motivo })
    .eq('id', sessaoId)
    .is('revogada_em', null)
}

/** Revoga todas as sessões abertas de um usuário ou funcionário. */
export async function revogarSessoesDe(sujeito: { tipo: 'usuario' | 'funcionario'; id: string }, motivo: string): Promise<void> {
  const coluna = sujeito.tipo === 'usuario' ? 'usuario_id' : 'funcionario_id'
  const { error } = await supabase
    .from('sessao')
    .update({ revogada_em: new Date().toISOString(), motivo_revogacao: motivo })
    .eq(coluna, sujeito.id)
    .is('revogada_em', null)
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível encerrar as sessões')
}

/**
 * Valida o refresh token e faz a rotação. Devolve a sessão e o NOVO refresh token.
 * Reuso de um segredo antigo revoga a sessão.
 */
export async function renovarSessao(refreshToken: string): Promise<{ sessao: SessaoAtiva; refreshToken: string }> {
  const [sessaoId, segredo, ...resto] = (refreshToken ?? '').split('.')
  if (!sessaoId || !segredo || resto.length > 0 || !UUID.test(sessaoId)) {
    throw new AppError(401, 'TOKEN_INVALIDO', 'Refresh token inválido')
  }
  const { data, error } = await supabase
    .from('sessao')
    .select('id, empresa_id, sujeito_tipo, usuario_id, funcionario_id, refresh_hash, revogada_em, expira_em')
    .eq('id', sessaoId)
    .maybeSingle()
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível validar a sessão')
  if (!data) throw new AppError(401, 'TOKEN_INVALIDO', 'Refresh token inválido')
  if (data.revogada_em) throw new AppError(401, 'SESSAO_REVOGADA', 'Sessão encerrada. Entre novamente com o seu código.')
  if (new Date(data.expira_em as string).getTime() <= Date.now()) {
    throw new AppError(401, 'TOKEN_EXPIRADO', 'Sessão expirada. Entre novamente com o seu código.')
  }

  const esperado = Buffer.from(data.refresh_hash as string, 'hex')
  const recebido = Buffer.from(sha256(segredo), 'hex')
  if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) {
    await revogarSessao(sessaoId, 'reuso de refresh token')
    throw new AppError(401, 'SESSAO_REVOGADA', 'Sessão encerrada por segurança. Entre novamente com o seu código.')
  }

  const novo = novoSegredo()
  const { data: atualizadas, error: erroUpdate } = await supabase
    .from('sessao')
    .update({ refresh_hash: sha256(novo), ultimo_uso_em: new Date().toISOString() })
    .eq('id', sessaoId)
    .eq('refresh_hash', data.refresh_hash as string) // evita corrida entre duas renovações
    .is('revogada_em', null)
    .select('id')
  if (erroUpdate) throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível renovar a sessão')
  if (!atualizadas || atualizadas.length !== 1) {
    throw new AppError(401, 'SESSAO_REVOGADA', 'A sessão foi renovada em outro lugar. Entre novamente com o seu código.')
  }

  const sessao = omitir(data, 'refresh_hash', 'revogada_em', 'expira_em')
  return { sessao: sessao as SessaoAtiva, refreshToken: `${sessaoId}.${novo}` }
}
