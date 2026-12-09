// Serviço de autenticação (ADR-010).
//
// - A senha é conferida no banco (rpc bm_verificar_senha), sem sessão no GoTrue.
// - O GoTrue só é usado pela API como ADMIN (criar conta, trocar senha).
// - A API emite os tokens (auth.controller + lib/sessao).
import { createClient } from '@supabase/supabase-js'
import { ACOES, pode } from '@brain-master/permissoes'
import type { PerfilAutenticado } from '@brain-master/contracts'
import { CadastroInput } from '@brain-master/validators'
import { UsuarioSession } from '@brain-master/shared/tipos'
import { supabase } from '../../lib/supabase'
import { config } from '../../lib/config'
import { AppError } from '../../lib/app-error'
import { hashCodigoAcesso } from '../../lib/codigo-acesso'
import { gerarTokenOpaco, hashTokenOpaco } from '../../lib/token-opaco'
import { emailRecuperacaoSenha } from '../../lib/email'
import { revogarSessoesDe, type SessaoAtiva } from '../../lib/sessao'

export const RECUPERACAO_VALIDADE_MINUTOS = 30

// Cliente isolado para operações ADMIN do Auth (createUser, updateUserById).
// Nunca usar o singleton `supabase` para auth (ver processo/metodos.md).
let authAdminClient: ReturnType<typeof createClient> | null = null
function authAdmin() {
  if (!authAdminClient) {
    const c = config()
    authAdminClient = createClient(c.supabaseUrl, c.supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  }
  return authAdminClient.auth.admin
}

const credenciaisInvalidas = () => new AppError(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha inválidos')

interface UsuarioComEstado extends UsuarioSession {
  ativo: boolean
  empresa_status: string
}

async function buscarUsuarioComEstado(id: string): Promise<UsuarioComEstado | null> {
  const { data, error } = await supabase
    .from('usuario')
    .select('id, empresa_id, nome, perfil, ativo, empresa:empresa_id!inner(status)')
    .eq('id', id)
    .maybeSingle()
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao carregar o usuário')
  if (!data) return null
  const d = data as unknown as UsuarioSession & { ativo: boolean; empresa: { status: string } }
  return { id: d.id, empresa_id: d.empresa_id, nome: d.nome, perfil: d.perfil, ativo: d.ativo, empresa_status: d.empresa.status }
}

/**
 * Confere e-mail e senha. Devolve o usuário pronto para abrir sessão.
 * Senha errada e e-mail inexistente dão o MESMO erro (não revela cadastro).
 */
export async function autenticarPorSenha(email: string, senha: string): Promise<UsuarioSession> {
  const { data: id, error } = await supabase.rpc('bm_verificar_senha', { p_email: email, p_senha: senha })
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível validar as credenciais')
  if (!id) throw credenciaisInvalidas()

  const usuario = await buscarUsuarioComEstado(id as string)
  // conta no Auth sem usuário na plataforma: mesmo erro de credencial
  if (!usuario) throw credenciaisInvalidas()
  // a partir daqui a senha está certa: pode-se dizer o motivo
  if (!usuario.ativo) throw new AppError(403, 'CONTA_INATIVA', 'Seu acesso foi desativado. Fale com o gestor da empresa.')
  if (usuario.empresa_status !== 'ativo') throw new AppError(403, 'EMPRESA_INATIVA', 'O acesso desta empresa está suspenso.')
  return { id: usuario.id, empresa_id: usuario.empresa_id, nome: usuario.nome, perfil: usuario.perfil }
}

/** Cria uma conta de e-mail e senha no Auth (admin). Lança EMAIL_JA_CADASTRADO. */
export async function criarContaAuth(email: string, senha: string): Promise<string> {
  const { data, error } = await authAdmin().createUser({ email, password: senha, email_confirm: true })
  if (error || !data.user) {
    if (/already|registered|exists/i.test(error?.message ?? '')) {
      throw new AppError(409, 'EMAIL_JA_CADASTRADO', 'Este e-mail já tem uma conta')
    }
    throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível criar a conta')
  }
  return data.user.id
}

export async function apagarContaAuth(id: string): Promise<void> {
  await authAdmin().deleteUser(id)
}

/** Cadastro público: cria empresa + gestor responsável. A empresa nasce ativa. */
export async function cadastrar(input: CadastroInput): Promise<UsuarioSession> {
  const userId = await criarContaAuth(input.email, input.senha)

  const { data: empresa, error: empresaError } = await supabase
    .from('empresa')
    .insert({ nome: input.nome_empresa, plano: 'trial', status: 'ativo' })
    .select('id')
    .single()

  if (empresaError || !empresa) {
    await apagarContaAuth(userId)
    throw new AppError(500, 'ERRO_INTERNO', 'Erro ao criar a empresa')
  }

  const { error: usuarioError } = await supabase
    .from('usuario')
    .insert({ id: userId, empresa_id: empresa.id, nome: input.nome_gestor, perfil: 'GESTOR', email: input.email })

  if (usuarioError) {
    await supabase.from('empresa').delete().eq('id', empresa.id)
    await apagarContaAuth(userId)
    throw new AppError(500, 'ERRO_INTERNO', 'Erro ao criar o usuário')
  }

  await supabase.from('empresa').update({ gestor_responsavel_id: userId }).eq('id', empresa.id)
  return { id: userId, empresa_id: empresa.id, nome: input.nome_gestor, perfil: 'GESTOR' }
}

// ── Login por código de acesso (S6) ──────────────────────────────────────────
// A busca é pelo HMAC do código; o código em texto nunca é gravado.

export async function buscarFuncionarioPorCodigo(codigo: string): Promise<UsuarioSession | null> {
  const { data, error } = await supabase
    .from('funcionario')
    .select('id, empresa_id, nome, empresa:empresa_id!inner(status)')
    .eq('codigo_acesso_hash', hashCodigoAcesso(codigo))
    .eq('ativo', true)
    .eq('empresa.status', 'ativo')
    .maybeSingle()

  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao validar o código de acesso')
  if (!data) return null
  return { id: data.id, empresa_id: data.empresa_id, nome: data.nome, perfil: 'FUNCIONARIO' }
}

export async function buscarEngenheiroPorCodigo(codigo: string): Promise<UsuarioSession | null> {
  const { data, error } = await supabase
    .from('usuario')
    .select('id, empresa_id, nome, perfil, empresa:empresa_id!inner(status)')
    .eq('codigo_acesso_hash', hashCodigoAcesso(codigo))
    .eq('perfil', 'ENGENHEIRO')
    .eq('ativo', true)
    .eq('empresa.status', 'ativo')
    .maybeSingle()

  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao validar o código de acesso')
  if (!data) return null
  return { id: data.id, empresa_id: data.empresa_id, nome: data.nome, perfil: data.perfil }
}

/** Dono de uma sessão, ainda ativo e com empresa ativa (para renovar o acesso). */
export async function buscarSujeitoDaSessao(sessao: SessaoAtiva): Promise<UsuarioSession | null> {
  if (sessao.sujeito_tipo === 'funcionario' && sessao.funcionario_id) {
    const { data } = await supabase
      .from('funcionario')
      .select('id, empresa_id, nome, empresa:empresa_id!inner(status)')
      .eq('id', sessao.funcionario_id)
      .eq('empresa_id', sessao.empresa_id)
      .eq('ativo', true)
      .eq('empresa.status', 'ativo')
      .maybeSingle()
    return data ? { id: data.id, empresa_id: data.empresa_id, nome: data.nome, perfil: 'FUNCIONARIO' } : null
  }
  if (sessao.usuario_id) {
    const u = await buscarUsuarioComEstado(sessao.usuario_id)
    if (!u || !u.ativo || u.empresa_status !== 'ativo' || u.empresa_id !== sessao.empresa_id) return null
    return { id: u.id, empresa_id: u.empresa_id, nome: u.nome, perfil: u.perfil }
  }
  return null
}

// ── Perfil autenticado ───────────────────────────────────────────────────────

export async function perfilAutenticado(usuario: UsuarioSession): Promise<PerfilAutenticado> {
  const ehFuncionario = usuario.perfil === 'FUNCIONARIO'
  const { data: empresa } = await supabase
    .from('empresa')
    .select('id, nome, status')
    .eq('id', usuario.empresa_id)
    .single()

  let email: string | null = null
  let ativo = true
  if (ehFuncionario) {
    const { data } = await supabase.from('funcionario').select('ativo').eq('id', usuario.id).eq('empresa_id', usuario.empresa_id).single()
    ativo = data?.ativo === true
  } else {
    const { data } = await supabase.from('usuario').select('email, ativo').eq('id', usuario.id).eq('empresa_id', usuario.empresa_id).single()
    email = (data?.email as string | null) ?? null
    ativo = data?.ativo === true
  }

  return {
    id: usuario.id,
    tipo: ehFuncionario ? 'funcionario' : 'usuario',
    nome: usuario.nome,
    email,
    perfil: usuario.perfil,
    empresa: empresa as PerfilAutenticado['empresa'],
    conta: { ativa: ativo },
    permissoes: ACOES.filter((a) => pode(usuario.perfil, a)),
    sessao_id: usuario.sessao_id ?? '',
  }
}

// ── Recuperação de senha ─────────────────────────────────────────────────────

/**
 * Pede a recuperação. Não revela se o e-mail existe: quem chama sempre recebe
 * a mesma resposta. Só gera token para conta ativa de empresa ativa.
 */
export async function solicitarRecuperacao(email: string): Promise<void> {
  const { data: usuario } = await supabase
    .from('usuario')
    .select('id, nome, ativo, empresa:empresa_id!inner(status)')
    .eq('email', email)
    .maybeSingle()

  const u = usuario as unknown as { id: string; nome: string; ativo: boolean; empresa: { status: string } } | null
  if (!u || !u.ativo || u.empresa.status !== 'ativo') return

  // tokens anteriores ainda não usados deixam de valer
  await supabase.from('recuperacao_senha').update({ usado_em: new Date().toISOString() }).eq('usuario_id', u.id).is('usado_em', null)

  const { token, hash } = gerarTokenOpaco()
  const expiraEm = new Date(Date.now() + RECUPERACAO_VALIDADE_MINUTOS * 60 * 1000).toISOString()
  const { error } = await supabase.from('recuperacao_senha').insert({ usuario_id: u.id, token_hash: hash, expira_em: expiraEm })
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível iniciar a recuperação')

  // não espera o envio: o tempo de resposta não deve variar com o cadastro
  void emailRecuperacaoSenha({ para: email, nome: u.nome, token, validadeMinutos: RECUPERACAO_VALIDADE_MINUTOS })
}

/** Redefine a senha com um token válido (uso único) e encerra todas as sessões. */
export async function redefinirSenha(token: string, novaSenha: string): Promise<void> {
  const invalido = () => new AppError(400, 'TOKEN_RECUPERACAO_INVALIDO', 'Link de recuperação inválido ou expirado. Peça um novo.')

  // consome o token de forma atômica (só um uso, só se não expirou)
  const { data: consumido, error } = await supabase
    .from('recuperacao_senha')
    .update({ usado_em: new Date().toISOString() })
    .eq('token_hash', hashTokenOpaco(token))
    .is('usado_em', null)
    .gt('expira_em', new Date().toISOString())
    .select('usuario_id')
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível validar o link')
  if (!consumido || consumido.length !== 1) throw invalido()

  const usuarioId = consumido[0]!.usuario_id as string
  const { error: erroSenha } = await authAdmin().updateUserById(usuarioId, { password: novaSenha })
  if (erroSenha) throw new AppError(500, 'ERRO_INTERNO', 'Não foi possível atualizar a senha')

  await revogarSessoesDe({ tipo: 'usuario', id: usuarioId }, 'senha redefinida')
}
