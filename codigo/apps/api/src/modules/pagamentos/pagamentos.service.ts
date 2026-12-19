import { supabase } from '../../lib/supabase'
import { CriarPagamentoInput, RealizarPagamentoInput, CancelarPagamentoInput } from '@brain-master/validators'
import { Pagamento } from '@brain-master/shared/tipos'
import { AppError } from '../../lib/app-error'

export interface CalculoPagamento {
  funcionario_id: string
  funcionario_nome: string
  obra_id: string
  periodo_inicio: string
  periodo_fim: string
  total_medicoes: number
  valor_total: number
  valor_cobranca_total: number
  por_servico: Array<{
    servico_id: string
    servico_nome: string
    unidade_medida: string
    quantidade_total: number
    valor_total: number
  }>
}

async function verificarObraEmpresa(obraId: string, empresaId: string): Promise<void> {
  const { data, error } = await supabase
    .from('obra')
    .select('id')
    .eq('id', obraId)
    .eq('empresa_id', empresaId)
    .single()

  if (error || !data) throw { statusCode: 404, message: 'Obra não encontrada' }
}

async function verificarFuncionarioEmpresa(funcionarioId: string, empresaId: string): Promise<string> {
  const { data, error } = await supabase
    .from('funcionario')
    .select('id, nome')
    .eq('id', funcionarioId)
    .eq('empresa_id', empresaId)
    .single()

  if (error || !data) throw { statusCode: 404, message: 'Funcionário não encontrado' }
  return data.nome as string
}

type MedicaoAPagar = {
  medicao_id: string
  funcionario_id: string
  funcionario_nome: string
  servico_id: string
  servico_nome: string
  unidade_medida: string
  quantidade: number
  valor_calculado: number
  valor_cobranca_calculado: number | null
}

/** Medições ativas do período ainda não incluídas em pagamento vigente (mesma regra da criação, no banco). */
async function medicoesAPagar(obraId: string, inicio: string, fim: string, funcionarioId?: string): Promise<MedicaoAPagar[]> {
  const { data, error } = await supabase.rpc('bm_medicoes_a_pagar', {
    p_obra_id: obraId,
    p_inicio: inicio,
    p_fim: fim,
    p_funcionario_id: funcionarioId ?? null,
  })
  if (error) throw { statusCode: 500, message: 'Erro ao calcular pagamento' }
  return (data ?? []) as MedicaoAPagar[]
}

function resumirPeriodo(medicoes: MedicaoAPagar[]): { valor_total: number; valor_cobranca_total: number; total_medicoes: number; por_servico: CalculoPagamento['por_servico'] } {
  const porServico = new Map<string, CalculoPagamento['por_servico'][number]>()
  let valorTotal = 0
  let valorCobrancaTotal = 0

  for (const m of medicoes) {
    const quantidade = Number(m.quantidade)
    const valor = Number(m.valor_calculado)
    valorTotal += valor
    valorCobrancaTotal += Number(m.valor_cobranca_calculado ?? 0)

    const existing = porServico.get(m.servico_id)
    if (existing) {
      existing.quantidade_total += quantidade
      existing.valor_total += valor
    } else {
      porServico.set(m.servico_id, {
        servico_id: m.servico_id,
        servico_nome: m.servico_nome,
        unidade_medida: m.unidade_medida,
        quantidade_total: quantidade,
        valor_total: valor,
      })
    }
  }

  return {
    valor_total: Number(valorTotal.toFixed(2)),
    valor_cobranca_total: Number(valorCobrancaTotal.toFixed(2)),
    total_medicoes: medicoes.length,
    por_servico: Array.from(porServico.values()),
  }
}

/** Traduz os erros de regra das funções de pagamento do banco (prefixo BM_). */
function erroDePagamento(error: { message?: string } | null, padrao: string): unknown {
  const msg = error?.message ?? ''
  if (msg.startsWith('BM_MEDICOES_JA_PAGAS')) {
    return new AppError(409, 'MEDICOES_JA_PAGAS', 'As medições deste período já estão em outro pagamento')
  }
  if (msg.startsWith('BM_SEM_MEDICOES')) return { statusCode: 400, message: 'Nenhuma medição ativa encontrada para o período informado' }
  if (msg.startsWith('BM_PERIODO_INVALIDO')) return { statusCode: 400, message: 'Data de início depois da data de fim' }
  if (msg.startsWith('BM_PAGAMENTO_NAO_ENCONTRADO')) return { statusCode: 404, message: 'Pagamento não encontrado' }
  if (msg.startsWith('BM_PAGAMENTO_JA_REALIZADO')) return { statusCode: 400, message: 'Pagamento já foi realizado' }
  if (msg.startsWith('BM_PAGAMENTO_CANCELADO')) return { statusCode: 400, message: 'Pagamento foi cancelado e não pode ser realizado' }
  return { statusCode: 500, message: padrao }
}

