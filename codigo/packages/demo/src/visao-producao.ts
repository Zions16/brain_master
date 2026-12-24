// Preparação dos dados de RentabilidadeProducao para gráficos e tabelas (RN-071).
// Nada aqui calcula produção, custo ou margem de novo: só reorganiza o que
// calcularRentabilidadeProducao devolveu, para que todas as visualizações leiam a mesma base.
import type { GrupoFuncao, PontoProducao, ProducaoFuncionario } from '@brain-master/contracts'

const c = (v: number) => Math.round(v * 100)

// ── Ranking ──────────────────────────────────────────────────────────────────

export type OrdemRanking = 'margem' | 'contribuicao' | 'producao' | 'produtividade' | 'custo_unidade' | 'variacao'

export const ORDENS_RANKING: Array<{ value: OrdemRanking; label: string }> = [
  { value: 'contribuicao', label: 'Contribuição (R$)' },
  { value: 'margem', label: 'Margem (%)' },
  { value: 'producao', label: 'Produção (R$)' },
  { value: 'produtividade', label: 'Produção por dia trabalhado' },
  { value: 'custo_unidade', label: 'Custo por unidade (mesma unidade)' },
  { value: 'variacao', label: 'Evolução da margem' },
]

export function lerOrdem(v: string | null | undefined): OrdemRanking {
  return ORDENS_RANKING.some((o) => o.value === v) ? (v as OrdemRanking) : 'contribuicao'
}

/** Produção por dia com produção (R$/dia), 2 casas. null sem dias. */
export function producaoPorDia(f: Pick<ProducaoFuncionario, 'producao' | 'dias_com_producao'>): number | null {
  return f.dias_com_producao > 0 ? Math.round((f.producao / f.dias_com_producao) * 100) / 100 : null
}

/**
 * Custo por unidade da pessoa, só quando toda a produção dela está numa única unidade
 * (somar m² com metro não tem sentido). null caso contrário.
 */
export function custoPorUnidade(f: Pick<ProducaoFuncionario, 'custo_incorrido' | 'quantidades'>): { valor: number; unidade: string } | null {
  if (f.quantidades.length !== 1) return null
  const q = f.quantidades[0]!
  return q.quantidade > 0 ? { valor: Math.round((f.custo_incorrido / q.quantidade) * 100) / 100, unidade: q.unidade } : null
}

function valorDaOrdem(f: ProducaoFuncionario, ordem: OrdemRanking): number | null {
  switch (ordem) {
    case 'margem':
      return f.margem
    case 'contribuicao':
      return f.contribuicao
    case 'producao':
      return f.producao
    case 'produtividade':
      return producaoPorDia(f)
    case 'custo_unidade': {
      const cu = custoPorUnidade(f)
      return cu ? -cu.valor : null // menor custo por unidade primeiro
    }
    case 'variacao':
      return f.variacao_margem
  }
}

/** Ordena do melhor para o pior; quem não tem o indicador vai para o fim (não vira zero). */
export function ordenarRanking(lista: ProducaoFuncionario[], ordem: OrdemRanking): ProducaoFuncionario[] {
  return [...lista].sort((a, b) => {
    const va = valorDaOrdem(a, ordem)
    const vb = valorDaOrdem(b, ordem)
    if (va === null && vb === null) return a.nome.localeCompare(b.nome, 'pt-BR')
    if (va === null) return 1
    if (vb === null) return -1
    return vb - va || a.nome.localeCompare(b.nome, 'pt-BR')
  })
}

/** Diferença, em pontos percentuais, entre a margem da pessoa e a da função dela. */
export function difMargemFuncao(f: ProducaoFuncionario, porFuncao: GrupoFuncao[]): number | null {
  const g = porFuncao.find((x) => x.funcao === f.funcao)
  if (!g || g.margem === null || f.margem === null || g.funcionarios < 2) return null
  return Math.round((f.margem - g.margem) * 10) / 10
}

// ── Visualizações alternáveis (mesma base) ───────────────────────────────────

export type Visualizacao = 'barras' | 'dispersao' | 'rosca' | 'tabela'

export const VISUALIZACOES: Array<{ value: Visualizacao; label: string }> = [
  { value: 'barras', label: 'Barras' },
  { value: 'dispersao', label: 'Dispersão' },
  { value: 'rosca', label: 'Rosca' },
  { value: 'tabela', label: 'Tabela' },
]

