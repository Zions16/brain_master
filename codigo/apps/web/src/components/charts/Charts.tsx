'use client'
// Gráficos do produto. Paleta categórica validada (scripts/validate_palette.js do skill de dataviz):
// #ea580c, #2563eb, #0d9488, #c026d3, #65a30d — todas ≥ 3:1 contra branco.
// Marcas finas, grade recessiva, um eixo, tooltip em todo gráfico, legenda para ≥ 2 séries.
import * as React from 'react'
import Link from 'next/link'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { brl } from '@/lib/format'

type Linha = Record<string, string | number>

export const SERIES = ['#ea580c', '#2563eb', '#0d9488', '#c026d3', '#65a30d']
const compactoFmt = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const eixoCompacto = (v: number) => compactoFmt.format(v)
const EIXO = { fontSize: 12, fill: '#71717a' }
const GRADE = '#f0f0f1'

interface TooltipLinha {
  name?: string | number
  value?: number | string
  color?: string
  payload?: Record<string, unknown>
}

function CaixaTooltip({ active, payload, label, formato = brl }: { active?: boolean; payload?: TooltipLinha[]; label?: string | number; formato?: (v: number) => string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="min-w-[160px] rounded-lg border border-zinc-200 bg-white px-3 py-2 shadow-pop">
      {label !== undefined && <p className="mb-1 text-xs font-semibold text-zinc-900">{label}</p>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center justify-between gap-4 text-xs">
          <span className="flex items-center gap-1.5 text-zinc-600">
            <span className="h-2 w-2 rounded-sm" style={{ background: p.color }} aria-hidden />
            {p.name}
          </span>
          <span className="num font-semibold text-zinc-900">{formato(Number(p.value ?? 0))}</span>
        </div>
      ))}
    </div>
  )
}

/** Barras verticais de uma série (ex.: produção por semana). */
export function ColumnChart({
  data,
  x,
  y,
  nome,
  altura = 240,
  destacarUltimo,
  formato = brl,
}: {
  data: Linha[]
  x: string
  y: string
  nome: string
  altura?: number
  destacarUltimo?: boolean
  formato?: (v: number) => string
}) {
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={GRADE} />
          <XAxis dataKey={x} tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} />
          <YAxis tick={EIXO} tickLine={false} axisLine={false} width={64} tickFormatter={eixoCompacto} />
          <Tooltip cursor={{ fill: '#f4f4f5' }} content={<CaixaTooltip formato={formato} />} />
          <Bar dataKey={y} name={nome} radius={[4, 4, 0, 0]} maxBarSize={44} animationDuration={500}>
            {data.map((_, i) => (
              <Cell key={i} fill={destacarUltimo && i === data.length - 1 ? '#fdba74' : SERIES[0]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Barras horizontais (ranking por obra/funcionário). Rótulo direto no fim da barra. */
export function RankingBars({ data, formato = brl }: { data: Array<{ label: string; valor: number; href?: string }>; formato?: (v: number) => string }) {
  const max = Math.max(...data.map((d) => d.valor), 1)
  return (
    <ul className="space-y-3">
      {data.map((d) => (
        <li key={d.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            {d.href ? (
              <Link href={d.href} className="truncate font-medium text-zinc-800 underline-offset-2 hover:text-brand-700 hover:underline">{d.label}</Link>
            ) : (
              <span className="truncate text-zinc-700">{d.label}</span>
            )}
            <span className="num shrink-0 font-semibold text-zinc-900">{formato(d.valor)}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-zinc-100">
            <div className="h-2 rounded-full bg-chart-1 transition-[width] duration-500 ease-out" style={{ width: `${(d.valor / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Duas ou mais séries em linhas, mesmo eixo (ex.: custo × receita). */
export function MultiLineChart({
  data,
  x,
  series,
  altura = 260,
  formato = brl,
}: {
  data: Linha[]
  x: string
  series: Array<{ key: string; nome: string }>
  altura?: number
  formato?: (v: number) => string
}) {
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRADE} />
          <XAxis dataKey={x} tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} />
          <YAxis tick={EIXO} tickLine={false} axisLine={false} width={64} tickFormatter={eixoCompacto} />
          <Tooltip content={<CaixaTooltip formato={formato} />} cursor={{ stroke: '#d4d4d8' }} />
          <Legend verticalAlign="top" align="right" height={28} iconType="plainline" wrapperStyle={{ fontSize: 12, color: '#52525b' }} />
          {series.map((s, i) => (
            <Line key={s.key} type="monotone" dataKey={s.key} name={s.nome} stroke={SERIES[i]} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} animationDuration={600} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Barras agrupadas (ex.: pago × produzido por mês). */
export function GroupedColumns({
  data,
  x,
  series,
  altura = 240,
  formato = brl,
}: {
  data: Linha[]
  x: string
  series: Array<{ key: string; nome: string; cor?: string }>
  altura?: number
  formato?: (v: number) => string
}) {
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barGap={2} barCategoryGap="24%">
          <CartesianGrid vertical={false} stroke={GRADE} />
          <XAxis dataKey={x} tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} />
          <YAxis tick={EIXO} tickLine={false} axisLine={false} width={64} tickFormatter={eixoCompacto} />
          <Tooltip cursor={{ fill: '#f4f4f5' }} content={<CaixaTooltip formato={formato} />} />
          <Legend verticalAlign="top" align="right" height={28} iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: '#52525b' }} />
          {series.map((s, i) => (
            <Bar key={s.key} dataKey={s.key} name={s.nome} fill={s.cor ?? SERIES[i]} radius={[4, 4, 0, 0]} maxBarSize={36} animationDuration={500} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Barra 100% segmentada com legenda (composição). */
export function StackedShare({ data: bruto, formato = brl }: { data: Array<{ label: string; valor: number }>; formato?: (v: number) => string }) {
  const ordenado = [...bruto].sort((a, b) => b.valor - a.valor)
  const data = ordenado.length > 5 ? [...ordenado.slice(0, 4), { label: 'Outros', valor: ordenado.slice(4).reduce((a, b) => a + b.valor, 0) }] : ordenado
  const total = data.reduce((a, b) => a + b.valor, 0) || 1
  return (
    <div>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full">
        {data.map((d, i) => (
          <div key={d.label} title={`${d.label}: ${formato(d.valor)}`} style={{ width: `${(d.valor / total) * 100}%`, background: SERIES[i] }} />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 sm:grid-cols-2">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center justify-between gap-2 text-[13px]">
            <span className="flex min-w-0 items-center gap-2 text-zinc-700">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: SERIES[i] }} aria-hidden />
              <span className="truncate">{d.label}</span>
            </span>
            <span className="num shrink-0 text-zinc-600">{Math.round((d.valor / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
