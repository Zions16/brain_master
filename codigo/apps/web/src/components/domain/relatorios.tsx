'use client'
import * as React from 'react'
import { useRelatorio } from '@/data/hooks'
import { addDays, hojeISO, parseISODate, toISODate } from '@/lib/dates'

export type TipoRelatorio = 'producao' | 'obras' | 'funcionarios' | 'financeiro' | 'pagamentos'

export const TIPOS_RELATORIO: Array<{ value: TipoRelatorio; label: string; titulo: string; descricao: string }> = [
  { value: 'producao', label: 'Produção', titulo: 'Relatório de produção', descricao: 'Produção aprovada por período, serviço e categoria.' },
  { value: 'obras', label: 'Por obra', titulo: 'Relatório por obra', descricao: 'Custo de mão de obra, receita medida e margem por obra.' },
  { value: 'funcionarios', label: 'Por funcionário', titulo: 'Relatório por funcionário', descricao: 'Produção aprovada por funcionário no período.' },
  { value: 'financeiro', label: 'Financeiro', titulo: 'Relatório financeiro', descricao: 'Receita × custo de mão de obra e margem consolidada.' },
  { value: 'pagamentos', label: 'Pagamentos', titulo: 'Relatório de pagamentos', descricao: 'Pagamentos do período, por situação.' },
]

export type Preset = 'mes' | 'mes_anterior' | '30' | '90'

export function intervaloDoPreset(p: Preset): { inicio: string; fim: string } {
  const hoje = hojeISO()
  const d = parseISODate(hoje)
  if (p === 'mes') return { inicio: toISODate(new Date(d.getFullYear(), d.getMonth(), 1)), fim: hoje }
  if (p === 'mes_anterior') return { inicio: toISODate(new Date(d.getFullYear(), d.getMonth() - 1, 1)), fim: toISODate(new Date(d.getFullYear(), d.getMonth(), 0)) }
  return { inicio: addDays(hoje, -Number(p) + 1), fim: hoje }
}

export function useRelatorioFiltros(inicial?: Partial<{ inicio: string; fim: string; obra_id: string; funcionario_id: string }>) {
  const base = intervaloDoPreset('mes')
  const [f, setF] = React.useState({ inicio: inicial?.inicio ?? base.inicio, fim: inicial?.fim ?? base.fim, obra_id: inicial?.obra_id ?? '', funcionario_id: inicial?.funcionario_id ?? '' })
  const consulta = useRelatorio({ inicio: f.inicio, fim: f.fim, obra_id: f.obra_id || undefined, funcionario_id: f.funcionario_id || undefined })
  return { f, setF, ...consulta }
}