export function lerVisualizacao(v: string | null | undefined): Visualizacao {
  return VISUALIZACOES.some((o) => o.value === v) ? (v as Visualizacao) : 'barras'
}

export interface LinhaVisao {
  funcionario_id: string
  nome: string
  funcao: string
  producao: number
  custo_incorrido: number
  contribuicao: number
  margem: number | null
  retorno_sobre_custo: number | null
}

/** A única base lida por barras, dispersão, rosca e tabela. */
export function linhasVisao(lista: ProducaoFuncionario[]): LinhaVisao[] {
  return lista.map((f) => ({
    funcionario_id: f.funcionario_id,
    nome: f.nome,
    funcao: f.funcao,
    producao: f.producao,
    custo_incorrido: f.custo_incorrido,
    contribuicao: f.contribuicao,
    margem: f.margem,
    retorno_sobre_custo: f.retorno_sobre_custo,
  }))
}

export function totaisVisao(linhas: Array<Pick<LinhaVisao, 'producao' | 'custo_incorrido' | 'contribuicao'>>) {
  const t = linhas.reduce((s, l) => ({ p: s.p + c(l.producao), c: s.c + c(l.custo_incorrido), k: s.k + c(l.contribuicao) }), { p: 0, c: 0, k: 0 })
  return { producao: t.p / 100, custo_incorrido: t.c / 100, contribuicao: t.k / 100 }
}

export interface Fatia {
  chave: string
  rotulo: string
  valor: number
  /** vazio na fatia "Outros" */
  funcionario_id?: string
  pessoas: number
}

/**
 * Participação na produção: as `max` maiores e o resto somado em "Outros" (rosca legível
 * com até 6 fatias). Produção negativa (estornos) não cabe numa rosca: vem em `fora`.
 */
export function fatiasParticipacao(linhas: LinhaVisao[], max = 5): { fatias: Fatia[]; fora: LinhaVisao[] } {
  const positivas = linhas.filter((l) => l.producao > 0).sort((a, b) => b.producao - a.producao || a.nome.localeCompare(b.nome, 'pt-BR'))
  const fora = linhas.filter((l) => l.producao < 0)
  const topo: Fatia[] = positivas.slice(0, max).map((l) => ({ chave: l.funcionario_id, rotulo: l.nome, valor: l.producao, funcionario_id: l.funcionario_id, pessoas: 1 }))
  const resto = positivas.slice(max)
  if (resto.length) topo.push({ chave: 'outros', rotulo: `Outros (${resto.length})`, valor: resto.reduce((s, l) => s + c(l.producao), 0) / 100, pessoas: resto.length })
  return { fatias: topo, fora }
}

// ── Composição por categoria de serviço (barras empilhadas) ─────────────────

