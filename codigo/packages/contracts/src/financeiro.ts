// Contrato da análise financeira e de rentabilidade (GESTOR e FINANCEIRO).
//
// Hoje só a demonstração implementa (dados fictícios). A rota proposta da API é
// GET /financeiro/analise?inicio&fim&obra_id&funcionario_id, com a mesma
// resposta. Valores em reais com 2 casas, somados em centavos inteiros.
//
// Definições (RN-060 a RN-064):
// - Receita contratada: soma dos contratos das obras do filtro (estoque, não é receita do período).
// - Receita medida: valor de cobrança das medições VIGENTES do período
//   (status ativa e sem substituta; corrigidas, canceladas e pendentes ficam fora).
// - Receita faturada: faturas emitidas no período. Receita recebida: faturas recebidas no período.
// - Custos diretos: mão de obra (valor a pagar das medições vigentes) + materiais + outros custos da obra.
// - Despesas operacionais: custos indiretos da empresa (escritório, contabilidade, sistemas).
// - Lucro bruto = receita medida - custos diretos. Lucro líquido = lucro bruto - despesas operacionais.
// - Pagamento realizado: status realizado com data no período. Pendente nunca conta como pago.
//   Cancelados ficam fora e um mesmo pagamento nunca é contado duas vezes.

export interface FiltroAnaliseFinanceira {
  /** AAAA-MM-DD, inclusivo */
  inicio: string
  /** AAAA-MM-DD, inclusivo */
  fim: string
  obra_id?: string
  funcionario_id?: string
}

export interface ResumoFinanceiro {
  /** null quando o filtro é por funcionário (contrato não se divide por pessoa) */
  receita_contratada: number | null
  receita_medida: number
  receita_faturada: number
  receita_recebida: number
  custo_mao_obra: number
  custo_materiais: number
  custo_outros_diretos: number
  custos_diretos: number
  pagamentos_realizados: number
  pagamentos_pendentes: number
  lucro_bruto: number
  despesas_operacionais: number
  lucro_liquido: number
  /** % sobre a receita medida; null sem receita */
  margem_bruta: number | null
  margem_liquida: number | null
}

/** `type` (não interface) para servir direto como linha de gráfico. */
export type MesFinanceiro = {
  /** primeiro dia do mês, AAAA-MM-01 */
  mes: string
  rotulo: string
  receita_medida: number
  custos_diretos: number
  despesas_operacionais: number
  lucro_bruto: number
  lucro_liquido: number
  pago: number
  pendente: number
  /** true quando o período cobre só parte do mês (ex.: mês corrente até hoje) */
  parcial: boolean
  /** dias do mês dentro do período */
  dias_considerados: number
  dias_no_mes: number
}

export interface RentabilidadeObra {
  obra_id: string
  obra: string
  codigo: string
  cliente: string
  status: 'ativa' | 'pausada' | 'encerrada'
  valor_contratado: number
  valor_medido: number
  valor_faturado: number
  valor_recebido: number
  custo_mao_obra: number
  custo_materiais: number
  custo_outros: number
  lucro_bruto: number
  margem: number | null
  pago: number
  pendente: number
}

export interface ProducaoServico {
  servico_id: string
  servico: string
  unidade: string
  /** soma das quantidades vigentes (até 6 casas) */
  quantidade: number
  receita: number
}

export interface RentabilidadeFuncionario {
  funcionario_id: string
  nome: string
  funcao: string
  obras: Array<{ obra_id: string; obra: string }>
  servicos: ProducaoServico[]
  medicoes: number
  /** valor de cobrança da produção vigente dele (não é lucro) */
  receita_atribuida: number
  /** valor de produção a pagar a ele (custo de mão de obra) */
  custo_mao_obra: number
  valor_pago: number
  valor_pendente: number
  /** materiais e outros custos das obras, rateados pela participação dele na receita da obra */
  custos_diretos_alocados: number
  /** receita atribuída - mão de obra - custos alocados. Estimativa; NÃO é lucro líquido individual. */
  contribuicao_bruta: number
  margem_contribuicao: number | null
}

export interface LancamentoCusto {
  id: string
  data: string
  obra_id: string
  obra: string
  categoria: 'material' | 'outros'
  descricao: string
  valor: number
}

export interface PagamentoAnalise {
  id: string
  funcionario_id: string
  funcionario: string
  obra_id: string
  obra: string
  periodo_inicio: string
  periodo_fim: string
  valor: number
  status: 'pendente' | 'realizado'
  data_pagamento?: string
}

export interface PainelPagamentosAnalise {
  total_pago: number
  total_pendente: number
  qtd_pago: number
  qtd_pendente: number
  /** registros repetidos (mesmo funcionário, obra e período) que foram ignorados */
  duplicados_ignorados: number
  por_obra: Array<{ obra_id: string; obra: string; pago: number; pendente: number }>
  por_funcionario: Array<{ funcionario_id: string; funcionario: string; pago: number; pendente: number }>
  historico: PagamentoAnalise[]
}

export interface AnaliseFinanceira {
  /** 'demonstracao' = dados fictícios gerados no aparelho; 'api' = dados reais da empresa */
  origem: 'demonstracao' | 'api'
  empresa: { id: string; nome: string }
  filtro: FiltroAnaliseFinanceira
  periodo_rotulo: string
  /** true quando parte dos valores foi rateada (filtro por obra ou funcionário) */
  valores_rateados: boolean
  resumo: ResumoFinanceiro
  comparacao: { inicio: string; fim: string; rotulo: string; resumo: ResumoFinanceiro }
  mensal: MesFinanceiro[]
  obras: RentabilidadeObra[]
  funcionarios: RentabilidadeFuncionario[]
  pagamentos: PainelPagamentosAnalise
  lancamentos: LancamentoCusto[]
  despesas: Array<{ id: string; data: string; descricao: string; valor: number }>
  opcoes: {
    obras: Array<{ id: string; nome: string }>
    funcionarios: Array<{ id: string; nome: string }>
  }
}
