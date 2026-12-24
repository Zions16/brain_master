// Rentabilidade da produção por funcionário (RN-069 a RN-071).
// GET /financeiro/producao?inicio&fim&desde_inicio&obra_id&funcionario_id&funcao&granularidade&comparar
//
// Três grandezas que nunca se misturam:
// - Produção atribuída: valor de cobrança dos serviços que a pessoa executou (medições vigentes),
//   na data de execução. Não é uma fatia do contrato distribuída de antemão.
// - Custo incorrido: mão de obra devida por essa produção, reconhecida na data de execução,
//   seja qual for a data do pagamento.
// - Pagamento realizado: dinheiro que saiu, pela data do pagamento. Não gera um segundo custo.
// Contribuição = produção - custo incorrido. Não é lucro líquido individual (materiais e
// despesas da empresa ficam na análise da obra e da empresa).
import type { TipoComparacao } from './financeiro'

export type GranularidadeProducao = 'dia' | 'semana' | 'mes'

export interface FiltroRentabilidadeProducao {
  /** AAAA-MM-DD, inclusivo. Ignorado quando desde_inicio = true. */
  inicio: string
  /** AAAA-MM-DD, inclusivo */
  fim: string
  /** acumulado: começa na primeira produção vigente do recorte (funcionário, obra ou função) */
  desde_inicio?: boolean
  obra_id?: string
  funcionario_id?: string
  /** compara só pessoas da mesma função (ex.: Pedreiro) */
  funcao?: string
  /** padrão: dia até 14 dias, semana até 186 dias, mês acima disso */
  granularidade?: GranularidadeProducao
  comparar?: TipoComparacao
}

/** Situação do custo incorrido, pelo pagamento que cobre a data da execução. */
export interface SituacaoCusto {
  /** coberto por pagamento realizado */
  pago: number
  /** em fechamento ainda não pago */
  pendente: number
  /** ainda não entrou em fechamento */
  em_aberto: number
}

export interface IndicadoresProducao {
  producao: number
  custo_incorrido: number
  /** produção - custo incorrido */
  contribuicao: number
  /** contribuição / produção, %, 1 casa. null sem produção positiva. */
  margem: number | null
  /** produção / custo incorrido, 2 casas. null sem custo. */
  retorno_sobre_custo: number | null
  situacao_custo: SituacaoCusto
  /** pagamentos realizados com data de pagamento no período (caixa); podem ser de produção anterior */
  pagamentos_realizados: number
  medicoes: number
  /** uma linha por unidade: m², m, un... não se somam unidades diferentes */
  quantidades: Array<{ unidade: string; quantidade: number }>
}

/** Itens de custo individual. null = não informado na base (nada é estimado). */
export interface ComponentesCusto {
  mao_obra_producao: number
  encargos: null
  beneficios: null
  horas_extras: null
  outros_atribuiveis: null
}

export interface PontoProducao {
  /** primeiro dia do intervalo, AAAA-MM-DD */
  chave: string
  rotulo: string
  inicio: string
  fim: string
  /** true quando o intervalo foi cortado pelo período (ex.: semana que começa antes do filtro) */
  parcial: boolean
  producao: number
  custo_incorrido: number
  contribuicao: number
  margem: number | null
  producao_acumulada: number
  custo_acumulado: number
  contribuicao_acumulada: number
  margem_acumulada: number | null
}

export interface ServicoProducao {
  servico_id: string
  servico: string
  categoria: string
  obra_id: string
  obra: string
  unidade: string
  quantidade: number
  producao: number
  custo_incorrido: number
  contribuicao: number
  margem: number | null
  /** custo incorrido / quantidade, 2 casas. null sem quantidade. */
  custo_por_unidade: number | null
  /** quantidade por dia com produção, 2 casas */
  quantidade_por_dia: number | null
  dias_com_producao: number
}

export interface ProducaoFuncionario extends IndicadoresProducao {
  funcionario_id: string
  nome: string
  funcao: string
  ativo: boolean
  /** primeira produção vigente no recorte, em qualquer data. null se nunca produziu. */
  inicio_participacao: string | null
  ultima_producao: string | null
  dias_com_producao: number
  /** desde o início da participação até o fim do período */
  acumulado: IndicadoresProducao
  anterior: IndicadoresProducao
  /** margem do período - margem do anterior, em pontos percentuais. null se faltar uma das duas. */
  variacao_margem: number | null
  /** participação na produção do recorte, %, 1 casa */
  participacao: number | null
  obras: Array<{ obra_id: string; obra: string; producao: number }>
  servicos: ServicoProducao[]
  serie: PontoProducao[]
}

export interface RegistroProducao {
  medicao_id: string
  numero: number
  data: string
  /** intervalo da série em que o registro cai, ex.: "sem. 07/12" */
  periodo_referencia: string
  obra_id: string
  obra: string
  /** na demonstração a medição não aponta para o item de contrato: mostra o contrato da obra */
  contrato: string
  servico_id: string
  servico: string
  unidade: string
  quantidade: number
  /** preço de cobrança aplicável (produção / quantidade), até 10 casas */
  preco_producao: number | null
  /** preço de pagamento gravado na medição (RN-001) */
  preco_custo: number
  producao: number
  custo_incorrido: number
  responsavel: string
  status: 'pendente_aprovacao' | 'ativa' | 'corrigida' | 'cancelada'
  /** só medição vigente entra nos números (RN-061) */
  entra_no_calculo: boolean
  motivo_fora?: string
  situacao_pagamento: 'pago' | 'pendente' | 'em_aberto' | null
}

export interface PagamentoProducao {
  id: string
  obra: string
  periodo_inicio: string
  periodo_fim: string
  status: 'realizado' | 'pendente'
  data_pagamento?: string
  valor: number
}

export interface GrupoFuncao extends IndicadoresProducao {
  funcao: string
  funcionarios: number
}

export interface RentabilidadeProducao {
  origem: 'demonstracao' | 'api'
  empresa: { id: string; nome: string }
  /** filtro resolvido: no acumulado, inicio = primeira produção do recorte */
  filtro: FiltroRentabilidadeProducao & { granularidade: GranularidadeProducao }
  periodo_rotulo: string
  resumo: IndicadoresProducao & {
    /** com produção vigente no período */
    funcionarios_ativos: number
    funcionarios_no_recorte: number
  }
  comparacao: { tipo: TipoComparacao; inicio: string; fim: string; rotulo: string; resumo: IndicadoresProducao }
  componentes_custo: ComponentesCusto
  serie: PontoProducao[]
  /** produção vigente por dia do período (para o mapa de calor) */
  diario: Array<{ data: string; producao: number; medicoes: number }>
  por_funcao: GrupoFuncao[]
  funcionarios: ProducaoFuncionario[]
  /** só com funcionario_id: todas as medições do período, inclusive as que não entram */
  registros: RegistroProducao[]
  /** só com funcionario_id: pagamentos não cancelados, mais recentes primeiro */
  pagamentos: PagamentoProducao[]
  /** listas para os filtros (da empresa, sem depender do recorte) */
  opcoes: {
    obras: Array<{ id: string; nome: string }>
    funcionarios: Array<{ id: string; nome: string; funcao: string }>
    funcoes: string[]
  }
}
