// Modelo canônico da Central de Importação (ADR-011).
// Todo parser produz um DocumentoExtraido; classificador, extrator e validação não conhecem formatos.

export type Formato = 'xlsx' | 'xlsm' | 'xlsb' | 'xls' | 'numbers' | 'csv' | 'pdf' | 'desconhecido'

export type Severidade = 'info' | 'aviso' | 'erro'

export type Confianca = 'alta' | 'media' | 'baixa'

/** De onde veio um valor: arquivo + aba + célula (planilhas) ou página (PDF). */
export interface Origem {
  aba?: string
  celula?: string
  linha?: number
  pagina?: number
  formula?: string
}

export type CodigoAlerta =
  // arquivo e formato
  | 'ARQUIVO_VAZIO'
  | 'ARQUIVO_GRANDE_DEMAIS'
  | 'FORMATO_NAO_SUPORTADO'
  | 'FORMATO_AINDA_NAO_SUPORTADO'
  | 'EXTENSAO_DIVERGENTE'
  | 'MIME_DIVERGENTE'
  | 'CONTEUDO_ATIVO'
  | 'ARQUIVO_CRIPTOGRAFADO'
  | 'ARQUIVO_CORROMPIDO'
  | 'LIMITE_EXCEDIDO'
  // estrutura
  | 'DOCUMENTO_NAO_RECONHECIDO'
  | 'CABECALHO_NAO_ENCONTRADO'
  | 'COLUNA_NAO_RECONHECIDA'
  | 'CAMPO_ESSENCIAL_SEM_COLUNA'
  | 'LINHA_NAO_RECONHECIDA'
  | 'ITEM_DUPLICADO'
  | 'CAMPO_OBRIGATORIO_AUSENTE'
  // valores e unidades
  | 'UNIDADE_DESCONHECIDA'
  | 'UNIDADE_NAO_CADASTRADA'
  | 'QUANTIDADE_FRACIONADA'
  | 'VALOR_INVALIDO'
  | 'MEDICAO_ACIMA_DO_CONTRATADO'
  | 'ACUMULADO_ANTERIOR_NA_PRIMEIRA_MEDICAO'
  // fórmulas e cálculo
  | 'DIVERGENCIA_DE_CALCULO'
  | 'CALCULO_AUSENTE'
  | 'FORMULA_FORA_DO_PADRAO'
  | 'FORMULA_SUSPEITA'
  | 'QUANTIDADE_ESTIMADA_POR_FORMULA'
  | 'VALOR_DERIVADO_POR_FORMULA'
  | 'TOTAL_NAO_INCLUI_ITENS'
  | 'TOTAL_DIVERGENTE'
  | 'DIFERENCA_DE_ARREDONDAMENTO'
  | 'VALOR_CONTRATO_DIVERGENTE'
  | 'PERCENTUAL_NAO_CONFERE'
  // contexto
  | 'COMENTARIO_NA_ORIGEM'
  | 'REGRA_EM_TEXTO_LIVRE'
  | 'PERIODO_SEM_ANO'
  | 'DATA_MEDICAO_INCOERENTE'

export interface Alerta {
  codigo: CodigoAlerta
  severidade: Severidade
  mensagem: string
  origem?: Origem[]
  detalhes?: Record<string, string | number | boolean | null>
}

export type ValorCelula = number | string | boolean | Date | null

export interface Celula {
  ref: string
  linha: number
  coluna: number
  valor: ValorCelula
  /** Fórmula sem o "=" inicial; fórmulas compartilhadas já traduzidas para esta célula. */
  formula?: string
  /** Código de erro do Excel (#DIV/0!, #REF!…) quando a célula guarda um erro. */
  erro?: string
  formatoNumero?: string
  ehPercentual?: boolean
  comentario?: string
}

export interface Mescla {
  ref: string
  linhaInicio: number
  colunaInicio: number
  linhaFim: number
  colunaFim: number
}

export interface ValidacaoLista {
  intervalo: string
  opcoes: string[]
}

export interface Aba {
  nome: string
  indice: number
  oculta: boolean
  dimensao?: string
  celulas: Map<string, Celula>
  mesclas: Mescla[]
  validacoes: ValidacaoLista[]
  temDesenhos: boolean
  temComentarios: boolean
  maxLinha: number
  maxColuna: number
}

export interface DocumentoExtraido {
  formato: Formato
  abas: Aba[]
  alertas: Alerta[]
}
