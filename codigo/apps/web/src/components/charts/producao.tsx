'use client'
// Gráficos da rentabilidade da produção (RN-069 a RN-071). Todos leem os dados já calculados
// por getRentabilidadeProducao: nenhum gráfico recalcula valores.
// Regras (skill de dataviz): um eixo por gráfico (nada de dois eixos verticais), paleta categórica
// validada em ordem fixa (SERIES), mapa de calor em uma só cor (azul, claro→escuro), tooltip
// em todo gráfico, e todo clique leva a uma ação real (relatório individual ou filtro).
import * as React from 'react'
import Link from 'next/link'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { brl } from '@/lib/format'
import { cn } from '@/lib/utils'
import { SERIES } from './Charts'

const compacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 })
const eixoCompacto = (v: number) => compacto.format(v)
const EIXO = { fontSize: 12, fill: '#71717a' }
const GRADE = '#f0f0f1'
const OUTROS = '#a1a1aa'

export const pctFmt = (v: number | null | undefined, casas = 1) => (v === null || v === undefined ? '—' : `${v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}%`)
const numFmt = (v: number, casas = 2) => v.toLocaleString('pt-BR', { maximumFractionDigits: casas })

function Caixa({ titulo, linhas }: { titulo: React.ReactNode; linhas: Array<[string, string]> }) {
  return (
    <div className="min-w-[180px] rounded-lg border border-zinc-200 bg-white px-3 py-2 shadow-pop">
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

interface TooltipProps<T> {
  active?: boolean
  payload?: ReadonlyArray<{ payload?: T; name?: string | number; value?: number | string; color?: string }>
  label?: string | number
}

/** Ponto com área de clique de 28 px e anel branco de 2 px. */
function Ponto({ cx, cy, cor, destaque }: { cx?: number; cy?: number; cor: string; destaque?: boolean }) {
  if (cx === undefined || cy === undefined) return null
  return (
    <g className="cursor-pointer">
      <circle cx={cx} cy={cy} r={14} fill="transparent" />
      <circle cx={cx} cy={cy} r={destaque ? 7 : 5.5} fill={cor} stroke="#fff" strokeWidth={2} pointerEvents="none" />
    </g>
  )
}

// ── Dispersão: custo incorrido × produção ───────────────────────────────────

export interface PontoCustoProducao {
  funcionario_id: string
  nome: string
  funcao: string
  producao: number
  custo_incorrido: number
  contribuicao: number
  margem: number | null
}

export function DispersaoCustoProducao({ pontos, onSelecionar, destacarFuncao, altura = 300 }: { pontos: PontoCustoProducao[]; onSelecionar: (p: PontoCustoProducao) => void; destacarFuncao?: string; altura?: number }) {
  const TooltipDispersao = ({ active, payload }: TooltipProps<PontoCustoProducao>) => {
    const p = active ? payload?.[0]?.payload : undefined
    if (!p) return null
    return <Caixa titulo={`${p.nome} · ${p.funcao}`} linhas={[['Produção', brl(p.producao)], ['Custo incorrido', brl(p.custo_incorrido)], ['Contribuição', brl(p.contribuicao)], ['Margem', pctFmt(p.margem)]]} />
  }
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 12, left: 4, bottom: 20 }}>
          <CartesianGrid stroke={GRADE} />
          <XAxis type="number" dataKey="custo_incorrido" name="Custo incorrido" tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} tickFormatter={eixoCompacto} label={{ value: 'Custo incorrido (R$)', position: 'insideBottom', offset: -12, fontSize: 12, fill: '#52525b' }} />
          <YAxis type="number" dataKey="producao" name="Produção" tick={EIXO} tickLine={false} axisLine={false} width={64} tickFormatter={eixoCompacto} label={{ value: 'Produção (R$)', angle: -90, position: 'insideLeft', offset: 8, fontSize: 12, fill: '#52525b' }} />
          <Tooltip content={<TooltipDispersao />} cursor={{ strokeDasharray: '0', stroke: '#d4d4d8' }} />
          <Scatter
            data={pontos}
            name="Funcionários"
            isAnimationActive={false}
            onClick={(_, i) => pontos[i] && onSelecionar(pontos[i]!)}
            shape={(p: { cx?: number; cy?: number; index?: number }) => {
              const dado = p.index !== undefined ? pontos[p.index] : undefined
              const apagado = destacarFuncao && dado && dado.funcao !== destacarFuncao
              return <Ponto cx={p.cx} cy={p.cy} cor={apagado ? '#d4d4d8' : SERIES[1]!} destaque={Boolean(destacarFuncao && !apagado)} />
            }}
          />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Dispersão: produtividade física × custo por unidade (mesmo serviço) ─────

