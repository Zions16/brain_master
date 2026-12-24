'use client'
// Gráficos das áreas financeiras (Entrega C): cascata do resultado, mapa de blocos das despesas,
// colunas empilhadas por mês e linhas por obra. Mesmas regras de producao.tsx: um eixo por
// gráfico, paleta categórica em ordem fixa, tooltip em tudo e todo clique leva a uma ação real.
import * as React from 'react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, Treemap, XAxis, YAxis } from 'recharts'
import type { BlocoDespesa, DegrauCascata } from '@brain-master/demo'
import { brl } from '@/lib/format'
import { SERIES } from './Charts'

const compacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const eixoCompacto = (v: number) => compacto.format(v)
const EIXO = { fontSize: 12, fill: '#71717a' }
const GRADE = '#f0f0f1'

interface TooltipProps<T> {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: T; name?: string | number; value?: number | string | ReadonlyArray<number | string>; color?: string; dataKey?: unknown }>
  label?: string | number
}

function Caixa({ titulo, linhas }: { titulo: React.ReactNode; linhas: Array<[string, string]> }) {
  return (
    <div className="min-w-[200px] rounded-lg border border-zinc-200 bg-white px-3 py-2 shadow-pop">
      <p className="mb-1 text-xs font-semibold text-zinc-900">{titulo}</p>
      {linhas.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between gap-4 text-xs">
          <span className="text-zinc-600">{k}</span>
          <span className="num font-semibold text-zinc-900">{v}</span>
        </div>
      ))}
    </div>
  )
}

// ── Cascata (waterfall) ──────────────────────────────────────────────────────

const COR_TOTAL = '#3f3f46'
const COR_DEDUCAO = SERIES[0]!
const COR_NEGATIVO = '#b91c1c'

type LinhaCascata = DegrauCascata & { faixa: [number, number]; texto: string }

function TooltipCascata({ active, payload }: TooltipProps<LinhaCascata>) {
  const d = active ? payload?.[0]?.payload : undefined
  if (!d) return null
  return d.tipo === 'total' ? (
    <Caixa titulo={d.rotulo} linhas={[['Valor', brl(d.valor)]]} />
  ) : (
    <Caixa titulo={d.rotulo} linhas={[['Desconta', brl(d.valor)], ['Saldo antes', brl(d.de)], ['Saldo depois', brl(d.ate)]]} />
  )
}

