'use client'
// Peças compartilhadas da Análise financeira: filtros (mantidos entre as abas),
// navegação, avisos e formatos. Os números vêm de getAnaliseFinanceira.
import * as React from 'react'
import { AlertTriangle, FlaskConical, Info, Scale } from 'lucide-react'
import type { AnaliseFinanceira, FiltroAnaliseFinanceira, MesFinanceiro, ResumoFinanceiro } from '@brain-master/contracts'
import { NavTabs } from '@/components/ui/tabs'
import { Input, Select } from '@/components/ui/form'
import { Badge } from '@/components/ui/badge'
import { addDays, hojeISO, parseISODate, toISODate } from '@/lib/dates'
import { dataCurta } from '@/lib/format'
import { cn } from '@/lib/utils'

// ── Filtros ──────────────────────────────────────────────────────────────────

export type PresetPeriodo = 'mes' | 'mes_anterior' | 'trimestre' | 'semestre' | 'ano' | 'personalizado'

const PRESETS: Array<{ value: PresetPeriodo; label: string }> = [
  { value: 'mes', label: 'Mês atual' },
  { value: 'mes_anterior', label: 'Mês anterior' },
  { value: 'trimestre', label: 'Últimos 3 meses' },
  { value: 'semestre', label: 'Últimos 6 meses' },
  { value: 'ano', label: 'Ano atual' },
  { value: 'personalizado', label: 'Personalizado' },
]

function inicioDoMes(iso: string, deslocamento = 0): string {
  const d = parseISODate(iso)
  return toISODate(new Date(d.getFullYear(), d.getMonth() + deslocamento, 1))
}

export function periodoDoPreset(p: Exclude<PresetPeriodo, 'personalizado'>, hoje = hojeISO()): { inicio: string; fim: string } {
  switch (p) {
    case 'mes':
      return { inicio: inicioDoMes(hoje), fim: hoje }
    case 'mes_anterior':
      return { inicio: inicioDoMes(hoje, -1), fim: addDays(inicioDoMes(hoje), -1) }
    case 'trimestre':
      return { inicio: inicioDoMes(hoje, -2), fim: hoje }
    case 'semestre':
      return { inicio: inicioDoMes(hoje, -5), fim: hoje }
    case 'ano':
      return { inicio: `${hoje.slice(0, 4)}-01-01`, fim: hoje }
  }
}

interface EstadoFiltro {
  preset: PresetPeriodo
  inicio: string
  fim: string
  obra_id: string
  funcionario_id: string
}

interface ContextoAnalise {
  estado: EstadoFiltro
  definir: (parcial: Partial<EstadoFiltro>) => void
  /** filtro pronto para a consulta, com obra/funcionário opcionais */
  filtro: FiltroAnaliseFinanceira
}

const Contexto = React.createContext<ContextoAnalise | null>(null)