export interface PontoProdutividadeGrafico {
  funcionario_id: string
  nome: string
  funcao: string
  unidade: string
  quantidade: number
  dias: number
  quantidade_por_dia: number
  custo_por_unidade: number
}

export function DispersaoProdutividade({ pontos, onSelecionar, altura = 280 }: { pontos: PontoProdutividadeGrafico[]; onSelecionar: (p: PontoProdutividadeGrafico) => void; altura?: number }) {
  const u = pontos[0]?.unidade ?? ''
  const TooltipProd = ({ active, payload }: TooltipProps<PontoProdutividadeGrafico>) => {
    const p = active ? payload?.[0]?.payload : undefined
    if (!p) return null
    return <Caixa titulo={`${p.nome} · ${p.funcao}`} linhas={[['Quantidade', `${numFmt(p.quantidade, 6)} ${u}`], ['Dias com produção', String(p.dias)], [`${u} por dia`, numFmt(p.quantidade_por_dia)], [`Custo por ${u}`, brl(p.custo_por_unidade)]]} />
  }
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 8, right: 12, left: 4, bottom: 20 }}>
          <CartesianGrid stroke={GRADE} />
          <XAxis type="number" domain={['auto', 'auto']} padding={{ left: 24, right: 24 }} dataKey="quantidade_por_dia" name={`${u} por dia`} tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} tickFormatter={(v: number) => numFmt(v)} label={{ value: `Produtividade (${u} por dia trabalhado)`, position: 'insideBottom', offset: -12, fontSize: 12, fill: '#52525b' }} />
          <YAxis type="number" domain={['auto', 'auto']} padding={{ top: 16, bottom: 16 }} dataKey="custo_por_unidade" name={`Custo por ${u}`} tick={EIXO} tickLine={false} axisLine={false} width={72} tickFormatter={(v: number) => brl(v)} label={{ value: `Custo por ${u}`, angle: -90, position: 'insideLeft', offset: 8, fontSize: 12, fill: '#52525b' }} />
          <Tooltip content={<TooltipProd />} cursor={{ stroke: '#d4d4d8' }} />
          <Scatter data={pontos} name="Funcionários" isAnimationActive={false} onClick={(_, i) => pontos[i] && onSelecionar(pontos[i]!)} shape={(p: { cx?: number; cy?: number }) => <Ponto cx={p.cx} cy={p.cy} cor={SERIES[0]!} />} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Barras horizontais com valores negativos ────────────────────────────────

export interface ItemBarra {
  chave: string
  rotulo: string
  sub?: string
  valor: number | null
  href?: string
  /** texto quando valor é null (ex.: "sem produção") */
  vazio?: string
  /** valor já formatado (ex.: com a unidade da própria pessoa) */
  texto?: string
}

