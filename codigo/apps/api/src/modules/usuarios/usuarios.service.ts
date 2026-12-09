// Usuários da empresa (GESTOR gerencia). A empresa vem SEMPRE da sessão.
//
// Regras contra escalada de privilégio:
//  - ninguém altera o próprio perfil nem desativa a si mesmo;
//  - perfis por e-mail (GESTOR/FINANCEIRO/COMPRAS) só trocam entre si;
//    ENGENHEIRO (código) não vira perfil de e-mail e vice-versa;
//  - a empresa nunca fica sem gestor ativo (consequência da regra anterior);
//  - o gestor responsável precisa ser transferido antes de ser rebaixado/desativado;
//  - mudar perfil ou desativar encerra as sessões abertas do usuário.
import type { UsuarioDaEmpresa } from '@brain-master/contracts'
import type { EditarUsuarioInput } from '@brain-master/validators'
import type { UsuarioSession } from '@brain-master/shared/tipos'
import { supabase } from '../../lib/supabase'
import { AppError } from '../../lib/app-error'
import { ehUuid } from '../../lib/acesso'
import { revogarSessoesDe } from '../../lib/sessao'

const COLUNAS = 'id, nome, email, perfil, ativo, created_at, codigo_acesso_gerado_em'
const PERFIS_EMAIL = ['GESTOR', 'FINANCEIRO', 'COMPRAS']

const naoEncontrado = () => new AppError(404, 'NAO_ENCONTRADO', 'Usuário não encontrado')

export async function listarUsuarios(empresaId: string): Promise<UsuarioDaEmpresa[]> {
  const { data, error } = await supabase.from('usuario').select(COLUNAS).eq('empresa_id', empresaId).order('nome')
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao listar usuários')
  return (data ?? []).map(semEmailInterno)
}

export async function buscarUsuario(id: string, empresaId: string): Promise<UsuarioDaEmpresa> {
  if (!ehUuid(id)) throw naoEncontrado()
  const { data, error } = await supabase.from('usuario').select(COLUNAS).eq('id', id).eq('empresa_id', empresaId).maybeSingle()
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao buscar usuário')
  if (!data) throw naoEncontrado()
  return semEmailInterno(data)
}

/** E-mails internos de engenheiro (eng-<uuid>@eng.brainmaster.internal) não são exibidos. */
function semEmailInterno(u: Record<string, unknown>): UsuarioDaEmpresa {
  const email = typeof u.email === 'string' && !u.email.endsWith('@eng.brainmaster.internal') ? u.email : null
  return { ...(u as unknown as UsuarioDaEmpresa), email }
}

export async function editarUsuario(solicitante: UsuarioSession, id: string, input: EditarUsuarioInput): Promise<UsuarioDaEmpresa> {
  const alvo = await buscarUsuario(id, solicitante.empresa_id)

  const mudaPerfil = input.perfil !== undefined && input.perfil !== alvo.perfil
  const desativa = input.ativo === false && alvo.ativo

  if (alvo.id === solicitante.id && (mudaPerfil || input.ativo === false)) {
    throw new AppError(403, 'ALTERACAO_PROPRIA_NAO_PERMITIDA', 'Você não pode alterar o próprio perfil nem desativar a própria conta')
  }
  if (mudaPerfil && !PERFIS_EMAIL.includes(alvo.perfil)) {
    throw new AppError(400, 'REQUISICAO_INVALIDA', 'Engenheiros entram por código e não podem receber perfil de e-mail')
  }

  const deixaDeSerGestorAtivo = alvo.perfil === 'GESTOR' && alvo.ativo && (mudaPerfil || desativa)
  // A empresa nunca fica sem gestor: quem edita é um gestor ativo e não pode se
  // rebaixar/desativar, então sempre sobra pelo menos ele.
  if (deixaDeSerGestorAtivo) {
    const { data: empresa } = await supabase.from('empresa').select('gestor_responsavel_id').eq('id', solicitante.empresa_id).single()
    if (empresa?.gestor_responsavel_id === alvo.id) {
      throw new AppError(409, 'CONFLITO', 'Transfira a responsabilidade da empresa para outro gestor antes')
    }
  }

  const atualizacao: Record<string, unknown> = { atualizado_em: new Date().toISOString() }
  if (input.nome !== undefined) atualizacao.nome = input.nome
  if (input.perfil !== undefined) atualizacao.perfil = input.perfil
  if (input.ativo !== undefined) atualizacao.ativo = input.ativo

  const { error } = await supabase.from('usuario').update(atualizacao).eq('id', id).eq('empresa_id', solicitante.empresa_id)
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao atualizar usuário')

  if (mudaPerfil || desativa) {
    await revogarSessoesDe({ tipo: 'usuario', id }, mudaPerfil ? 'perfil alterado' : 'conta desativada')
  }
  return buscarUsuario(id, solicitante.empresa_id)
}
