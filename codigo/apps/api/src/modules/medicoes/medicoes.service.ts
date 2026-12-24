import { supabase } from '../../lib/supabase'
import { CriarMedicaoInput, CorrigirMedicaoInput, CancelarMedicaoInput } from '@brain-master/validators'
import { Medicao, MedicaoHistorico } from '@brain-master/shared/tipos'
import { AppError } from '../../lib/app-error'

async function verificarObraEmpresa(obraId: string, empresaId: string): Promise<void> {
  const { data, error } = await supabase
    .from('obra')
    .select('id')
    .eq('id', obraId)
    .eq('empresa_id', empresaId)
    .single()

  if (error || !data) throw { statusCode: 404, message: 'Obra não encontrada' }
}

async function buscarMedicaoComVerificacao(id: string, obraId: string, empresaId: string): Promise<Medicao> {
  await verificarObraEmpresa(obraId, empresaId)

  const { data, error } = await supabase
    .from('medicao')
    .select('*')
    .eq('id', id)
    .eq('obra_id', obraId)
    .single()

  if (error || !data) throw { statusCode: 404, message: 'Medição não encontrada' }
  return data as Medicao
}

/**
 * Medição incluída em pagamento REALIZADO não muda (o banco também recusa,
 * RN-043). Conferido antes de gravar o histórico, para não registrar uma
 * alteração que não vai acontecer.
 */
async function recusarSeJaPaga(medicaoId: string): Promise<void> {
  const { data: vinculos, error } = await supabase
    .from('pagamento_medicao')
    .select('pagamento_id')
    .eq('medicao_id', medicaoId)
    .eq('vigente', true)
  if (error) throw { statusCode: 500, message: 'Erro ao verificar pagamento da medição' }
  if (!vinculos || vinculos.length === 0) return

  const { data: realizados, error: errPag } = await supabase
    .from('pagamento')
    .select('id')
    .in('id', vinculos.map((v) => v.pagamento_id))
    .eq('status', 'realizado')
    .limit(1)
  if (errPag) throw { statusCode: 500, message: 'Erro ao verificar pagamento da medição' }
  if ((realizados ?? []).length > 0) {
    throw new AppError(409, 'MEDICAO_JA_PAGA', 'Medição já incluída em pagamento realizado — registre o ajuste no próximo período')
  }
}

async function gravarHistorico(
  medicaoId: string,
  usuarioId: string,
  campo: string,
  valorAnterior: string,
  valorNovo: string,
  motivo: string,
): Promise<void> {
  const { error } = await supabase.from('medicao_historico').insert({
    medicao_id: medicaoId,
    alterado_por: usuarioId,
    campo_alterado: campo,
    valor_anterior: valorAnterior,
    valor_novo: valorNovo,
    motivo,
  })

  if (error) throw { statusCode: 500, message: 'Erro ao registrar histórico da medição' }
}

/** @param somenteFuncionarioId  RN-032: para o perfil FUNCIONARIO, só as próprias medições */
export async function listarMedicoes(obraId: string, empresaId: string, somenteFuncionarioId?: string): Promise<Medicao[]> {
  await verificarObraEmpresa(obraId, empresaId)

  const { data, error } = await supabase
    .from('medicao')
    .select(`
      *,
      funcionario:funcionario_id(id, nome, funcao),
      servico:servico_id(id, nome, unidade_medida),
      medido_por_usuario:medido_por(id, nome)
    `)
    .eq('obra_id', obraId)
    .match(somenteFuncionarioId ? { funcionario_id: somenteFuncionarioId } : {})
    .order('data', { ascending: false })

  if (error) throw { statusCode: 500, message: 'Erro ao listar medições' }
  return data as unknown as Medicao[]
}

/** Ids de todas as versões da medição, da original à mais recente (RN-003). */
async function versoesDaMedicao(id: string): Promise<{ medicao_id: string; versao: number }[]> {
  const { data, error } = await supabase.rpc('bm_versoes_medicao', { p_medicao_id: id })
  if (error || !data) throw { statusCode: 500, message: 'Erro ao buscar as versões da medição' }
  return data as { medicao_id: string; versao: number }[]
}

/** Histórico completo: as alterações de TODAS as versões da medição. */
async function historicoDasVersoes(id: string): Promise<MedicaoHistorico[]> {
  const ids = (await versoesDaMedicao(id)).map((v) => v.medicao_id)
  const { data, error } = await supabase
    .from('medicao_historico')
    .select('*, alterado_por_usuario:alterado_por(id, nome)')
    .in('medicao_id', ids.length > 0 ? ids : [id])
    .order('data_alteracao', { ascending: true })

  if (error) throw { statusCode: 500, message: 'Erro ao buscar histórico da medição' }
  return data as unknown as MedicaoHistorico[]
}

export async function buscarMedicao(id: string, obraId: string, empresaId: string): Promise<Medicao & { historico: MedicaoHistorico[] }> {
  const medicao = await buscarMedicaoComVerificacao(id, obraId, empresaId)
  const versoes = await versoesDaMedicao(id)
  const posicao = versoes.findIndex((v) => v.medicao_id === id)
  const seguinte = posicao >= 0 ? versoes[posicao + 1] : undefined
  return {
    ...medicao,
    substituida_por_id: seguinte?.medicao_id ?? null,
    historico: await historicoDasVersoes(id),
  }
}

