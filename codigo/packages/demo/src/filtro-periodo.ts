// Filtro de período da análise financeira, guardado na URL (RN-068).
// Função pura: lê e escreve os parâmetros e resolve o intervalo de datas.
// Parâmetros: periodo, ano, mes, tri, sem, de, ate, cmp, obra, func.
import type { FiltroAnaliseFinanceira, TipoComparacao } from '@brain-master/contracts'

/** Parâmetros de URL que pertencem ao filtro; os demais (ex.: categoria) são da página. */
export const CHAVES_FILTRO = ['periodo', 'ano', 'mes', 'tri', 'sem', 'de', 'ate', 'cmp', 'obra', 'func'] as const

export type TipoPeriodo = 'mensal' | 'trimestral' | 'semestral' | 'anual' | 'personalizado'

export interface EstadoPeriodo {
  tipo: TipoPeriodo
  ano: number
  /** 1 a 12 */
  mes: number
  /** 1 a 4 */
  trimestre: number
  /** 1 ou 2 */
  semestre: number
  /** só no personalizado, AAAA-MM-DD */
  de: string
  ate: string
  comparar: TipoComparacao
  obra_id: string
  funcionario_id: string
}

export const TIPOS_PERIODO: Array<{ value: TipoPeriodo; label: string }> = [
  { value: 'mensal', label: 'Mensal' },
  { value: 'trimestral', label: 'Trimestral' },
  { value: 'semestral', label: 'Semestral' },
  { value: 'anual', label: 'Anual' },
  { value: 'personalizado', label: 'Personalizado' },
]

export const MESES_NOME = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

const ISO = /^\d{4}-\d{2}-\d{2}$/
const pad = (n: number) => String(n).padStart(2, '0')
const ultimoDia = (ano: number, mes: number) => new Date(ano, mes, 0).getDate()

/** Padrão: trimestre atual, até hoje (última data com dados na demonstração). */
export function estadoPadrao(hoje: string): EstadoPeriodo {
  const ano = Number(hoje.slice(0, 4))
  const mes = Number(hoje.slice(5, 7))
  return {
    tipo: 'trimestral',
    ano,
    mes,
    trimestre: Math.ceil(mes / 3),
    semestre: mes <= 6 ? 1 : 2,
    de: `${ano}-${pad(mes)}-01`,
    ate: hoje,
    comparar: 'anterior',
    obra_id: '',
    funcionario_id: '',
  }
}

type Parametros = { get(chave: string): string | null }

function inteiro(v: string | null, min: number, max: number): number | undefined {
  if (v === null || !/^\d+$/.test(v)) return undefined
  const n = Number(v)
  return n >= min && n <= max ? n : undefined
}

/** Lê o filtro da URL. Valor inválido ou ausente cai no padrão, nunca quebra a página. */
export function lerFiltro(p: Parametros, hoje: string): EstadoPeriodo {
  const base = estadoPadrao(hoje)
  const tipo = TIPOS_PERIODO.some((t) => t.value === p.get('periodo')) ? (p.get('periodo') as TipoPeriodo) : base.tipo
  const de = p.get('de') ?? ''
  const ate = p.get('ate') ?? ''
  const personalizadoValido = ISO.test(de) && ISO.test(ate) && de <= ate
  return {
    tipo: tipo === 'personalizado' && !personalizadoValido ? base.tipo : tipo,
    ano: inteiro(p.get('ano'), 2000, 2100) ?? base.ano,
    mes: inteiro(p.get('mes'), 1, 12) ?? base.mes,
    trimestre: inteiro(p.get('tri'), 1, 4) ?? base.trimestre,
    semestre: inteiro(p.get('sem'), 1, 2) ?? base.semestre,
    de: personalizadoValido ? de : base.de,
    ate: personalizadoValido ? ate : base.ate,
    comparar: p.get('cmp') === 'ano_anterior' ? 'ano_anterior' : 'anterior',
    obra_id: p.get('obra') ?? '',
    funcionario_id: p.get('func') ?? '',
  }
}

/** Escreve só o que o tipo de período usa, para a URL ficar curta e compartilhável. */
export function escreverFiltro(e: EstadoPeriodo): string {
  const q = new URLSearchParams()
  q.set('periodo', e.tipo)
  if (e.tipo === 'personalizado') {
    q.set('de', e.de)
    q.set('ate', e.ate)
  } else {
    q.set('ano', String(e.ano))
    if (e.tipo === 'mensal') q.set('mes', String(e.mes))
    if (e.tipo === 'trimestral') q.set('tri', String(e.trimestre))
    if (e.tipo === 'semestral') q.set('sem', String(e.semestre))
  }
  if (e.comparar === 'ano_anterior') q.set('cmp', 'ano_anterior')
  if (e.obra_id) q.set('obra', e.obra_id)
  if (e.funcionario_id) q.set('func', e.funcionario_id)
  return q.toString()
}

/** Intervalo do período. O fim é limitado a hoje quando o período ainda não acabou. */
export function intervaloDoPeriodo(e: EstadoPeriodo, hoje: string): { inicio: string; fim: string; em_andamento: boolean } {
  let inicio: string
  let fim: string
  switch (e.tipo) {
    case 'personalizado':
      inicio = e.de
      fim = e.ate
      break
    case 'mensal':
      inicio = `${e.ano}-${pad(e.mes)}-01`
      fim = `${e.ano}-${pad(e.mes)}-${pad(ultimoDia(e.ano, e.mes))}`
      break
    case 'trimestral': {
      const m1 = (e.trimestre - 1) * 3 + 1
      inicio = `${e.ano}-${pad(m1)}-01`
      fim = `${e.ano}-${pad(m1 + 2)}-${pad(ultimoDia(e.ano, m1 + 2))}`
      break
    }
    case 'semestral': {
      const m1 = e.semestre === 1 ? 1 : 7
      inicio = `${e.ano}-${pad(m1)}-01`
      fim = `${e.ano}-${pad(m1 + 5)}-${pad(ultimoDia(e.ano, m1 + 5))}`
      break
    }
    case 'anual':
      inicio = `${e.ano}-01-01`
      fim = `${e.ano}-12-31`
      break
  }
  const emAndamento = inicio <= hoje && fim > hoje
  return { inicio, fim: emAndamento ? hoje : fim, em_andamento: emAndamento }
}

export function rotuloDoTipo(e: EstadoPeriodo): string {
  switch (e.tipo) {
    case 'mensal':
      return `${MESES_NOME[e.mes - 1]} de ${e.ano}`
    case 'trimestral':
      return `${e.trimestre}º trimestre de ${e.ano}`
    case 'semestral':
      return `${e.semestre}º semestre de ${e.ano}`
    case 'anual':
      return String(e.ano)
    case 'personalizado':
      return 'período personalizado'
  }
}

export function filtroDaAnalise(e: EstadoPeriodo, hoje: string): FiltroAnaliseFinanceira {
  const { inicio, fim } = intervaloDoPeriodo(e, hoje)
  return {
    inicio,
    fim,
    ...(e.obra_id ? { obra_id: e.obra_id } : {}),
    ...(e.funcionario_id ? { funcionario_id: e.funcionario_id } : {}),
    ...(e.comparar === 'ano_anterior' ? { comparar: 'ano_anterior' as const } : {}),
  }
}

/** Anos oferecidos no seletor: o atual e os dois anteriores. */
export function anosDoSeletor(hoje: string): number[] {
  const a = Number(hoje.slice(0, 4))
  return [a, a - 1, a - 2]
}