export async function calcularTodosPagamentos(
  obraId: string,
  empresaId: string,
  inicio: string,
  fim: string,
): Promise<CalculoPagamento[]> {
  await verificarObraEmpresa(obraId, empresaId)

  const porFuncionario = new Map<string, MedicaoAPagar[]>()
  for (const m of await medicoesAPagar(obraId, inicio, fim)) {
    const grupo = porFuncionario.get(m.funcionario_id)
    if (grupo) grupo.push(m)
    else porFuncionario.set(m.funcionario_id, [m])
  }

  return Array.from(porFuncionario.values(), (medicoes) => ({
    funcionario_id: medicoes[0]!.funcionario_id,
    funcionario_nome: medicoes[0]!.funcionario_nome,
    obra_id: obraId,
    periodo_inicio: inicio,
    periodo_fim: fim,
    ...resumirPeriodo(medicoes),
  }))
}

export async function listarPagamentos(obraId: string, empresaId: string): Promise<Pagamento[]> {
  await verificarObraEmpresa(obraId, empresaId)

  const { data, error } = await supabase
    .from('pagamento')
    .select('*, funcionario:funcionario_id(id, nome)')
    .eq('obra_id', obraId)
    .order('created_at', { ascending: false })

  if (error) throw { statusCode: 500, message: 'Erro ao listar pagamentos' }
  return data as unknown as Pagamento[]
}

export async function criarPagamento(
  input: CriarPagamentoInput,
  obraId: string,
  empresaId: string,
): Promise<Pagamento> {
  await verificarObraEmpresa(obraId, empresaId)
  await verificarFuncionarioEmpresa(input.funcionario_id, empresaId)

  // Valor calculado no banco, numa transação que vincula cada medição a no
  // máximo um pagamento vigente: repetição, sobreposição de período e
  // requisições simultâneas não pagam o mesmo trabalho duas vezes. Toda recusa
  // por medição já vinculada sai como 409 MEDICOES_JA_PAGAS (D3) — inclusive o
  // reenvio do mesmo período, antes recusado por uma checagem à parte (CONFLITO).
  // Medição nova num período já lançado gera outro pagamento só com ela.
  const { data, error } = await supabase.rpc('bm_criar_pagamento', {
    p_obra_id: obraId,
    p_funcionario_id: input.funcionario_id,
    p_inicio: input.periodo_inicio,
    p_fim: input.periodo_fim,
    p_forma_pagamento: input.forma_pagamento ?? null,
    p_observacao: input.observacao ?? null,
  })

  if (error || !data) throw erroDePagamento(error, 'Erro ao registrar pagamento')
  return data as Pagamento
}

export async function realizarPagamento(
  id: string,
  input: RealizarPagamentoInput,
  obraId: string,
  empresaId: string,
  usuarioId: string,
): Promise<Pagamento> {
  await verificarObraEmpresa(obraId, empresaId)

  // Trava o pagamento, inclui medições do período aprovadas depois do
  // lançamento e ainda não pagas, e recalcula o valor — tudo numa transação.
  const { data, error } = await supabase.rpc('bm_realizar_pagamento', {
    p_pagamento_id: id,
    p_obra_id: obraId,
    p_pago_por: usuarioId,
    p_forma_pagamento: input.forma_pagamento,
    p_data_pagamento: input.data_pagamento ?? null,
    p_observacao: input.observacao ?? null,
  })

  if (error || !data) throw erroDePagamento(error, 'Erro ao realizar pagamento')
  return data as Pagamento
}

export async function cancelarPagamento(
  id: string,
  input: CancelarPagamentoInput,
  obraId: string,
  empresaId: string,
): Promise<Pagamento> {
  await verificarObraEmpresa(obraId, empresaId)

  const { data: pagamento, error: findError } = await supabase
    .from('pagamento')
    .select('id, status')
    .eq('id', id)
    .eq('obra_id', obraId)
    .single()

  if (findError || !pagamento) throw { statusCode: 404, message: 'Pagamento não encontrado' }
  if (pagamento.status === 'realizado') throw { statusCode: 400, message: 'Pagamento já realizado não pode ser cancelado' }
  if (pagamento.status === 'cancelado') throw { statusCode: 400, message: 'Pagamento já está cancelado' }

  const { data, error } = await supabase
    .from('pagamento')
    .update({
      status: 'cancelado',
      motivo_cancelamento: input.motivo,
    })
    .eq('id', id)
    .eq('obra_id', obraId)
    .select()
    .single()

  if (error || !data) throw { statusCode: 500, message: 'Erro ao cancelar pagamento' }
  return data as Pagamento
}