/** Ranking em barras horizontais com rótulo direto. Negativos crescem para a esquerda, em cinza escuro. */
export function BarrasRanking({ itens, formato = brl }: { itens: ItemBarra[]; formato?: (v: number) => string }) {
  const valores = itens.map((i) => i.valor ?? 0)
  const max = Math.max(...valores.map(Math.abs), 1)
  const temNeg = valores.some((v) => v < 0)
  return (
    <ul className="space-y-3">
      {itens.map((d, idx) => {
        const v = d.valor ?? 0
        const largura = `${(Math.abs(v) / max) * (temNeg ? 50 : 100)}%`
        return (
          <li key={d.chave}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="num w-5 shrink-0 text-right text-xs text-zinc-500">{idx + 1}</span>
                {d.href ? (
                  <Link href={d.href} className="truncate font-medium text-zinc-800 underline-offset-2 hover:text-brand-700 hover:underline">{d.rotulo}</Link>
                ) : (
                  <span className="truncate text-zinc-700">{d.rotulo}</span>
                )}
                {d.sub && <span className="hidden shrink-0 text-xs text-zinc-500 sm:inline">{d.sub}</span>}
              </span>
              <span className="num shrink-0 font-semibold text-zinc-900">{d.valor === null ? (d.vazio ?? '—') : (d.texto ?? formato(d.valor))}</span>
            </div>
            <div className="relative ml-7 h-2 rounded-full bg-zinc-100">
              {d.valor !== null && (
                <div
                  className={cn('absolute top-0 h-2 rounded-full transition-[width] duration-500 ease-out', v < 0 ? 'bg-zinc-700' : 'bg-chart-1')}
                  style={temNeg ? (v < 0 ? { right: '50%', width: largura } : { left: '50%', width: largura }) : { left: 0, width: largura }}
                />
              )}
              {temNeg && <span className="absolute left-1/2 top-[-2px] h-3 w-px bg-zinc-400" aria-hidden />}
            </div>
          </li>
        )
      })}
    </ul>
  )
}

// ── Rosca: partes de um todo (até 6 fatias) ─────────────────────────────────

export interface FatiaRosca {
  chave: string
  rotulo: string
  valor: number
  /** usa cinza (ex.: "Outros") */
  neutra?: boolean
  /** cor fixa da entidade (não muda quando outra fatia some) */
  cor?: string
  href?: string
}