/** Barras horizontais flutuantes: totais partem do zero; deduções vão do saldo anterior ao novo. */
export function Cascata({ degraus, onSelecionar }: { degraus: DegrauCascata[]; onSelecionar?: (d: DegrauCascata) => void }) {
  const dados: LinhaCascata[] = degraus.map((d) => ({
    ...d,
    faixa: [Math.min(d.de, d.ate), Math.max(d.de, d.ate)],
    texto: d.tipo === 'deducao' ? `− ${eixoCompacto(d.valor)}` : eixoCompacto(d.valor),
  }))
  const cor = (d: LinhaCascata) => (d.tipo === 'deducao' ? COR_DEDUCAO : d.valor < 0 ? COR_NEGATIVO : COR_TOTAL)
  return (
    <div style={{ height: dados.length * 42 + 40 }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} layout="vertical" margin={{ top: 4, right: 56, left: 4, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid horizontal={false} stroke={GRADE} />
          <XAxis type="number" tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} tickFormatter={eixoCompacto} />
          <YAxis type="category" dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={false} width={150} />
          <ReferenceLine x={0} stroke="#a1a1aa" />
          <Tooltip cursor={{ fill: '#f4f4f5' }} content={<TooltipCascata />} />
          <Bar dataKey="faixa" name="Valor" isAnimationActive={false} radius={3} maxBarSize={26} onClick={(_, i) => onSelecionar && dados[i] && onSelecionar(dados[i]!)} className={onSelecionar ? 'cursor-pointer' : undefined}>
            {dados.map((d) => <Cell key={d.chave} fill={cor(d)} />)}
            <LabelList dataKey="texto" position="right" style={{ fontSize: 11, fill: '#3f3f46' }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Mapa de blocos (treemap) ─────────────────────────────────────────────────

export const COR_CATEGORIA_DESPESA = { administrativa: SERIES[1]!, operacional: SERIES[2]! } as const

interface NoMapa {
  x: number
  y: number
  width: number
  height: number
  depth: number
  name: string
  value: number
  [k: string]: unknown
}

export function MapaBlocos({ blocos, onSelecionar, altura = 320 }: { blocos: BlocoDespesa[]; onSelecionar?: (categoria: BlocoDespesa['categoria'], subcategoria: string) => void; altura?: number }) {
  const dados = blocos.map((b) => ({ name: b.rotulo, categoria: b.categoria, children: b.filhos.map((f) => ({ name: f.subcategoria, size: f.valor, categoria: b.categoria, qtd: f.qtd })) }))
  const total = blocos.reduce((t, b) => t + b.valor, 0)
  const Conteudo = (no: NoMapa) => {
    if (no.depth !== 2) return <g />
    const cat = String(no['categoria']) as BlocoDespesa['categoria']
    const cabe = no.width > 70 && no.height > 34
    const titulo = `${no.name}: ${brl(no.value)} (${total > 0 ? Math.round((no.value / total) * 100) : 0}% das despesas)`
    return (
      <g className={onSelecionar ? 'cursor-pointer' : undefined} onClick={() => onSelecionar?.(cat, no.name)} role={onSelecionar ? 'link' : undefined} aria-label={titulo}>
        <title>{titulo}</title>
        <rect x={no.x} y={no.y} width={no.width} height={no.height} rx={4} fill={COR_CATEGORIA_DESPESA[cat]} stroke="#fff" strokeWidth={2} />
        {cabe && (
          <>
            <text x={no.x + 8} y={no.y + 18} fill="#fff" fontSize={12} fontWeight={600}>{no.name.length > Math.floor(no.width / 7) ? `${no.name.slice(0, Math.floor(no.width / 7) - 1)}…` : no.name}</text>
            <text x={no.x + 8} y={no.y + 33} fill="#fff" fontSize={11}>{eixoCompacto(no.value)}</text>
          </>
        )}
      </g>
    )
  }
  return (
    <div>
      <div style={{ height: altura }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <Treemap data={dados} dataKey="size" nameKey="name" isAnimationActive={false} content={(no) => Conteudo(no as NoMapa)} />
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600">
        {blocos.map((b) => (
          <span key={b.categoria} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COR_CATEGORIA_DESPESA[b.categoria] }} aria-hidden />
            {b.rotulo}: <strong className="num text-zinc-900">{brl(b.valor)}</strong>
          </span>
        ))}
      </div>
    </div>
  )
}

// ── Colunas empilhadas por mês ───────────────────────────────────────────────

export function ColunasEmpilhadasMes({ dados, series, onSelecionar, altura = 260 }: { dados: Array<Record<string, string | number>>; series: Array<{ key: string; nome: string; cor: string }>; onSelecionar?: (indice: number) => void; altura?: number }) {
  const TooltipEmp = ({ active, payload, label }: TooltipProps<Record<string, number>>) => {
    if (!active || !payload?.length) return null
    const total = payload.reduce((t, p) => t + Math.round(Number(p.value ?? 0) * 100), 0) / 100
    return <Caixa titulo={label} linhas={[...payload.map((p) => [String(p.name), brl(Number(p.value ?? 0))] as [string, string]), ['Total', brl(total)]]} />
  }
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={GRADE} />
          <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} />
          <YAxis tick={EIXO} tickLine={false} axisLine={false} width={64} tickFormatter={eixoCompacto} />
          <Tooltip cursor={{ fill: '#f4f4f5' }} content={<TooltipEmp />} />
          <Legend verticalAlign="top" align="right" height={28} iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: '#52525b' }} />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.nome} stackId="m" fill={s.cor} stroke="#fff" strokeWidth={1} maxBarSize={44} isAnimationActive={false} onClick={(_, i) => onSelecionar?.(i)} className={onSelecionar ? 'cursor-pointer' : undefined} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Colunas agrupadas clicáveis (categoria × período ou obra × medida) ───────

