'use client'
// Peças compartilhadas da Análise financeira: filtros (mantidos entre as abas),
// navegação, avisos e formatos. Os números vêm de getAnaliseFinanceira.
import * as React from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AlertTriangle, ArrowLeft, FlaskConical, Info, Scale } from 'lucide-react'
import type { AnaliseFinanceira, FiltroAnaliseFinanceira, FiltroRentabilidadeProducao, MesFinanceiro, ResumoFinanceiro, TipoComparacao } from '@brain-master/contracts'
import { anosDoSeletor, CHAVES_FILTRO, escreverFiltro, filtroDaAnalise, filtroDaProducao, intervaloDoPeriodo, lerFiltro, MESES_NOME, rotuloDoTipo, TIPOS_PERIODO, type EstadoPeriodo, type TipoPeriodo } from '@brain-master/demo'
import { NavTabs } from '@/components/ui/tabs'
import { Input, Select } from '@/components/ui/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { hojeISO } from '@/lib/dates'
import { dataCurta } from '@/lib/format'
import { cn } from '@/lib/utils'

// ── Filtros (na URL: trocar de página e voltar mantém o período) ─────────────

export interface ContextoAnalise {
  estado: EstadoPeriodo
  definir: (parcial: Partial<EstadoPeriodo>) => void
  /** filtro pronto para a consulta */
  filtro: FiltroAnaliseFinanceira
  /** o mesmo filtro para a rentabilidade da produção (inclui a função) */
  filtroProducao: FiltroRentabilidadeProducao
  /** query string do filtro atual, para levar adiante nos links */
  qs: string
  /** href com o filtro atual (e parâmetros extras, que prevalecem) */
  link: (href: string, extra?: Record<string, string | undefined>) => string
  rotulo: string
  emAndamento: boolean
  /** variação vs. comparação; undefined no acumulado (não há período de comparação) */
  delta: typeof deltaStat
}

export function useFiltroAnalise(): ContextoAnalise {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const hoje = hojeISO()
  const estado = React.useMemo(() => lerFiltro(params, hoje), [params, hoje])
  const filtro = React.useMemo(() => filtroDaAnalise(estado, hoje), [estado, hoje])
  const filtroProducao = React.useMemo(() => filtroDaProducao(estado, hoje), [estado, hoje])
  const qs = React.useMemo(() => escreverFiltro(estado), [estado])
  const definir = React.useCallback(
    (parcial: Partial<EstadoPeriodo>) => {
      // mantém os parâmetros próprios da página (categoria, fornecedor, status)
      const q = new URLSearchParams(params.toString())
      CHAVES_FILTRO.forEach((k) => q.delete(k))
      new URLSearchParams(escreverFiltro({ ...estado, ...parcial })).forEach((v, k) => q.set(k, v))
      router.replace(`${pathname}?${q.toString()}`, { scroll: false })
    },
    [estado, params, pathname, router],
  )
  const link = React.useCallback((href: string, extra?: Record<string, string | undefined>) => linkComFiltro(qs, href, extra), [qs])
  const delta = React.useCallback<typeof deltaStat>((...args) => (estado.tipo === 'acumulado' ? undefined : deltaStat(...args)), [estado.tipo])
  return { estado, definir, filtro, filtroProducao, qs, link, rotulo: rotuloDoTipo(estado), emAndamento: intervaloDoPeriodo(estado, hoje).em_andamento, delta }
}

/** Junta o filtro atual ao href; parâmetros do href e extras prevalecem; extra vazio remove. */
export function linkComFiltro(qs: string, href: string, extra?: Record<string, string | undefined>): string {
  const [caminho, query] = href.split('?') as [string, string | undefined]
  const q = new URLSearchParams(qs)
  if (query) new URLSearchParams(query).forEach((v, k) => q.set(k, v))
  if (extra) for (const [k, v] of Object.entries(extra)) (v ? q.set(k, v) : q.delete(k))
  const final = q.toString()
  return final ? `${caminho}?${final}` : caminho
}

/** useSearchParams exige um limite de Suspense nas páginas estáticas do Next. */
export function AnaliseFiltroProvider({ children }: { children: React.ReactNode }) {
  return <React.Suspense fallback={null}>{children}</React.Suspense>
}

const ROTULO_COMPARAR: Record<TipoComparacao, string> = { anterior: 'Período anterior', ano_anterior: 'Mesmo período do ano anterior' }