export function Rosca({ fatias, formato = brl, centro, onSelecionar }: { fatias: FatiaRosca[]; formato?: (v: number) => string; centro?: { rotulo: string; valor: string }; onSelecionar?: (f: FatiaRosca) => void }) {
  const total = fatias.reduce((s, f) => s + f.valor, 0)
  const cor = (f: FatiaRosca, i: number) => f.cor ?? (f.neutra ? OUTROS : SERIES[i % SERIES.length]!)
  const TooltipRosca = ({ active, payload }: TooltipProps<FatiaRosca>) => {
    const f = active ? payload?.[0]?.payload : undefined
    if (!f) return null
    return <Caixa titulo={f.rotulo} linhas={[['Valor', formato(f.valor)], ['Participação', pctFmt(total > 0 ? (f.valor / total) * 100 : null)]]} />
  }
  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <div className="relative h-[200px] w-[200px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip content={<TooltipRosca />} />
            <Pie
              data={fatias}
              dataKey="valor"
              nameKey="rotulo"
              innerRadius="62%"
              outerRadius="100%"
              stroke="#fff"
              strokeWidth={2}
              isAnimationActive={false}
              onClick={(_, i) => onSelecionar && fatias[i] && onSelecionar(fatias[i]!)}
              className={onSelecionar ? 'cursor-pointer' : undefined}
            >
              {fatias.map((f, i) => <Cell key={f.chave} fill={cor(f, i)} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        {centro && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[11px] text-zinc-500">{centro.rotulo}</span>
            <span className="num text-sm font-semibold text-zinc-900">{centro.valor}</span>
          </div>
        )}
      </div>
      <ul className="min-w-[240px] flex-1 space-y-1.5">
        {fatias.map((f, i) => (
          <li key={f.chave} className="flex items-center justify-between gap-3 text-[13px]">
            <span className="flex min-w-0 items-center gap-2 text-zinc-700">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: cor(f, i) }} aria-hidden />
              {f.href ? <Link href={f.href} className="truncate hover:text-brand-700 hover:underline">{f.rotulo}</Link> : <span className="truncate">{f.rotulo}</span>}
            </span>
            <span className="num shrink-0 text-zinc-900">
              {formato(f.valor)} <span className="text-zinc-500">· {pctFmt(total > 0 ? (f.valor / total) * 100 : null, 0)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TooltipEmpilhado({ active, payload, label }: TooltipProps<Record<string, number>>) {
  if (!active || !payload?.length) return null
  return <Caixa titulo={label} linhas={payload.filter((p) => Number(p.value) !== 0).map((p) => [String(p.name), brl(Number(p.value))] as [string, string])} />
}

// ── Barras empilhadas horizontais (produção por categoria de serviço) ───────

export function BarrasEmpilhadas({ linhas, categorias, onSelecionar, cores }: { linhas: Array<{ chave: string; rotulo: string; valores: Record<string, number> }>; categorias: string[]; onSelecionar?: (chave: string) => void; cores?: Record<string, string> }) {
  const dados = linhas.map((l) => ({ rotulo: l.rotulo, chave: l.chave, ...l.valores }))
  const cor = (k: string, i: number) => cores?.[k] ?? (k === 'Outras' ? OUTROS : SERIES[i % SERIES.length]!)
  const altura = Math.max(160, linhas.length * 30 + 56)
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={dados} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }} barCategoryGap="22%">
          <CartesianGrid horizontal={false} stroke={GRADE} />
          <XAxis type="number" tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} tickFormatter={eixoCompacto} />
          <YAxis type="category" dataKey="rotulo" tick={EIXO} tickLine={false} axisLine={false} width={96} />
          <Tooltip cursor={{ fill: '#f4f4f5' }} content={<TooltipEmpilhado />} />
          <Legend verticalAlign="top" align="right" height={28} iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: '#52525b' }} />
          {categorias.map((k, i) => (
            <Bar key={k} dataKey={k} name={k} stackId="p" fill={cor(k, i)} stroke="#fff" strokeWidth={1} maxBarSize={20} isAnimationActive={false} className={onSelecionar ? 'cursor-pointer' : undefined} onClick={(_, idx) => onSelecionar && dados[idx] && onSelecionar(dados[idx]!.chave)} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Série no tempo ───────────────────────────────────────────────────────────

export interface PontoSerie {
  chave: string
  rotulo: string
  inicio: string
  fim: string
  parcial: boolean
  producao: number
  custo_incorrido: number
  contribuicao: number
  margem: number | null
  producao_acumulada: number
  custo_acumulado: number
  contribuicao_acumulada: number
  margem_acumulada: number | null
}

const rotuloSerie = (p: PontoSerie) => (p.parcial ? `${p.rotulo}*` : p.rotulo)

/** Produção e custo incorrido por intervalo (mesmo eixo, em R$). Clique abre o intervalo como período. */
export function ColunasPeriodo({ serie, onSelecionar, altura = 260, modo = 'barras' }: { serie: PontoSerie[]; onSelecionar?: (p: PontoSerie) => void; altura?: number; modo?: 'barras' | 'linhas' }) {
  const dados = serie.map((p) => ({ ...p, r: rotuloSerie(p) }))
  const TooltipSerie = ({ active, payload }: TooltipProps<PontoSerie>) => {
    const p = active ? payload?.[0]?.payload : undefined
    if (!p) return null
    return <Caixa titulo={`${rotuloSerie(p)}${p.parcial ? ' (intervalo parcial)' : ''}`} linhas={[['Produção', brl(p.producao)], ['Custo incorrido', brl(p.custo_incorrido)], ['Contribuição', brl(p.contribuicao)], ['Margem', pctFmt(p.margem)]]} />
  }
  const comuns = (
    <>
      <CartesianGrid vertical={false} stroke={GRADE} />
      <XAxis dataKey="r" tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} interval="preserveStartEnd" minTickGap={12} />
      <YAxis tick={EIXO} tickLine={false} axisLine={false} width={64} tickFormatter={eixoCompacto} />
      <Tooltip content={<TooltipSerie />} cursor={modo === 'barras' ? { fill: '#f4f4f5' } : { stroke: '#d4d4d8' }} />
      <Legend verticalAlign="top" align="right" height={28} iconType={modo === 'barras' ? 'square' : 'plainline'} iconSize={10} wrapperStyle={{ fontSize: 12, color: '#52525b' }} />
    </>
  )
  const clique = (i: number) => onSelecionar && dados[i] && onSelecionar(dados[i]!)
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {modo === 'barras' ? (
          <BarChart data={dados} margin={{ top: 8, right: 4, left: 4, bottom: 0 }} barGap={2} barCategoryGap="22%">
            {comuns}
            <Bar dataKey="producao" name="Produção" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} onClick={(_, i) => clique(i)} className={onSelecionar ? 'cursor-pointer' : undefined} />
            <Bar dataKey="custo_incorrido" name="Custo incorrido" fill={SERIES[1]} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} onClick={(_, i) => clique(i)} className={onSelecionar ? 'cursor-pointer' : undefined} />
          </BarChart>
        ) : (
          <LineChart data={dados} margin={{ top: 8, right: 8, left: 4, bottom: 0 }} onClick={(st: { activeTooltipIndex?: number | string | null }) => typeof st?.activeTooltipIndex === 'number' && clique(st.activeTooltipIndex)}>
            {comuns}
            <Line type="monotone" dataKey="producao" name="Produção" stroke={SERIES[0]} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} isAnimationActive={false} />
            <Line type="monotone" dataKey="custo_incorrido" name="Custo incorrido" stroke={SERIES[1]} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} isAnimationActive={false} />
          </LineChart>
        )}
      </ResponsiveContainer>
    </div>
  )
}