export function ColunasComparadas({ dados, series, onSelecionar, altura = 240, layout = 'colunas' }: { dados: Array<Record<string, string | number>>; series: Array<{ key: string; nome: string; cor: string }>; onSelecionar?: (indice: number) => void; altura?: number; layout?: 'colunas' | 'barras' }) {
  const TooltipCmp = ({ active, payload, label }: TooltipProps<Record<string, number>>) => (active && payload?.length ? <Caixa titulo={label} linhas={payload.map((p) => [String(p.name), brl(Number(p.value ?? 0))] as [string, string])} /> : null)
  const vertical = layout === 'barras'
  return (
    <div style={{ height: vertical ? Math.max(160, dados.length * (series.length * 14 + 18) + 50) : altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} layout={vertical ? 'vertical' : 'horizontal'} margin={{ top: 8, right: 8, left: 4, bottom: 0 }} barGap={2} barCategoryGap="24%">
          <CartesianGrid vertical={vertical} horizontal={!vertical} stroke={GRADE} />
          {vertical ? (
            <>
              <XAxis type="number" tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} tickFormatter={eixoCompacto} />
              <YAxis type="category" dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={false} width={128} />
            </>
          ) : (
            <>
              <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} />
              <YAxis tick={EIXO} tickLine={false} axisLine={false} width={64} tickFormatter={eixoCompacto} />
            </>
          )}
          <Tooltip cursor={{ fill: '#f4f4f5' }} content={<TooltipCmp />} />
          <Legend verticalAlign="top" align="right" height={28} iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: '#52525b' }} />
          {series.map((s) => (
            <Bar key={s.key} dataKey={s.key} name={s.nome} fill={s.cor} radius={vertical ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={vertical ? 14 : 36} isAnimationActive={false} onClick={(_, i) => onSelecionar?.(i)} className={onSelecionar ? 'cursor-pointer' : undefined} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** 6 cores validadas (scripts/validate_palette.js do skill de dataviz: todas as checagens PASS). */
export const SERIES_OBRAS = [...SERIES, '#7c3aed']

/** Cor fixa da obra pela posição na lista da empresa: filtrar outra obra não muda a cor desta. */
export function corDaObra(obraId: string, todas: Array<{ id: string }>): string {
  const i = todas.findIndex((o) => o.id === obraId)
  return i < 0 ? '#a1a1aa' : SERIES_OBRAS[i % SERIES_OBRAS.length]!
}

// ── Linhas por obra ──────────────────────────────────────────────────────────

/** Uma linha por obra (cor fixa pela ordem da obra na lista da empresa). Clique na linha ou legenda abre a obra. */
export function LinhasPorObra({ linhas, obras, onSelecionar, altura = 280 }: { linhas: Array<Record<string, string | number>>; obras: Array<{ obra_id: string; obra: string; cor: string }>; onSelecionar?: (obraId: string) => void; altura?: number }) {
  const [foco, setFoco] = React.useState<string | null>(null)
  const TooltipObras = ({ active, payload, label }: TooltipProps<Record<string, number>>) =>
    active && payload?.length ? <Caixa titulo={label} linhas={[...payload].sort((a, b) => Number(b.value) - Number(a.value)).map((p) => [String(p.name), brl(Number(p.value ?? 0))] as [string, string])} /> : null
  return (
    <div>
      <div style={{ height: altura }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={linhas} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRADE} />
            <XAxis dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} />
            <YAxis tick={EIXO} tickLine={false} axisLine={false} width={64} tickFormatter={eixoCompacto} />
            <ReferenceLine y={0} stroke="#a1a1aa" />
            <Tooltip content={<TooltipObras />} cursor={{ stroke: '#d4d4d8' }} />
            {obras.map((o) => (
              <Line
                key={o.obra_id}
                type="monotone"
                dataKey={o.obra_id}
                name={o.obra}
                stroke={o.cor}
                strokeWidth={foco === o.obra_id ? 3 : 2}
                strokeOpacity={foco && foco !== o.obra_id ? 0.25 : 1}
                dot={{ r: 3, strokeWidth: 0, fill: o.cor }}
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff', onClick: () => onSelecionar?.(o.obra_id) }}
                isAnimationActive={false}
                onClick={() => onSelecionar?.(o.obra_id)}
                className={onSelecionar ? 'cursor-pointer' : undefined}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs" aria-label="Obras do gráfico">
        {obras.map((o) => (
          <li key={o.obra_id}>
            <button type="button" onMouseEnter={() => setFoco(o.obra_id)} onMouseLeave={() => setFoco(null)} onFocus={() => setFoco(o.obra_id)} onBlur={() => setFoco(null)} onClick={() => onSelecionar?.(o.obra_id)} className="flex items-center gap-1.5 text-zinc-700 hover:text-brand-700 hover:underline">
              <span className="h-0.5 w-4 rounded" style={{ background: o.cor }} aria-hidden />
              {o.obra}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