export async function registrarMedicao(
  input: CriarMedicaoInput,
  obraId: string,
  empresaId: string,
  usuarioId: string,
  usuarioPerfil: string,
): Promise<Medicao> {
  await verificarObraEmpresa(obraId, empresaId)

  const { data: funcionario, error: funcError } = await supabase
    .from('funcionario')
    .select('id')
    .eq('id', input.funcionario_id)
    .eq('empresa_id', empresaId)
    .eq('ativo', true)
    .single()

  if (funcError || !funcionario) throw { statusCode: 400, message: 'Funcionário não encontrado ou inativo' }

  const { data: servico, error: servError } = await supabase
    .from('servico')
    .select('id, ativo')
    .eq('id', input.servico_id)
    .eq('obra_id', obraId)
    .single()

  if (servError || !servico) throw { statusCode: 400, message: 'Serviço não encontrado nesta obra' }
  if (!servico.ativo) throw { statusCode: 400, message: 'Serviço inativo — não é possível registrar medição' }

  // O banco congela os preços e calcula ambos os totais em NUMERIC no INSERT.
  const status = usuarioPerfil === 'GESTOR' ? 'ativa' : 'pendente_aprovacao'

  const { data, error } = await supabase
    .from('medicao')
    .insert({
      obra_id: obraId,
      funcionario_id: input.funcionario_id,
      servico_id: input.servico_id,
      quantidade: input.quantidade,
      data: input.data ?? new Date().toISOString().split('T')[0],
      medido_por: usuarioId,
      status,
      observacao: input.observacao ?? null,
    })
    .select()
    .single()

  if (error?.message === 'BM_SERVICO_INVALIDO') throw { statusCode: 409, message: 'Serviço indisponível. Atualize a lista.' }
  if (error?.code === '22003') throw { statusCode: 400, message: 'O total excede o limite por medição.' }
  if (error?.message === 'BM_SEM_ALOCACAO') throw { statusCode: 409, message: 'Funcionário sem vínculo na obra na data da medição' }
  if (error || !data) throw { statusCode: 500, message: 'Erro ao registrar medição' }
  return data as Medicao
}

/** Traduz os erros de regra das funções de medição do banco (prefixo BM_). */
function erroDeMedicao(error: { message?: string } | null, padrao: string): unknown {
  const msg = error?.message ?? ''
  if (msg === 'BM_PRECO_INDISPONIVEL') return { statusCode: 409, message: 'Confira o preço histórico antes de corrigir.' }
  if ((error as { code?: string } | null)?.code === '22003') return { statusCode: 400, message: 'O total excede o limite por medição.' }
  if (msg.startsWith('BM_MEDICAO_NAO_ENCONTRADA')) return { statusCode: 404, message: 'Medição não encontrada' }
  if (msg.startsWith('BM_MEDICAO_CANCELADA')) return { statusCode: 400, message: 'Não é possível corrigir uma medição cancelada' }
  if (msg.startsWith('BM_MEDICAO_SUBSTITUIDA') || msg.startsWith('BM_MEDICAO_ENCERRADA')) {
    return new AppError(409, 'MEDICAO_SUBSTITUIDA', 'Esta medição já foi corrigida — use a versão mais recente')
  }
  if (msg.startsWith('BM_MEDICAO_JA_PAGA')) {
    return new AppError(409, 'MEDICAO_JA_PAGA', 'Medição já incluída em pagamento realizado — registre o ajuste no próximo período')
  }
  if (msg.startsWith('BM_QUANTIDADE_INVALIDA')) return { statusCode: 400, message: msg.replace(/^BM_QUANTIDADE_INVALIDA: /, 'A ') }
  // índice medicao_uma_versao_seguinte: outra correção da mesma medição venceu
  if ((error as { code?: string } | null)?.code === '23505') {
    return new AppError(409, 'MEDICAO_SUBSTITUIDA', 'Esta medição já foi corrigida — use a versão mais recente')
  }
  return { statusCode: 500, message: padrao }
}

/**
 * RN-003 — a correção NÃO altera a medição: a original fica `corrigida` (e é
 * preservada) e uma NOVA versão, ligada a ela por `substitui_id`, nasce
 * `pendente_aprovacao`. Só depois de aprovada (ativa) ela entra em pagamento.
 * Tudo numa transação no banco (bm_corrigir_medicao). Devolve a nova versão.
 */
export async function corrigirMedicao(
  id: string,
  input: CorrigirMedicaoInput,
  obraId: string,
  empresaId: string,
  usuarioId: string,
): Promise<Medicao> {
  const medicao = await buscarMedicaoComVerificacao(id, obraId, empresaId)

  if (medicao.status === 'cancelada') {
    throw { statusCode: 400, message: 'Não é possível corrigir uma medição cancelada' }
  }
  if (medicao.status === 'corrigida') {
    throw new AppError(409, 'MEDICAO_SUBSTITUIDA', 'Esta medição já foi corrigida — use a versão mais recente')
  }
  await recusarSeJaPaga(id)

  const { data, error } = await supabase.rpc('bm_corrigir_medicao', {
    p_medicao_id: id,
    p_obra_id: obraId,
    p_quantidade: input.quantidade,
    p_motivo: input.motivo,
    p_usuario: usuarioId,
  })

  if (error || !data) throw erroDeMedicao(error, 'Erro ao corrigir medição')
  return data as Medicao
}