function TooltipMargem({ active, payload, comparacao }: TooltipProps<PontoSerie> & { comparacao?: { rotulo: string; valor: number | null } }) {
  const p = active ? payload?.[0]?.payload : undefined
  return p ? <Caixa titulo={rotuloSerie(p)} linhas={[['Margem', pctFmt(p.margem)], ...(comparacao ? [[comparacao.rotulo, pctFmt(comparacao.valor)] as [string, string]] : [])]} /> : null
}

function TooltipAcumulado({ active, payload }: TooltipProps<PontoSerie>) {
  const p = active ? payload?.[0]?.payload : undefined
  return p ? <Caixa titulo={`Até ${rotuloSerie(p)}`} linhas={[['Produção acumulada', brl(p.producao_acumulada)], ['Custo acumulado', brl(p.custo_acumulado)], ['Contribuição acumulada', brl(p.contribuicao_acumulada)], ['Margem acumulada', pctFmt(p.margem_acumulada)]]} /> : null
}

/** Margem (%) por intervalo, em gráfico próprio (não divide eixo com valores em R$). */
export function LinhaMargem({ serie, altura = 180, comparacao }: { serie: PontoSerie[]; altura?: number; comparacao?: { rotulo: string; valor: number | null } }) {
  const dados = serie.map((p) => ({ ...p, r: rotuloSerie(p) }))
  const valores = serie.map((p) => p.margem).filter((v): v is number => v !== null)
  const min = valores.length ? Math.floor(Math.min(...valores, comparacao?.valor ?? Infinity) - 2) : 0
  const max = valores.length ? Math.ceil(Math.max(...valores, comparacao?.valor ?? -Infinity) + 2) : 100
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={dados} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRADE} />
          <XAxis dataKey="r" tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} interval="preserveStartEnd" minTickGap={12} />
          <YAxis tick={EIXO} tickLine={false} axisLine={false} width={64} domain={[Math.max(min, -100), Math.min(max, 100)]} tickFormatter={(v: number) => `${v}%`} />
          <Tooltip content={<TooltipMargem comparacao={comparacao} />} cursor={{ stroke: '#d4d4d8' }} />
          {comparacao && comparacao.valor !== null && <ReferenceLine y={comparacao.valor} stroke="#a1a1aa" strokeWidth={1.5} label={{ value: comparacao.rotulo, position: 'insideTopLeft', fontSize: 11, fill: '#52525b' }} />}
          <Line type="monotone" dataKey="margem" name="Margem" stroke={SERIES[2]} strokeWidth={2} dot={{ r: 3, strokeWidth: 0, fill: SERIES[2] }} connectNulls={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Produção e custo acumulados: a distância entre as duas áreas é a contribuição acumulada. */
export function AreaAcumulada({ serie, altura = 260 }: { serie: PontoSerie[]; altura?: number }) {
  const dados = serie.map((p) => ({ ...p, r: rotuloSerie(p) }))
  return (
    <div style={{ height: altura }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={dados} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRADE} />
          <XAxis dataKey="r" tick={EIXO} tickLine={false} axisLine={{ stroke: '#e4e4e7' }} interval="preserveStartEnd" minTickGap={12} />
          <YAxis tick={EIXO} tickLine={false} axisLine={false} width={64} tickFormatter={eixoCompacto} />
          <Tooltip content={<TooltipAcumulado />} cursor={{ stroke: '#d4d4d8' }} />
          <Legend verticalAlign="top" align="right" height={28} iconType="plainline" wrapperStyle={{ fontSize: 12, color: '#52525b' }} />
          <Area type="monotone" dataKey="producao_acumulada" name="Produção acumulada" stroke={SERIES[0]} fill={SERIES[0]} fillOpacity={0.12} strokeWidth={2} isAnimationActive={false} />
          <Area type="monotone" dataKey="custo_acumulado" name="Custo acumulado" stroke={SERIES[1]} fill={SERIES[1]} fillOpacity={0.12} strokeWidth={2} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

// ── Mapa de calor ────────────────────────────────────────────────────────────

const RAMPA = ['#cce3fd', '#84b9f3', '#338ced', '#1b64be', '#0e3d7e']
const DIAS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

export function MapaCalor({ semanas, max, onSelecionarDia }: { semanas: Array<{ inicio: string; dias: Array<{ data: string; producao: number; medicoes: number } | null> }>; max: number; onSelecionarDia?: (data: string) => void }) {
  const limites = RAMPA.map((_, i) => (max * (i + 1)) / RAMPA.length)
  const corDe = (v: number) => (v <= 0 ? '#f4f4f5' : RAMPA[Math.min(RAMPA.length - 1, Math.floor((v / (max || 1)) * RAMPA.length - 1e-9))]!)
  const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
  return (
    <div>
      <div className="overflow-x-auto pb-2">
        <div className="inline-grid gap-[3px]" style={{ gridTemplateColumns: `32px repeat(${semanas.length}, 22px)` }}>
          <span />
          {semanas.map((s, i) => (
            <span key={s.inicio} className="num h-4 whitespace-nowrap text-[10px] leading-4 text-zinc-500">{i % 3 === 0 ? dm(s.inicio) : ''}</span>
          ))}
          {DIAS.map((d, linha) => (
            <React.Fragment key={d}>
              <span className="text-[11px] leading-[22px] text-zinc-500">{d}</span>
              {semanas.map((s) => {
                const c = s.dias[linha]
                if (!c) return <span key={s.inicio} className="h-[22px] w-[22px]" />
                const titulo = `${dm(c.data)}: ${brl(c.producao)} · ${c.medicoes} medições`
                return onSelecionarDia ? (
                  <button key={s.inicio} type="button" title={titulo} aria-label={titulo} onClick={() => onSelecionarDia(c.data)} className="h-[22px] w-[22px] rounded-[4px] outline-none ring-brand-500 ring-offset-1 hover:ring-2 focus-visible:ring-2" style={{ background: corDe(c.producao) }} />
                ) : (
                  <span key={s.inicio} title={titulo} className="h-[22px] w-[22px] rounded-[4px]" style={{ background: corDe(c.producao) }} />
                )
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-600">
        <span className="flex items-center gap-1"><span className="h-3 w-3 rounded-[3px] bg-zinc-100" aria-hidden /> sem produção</span>
        {RAMPA.map((c, i) => (
          <span key={c} className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-[3px]" style={{ background: c }} aria-hidden />
            até {eixoCompacto(limites[i]!)}
          </span>
        ))}
      </div>
    </div>
  )
}

// ── Box plot ─────────────────────────────────────────────────────────────────

export interface LinhaCaixa {
  chave: string
  rotulo: string
  href?: string
  destaque?: boolean
  caixa: { min: number; q1: number; mediana: number; q3: number; max: number; n: number }
}

/** Distribuição horizontal: bigodes = mín./máx., caixa = 1º a 3º quartil, traço = mediana. */
export function BoxPlot({ linhas, formato = brl }: { linhas: LinhaCaixa[]; formato?: (v: number) => string }) {
  const lo = Math.min(0, ...linhas.map((l) => l.caixa.min))
  const hi = Math.max(...linhas.map((l) => l.caixa.max), 1)
  const x = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`
  return (
    <div>
      <ul className="space-y-2">
        {linhas.map((l) => {
          const t = `${l.rotulo}: mín. ${formato(l.caixa.min)}, 1º quartil ${formato(l.caixa.q1)}, mediana ${formato(l.caixa.mediana)}, 3º quartil ${formato(l.caixa.q3)}, máx. ${formato(l.caixa.max)} (${l.caixa.n} intervalos)`
          return (
            <li key={l.chave} className="grid grid-cols-[minmax(0,120px)_1fr] items-center gap-3 sm:grid-cols-[160px_1fr]" title={t}>
              {l.href ? (
                <Link href={l.href} className={cn('truncate text-[13px] hover:text-brand-700 hover:underline', l.destaque ? 'font-semibold text-zinc-900' : 'text-zinc-700')}>{l.rotulo}</Link>
              ) : (
                <span className={cn('truncate text-[13px]', l.destaque ? 'font-semibold text-zinc-900' : 'text-zinc-700')}>{l.rotulo}</span>
              )}
              <div className="relative h-6" role="img" aria-label={t}>
                <span className="absolute top-1/2 h-px -translate-y-1/2 bg-zinc-400" style={{ left: x(l.caixa.min), width: `calc(${x(l.caixa.max)} - ${x(l.caixa.min)})` }} />
                <span className="absolute top-1.5 h-3 w-px bg-zinc-500" style={{ left: x(l.caixa.min) }} />
                <span className="absolute top-1.5 h-3 w-px bg-zinc-500" style={{ left: x(l.caixa.max) }} />
                <span className={cn('absolute top-1 h-4 rounded-[3px] border-2', l.destaque ? 'border-chart-1 bg-orange-100' : 'border-blue-600 bg-blue-100')} style={{ left: x(l.caixa.q1), width: `max(2px, calc(${x(l.caixa.q3)} - ${x(l.caixa.q1)}))` }} />
                <span className="absolute top-0.5 h-5 w-[2px] bg-zinc-900" style={{ left: x(l.caixa.mediana) }} />
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-1 grid grid-cols-[minmax(0,120px)_1fr] gap-3 sm:grid-cols-[160px_1fr]">
        <span />
        <div className="num flex justify-between text-[11px] text-zinc-500">
          <span>{eixoCompacto(lo)}</span>
          <span>{eixoCompacto((lo + hi) / 2)}</span>
          <span>{eixoCompacto(hi)}</span>
        </div>
      </div>
    </div>
  )
}

// ── Seletor de visualização ─────────────────────────────────────────────────

export function SeletorVisao<T extends string>({ opcoes, atual, href, rotulo = 'Visualização' }: { opcoes: Array<{ value: T; label: string }>; atual: T; href: (v: T) => string; rotulo?: string }) {
  return (
    <nav aria-label={rotulo} className="inline-flex flex-wrap rounded-lg border border-zinc-200 bg-zinc-50 p-0.5">
      {opcoes.map((o) => (
        <Link
          key={o.value}
          href={href(o.value)}
          scroll={false}
          aria-current={o.value === atual ? 'page' : undefined}
          className={cn('rounded-md px-2.5 py-1 text-xs font-medium transition', o.value === atual ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900')}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  )
}
