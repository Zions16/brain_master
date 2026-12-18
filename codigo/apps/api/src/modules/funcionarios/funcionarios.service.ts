import { supabase } from '../../lib/supabase'
import { CriarFuncionarioInput, EditarFuncionarioInput } from '@brain-master/validators'
import { Funcionario, Medicao, Pagamento } from '@brain-master/shared/tipos'
import { novoCodigoAcesso } from '../../lib/codigo-acesso'
import { revogarSessoesDe } from '../../lib/sessao'
import { ehUuid, hojeRecife, obrasVinculadas } from '../../lib/acesso'

/**
 * Colunas devolvidas ao cliente. NUNCA usar select('*') em funcionario:
 * a tabela guarda o hash do código de acesso (S6).
 */
export const FUNCIONARIO_COLUNAS = 'id, empresa_id, obra_id, nome, funcao, tipo_pagamento, valor_base, ativo, created_at, codigo_acesso_gerado_em'

export type FuncionarioComCodigo = Funcionario & { codigo_acesso: string }

export interface ProducaoResult {
  funcionario_id: string
  funcionario_nome: string
  periodo_inicio: string
  periodo_fim: string
  total_medicoes: number
  valor_total: number
  por_servico: Array<{
    servico_id: string
    servico_nome: string
    unidade_medida: string
    quantidade_total: number
    valor_total: number
  }>
}

/**
 * @param obrasPermitidas  null = toda a empresa; lista = só funcionários alocados
 *                         nestas obras (engenheiro: obras vinculadas — S5)
 */
export async function listarFuncionarios(empresaId: string, obraId?: string, obrasPermitidas: string[] | null = null): Promise<Funcionario[]> {
  if (obraId !== undefined && !ehUuid(obraId)) throw { statusCode: 400, message: 'obra_id inválido' }
  if (obrasPermitidas && obrasPermitidas.length === 0) return []

  const obras = obraId ? [obraId] : obrasPermitidas
  if (obraId && obrasPermitidas && !obrasPermitidas.includes(obraId)) return []
  if (obras) {
    const hoje = hojeRecife()
    const { data, error } = await supabase.from('funcionario')
      .select(FUNCIONARIO_COLUNAS + ',vinculos:funcionario_obra!inner(obra_id)')
      .eq('empresa_id', empresaId).in('vinculos.obra_id', obras)
      .lte('vinculos.inicio', hoje).or('fim.is.null,fim.gte.' + hoje, { referencedTable: 'vinculos' })
      .order('nome')
    if (error) throw { statusCode: 500, message: 'Erro ao consultar vínculos' }
    return (data as unknown as (Funcionario & { vinculos: { obra_id: string }[] })[]).map(({ vinculos, ...f }) =>
      ({ ...f, obra_id: vinculos[0]?.obra_id, obra_ids: vinculos.map(v => v.obra_id) }))
  }
  const hoje = hojeRecife()
  const query = supabase.from('funcionario')
    .select(FUNCIONARIO_COLUNAS + ',vinculos:funcionario_obra(obra_id)')
    .eq('empresa_id', empresaId).lte('vinculos.inicio', hoje)
    .or('fim.is.null,fim.gte.' + hoje, { referencedTable: 'vinculos' }).order('nome')
  const { data, error } = await query
  if (error) throw { statusCode: 500, message: 'Erro ao listar funcionários' }
  return (data as unknown as (Funcionario & { vinculos: { obra_id: string }[] })[]).map(({ vinculos, ...f }) => {
    const obra_ids = vinculos.map(v => v.obra_id)
    return { ...f, obra_ids, obra_id: f.obra_id && obra_ids.includes(f.obra_id) ? f.obra_id : obra_ids[0] }
  })
}

export async function buscarFuncionario(id: string, empresaId: string): Promise<Funcionario> {
  const { data, error } = await supabase
    .from('funcionario')
    .select(FUNCIONARIO_COLUNAS)
    .eq('id', id)
    .eq('empresa_id', empresaId)
    .single()

  if (error || !data) throw { statusCode: 404, message: 'Funcionário não encontrado' }
  return data as Funcionario
}