/** Produção de cada pessoa por categoria de serviço. Categorias além de `maxCategorias` viram "Outras". */
export function empilhadoPorCategoria(lista: ProducaoFuncionario[], maxCategorias = 4): { categorias: string[]; linhas: Array<{ funcionario_id: string; nome: string; total: number; valores: Record<string, number> }> } {
  const totalCat = new Map<string, number>()
  for (const f of lista) for (const s of f.servicos) totalCat.set(s.categoria || 'Sem categoria', (totalCat.get(s.categoria || 'Sem categoria') ?? 0) + c(s.producao))
  const ordem = Array.from(totalCat.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR')).map(([k]) => k)
  const principais = ordem.slice(0, maxCategorias)
  const categorias = ordem.length > maxCategorias ? [...principais, 'Outras'] : principais
  const linhas = lista.map((f) => {
    const valores: Record<string, number> = Object.fromEntries(categorias.map((k) => [k, 0]))
    for (const s of f.servicos) {
      const cat = s.categoria || 'Sem categoria'
      const k = principais.includes(cat) ? cat : 'Outras'
      valores[k] = (valores[k]! * 100 + c(s.producao)) / 100
    }
    return { funcionario_id: f.funcionario_id, nome: f.nome, total: f.producao, valores }
  })
  return { categorias, linhas }
}

// ── Mapa de calor (dia da semana × semana) ───────────────────────────────────

export interface CelulaCalor {
  data: string
  producao: number
  medicoes: number
}

export const DIAS_SEMANA = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']

function diaDaSemanaSegunda(iso: string): number {
  const d = new Date(`${iso}T12:00:00`)
  return (d.getDay() + 6) % 7
}

function somarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Colunas = semanas (segunda a domingo); linhas = dias. Dias fora do período ficam null. */
export function matrizCalor(diario: CelulaCalor[]): { semanas: Array<{ inicio: string; dias: Array<CelulaCalor | null> }>; max: number } {
  if (!diario.length) return { semanas: [], max: 0 }
  const porData = new Map(diario.map((d) => [d.data, d]))
  const primeiro = diario[0]!.data
  const ultimo = diario[diario.length - 1]!.data
  const semanas: Array<{ inicio: string; dias: Array<CelulaCalor | null> }> = []
  for (let ini = somarDias(primeiro, -diaDaSemanaSegunda(primeiro)); ini <= ultimo; ini = somarDias(ini, 7)) {
    semanas.push({ inicio: ini, dias: Array.from({ length: 7 }, (_, i) => porData.get(somarDias(ini, i)) ?? null) })
  }
  return { semanas, max: diario.reduce((m, d) => Math.max(m, d.producao), 0) }
}

// ── Box plot ─────────────────────────────────────────────────────────────────

export interface ResumoCaixa {
  min: number
  q1: number
  mediana: number
  q3: number
  max: number
  n: number
}

/** Quartis por interpolação linear. Com menos de 5 amostras não há caixa (null). */
export function resumoCaixa(valores: number[]): ResumoCaixa | null {
  if (valores.length < 5) return null
  const v = [...valores].sort((a, b) => a - b)
  const q = (p: number) => {
    const pos = (v.length - 1) * p
    const i = Math.floor(pos)
    const r = v[i]! + (v[Math.min(i + 1, v.length - 1)]! - v[i]!) * (pos - i)
    return Math.round(r * 100) / 100
  }
  return { min: v[0]!, q1: q(0.25), mediana: q(0.5), q3: q(0.75), max: v[v.length - 1]!, n: v.length }
}

/**
 * Amostras da série de uma pessoa: produção de cada intervalo completo a partir da primeira
 * produção. Intervalos cortados pelo período (parcial) ficam fora para não puxar a caixa para baixo.
 */
export function amostrasDaSerie(serie: PontoProducao[], inicioParticipacao: string | null): number[] {
  if (!inicioParticipacao) return []
  return serie.filter((p) => !p.parcial && p.fim >= inicioParticipacao).map((p) => p.producao)
}

// ── Produtividade física (só dentro do mesmo serviço) ───────────────────────

export function servicosComparaveis(lista: ProducaoFuncionario[]): Array<{ servico_id: string; servico: string; obra: string; unidade: string; pessoas: number }> {
  const mapa = new Map<string, { servico_id: string; servico: string; obra: string; unidade: string; pessoas: Set<string> }>()
  for (const f of lista)
    for (const s of f.servicos) {
      const g = mapa.get(s.servico_id) ?? { servico_id: s.servico_id, servico: s.servico, obra: s.obra, unidade: s.unidade, pessoas: new Set<string>() }
      g.pessoas.add(f.funcionario_id)
      mapa.set(s.servico_id, g)
    }
  return Array.from(mapa.values())
    .filter((g) => g.pessoas.size >= 2)
    .map((g) => ({ servico_id: g.servico_id, servico: g.servico, obra: g.obra, unidade: g.unidade, pessoas: g.pessoas.size }))
    .sort((a, b) => b.pessoas - a.pessoas || a.servico.localeCompare(b.servico, 'pt-BR'))
}

export interface PontoProdutividade {
  funcionario_id: string
  nome: string
  funcao: string
  unidade: string
  quantidade: number
  dias: number
  quantidade_por_dia: number
  custo_por_unidade: number
  producao: number
}

/** Um ponto por pessoa que executou o serviço (mesma unidade por construção). */
export function pontosProdutividade(lista: ProducaoFuncionario[], servicoId: string): PontoProdutividade[] {
  const out: PontoProdutividade[] = []
  for (const f of lista) {
    const s = f.servicos.find((x) => x.servico_id === servicoId)
    if (!s || s.quantidade_por_dia === null || s.custo_por_unidade === null) continue
    out.push({ funcionario_id: f.funcionario_id, nome: f.nome, funcao: f.funcao, unidade: s.unidade, quantidade: s.quantidade, dias: s.dias_com_producao, quantidade_por_dia: s.quantidade_por_dia, custo_por_unidade: s.custo_por_unidade, producao: s.producao })
  }
  return out
}
