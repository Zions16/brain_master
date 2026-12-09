// Empresa do usuário autenticado. A empresa vem SEMPRE da sessão (backend):
// não existe parâmetro de empresa na rota nem no corpo.
import type { EmpresaDetalhe } from '@brain-master/contracts'
import type { EditarEmpresaInput } from '@brain-master/validators'
import { supabase } from '../../lib/supabase'
import { AppError } from '../../lib/app-error'

export async function buscarEmpresa(empresaId: string): Promise<EmpresaDetalhe> {
  const { data, error } = await supabase
    .from('empresa')
    .select('id, nome, cnpj, status, plano, created_at, gestor:gestor_responsavel_id(id, nome)')
    .eq('id', empresaId)
    .single()
  if (error || !data) throw new AppError(404, 'NAO_ENCONTRADO', 'Empresa não encontrada')
  const d = data as unknown as Omit<EmpresaDetalhe, 'gestor_responsavel'> & { gestor: { id: string; nome: string } | null }
  return {
    id: d.id,
    nome: d.nome,
    cnpj: d.cnpj ?? null,
    status: d.status,
    plano: d.plano,
    created_at: d.created_at,
    gestor_responsavel: d.gestor ?? null,
  }
}

/** Só nome, CNPJ e gestor responsável. Status e plano não são editáveis pelo cliente. */
export async function editarEmpresa(empresaId: string, input: EditarEmpresaInput): Promise<EmpresaDetalhe> {
  const atualizacao: Record<string, unknown> = { atualizado_em: new Date().toISOString() }
  if (input.nome !== undefined) atualizacao.nome = input.nome
  if (input.cnpj !== undefined) atualizacao.cnpj = input.cnpj

  if (input.gestor_responsavel_id !== undefined) {
    const { data: gestor } = await supabase
      .from('usuario')
      .select('id')
      .eq('id', input.gestor_responsavel_id)
      .eq('empresa_id', empresaId)
      .eq('perfil', 'GESTOR')
      .eq('ativo', true)
      .maybeSingle()
    if (!gestor) throw new AppError(400, 'REQUISICAO_INVALIDA', 'O responsável precisa ser um gestor ativo desta empresa')
    atualizacao.gestor_responsavel_id = input.gestor_responsavel_id
  }

  const { error } = await supabase.from('empresa').update(atualizacao).eq('id', empresaId)
  if (error) {
    if (error.code === '23505') throw new AppError(409, 'CONFLITO', 'Este CNPJ já está cadastrado')
    throw new AppError(500, 'ERRO_INTERNO', 'Erro ao atualizar a empresa')
  }
  return buscarEmpresa(empresaId)
}
