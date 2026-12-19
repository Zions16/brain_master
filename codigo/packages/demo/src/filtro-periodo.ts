// Filtro de período da análise financeira, guardado na URL (RN-068).
// Função pura: lê e escreve os parâmetros e resolve o intervalo de datas.
// Parâmetros: periodo, dia, ano, mes, tri, sem, de, ate, cmp, obra, func, funcao.
import type { FiltroAnaliseFinanceira, FiltroRentabilidadeProducao, TipoComparacao } from '@brain-master/contracts'
import { addDays, inicioDaSemana } from './dates'

/** Parâmetros de URL que pertencem ao filtro; os demais (ex.: categoria) são da página. */
export const CHAVES_FILTRO = ['periodo', 'dia', 'ano', 'mes', 'tri', 'sem', 'de', 'ate', 'cmp', 'obra', 'func', 'funcao'] as const

export type TipoPeriodo = 'diario' | 'semanal' | 'mensal' | 'trimestral' | 'semestral' | 'anual' | 'personalizado' | 'acumulado'

export interface EstadoPeriodo {
  tipo: TipoPeriodo
  /** diário: o dia; semanal: qualquer dia da semana (segunda a domingo). AAAA-MM-DD */
  dia: string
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
  /** comparar só pessoas da mesma função */
  funcao: string
}

export const TIPOS_PERIODO: Array<{ value: TipoPeriodo; label: string }> = [
  { value: 'diario', label: 'Diário' },
  { value: 'semanal', label: 'Semanal' },
  { value: 'mensal', label: 'Mensal' },
  { value: 'trimestral', label: 'Trimestral' },
  { value: 'semestral', label: 'Semestral' },
  { value: 'anual', label: 'Anual' },
  { value: 'personalizado', label: 'Personalizado' },
  { value: 'acumulado', label: 'Acumulado desde o início' },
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
    dia: hoje,
    ano,
    mes,
    trimestre: Math.ceil(mes / 3),
    semestre: mes <= 6 ? 1 : 2,
    de: `${ano}-${pad(mes)}-01`,
    ate: hoje,
    comparar: 'anterior',
    obra_id: '',
    funcionario_id: '',
    funcao: '',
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
    dia: ISO.test(p.get('dia') ?? '') && (p.get('dia') as string) <= hoje ? (p.get('dia') as string) : base.dia,
    ano: inteiro(p.get('ano'), 2000, 2100) ?? base.ano,
    mes: inteiro(p.get('mes'), 1, 12) ?? base.mes,
    trimestre: inteiro(p.get('tri'), 1, 4) ?? base.trimestre,
    semestre: inteiro(p.get('sem'), 1, 2) ?? base.semestre,
    de: personalizadoValido ? de : base.de,
    ate: personalizadoValido ? ate : base.ate,
    comparar: p.get('cmp') === 'ano_anterior' ? 'ano_anterior' : 'anterior',
    obra_id: p.get('obra') ?? '',
    funcionario_id: p.get('func') ?? '',
    funcao: p.get('funcao') ?? '',
  }
}

/** Escreve só o que o tipo de período usa, para a URL ficar curta e compartilhável. */
export function escreverFiltro(e: EstadoPeriodo): string {
  const q = new URLSearchParams()
  q.set('periodo', e.tipo)
  if (e.tipo === 'personalizado') {
    q.set('de', e.de)
    q.set('ate', e.ate)
  } else if (e.tipo === 'diario' || e.tipo === 'semanal') {
    q.set('dia', e.dia)
  } else if (e.tipo !== 'acumulado') {
    q.set('ano', String(e.ano))
    if (e.tipo === 'mensal') q.set('mes', String(e.mes))
    if (e.tipo === 'trimestral') q.set('tri', String(e.trimestre))
    if (e.tipo === 'semestral') q.set('sem', String(e.semestre))
  }
  if (e.comparar === 'ano_anterior') q.set('cmp', 'ano_anterior')
  if (e.obra_id) q.set('obra', e.obra_id)
  if (e.funcionario_id) q.set('func', e.funcionario_id)
  if (e.funcao) q.set('funcao', e.funcao)
  return q.toString()
}

/**
 * Intervalo do período. O fim é limitado a hoje quando o período ainda não acabou.
 * No acumulado o início real depende dos dados (primeira produção do recorte) e é resolvido
 * no cálculo; aqui fica igual ao fim, só como marcador.
 */
export function intervaloDoPeriodo(e: EstadoPeriodo, hoje: string): { inicio: string; fim: string; em_andamento: boolean } {
  let inicio: string
  let fim: string
  switch (e.tipo) {
    case 'acumulado':
      return { inicio: hoje, fim: hoje, em_andamento: true }
    case 'diario':
      inicio = e.dia
      fim = e.dia
      break
    case 'semanal':
      inicio = inicioDaSemana(e.dia)
      fim = addDays(inicio, 6)
      break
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
  const dma = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`
  switch (e.tipo) {
    case 'diario':
      return `dia ${dma(e.dia)}`
    case 'semanal': {
      const ini = inicioDaSemana(e.dia)
      return `semana de ${dma(ini)} a ${dma(addDays(ini, 6))}`
    }
    case 'acumulado':
      return 'acumulado desde o início'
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
    ...(e.tipo === 'acumulado' ? { desde_inicio: true } : {}),
  }
}

/** Mesmo filtro, para a rentabilidade da produção (inclui a função). */
export function filtroDaProducao(e: EstadoPeriodo, hoje: string): FiltroRentabilidadeProducao {
  return { ...filtroDaAnalise(e, hoje), ...(e.funcao ? { funcao: e.funcao } : {}) }
}

/** Anos oferecidos no seletor: o atual e os dois anteriores. */
export function anosDoSeletor(hoje: string): number[] {
  const a = Number(hoje.slice(0, 4))
  return [a, a - 1, a - 2]
}
