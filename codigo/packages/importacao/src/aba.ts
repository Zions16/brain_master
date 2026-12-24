// Consultas sobre uma Aba extraída (independentes do formato de origem).
import type { Aba, Celula, Mescla } from './tipos'
import { ref } from './referencias'

/** Maiúsculas, sem acentos, pontuação vira espaço (mantém %, $ e dígitos), espaços colapsados. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[º°]/g, 'O')
    .replace(/[^A-Z0-9%$/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function celulaEm(aba: Aba, linha: number, coluna: number): Celula | undefined {
  return aba.celulas.get(ref(linha, coluna))
}

export function textoEm(aba: Aba, linha: number, coluna: number): string {
  const v = celulaEm(aba, linha, coluna)?.valor
  return typeof v === 'string' ? v.trim() : ''
}

export function numeroDe(c: Celula | undefined): number | null {
  return c && typeof c.valor === 'number' && Number.isFinite(c.valor) ? c.valor : null
}

export function mesclaQueContem(aba: Aba, linha: number, coluna: number): Mescla | undefined {
  return aba.mesclas.find(
    (m) => linha >= m.linhaInicio && linha <= m.linhaFim && coluna >= m.colunaInicio && coluna <= m.colunaFim,
  )
}

/** Células de uma linha, em ordem de coluna. */
export function celulasDaLinha(aba: Aba, linha: number): Celula[] {
  const lista: Celula[] = []
  for (const c of aba.celulas.values()) if (c.linha === linha) lista.push(c)
  return lista.sort((a, b) => a.coluna - b.coluna)
}

/** Indexa as células por linha uma única vez (abas grandes). */
export function indicePorLinha(aba: Aba): Map<number, Celula[]> {
  const mapa = new Map<number, Celula[]>()
  for (const c of aba.celulas.values()) {
    const lista = mapa.get(c.linha)
    if (lista) lista.push(c)
    else mapa.set(c.linha, [c])
  }
  for (const lista of mapa.values()) lista.sort((a, b) => a.coluna - b.coluna)
  return mapa
}

export function temConteudo(c: Celula): boolean {
  return (typeof c.valor === 'string' && c.valor.trim() !== '') || typeof c.valor === 'number' || c.valor instanceof Date
}