export function AnaliseFiltroProvider({ children }: { children: React.ReactNode }) {
  const [estado, setEstado] = React.useState<EstadoFiltro>(() => ({ preset: 'trimestre', ...periodoDoPreset('trimestre'), obra_id: '', funcionario_id: '' }))
  const definir = React.useCallback((parcial: Partial<EstadoFiltro>) => {
    setEstado((atual) => {
      const novo = { ...atual, ...parcial }
      if (parcial.preset && parcial.preset !== 'personalizado') Object.assign(novo, periodoDoPreset(parcial.preset))
      return novo
    })
  }, [])
  const filtro = React.useMemo<FiltroAnaliseFinanceira>(
    () => ({ inicio: estado.inicio, fim: estado.fim, ...(estado.obra_id ? { obra_id: estado.obra_id } : {}), ...(estado.funcionario_id ? { funcionario_id: estado.funcionario_id } : {}) }),
    [estado],
  )
  const valor = React.useMemo(() => ({ estado, definir, filtro }), [estado, definir, filtro])
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useFiltroAnalise(): ContextoAnalise {
  const c = React.useContext(Contexto)
  if (!c) throw new Error('useFiltroAnalise fora de AnaliseFiltroProvider')
  return c
}

/** Barra de filtros. `fixo` esconde a dimensão já definida pela página (detalhe de obra/funcionário). */
export function FiltrosAnalise({ dados, fixo }: { dados?: AnaliseFinanceira; fixo?: 'obra' | 'funcionario' }) {
  const { estado, definir } = useFiltroAnalise()
  const periodoInvalido = estado.inicio > estado.fim
  return (
    <div className="mb-5 rounded-xl border border-zinc-200 bg-white p-4 shadow-card">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-600">Período</span>
          <Select value={estado.preset} onChange={(e) => definir({ preset: e.target.value as PresetPeriodo })} className="h-9">
            {PRESETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </Select>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-zinc-600">Empresa</span>
          <Select value={dados?.empresa.id ?? ''} disabled className="h-9" aria-describedby="empresa-dica">
            <option value={dados?.empresa.id ?? ''}>{dados?.empresa.nome ?? 'Carregando…'}</option>
          </Select>
          <span id="empresa-dica" className="mt-1 block text-[11px] text-zinc-500">Cada acesso vê só a própria empresa.</span>
        </label>
        {fixo !== 'obra' && (
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-600">Obra</span>
            <Select value={estado.obra_id} onChange={(e) => definir({ obra_id: e.target.value })} className="h-9">
              <option value="">Todas as obras</option>
              {dados?.opcoes.obras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
            </Select>
          </label>
        )}
        {fixo !== 'funcionario' && (
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-600">Funcionário</span>
            <Select value={estado.funcionario_id} onChange={(e) => definir({ funcionario_id: e.target.value })} className="h-9">
              <option value="">Todos os funcionários</option>
              {dados?.opcoes.funcionarios.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </Select>
          </label>
        )}
      </div>
      {estado.preset === 'personalizado' && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-md">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-600">De</span>
            <Input type="date" value={estado.inicio} max={estado.fim} onChange={(e) => e.target.value && definir({ inicio: e.target.value })} className="h-9" aria-invalid={periodoInvalido} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-600">Até</span>
            <Input type="date" value={estado.fim} min={estado.inicio} onChange={(e) => e.target.value && definir({ fim: e.target.value })} className="h-9" aria-invalid={periodoInvalido} />
          </label>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600">
        <span>
          Período: <strong className="text-zinc-900">{dataCurta(estado.inicio)} a {dataCurta(estado.fim)}</strong>
        </span>
        {dados && <span>Comparado com {dataCurta(dados.comparacao.inicio)} a {dataCurta(dados.comparacao.fim)}</span>}
        {(estado.obra_id || estado.funcionario_id) && (
          <button type="button" className="font-semibold text-brand-700 hover:underline" onClick={() => definir({ obra_id: '', funcionario_id: '' })}>
            Limpar obra e funcionário
          </button>
        )}
      </div>
    </div>
  )
}

// ── Navegação e avisos ───────────────────────────────────────────────────────

export function AbasAnalise() {
  return (
    <NavTabs
      className="mb-5"
      itens={[
        { href: '/financeiro/analise', label: 'Visão geral', exact: true },
        { href: '/financeiro/analise/obras', label: 'Rentabilidade por obra' },
        { href: '/financeiro/analise/funcionarios', label: 'Rentabilidade por funcionário' },
        { href: '/financeiro/analise/pagamentos', label: 'Pagamentos' },
      ]}
    />
  )
}

export function SeloDemo({ origem }: { origem?: AnaliseFinanceira['origem'] }) {
  if (origem === 'api') return null
  return (
    <Badge tone="info">
      <FlaskConical size={12} aria-hidden /> Demonstração · dados fictícios
    </Badge>
  )
}

export function AvisoRateio({ dados }: { dados?: AnaliseFinanceira }) {
  if (!dados?.valores_rateados) return null
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-[13px] leading-snug text-sky-950">
      <Scale size={16} className="mt-0.5 shrink-0 text-sky-700" aria-hidden />
      <p>
        Com filtro por {dados.filtro.funcionario_id ? 'funcionário' : 'obra'}, materiais, outros custos{dados.filtro.funcionario_id ? ', faturas' : ''} e despesas indiretas são <strong>rateados</strong> pela participação na receita medida. São estimativas para análise, não lançamentos contábeis.
      </p>
    </div>
  )
}

export function AvisoContribuicao() {
  return (
    <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] leading-snug text-amber-950">
      <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" aria-hidden />
      <p>
        <strong>Contribuição bruta estimada não é lucro líquido individual.</strong> É a receita atribuída à produção do funcionário menos o que é pago a ele e a parte rateada de materiais e outros custos das obras. Despesas da empresa não são divididas por pessoa.
      </p>
    </div>
  )
}

export function Nota({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn('flex items-start gap-2 text-xs leading-relaxed text-zinc-600', className)}>
      <Info size={14} className="mt-0.5 shrink-0 text-zinc-500" aria-hidden />
      <span>{children}</span>
    </p>
  )
}

// ── Mês parcial ──────────────────────────────────────────────────────────────

/** Rótulo com asterisco no mês que o período cobre só em parte (valores intactos). */
export function rotularMeses(mensal: MesFinanceiro[]): Array<Omit<MesFinanceiro, 'parcial'>> {
  return mensal.map(({ parcial, ...m }) => (parcial ? { ...m, rotulo: `${m.rotulo}*` } : m))
}

export function NotaMesParcial({ mensal }: { mensal: MesFinanceiro[] }) {
  const parciais = mensal.filter((m) => m.parcial)
  if (!parciais.length) return null
  return (
    <p className="mt-2 text-xs leading-relaxed text-zinc-500">
      {parciais.map((m) => `* ${m.rotulo}: mês parcial, considera só ${m.dias_considerados} de ${m.dias_no_mes} dias.`).join(' ')} Não compare diretamente com meses completos.
    </p>
  )
}

// ── Formatos e cálculos de exibição ──────────────────────────────────────────

export function pctOuTraco(v: number | null | undefined): string {
  return v === null || v === undefined ? 'sem receita' : `${v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
}

/** Quantidade com até 6 casas (precisão do sistema). */
export function quantidade(v: number, unidade: string): string {
  return `${v.toLocaleString('pt-BR', { maximumFractionDigits: 6 })} ${unidade}`
}

/** Variação % entre períodos; undefined quando não há base. */
export function variacao(atual: number, anterior: number): number | undefined {
  if (anterior === 0) return undefined
  return Math.round(((atual - anterior) / Math.abs(anterior)) * 1000) / 10
}

export function deltaStat(atual: number, anterior: number, inverter = false) {
  const v = variacao(atual, anterior)
  return v === undefined ? undefined : { valor: v, rotulo: 'vs. período anterior', inverter }
}

export const METRICAS_COMPARACAO: Array<{ chave: keyof ResumoFinanceiro; rotulo: string; custo?: boolean }> = [
  { chave: 'receita_medida', rotulo: 'Receita medida' },
  { chave: 'receita_faturada', rotulo: 'Receita faturada' },
  { chave: 'receita_recebida', rotulo: 'Receita recebida' },
  { chave: 'custos_diretos', rotulo: 'Custos diretos', custo: true },
  { chave: 'despesas_indiretas', rotulo: 'Despesas indiretas', custo: true },
  { chave: 'lucro_bruto', rotulo: 'Lucro bruto' },
  { chave: 'resultado_antes_impostos', rotulo: 'Resultado antes dos impostos' },
  { chave: 'pagamentos_realizados', rotulo: 'Pagamentos realizados', custo: true },
]
