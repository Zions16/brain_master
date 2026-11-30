import { parseISODate } from './dates'
import type { UnidadeMedida } from '@/data/types'

const brlFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const brlCompactFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 })
const numFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

/** "1 medição", "3 medições". */
export function contagem(n: number, singular: string, plural: string): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? singular : plural}`
}

export function brl(v: number): string {
  return brlFmt.format(v)
}

export function brlCompact(v: number): string {
  return Math.abs(v) < 10_000 ? brlFmt.format(v) : brlCompactFmt.format(v)
}

export function num(v: number, casas?: number): string {
  if (casas === undefined) return numFmt.format(v)
  return v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
}

export function pct(v: number, casas = 0): string {
  return `${v.toLocaleString('pt-BR', { maximumFractionDigits: casas })}%`
}

const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** 12 nov 2026 */
export function dataCurta(iso: string): string {
  const d = parseISODate(iso)
  return `${d.getDate()} ${MESES_CURTOS[d.getMonth()]} ${d.getFullYear()}`
}

/** 12 nov */
export function diaMes(iso: string): string {
  const d = parseISODate(iso)
  return `${d.getDate()} ${MESES_CURTOS[d.getMonth()]}`
}

/** 12/11/2026 */
export function dataNum(iso: string): string {
  const d = parseISODate(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export function dataHora(isoDateTime: string): string {
  const [data, hora = ''] = isoDateTime.split('T')
  return `${dataCurta(data)}, ${hora.slice(0, 5)}`
}

/** "há 2 h", "ontem", "há 3 dias" — relativo ao relógio local */
export function relativo(isoDateTime: string): string {
  const alvo = new Date(isoDateTime.length <= 10 ? `${isoDateTime}T12:00:00` : isoDateTime).getTime()
  const diff = Date.now() - alvo
  const min = Math.round(diff / 60_000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.round(h / 24)
  if (d === 1) return 'ontem'
  if (d < 30) return `há ${d} dias`
  return dataCurta(isoDateTime.slice(0, 10))
}

export const UNIDADE_LABEL: Record<UnidadeMedida, string> = {
  M2: 'm²',
  ML: 'm',
  M3: 'm³',
  UN: 'un',
  KG: 'kg',
  HORA: 'h',
  PECA: 'pç',
}

export const UNIDADE_NOME: Record<UnidadeMedida, string> = {
  M2: 'Metro quadrado (m²)',
  ML: 'Metro linear (m)',
  M3: 'Metro cúbico (m³)',
  UN: 'Unidade (un)',
  KG: 'Quilograma (kg)',
  HORA: 'Hora (h)',
  PECA: 'Peça (pç)',
}

export function qtd(v: number, unidade: UnidadeMedida): string {
  return `${num(v)} ${UNIDADE_LABEL[unidade]}`
}

export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/)
  const a = partes[0]?.[0] ?? ''
  const b = partes.length > 1 ? partes[partes.length - 1][0] : ''
  return (a + b).toUpperCase()
}

export function primeiroNome(nome: string): string {
  return nome.split(' ')[0]
}

/** 1 a 15 nov · 24 nov a 30 nov · 28 out a 3 nov */
export function rotuloCurtoPeriodo(inicio: string, fim: string): string {
  const a = parseISODate(inicio)
  const b = parseISODate(fim)
  if (a.getMonth() === b.getMonth()) return `${a.getDate()} a ${b.getDate()} ${MESES_CURTOS[b.getMonth()]}`
  return `${a.getDate()} ${MESES_CURTOS[a.getMonth()]} a ${b.getDate()} ${MESES_CURTOS[b.getMonth()]}`
}
