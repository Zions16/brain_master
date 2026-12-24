// Central de Importação — respostas da API (2026-12-10).
// A análise só PROPÕE registros; nada entra no núcleo contratual sem decisão humana.

export type StatusImportacao = 'em_revisao' | 'aprovada' | 'descartada'
export type TipoDocumentoImportado = 'boletim_medicao' | 'documento_fiscal' | 'desconhecido'

export interface ResumoAnaliseImportacao {
  locais: number
  itens: number
  registros: number
  alertas: { erro: number; aviso: number; info: number }
  prontoParaAprovar: boolean
}

export interface ImportacaoResumo {
  id: string
  status: StatusImportacao
  tipo_documento: TipoDocumentoImportado
  pronto_para_aprovar: boolean
  arquivo: { id: string; nome: string; formato: string; tamanho: number; sha256: string }
  resumo: ResumoAnaliseImportacao
  criado_por: string
  criado_em: string
  decidido_por: string | null
  decidido_em: string | null
  motivo_descarte: string | null
}

export interface ImportacaoDetalhe extends ImportacaoResumo {
  /** ResultadoAnalise do pacote @brain-master/importacao: alertas, registros sugeridos e origens. */
  analise: unknown
}