async function decidir(id: string, obraId: string, empresaId: string, usuarioId: string, aprovar: boolean, motivo: string) {
  const { data, error } = await supabase.rpc('bm_decidir_medicao', {
    p_id: id, p_obra: obraId, p_empresa: empresaId, p_usuario: usuarioId, p_aprovar: aprovar, p_motivo: motivo,
  })
  if (error?.message === 'BM_DECISAO_CONFLITO') throw new AppError(409, 'CONFLITO', 'A medição já mudou. Atualize a fila.')
  if (error || !data) throw { statusCode: 500, message: 'Erro ao registrar a decisão' }
  return data as Medicao
}

export async function aprovarMedicao(
  id: string,
  obraId: string,
  empresaId: string,
  usuarioId: string,
  observacaoGestor?: string,
): Promise<Medicao> {
  const medicao = await buscarMedicaoComVerificacao(id, obraId, empresaId)

  if (medicao.status !== 'pendente' && medicao.status !== 'pendente_aprovacao') {
    throw { statusCode: 400, message: `Medição não pode ser aprovada — status atual: ${medicao.status}` }
  }

  const motivo = observacaoGestor ? `Medição aprovada. Obs: ${observacaoGestor}` : 'Medição aprovada'
  return decidir(id, obraId, empresaId, usuarioId, true, motivo)
}

export async function cancelarMedicao(
  id: string,
  input: CancelarMedicaoInput,
  obraId: string,
  empresaId: string,
  usuarioId: string,
): Promise<Medicao> {
  const medicao = await buscarMedicaoComVerificacao(id, obraId, empresaId)

  if (medicao.status === 'cancelada') {
    throw { statusCode: 400, message: 'Medição já está cancelada' }
  }
  if (medicao.status === 'corrigida') {
    throw new AppError(409, 'MEDICAO_SUBSTITUIDA', 'Esta medição já foi corrigida — cancele a versão mais recente')
  }
  await recusarSeJaPaga(id)

  await gravarHistorico(id, usuarioId, 'status', medicao.status, 'cancelada', input.motivo)

  const { data, error } = await supabase
    .from('medicao')
    .update({ status: 'cancelada' })
    .eq('id', id)
    .select()
    .single()

  if (error || !data) throw { statusCode: 500, message: 'Erro ao cancelar medição' }
  return data as Medicao
}

export async function rejeitarMedicao(
  id: string,
  motivo: string,
  obraId: string,
  empresaId: string,
  usuarioId: string,
): Promise<Medicao> {
  const medicao = await buscarMedicaoComVerificacao(id, obraId, empresaId)

  if (medicao.status !== 'pendente_aprovacao') {
    throw { statusCode: 400, message: `Apenas medições pendentes de aprovação podem ser rejeitadas — status atual: ${medicao.status}` }
  }

  if (motivo.trim().length < 10) throw { statusCode: 400, message: 'Descreva o motivo com pelo menos 10 caracteres' }
  return decidir(id, obraId, empresaId, usuarioId, false, 'Medição rejeitada: ' + motivo.trim())
}

/**
 * S1 — fila de aprovação SOMENTE da empresa do usuário.
 * A API usa a service_role (ignora RLS), então o isolamento é feito aqui:
 * primeiro as obras da empresa, depois as medições pendentes dessas obras.
 */
export async function listarPendentesAprovacao(empresaId: string): Promise<(Medicao & { obra: { id: string; nome: string } })[]> {
  const { data: obras, error: errObras } = await supabase
    .from('obra')
    .select('id')
    .eq('empresa_id', empresaId)

  if (errObras) throw { statusCode: 500, message: 'Erro ao listar pendentes de aprovação' }
  const obraIds = (obras ?? []).map((o) => o.id as string)
  if (obraIds.length === 0) return []

  const { data, error } = await supabase
    .from('medicao')
    .select(`
      *,
      funcionario:funcionario_id(id, nome, funcao),
      servico:servico_id(id, nome, unidade_medida),
      medido_por_usuario:medido_por(id, nome),
      obra:obra_id(id, nome)
    `)
    .eq('status', 'pendente_aprovacao')
    .in('obra_id', obraIds)
    .order('created_at', { ascending: true })

  if (error) throw { statusCode: 500, message: 'Erro ao listar pendentes de aprovação' }
  return (data ?? []) as unknown as (Medicao & { obra: { id: string; nome: string } })[]
}

export async function buscarHistorico(id: string, obraId: string, empresaId: string): Promise<MedicaoHistorico[]> {
  await buscarMedicaoComVerificacao(id, obraId, empresaId)
  return historicoDasVersoes(id)
}
