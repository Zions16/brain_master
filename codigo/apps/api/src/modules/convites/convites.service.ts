// Convites para perfis com e-mail (GESTOR, FINANCEIRO, COMPRAS).
// ENGENHEIRO e FUNCIONARIO entram por código FUN/ENG (ADR-008) — sem mecanismo paralelo.
//
// - token de 32 bytes, no banco só o SHA-256; enviado por e-mail, nunca na resposta;
// - validade de 7 dias; revogável; uso único (aceite atômico);
// - a empresa e o perfil vêm do CONVITE, nunca do cliente.
import type { Convite } from '@brain-master/contracts'
import type { AceitarConviteInput, CriarConviteInput } from '@brain-master/validators'
import type { UsuarioSession } from '@brain-master/shared/tipos'
import { supabase } from '../../lib/supabase'
import { AppError } from '../../lib/app-error'
import { ehUuid } from '../../lib/acesso'
import { gerarTokenOpaco, hashTokenOpaco } from '../../lib/token-opaco'
import { emailConvite } from '../../lib/email'
import { apagarContaAuth, criarContaAuth } from '../auth/auth.service'

export const CONVITE_VALIDADE_DIAS = 7
const COLUNAS = 'id, email, nome, perfil, criado_em, expira_em, aceito_em, revogado_em'

function comSituacao(c: Omit<Convite, 'situacao'>): Convite {
  const situacao: Convite['situacao'] = c.aceito_em
    ? 'aceito'
    : c.revogado_em
      ? 'revogado'
      : new Date(c.expira_em).getTime() <= Date.now()
        ? 'expirado'
        : 'pendente'
  return { ...c, situacao }
}

export async function criarConvite(gestor: UsuarioSession, input: CriarConviteInput): Promise<Convite> {
  // e-mail que já tem conta na plataforma (em qualquer empresa) não recebe convite
  const { data: existente } = await supabase.from('usuario').select('id').eq('email', input.email).maybeSingle()
  if (existente) throw new AppError(409, 'EMAIL_JA_CADASTRADO', 'Este e-mail já tem uma conta no Brain Master')

  // um convite pendente por e-mail: reenviar = revogar o anterior e criar outro
  await supabase
    .from('convite')
    .update({ revogado_em: new Date().toISOString() })
    .eq('empresa_id', gestor.empresa_id)
    .eq('email', input.email)
    .is('aceito_em', null)
    .is('revogado_em', null)

  const { token, hash } = gerarTokenOpaco()
  const expiraEm = new Date(Date.now() + CONVITE_VALIDADE_DIAS * 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await supabase
    .from('convite')
    .insert({
      empresa_id: gestor.empresa_id,
      email: input.email,
      nome: input.nome ?? null,
      perfil: input.perfil,
      token_hash: hash,
      criado_por: gestor.id,
      expira_em: expiraEm,
    })
    .select(COLUNAS)
    .single()
  if (error || !data) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao criar o convite')

  const { data: empresa } = await supabase.from('empresa').select('nome').eq('id', gestor.empresa_id).single()
  void emailConvite({
    para: input.email,
    empresa: (empresa?.nome as string) ?? 'sua empresa',
    perfil: input.perfil,
    convidadoPor: gestor.nome,
    token,
    validadeDias: CONVITE_VALIDADE_DIAS,
  })
  return comSituacao(data as Omit<Convite, 'situacao'>)
}

export async function listarConvites(empresaId: string): Promise<Convite[]> {
  const { data, error } = await supabase.from('convite').select(COLUNAS).eq('empresa_id', empresaId).order('criado_em', { ascending: false })
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao listar convites')
  return (data ?? []).map((c) => comSituacao(c as Omit<Convite, 'situacao'>))
}

export async function revogarConvite(empresaId: string, id: string): Promise<void> {
  if (!ehUuid(id)) throw new AppError(404, 'NAO_ENCONTRADO', 'Convite não encontrado')
  const { data, error } = await supabase
    .from('convite')
    .update({ revogado_em: new Date().toISOString() })
    .eq('id', id)
    .eq('empresa_id', empresaId)
    .is('aceito_em', null)
    .is('revogado_em', null)
    .select('id')
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao revogar o convite')
  if (!data || data.length === 0) throw new AppError(404, 'NAO_ENCONTRADO', 'Convite não encontrado ou já encerrado')
}

interface ConvitePendente {
  id: string
  empresa_id: string
  email: string
  nome: string | null
  perfil: string
  expira_em: string
  empresa: { nome: string; status: string }
}

async function conviteValido(token: string): Promise<ConvitePendente> {
  const { data } = await supabase
    .from('convite')
    .select('id, empresa_id, email, nome, perfil, expira_em, aceito_em, revogado_em, empresa:empresa_id!inner(nome, status)')
    .eq('token_hash', hashTokenOpaco(token))
    .maybeSingle()
  const c = data as unknown as (ConvitePendente & { aceito_em: string | null; revogado_em: string | null }) | null
  if (!c || c.aceito_em || c.revogado_em || c.empresa.status !== 'ativo') {
    throw new AppError(400, 'CONVITE_INVALIDO', 'Convite inválido ou já utilizado')
  }
  if (new Date(c.expira_em).getTime() <= Date.now()) {
    throw new AppError(400, 'CONVITE_EXPIRADO', 'Este convite expirou. Peça um novo ao gestor.')
  }
  return c
}

/** Prévia pública do convite (para a tela de aceite). Não expõe nada além do necessário. */
export async function consultarConvite(token: string) {
  const c = await conviteValido(token)
  return { empresa: c.empresa.nome, email: c.email, nome: c.nome, perfil: c.perfil, expira_em: c.expira_em }
}

/**
 * Aceita o convite: cria a conta e o usuário NA EMPRESA DO CONVITE.
 * O convite é "reservado" de forma atômica antes de criar a conta, para que
 * dois aceites simultâneos não criem duas contas.
 */
export async function aceitarConvite(input: AceitarConviteInput): Promise<UsuarioSession> {
  const c = await conviteValido(input.token)

  const agora = new Date().toISOString()
  const { data: reservado } = await supabase
    .from('convite')
    .update({ aceito_em: agora })
    .eq('id', c.id)
    .is('aceito_em', null)
    .is('revogado_em', null)
    .gt('expira_em', agora)
    .select('id')
  if (!reservado || reservado.length !== 1) throw new AppError(400, 'CONVITE_INVALIDO', 'Convite inválido ou já utilizado')

  const desfazerReserva = () => supabase.from('convite').update({ aceito_em: null }).eq('id', c.id)

  let userId: string
  try {
    userId = await criarContaAuth(c.email, input.senha)
  } catch (err) {
    await desfazerReserva()
    throw err
  }

  const { error } = await supabase
    .from('usuario')
    .insert({ id: userId, empresa_id: c.empresa_id, nome: input.nome, perfil: c.perfil, email: c.email })
  if (error) {
    await apagarContaAuth(userId)
    await desfazerReserva()
    throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível concluir o cadastro')
  }

  await supabase.from('convite').update({ usuario_id: userId }).eq('id', c.id)
  return { id: userId, empresa_id: c.empresa_id, nome: input.nome, perfil: c.perfil as UsuarioSession['perfil'] }
}