/** Dados mínimos para o resumo da barra de filtros (análise financeira ou produção). */
type DadosFiltro = Pick<AnaliseFinanceira, 'filtro' | 'empresa'> & { comparacao: { inicio: string; fim: string }; opcoes?: AnaliseFinanceira['opcoes'] & { funcoes?: string[] } }

/** Barra de filtros. `compacto` (painel) mostra só o período; `fixo` esconde a dimensão definida pela página. */
export function FiltrosAnalise({ dados, fixo, compacto }: { dados?: DadosFiltro; fixo?: 'obra' | 'funcionario'; compacto?: boolean }) {
  const { estado, definir, rotulo, emAndamento } = useFiltroAnalise()
  const hoje = hojeISO()
  const tipoSel = (
    <Campo rotulo="Período">
      <Select value={estado.tipo} onChange={(e) => definir({ tipo: e.target.value as TipoPeriodo })} className="h-9">
        {TIPOS_PERIODO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
      </Select>
    </Campo>
  )
  const comAno = estado.tipo === 'mensal' || estado.tipo === 'trimestral' || estado.tipo === 'semestral' || estado.tipo === 'anual'
  const acumulado = estado.tipo === 'acumulado'
  const anoSel = comAno && (
    <Campo rotulo="Ano">
      <Select value={estado.ano} onChange={(e) => definir({ ano: Number(e.target.value) })} className="h-9">
        {anosDoSeletor(hoje).map((a) => <option key={a} value={a}>{a}</option>)}
      </Select>
    </Campo>
  )
  const parteSel =
    estado.tipo === 'diario' || estado.tipo === 'semanal' ? (
      <Campo rotulo={estado.tipo === 'diario' ? 'Dia' : 'Semana que contém o dia'}>
        <Input type="date" value={estado.dia} max={hoje} onChange={(e) => e.target.value && e.target.value <= hoje && definir({ dia: e.target.value })} className="h-9" />
      </Campo>
    ) : estado.tipo === 'mensal' ? (
      <Campo rotulo="Mês">
        <Select value={estado.mes} onChange={(e) => definir({ mes: Number(e.target.value) })} className="h-9">
          {MESES_NOME.map((m, i) => <option key={m} value={i + 1}>{m[0]!.toUpperCase() + m.slice(1)}</option>)}
        </Select>
      </Campo>
    ) : estado.tipo === 'trimestral' ? (
      <Campo rotulo="Trimestre">
        <Select value={estado.trimestre} onChange={(e) => definir({ trimestre: Number(e.target.value) })} className="h-9">
          {[1, 2, 3, 4].map((t) => <option key={t} value={t}>{t}º trimestre</option>)}
        </Select>
      </Campo>
    ) : estado.tipo === 'semestral' ? (
      <Campo rotulo="Semestre">
        <Select value={estado.semestre} onChange={(e) => definir({ semestre: Number(e.target.value) })} className="h-9">
          <option value={1}>1º semestre</option>
          <option value={2}>2º semestre</option>
        </Select>
      </Campo>
    ) : null
  const datas = estado.tipo === 'personalizado' && (
    <>
      <Campo rotulo="De">
        <Input type="date" value={estado.de} max={estado.ate} onChange={(e) => e.target.value && e.target.value <= estado.ate && definir({ de: e.target.value })} className="h-9" />
      </Campo>
      <Campo rotulo="Até">
        <Input type="date" value={estado.ate} min={estado.de} onChange={(e) => e.target.value && e.target.value >= estado.de && definir({ ate: e.target.value })} className="h-9" />
      </Campo>
    </>
  )
  const compararSel = !acumulado && (
    <Campo rotulo="Comparar com">
      <Select value={estado.comparar} onChange={(e) => definir({ comparar: e.target.value as TipoComparacao })} className="h-9">
        {(Object.keys(ROTULO_COMPARAR) as TipoComparacao[]).map((k) => <option key={k} value={k}>{ROTULO_COMPARAR[k]}</option>)}
      </Select>
    </Campo>
  )
  return (
    <div className={cn('mb-5 rounded-xl border border-zinc-200 bg-white p-4 shadow-card', compacto && 'mb-4 p-3')}>
      <div className={cn('grid grid-cols-2 gap-3', compacto ? 'lg:grid-cols-4' : 'lg:grid-cols-3 xl:grid-cols-6')}>
        {tipoSel}
        {anoSel}
        {parteSel}
        {datas}
        {compararSel}
        {!compacto && fixo !== 'obra' && (
          <Campo rotulo="Obra">
            <Select value={estado.obra_id} onChange={(e) => definir({ obra_id: e.target.value })} className="h-9">
              <option value="">Todas as obras</option>
              {dados?.opcoes?.obras.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}
            </Select>
          </Campo>
        )}
        {!compacto && fixo !== 'funcionario' && dados?.opcoes?.funcoes && (
          <Campo rotulo="Função">
            <Select value={estado.funcao} onChange={(e) => definir({ funcao: e.target.value, funcionario_id: '' })} className="h-9">
              <option value="">Todas as funções</option>
              {dados.opcoes.funcoes.map((f) => <option key={f} value={f}>{f}</option>)}
            </Select>
          </Campo>
        )}
        {!compacto && fixo !== 'funcionario' && (
          <Campo rotulo="Funcionário">
            <Select value={estado.funcionario_id} onChange={(e) => definir({ funcionario_id: e.target.value })} className="h-9">
              <option value="">Todos os funcionários</option>
              {dados?.opcoes?.funcionarios.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
            </Select>
          </Campo>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600">
        <span>
          <strong className="text-zinc-900">{rotulo[0]!.toUpperCase() + rotulo.slice(1)}</strong>
          {dados && <> · {dataCurta(dados.filtro.inicio)} a {dataCurta(dados.filtro.fim)}</>}
          {emAndamento && <span className="text-zinc-500"> (em andamento: dados até hoje)</span>}
        </span>
        {dados && !acumulado && <span>Comparado com {dataCurta(dados.comparacao.inicio)} a {dataCurta(dados.comparacao.fim)}</span>}
        {acumulado && <span>Desde a primeira produção do recorte; sem período de comparação.</span>}
        {dados && <span>Empresa: {dados.empresa.nome}</span>}
        {!compacto && (estado.obra_id || estado.funcionario_id || estado.funcao) && (
          <button type="button" className="font-semibold text-brand-700 hover:underline" onClick={() => definir({ obra_id: '', funcionario_id: '', funcao: '' })}>
            Limpar {estado.funcao ? 'obra, função e funcionário' : 'obra e funcionário'}
          </button>
        )}
      </div>
    </div>
  )
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-medium text-zinc-600">{rotulo}</span>
      {children}
    </label>
  )
}

// ── Navegação e avisos ───────────────────────────────────────────────────────

/** Topo das páginas de detalhamento: volta ao relatório de origem mantendo o filtro. */
export function CabecalhoDetalhe({ titulo, descricao, voltar = '/financeiro/analise', rotuloVoltar = 'Visão geral' }: { titulo: string; descricao?: string; voltar?: string; rotuloVoltar?: string }) {
  const { link } = useFiltroAnalise()
  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
      <Button asChild variant="ghost" size="sm" className="self-start">
        <Link href={link(voltar)} aria-label={`Voltar para ${rotuloVoltar}`}>
          <ArrowLeft size={16} aria-hidden /> {rotuloVoltar}
        </Link>
      </Button>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold text-zinc-900">{titulo}</h2>
        {descricao && <p className="mt-0.5 text-sm text-zinc-600">{descricao}</p>}
      </div>
    </div>
  )
}

export function StatusDespesa({ status }: { status: 'paga' | 'a_pagar' | 'atrasada' }) {
  return status === 'paga' ? <Badge tone="success">Paga</Badge> : status === 'atrasada' ? <Badge tone="danger">Atrasada</Badge> : <Badge tone="warning">A pagar</Badge>
}

/** Parâmetro próprio da página (fora do filtro), ex.: ?cat=administrativa. */
export function useParametro(chave: string): string {
  return useSearchParams().get(chave) ?? ''
}

export function AbasAnalise() {
  const { qs } = useFiltroAnalise()
  return (
    <NavTabs
      query={qs}
      className="mb-5"
      itens={[
        { href: '/financeiro/analise', label: 'Visão geral', exact: true },
        { href: '/financeiro/analise/obras', label: 'Rentabilidade por obra' },
        { href: '/financeiro/analise/funcionarios', label: 'Rentabilidade por funcionário' },
        { href: '/financeiro/analise/pagamentos', label: 'Pagamentos' },
        { href: '/financeiro/analise/despesas', label: 'Despesas' },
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

export function deltaStat(atual: number, anterior: number, inverter = false, comparar: TipoComparacao = 'anterior') {
  const v = variacao(atual, anterior)
  return v === undefined ? undefined : { valor: v, rotulo: comparar === 'ano_anterior' ? 'vs. mesmo período do ano anterior' : 'vs. período anterior', inverter }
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