export async function criarFuncionario(input: CriarFuncionarioInput, empresaId: string, autor: string): Promise<FuncionarioComCodigo> {
  const { codigo, hash, geradoEm } = novoCodigoAcesso('FUN')

  const { data, error } = await supabase
    .from('funcionario')
    .insert({ ...input, cadastrado_por: autor, empresa_id: empresaId, ativo: true, codigo_acesso_hash: hash, codigo_acesso_gerado_em: geradoEm })
    .select(FUNCIONARIO_COLUNAS)
    .single()

  if (error?.code === '23503') throw { statusCode: 400, message: 'Obra inválida' }
  if (error || !data) throw { statusCode: 500, message: 'Erro ao criar funcionário' }
  // O código em texto aparece só nesta resposta (no banco fica apenas o hash).
  return { ...(data as Funcionario), codigo_acesso: codigo }
}

/** Gera um novo código (o anterior deixa de valer) e encerra as sessões abertas. */
export async function regenerarCodigoFuncionario(id: string, empresaId: string): Promise<FuncionarioComCodigo> {
  await buscarFuncionario(id, empresaId)
  const { codigo, hash, geradoEm } = novoCodigoAcesso('FUN')

  const { data, error } = await supabase
    .from('funcionario')
    .update({ codigo_acesso_hash: hash, codigo_acesso_gerado_em: geradoEm })
    .eq('id', id)
    .eq('empresa_id', empresaId)
    .select(FUNCIONARIO_COLUNAS)
    .single()

  if (error || !data) throw { statusCode: 500, message: 'Erro ao regenerar o código' }
  await revogarSessoesDe({ tipo: 'funcionario', id }, 'código regenerado')
  return { ...(data as Funcionario), codigo_acesso: codigo }
}

export async function editarFuncionario(id: string, input: EditarFuncionarioInput, empresaId: string): Promise<Funcionario> {
  const atual = await buscarFuncionario(id, empresaId)
  if (input.obra_id !== undefined && input.obra_id !== atual.obra_id)
    throw { statusCode: 409, message: 'Use as alocações para alterar obras' }

  const { data, error } = await supabase
    .from('funcionario')
    .update(input)
    .eq('id', id)
    .eq('empresa_id', empresaId)
    .select(FUNCIONARIO_COLUNAS)
    .single()

  if (error || !data) throw { statusCode: 500, message: 'Erro ao editar funcionário' }
  return data as Funcionario
}

export async function buscarMeuPerfil(
  funcionarioId: string,
  empresaId: string,
): Promise<Funcionario | null> {
  // Usa ID direto (JWT sub já contém funcionario.id no login por token FUN-XXXXX).
  // Fix DT-001: busca anterior por nome permitia que dois funcionários com o mesmo
  // nome retornassem o registro errado.
  const { data, error } = await supabase
    .from('funcionario')
    .select(FUNCIONARIO_COLUNAS)
    .eq('id', funcionarioId)
    .eq('empresa_id', empresaId)
    .eq('ativo', true)
    .maybeSingle()

  if (error) throw { statusCode: 500, message: 'Erro ao buscar perfil de funcionário' }
  return data as Funcionario | null
}

export async function listarMedicoesDoFuncionario(
  funcionarioId: string,
  empresaId: string,
  solicitanteId?: string,
  solicitantePerfil?: string,
): Promise<Medicao[]> {
  // Fix DT-001: FUNCIONARIO só pode consultar suas próprias medições
  if (solicitantePerfil === 'FUNCIONARIO' && solicitanteId !== funcionarioId) {
    throw { statusCode: 403, message: 'Acesso negado' }
  }
  await buscarFuncionario(funcionarioId, empresaId)

  const consulta = supabase
    .from('medicao')
    .select(`
      *,
      obra:obra_id(id, nome),
      servico:servico_id(id, nome, unidade_medida, tipo_cobranca)
    `)
    .eq('funcionario_id', funcionarioId)
    .order('data', { ascending: false })
    .limit(60)

  if (solicitantePerfil === 'ENGENHEIRO') {
    const ids = await obrasVinculadas(solicitanteId!, empresaId)
    consulta.in('obra_id', ids)
  }
  const { data, error } = await consulta
  if (error) throw { statusCode: 500, message: 'Erro ao listar medições do funcionário' }
  return data as unknown as Medicao[]
}

