// Classificação determinística do documento (sem IA no MVP — decisão D4, 2026-12-10).
import type { Aba, Confianca, DocumentoExtraido } from './tipos'
import { normalizar } from './aba'

export type TipoDocumento = 'boletim_medicao' | 'desconhecido'

export interface Classificacao {
  tipo: TipoDocumento
  confianca: Confianca
  /** Aba escolhida para extração. */
  aba?: string
  evidencias: string[]
}

const SINAIS: { nome: string; padrao: RegExp; peso: number }[] = [
  { nome: 'título de planilha/boletim de medição', padrao: /\b(PLANILHA|BOLETIM)\b.*\bMEDICAO\b|\bMEDICAO DE SERVICOS\b/, peso: 3 },
  { nome: 'coluna de discriminação/descrição', padrao: /^(DISCRIMINACAO|DESCRICAO)\b/, peso: 1 },
  { nome: 'coluna de unidade', padrao: /^(UNID|UND|UNIDADE)\b/, peso: 1 },
  { nome: 'coluna de preço unitário', padrao: /^(PRECO|VALOR|VLR)( UNIT)?\b/, peso: 1 },
  { nome: 'coluna de quantidade', padrao: /^(QTDE?|QUANT)/, peso: 1 },
  { nome: 'acumulado anterior', padrao: /ACUMUL\w* ANTERIOR/, peso: 1 },
  { nome: 'período da medição', padrao: /\bPERIODO\b/, peso: 1 },
  { nome: 'saldo', padrao: /^SALDO\b/, peso: 1 },
]

function pontuar(aba: Aba): { pontos: number; evidencias: string[] } {
  const textos = new Set<string>()
  for (const c of aba.celulas.values()) {
    if (c.linha <= 20 && typeof c.valor === 'string') textos.add(normalizar(c.valor))
  }
  let pontos = 0
  const evidencias: string[] = []
  for (const s of SINAIS) {
    if ([...textos].some((t) => s.padrao.test(t))) {
      pontos += s.peso
      evidencias.push(s.nome)
    }
  }
  return { pontos, evidencias }
}

export function classificar(doc: DocumentoExtraido): Classificacao {
  let melhor: { aba: Aba; pontos: number; evidencias: string[] } | null = null
  for (const aba of doc.abas) {
    if (aba.oculta) continue
    const r = pontuar(aba)
    if (!melhor || r.pontos > melhor.pontos) melhor = { aba, ...r }
  }
  if (!melhor || melhor.pontos < 4) {
    return { tipo: 'desconhecido', confianca: 'baixa', evidencias: melhor?.evidencias ?? [] }
  }
  return {
    tipo: 'boletim_medicao',
    confianca: melhor.pontos >= 7 ? 'alta' : 'media',
    aba: melhor.aba.nome,
    evidencias: melhor.evidencias,
  }
}
