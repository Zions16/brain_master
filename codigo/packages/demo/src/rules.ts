// Regras de negócio puras (sem I/O). Espelham regras/negocio.md.
// Ficam isoladas para serem reaproveitadas/testadas quando o backend for conectado.
import { addDays, inicioDaSemana, parseISODate, toISODate, ultimoDiaDoMes, entre } from './dates'
import type { Medicao, Pagamento, Periodicidade, Periodo } from './types'

export const MOTIVO_MIN = 10

/** RN-001 — valor = quantidade × valor unitário vigente no momento do registro. */
export function calcularValor(quantidade: number, valorUnitario: number): number {
  return Math.round(quantidade * valorUnitario * 100) / 100
}

/** RN-004 — somente medições `ativa` entram no pagamento. */
export function entraNoPagamento(m: Pick<Medicao, 'status'>): boolean {
  return m.status === 'ativa'
}

/** RN-003 — motivo obrigatório, mínimo 10 caracteres. */
export function motivoValido(motivo: string): boolean {
  return motivo.trim().length >= MOTIVO_MIN
}

/** Medição corrigida/cancelada é final: não pode ser corrigida de novo (corrige-se a substituta). */
export function podeCorrigir(m: Pick<Medicao, 'status'>): boolean {
  return m.status === 'ativa' || m.status === 'pendente_aprovacao'
}

export function podeCancelar(m: Pick<Medicao, 'status'>): boolean {
  return m.status === 'ativa' || m.status === 'pendente_aprovacao'
}

/** RN-011 / RN-041 — pagamento realizado é imutável. */
export function pagamentoImutavel(p: Pick<Pagamento, 'status'>): boolean {
  return p.status === 'realizado'
}

/** RN-010 — total a pagar de um funcionário no período (só medições ativas). */
export function totalPeriodo(
  medicoes: Medicao[],
  funcionarioId: string,
  inicio: string,
  fim: string,
  obraId?: string,
): { total: number; quantidade: number } {
  let total = 0
  let quantidade = 0
  for (const m of medicoes) {
    if (m.funcionario_id !== funcionarioId) continue
    if (obraId && m.obra_id !== obraId) continue
    if (!entraNoPagamento(m) || !entre(m.data, inicio, fim)) continue
    total += m.valor_calculado
    quantidade += 1
  }
  return { total: Math.round(total * 100) / 100, quantidade }
}

// Periodo vive em @brain-master/contracts (Sprint 1); reexportado aqui por compatibilidade.
export type { Periodo }

/** RN-012 — períodos semanal (seg–dom), quinzenal (1–15 / 16–fim) ou mensal. */
export function periodoQueContem(iso: string, tipo: Periodicidade): Periodo {
  if (tipo === 'semanal') {
    const inicio = inicioDaSemana(iso)
    const fim = addDays(inicio, 6)
    return { inicio, fim, rotulo: rotuloPeriodo(inicio, fim) }
  }
  const d = parseISODate(iso)
  const primeiro = toISODate(new Date(d.getFullYear(), d.getMonth(), 1))
  if (tipo === 'mensal') {
    const fim = ultimoDiaDoMes(iso)
    return { inicio: primeiro, fim, rotulo: rotuloPeriodo(primeiro, fim) }
  }
  if (d.getDate() <= 15) {
    const fim = toISODate(new Date(d.getFullYear(), d.getMonth(), 15))
    return { inicio: primeiro, fim, rotulo: rotuloPeriodo(primeiro, fim) }
  }
  const inicio = toISODate(new Date(d.getFullYear(), d.getMonth(), 16))
  const fim = ultimoDiaDoMes(iso)
  return { inicio, fim, rotulo: rotuloPeriodo(inicio, fim) }
}

export function periodoAnterior(p: Periodo, tipo: Periodicidade): Periodo {
  return periodoQueContem(addDays(p.inicio, -1), tipo)
}

export function ultimosPeriodos(ref: string, tipo: Periodicidade, n: number): Periodo[] {
  const lista: Periodo[] = []
  let p = periodoQueContem(ref, tipo)
  for (let i = 0; i < n; i++) {
    lista.push(p)
    p = periodoAnterior(p, tipo)
  }
  return lista
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export function rotuloPeriodo(inicio: string, fim: string): string {
  const a = parseISODate(inicio)
  const b = parseISODate(fim)
  if (a.getMonth() === b.getMonth()) {
    return `${a.getDate()} a ${b.getDate()} ${MESES[b.getMonth()]} ${b.getFullYear()}`
  }
  return `${a.getDate()} ${MESES[a.getMonth()]} a ${b.getDate()} ${MESES[b.getMonth()]} ${b.getFullYear()}`
}
