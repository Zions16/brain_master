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
// - Despesas indiretas: gastos da empresa que não são da execução das obras, separados em
//   administrativas (escritório, contabilidade) e operacionais (veículos, sistemas). Entram
//   pela data de competência; pagar depois não cria um novo custo (RN-065).
// - Lucro bruto = receita medida - custos diretos.
// - Resultado antes dos impostos = lucro bruto - despesas indiretas. Impostos não são
//   lançados nem estimados (RN-066): o resultado NUNCA é chamado de lucro líquido.
// - Dados de outra empresa são descartados antes de qualquer soma (RN-067).
// - Pagamento realizado: status realizado com data no período. Pendente nunca conta como pago.
//   Cancelados ficam fora e um mesmo pagamento nunca é contado duas vezes.

export interface FiltroAnaliseFinanceira {
  /** AAAA-MM-DD, inclusivo */
  inicio: string
  /** AAAA-MM-DD, inclusivo */
  fim: string
  obra_id?: string
  funcionario_id?: string
  /** período de comparação; padrão: o anterior de mesmo tamanho */
  comparar?: TipoComparacao
  /** acumulado: o início passa a ser o primeiro lançamento do recorte (RN-068) */
  desde_inicio?: boolean
}

export type TipoComparacao = 'anterior' | 'ano_anterior'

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
  /** administrativas + operacionais */
  despesas_indiretas: number
  despesas_administrativas: number
  despesas_operacionais: number
  /** sempre null: impostos não são lançados nem estimados (RN-066) */
  impostos: null
  resultado_antes_impostos: number
  /** % sobre a receita medida; null sem receita */
  margem_bruta: number | null
  margem_antes_impostos: number | null
}

/** `type` (não interface) para servir direto como linha de gráfico. */
export type MesFinanceiro = {
  /** primeiro dia do mês, AAAA-MM-01 */
  mes: string
  rotulo: string
  receita_medida: number
  custos_diretos: number
  /** partes dos custos diretos (somam custos_diretos) */
  custo_mao_obra: number
  custo_materiais: number
  custo_outros_diretos: number
  despesas_indiretas: number
  /** partes das despesas indiretas (somam despesas_indiretas) */
  despesas_administrativas: number
  despesas_operacionais: number
  lucro_bruto: number
  resultado_antes_impostos: number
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
  /** despesas ligadas à obra + rateio das despesas da empresa pela receita medida (RN-063) */
  despesas_atribuidas: number
  /** lucro bruto - despesas atribuídas; antes dos impostos */
  resultado_apos_despesas: number
  margem_resultado: number | null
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
  comparacao: { tipo: TipoComparacao; inicio: string; fim: string; rotulo: string; resumo: ResumoFinanceiro }
  mensal: MesFinanceiro[]
  /** os mesmos meses, por obra (com filtro por funcionário, só a parte dele). Soma por mês = mensal. */
  mensal_obras: Array<{ mes: string; obra_id: string; receita_medida: number; custos_diretos: number; lucro_bruto: number }>
  obras: RentabilidadeObra[]
  funcionarios: RentabilidadeFuncionario[]
  pagamentos: PainelPagamentosAnalise
  lancamentos: LancamentoCusto[]
  despesas: DespesaDetalhada[]
  painel_despesas: PainelDespesas
  /** produção vigente por funcionário, obra e serviço, com a situação do pagamento */
  mao_obra: LinhaMaoObra[]
  opcoes: {
    obras: Array<{ id: string; nome: string }>
    funcionarios: Array<{ id: string; nome: string }>
  }
}

export type CategoriaDespesa = 'administrativa' | 'operacional'
/** paga: tem data de pagamento; a_pagar: vence depois de hoje; atrasada: venceu e não foi paga */
export type StatusDespesa = 'paga' | 'a_pagar' | 'atrasada'

export interface DespesaDetalhada {
  id: string
  categoria: CategoriaDespesa
  subcategoria: string
  descricao: string
  valor: number
  /** data de competência: é por ela que a despesa entra no resultado */
  competencia: string
  vencimento: string
  data_pagamento?: string
  fornecedor: string
  /** quem lançou */
  responsavel: string
  /** despesa ligada a uma obra; sem obra = despesa da empresa, rateada pela receita em recortes */
  obra_id?: string
  obra?: string
  status: StatusDespesa
  /** referência do comprovante; null quando não há (sempre null na demonstração) */
  comprovante: string | null
}

export interface GrupoDespesa {
  chave: string
  rotulo: string
  valor: number
  qtd: number
  pago: number
  pendente: number
}

export interface PainelDespesas {
  total: number
  pago: number
  /** a pagar + atrasado */
  pendente: number
  atrasado: number
  por_categoria: GrupoDespesa[]
  por_subcategoria: Array<GrupoDespesa & { categoria: CategoriaDespesa }>
  por_fornecedor: GrupoDespesa[]
  por_obra: GrupoDespesa[]
  mensal: Array<{ mes: string; rotulo: string; administrativa: number; operacional: number }>
}

/** pago: coberta por pagamento realizado; pendente: por pagamento pendente; em_aberto: ainda não fechada */
export type SituacaoPagamentoProducao = 'pago' | 'pendente' | 'em_aberto'

export interface LinhaMaoObra {
  funcionario_id: string
  funcionario: string
  funcao: string
  obra_id: string
  obra: string
  servico_id: string
  servico: string
  unidade: string
  /** até 6 casas */
  quantidade: number
  medicoes: number
  /** valor de produção (custo de mão de obra) */
  valor_produzido: number
  valor_pago: number
  valor_pendente: number
  valor_em_aberto: number
  primeira_data: string
  ultima_data: string
}
