import { supabase } from '../../lib/supabase'
import { CriarServicoInput, EditarServicoInput } from '@brain-master/validators'
import { Servico } from '@brain-master/shared/tipos'

async function verificarObraEmpresa(obraId: string, empresaId: string): Promise<void> {
  const { data, error } = await supabase
    .from('obra')
    .select('id')
    .eq('id', obraId)
    .eq('empresa_id', empresaId)
    .single()

  if (error || !data) throw { statusCode: 404, message: 'Obra não encontrada' }
}

export async function listarServicos(obraId: string, empresaId: string): Promise<Servico[]> {
  await verificarObraEmpresa(obraId, empresaId)

  const { data, error } = await supabase
    .from('servico')
    .select('*')
    .eq('obra_id', obraId)
    .order('nome', { ascending: true })

  if (error) throw { statusCode: 500, message: 'Erro ao listar serviços' }
  return data as Servico[]
}

export async function buscarServico(id: string, obraId: string, empresaId: string): Promise<Servico> {
  await verificarObraEmpresa(obraId, empresaId)

  const { data, error } = await supabase
    .from('servico')
    .select('*')
    .eq('id', id)
    .eq('obra_id', obraId)
    .single()

  if (error || !data) throw { statusCode: 404, message: 'Serviço não encontrado' }
  return data as Servico
}

export async function salvarServico(id: string | null, input: CriarServicoInput | EditarServicoInput, obraId: string, empresaId: string, autor: string): Promise<Servico> {
  const { data, error } = await supabase.rpc('bm_salvar_servico', {
    p_empresa: empresaId, p_obra: obraId, p_autor: autor, p_id: id, p_dados: input,
  }).single()
  if (error?.message === 'PRECO_EXIGE_MOTIVO') throw { statusCode: 400, message: 'Informe o motivo do reajuste' }
  if (error?.message === 'SERVICO_INEXISTENTE') throw { statusCode: 404, message: 'Serviço não encontrado' }
  if (error?.code === '42501') throw { statusCode: 403, message: 'Acesso negado' }
  if (error || !data) throw { statusCode: 500, message: 'Erro ao salvar serviço' }
  return data as Servico
}

export async function historicoPrecos(id: string, obraId: string, empresaId: string) {
  await buscarServico(id, obraId, empresaId)
  const { data, error } = await supabase.from('servico_preco_historico')
    .select('valor_pagamento::text,valor_cobranca::text,vigente_desde,motivo,autor')
    .eq('obra_id', obraId).eq('servico_id', id).order('id', { ascending: false })
  if (error) throw { statusCode: 500, message: 'Erro ao buscar histórico de preços' }
  return data
}

export async function desativarServico(id: string, obraId: string, empresaId: string): Promise<void> {
  await buscarServico(id, obraId, empresaId)

  const { error } = await supabase
    .from('servico')
    .update({ ativo: false })
    .eq('id', id)
    .eq('obra_id', obraId)

  if (error) throw { statusCode: 500, message: 'Erro ao desativar serviço' }
}