export async function listarPagamentosDoFuncionario(
  funcionarioId: string,
  empresaId: string,
  solicitanteId?: string,
  solicitantePerfil?: string,
): Promise<Pagamento[]> {
  // Fix DT-001: FUNCIONARIO só pode consultar seus próprios pagamentos
  if (solicitantePerfil === 'FUNCIONARIO' && solicitanteId !== funcionarioId) {
    throw { statusCode: 403, message: 'Acesso negado' }
  }
  await buscarFuncionario(funcionarioId, empresaId)

  const consulta = supabase
    .from('pagamento')
    .select('*')
    .eq('funcionario_id', funcionarioId)
    .order('created_at', { ascending: false })

  if (solicitantePerfil === 'ENGENHEIRO') {
    const ids = await obrasVinculadas(solicitanteId!, empresaId)
    consulta.in('obra_id', ids)
  }
  const { data, error } = await consulta
  if (error) throw { statusCode: 500, message: 'Erro ao listar pagamentos do funcionário' }
  return data as Pagamento[]
}

export async function calcularProducao(
  funcionarioId: string,
  empresaId: string,
  inicio: string,
  fim: string,
  solicitanteId?: string,
  solicitantePerfil?: string,
): Promise<ProducaoResult> {
  // Fix DT-001: FUNCIONARIO só pode consultar sua própria produção
  if (solicitantePerfil === 'FUNCIONARIO' && solicitanteId !== funcionarioId) {
    throw { statusCode: 403, message: 'Acesso negado' }
  }
  const funcionario = await buscarFuncionario(funcionarioId, empresaId)

  const consulta = supabase
    .from('medicao')
    .select('quantidade, valor_calculado, servico:servico_id(id, nome, unidade_medida)')
    .eq('funcionario_id', funcionarioId)
    .eq('status', 'ativa')
    .gte('data', inicio)
    .lte('data', fim)

  if (solicitantePerfil === 'ENGENHEIRO') {
    const ids = await obrasVinculadas(solicitanteId!, empresaId)
    consulta.in('obra_id', ids)
  }
  const { data: medicoes, error } = await consulta
  if (error) throw { statusCode: 500, message: 'Erro ao calcular produção' }

  const porServico = new Map<string, ProducaoResult['por_servico'][number]>()
  let valorTotal = 0
  let totalMedicoes = 0

  for (const m of medicoes ?? []) {
    const servico = m.servico as unknown as { id: string; nome: string; unidade_medida: string } | null
    if (!servico) continue

    valorTotal += m.valor_calculado
    totalMedicoes++

    const existing = porServico.get(servico.id)
    if (existing) {
      existing.quantidade_total += m.quantidade
      existing.valor_total += m.valor_calculado
    } else {
      porServico.set(servico.id, {
        servico_id: servico.id,
        servico_nome: servico.nome,
        unidade_medida: servico.unidade_medida,
        quantidade_total: m.quantidade,
        valor_total: m.valor_calculado,
      })
    }
  }

  return {
    funcionario_id: funcionario.id,
    funcionario_nome: funcionario.nome,
    periodo_inicio: inicio,
    periodo_fim: fim,
    total_medicoes: totalMedicoes,
    valor_total: valorTotal,
    por_servico: Array.from(porServico.values()),
  }
}

/** Revoga o código (sem gerar outro) e encerra as sessões abertas. */
export async function revogarCodigoFuncionario(id: string, empresaId: string): Promise<void> {
  await buscarFuncionario(id, empresaId)
  const { error } = await supabase
    .from('funcionario')
    .update({ codigo_acesso_hash: null, codigo_acesso_gerado_em: null })
    .eq('id', id)
    .eq('empresa_id', empresaId)
  if (error) throw { statusCode: 500, message: 'Erro ao revogar o código' }
  await revogarSessoesDe({ tipo: 'funcionario', id }, 'código revogado')
}
