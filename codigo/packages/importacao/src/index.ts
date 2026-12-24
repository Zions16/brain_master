/** Versão da regra de análise gravada em cada importação (rastreabilidade do resultado). */
export const VERSAO_ANALISADOR = '2026-12-10.preco10'

export * from './tipos'
export { analisarArquivo, type EntradaAnalise, type ResultadoAnalise, type ResumoAba } from './analisar'
export { detectarFormato, TAMANHO_MAXIMO_ARQUIVO, type Deteccao } from './detector'
export { classificar, type Classificacao, type TipoDocumento } from './classificador'
export * from './boletim/extrair'
export * from './boletim/validar'
export * from './boletim/mapear'
export { normalizarUnidade, UNIDADES_DO_SISTEMA, type CodigoUnidade, type UnidadeNormalizada } from './unidades'
export { lerXlsx } from './parsers/xlsx'
export { lerCsv } from './parsers/csv'
export { PacoteZip, ErroZip, LIMITES_ZIP } from './seguranca/zip'
