// Unidades de medida: normalização do texto da planilha para um código.
// O banco hoje aceita só M2, ML, M3, UN, KG, HORA, PECA (CHECK em `servico`); as demais aparecem como
// "não cadastradas" até existir a tabela `unidade_medida` (docs/CENTRAL_IMPORTACAO_PROPOSTAS.md, seção 7).

export const UNIDADES_DO_SISTEMA = ['M2', 'ML', 'M3', 'UN', 'KG', 'HORA', 'PECA'] as const

export type CodigoUnidade = (typeof UNIDADES_DO_SISTEMA)[number] | 'T' | 'VB' | 'CJ' | 'MES' | 'L' | 'PT' | 'DIA'

/** Unidades contadas em números inteiros. */
export const UNIDADES_INTEIRAS: ReadonlySet<CodigoUnidade> = new Set(['UN', 'PECA', 'CJ', 'PT'])

const SINONIMOS: Record<string, CodigoUnidade> = {
  'm2': 'M2', 'm²': 'M2', 'mq': 'M2',
  'm': 'ML', 'ml': 'ML', 'm.l': 'ML', 'metro': 'ML', 'metros': 'ML',
  'm3': 'M3', 'm³': 'M3',
  'un': 'UN', 'und': 'UN', 'unid': 'UN', 'unidade': 'UN', 'u': 'UN', 'ud': 'UN',
  'kg': 'KG',
  'h': 'HORA', 'hr': 'HORA', 'hora': 'HORA', 'horas': 'HORA',
  'pc': 'PECA', 'pç': 'PECA', 'peça': 'PECA', 'peca': 'PECA',
  't': 'T', 'ton': 'T', 'tonelada': 'T',
  'vb': 'VB', 'verba': 'VB',
  'cj': 'CJ', 'conj': 'CJ', 'conjunto': 'CJ',
  'mês': 'MES', 'mes': 'MES',
  'l': 'L', 'litro': 'L', 'litros': 'L',
  'pt': 'PT', 'ponto': 'PT', 'pontos': 'PT',
  'dia': 'DIA', 'dias': 'DIA', 'diária': 'DIA', 'diaria': 'DIA',
}

export interface UnidadeNormalizada {
  original: string
  codigo: CodigoUnidade | null
  cadastradaNoSistema: boolean
}

export function normalizarUnidade(texto: string): UnidadeNormalizada {
  const chave = texto.trim().toLowerCase().replace(/\.$/, '').replace(/\s+/g, '')
  const codigo = SINONIMOS[chave] ?? null
  return {
    original: texto,
    codigo,
    cadastradaNoSistema: codigo !== null && (UNIDADES_DO_SISTEMA as readonly string[]).includes(codigo),
  }
}
