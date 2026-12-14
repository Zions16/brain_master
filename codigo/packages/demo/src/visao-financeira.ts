// Preparação dos dados de AnaliseFinanceira para os gráficos (cascata, mapa de blocos,
// composição, status de pagamento e evolução por obra). Nada é recalculado: só se
// reorganiza o resumo já calculado, e cada função confere que os totais fecham.
import type { AnaliseFinanceira, CategoriaDespesa, PainelDespesas, ResumoFinanceiro } from '@brain-master/contracts'

const c = (v: number) => Math.round(v * 100)
const r = (cents: number) => cents / 100

// ── Cascata do resultado ─────────────────────────────────────────────────────

export type ChaveCascata = 'receita' | 'mao_obra' | 'materiais' | 'outros' | 'lucro_bruto' | 'administrativas' | 'operacionais' | 'resultado'

export interface DegrauCascata {
  chave: ChaveCascata
  rotulo: string
  /** total: começa em zero; deducao: desconta do saldo anterior */
  tipo: 'total' | 'deducao'
  /** valor do componente (deduções positivas = quanto descontam) */
  valor: number
  /** saldo antes e depois deste degrau */
  de: number
  ate: number
}

/**
 * Receita medida → custos diretos → lucro bruto → despesas → resultado antes dos impostos.
 * Os saldos intermediários vêm da subtração em centavos; `confere` diz se batem com o resumo.
 * Impostos não entram (RN-066).
 */
export function degrausCascata(s: ResumoFinanceiro): { degraus: DegrauCascata[]; confere: boolean } {
  const receita = c(s.receita_medida)
  const passos: Array<{ chave: ChaveCascata; rotulo: string; valor: number }> = [
    { chave: 'mao_obra', rotulo: 'Mão de obra', valor: c(s.custo_mao_obra) },
    { chave: 'materiais', rotulo: 'Materiais', valor: c(s.custo_materiais) },
    { chave: 'outros', rotulo: 'Outros custos diretos', valor: c(s.custo_outros_diretos) },
  ]
  const degraus: DegrauCascata[] = [{ chave: 'receita', rotulo: 'Receita medida', tipo: 'total', valor: r(receita), de: 0, ate: r(receita) }]
  let saldo = receita
  for (const p of passos) {
    degraus.push({ chave: p.chave, rotulo: p.rotulo, tipo: 'deducao', valor: r(p.valor), de: r(saldo), ate: r(saldo - p.valor) })
    saldo -= p.valor
  }
  const bruto = saldo
  degraus.push({ chave: 'lucro_bruto', rotulo: 'Lucro bruto', tipo: 'total', valor: r(bruto), de: 0, ate: r(bruto) })
  for (const p of [
    { chave: 'administrativas' as const, rotulo: 'Despesas administrativas', valor: c(s.despesas_administrativas) },
    { chave: 'operacionais' as const, rotulo: 'Despesas operacionais', valor: c(s.despesas_operacionais) },
  ]) {
    degraus.push({ chave: p.chave, rotulo: p.rotulo, tipo: 'deducao', valor: r(p.valor), de: r(saldo), ate: r(saldo - p.valor) })
    saldo -= p.valor
  }
  degraus.push({ chave: 'resultado', rotulo: 'Resultado antes dos impostos', tipo: 'total', valor: r(saldo), de: 0, ate: r(saldo) })
  const confere = bruto === c(s.lucro_bruto) && saldo === c(s.resultado_antes_impostos) && c(s.custos_diretos) === passos.reduce((t, p) => t + p.valor, 0)
  return { degraus, confere }
}

// ── Mapa de blocos das despesas ──────────────────────────────────────────────

export const ROTULO_CATEGORIA: Record<CategoriaDespesa, string> = { administrativa: 'Administrativas', operacional: 'Operacionais' }

export interface BlocoDespesa {
  categoria: CategoriaDespesa
  rotulo: string
  valor: number
  filhos: Array<{ subcategoria: string; valor: number; qtd: number }>
}

/** Categoria → subcategoria. A soma dos blocos é o total do painel (sem valor repetido). */
export function blocosDespesas(p: PainelDespesas): { blocos: BlocoDespesa[]; total: number; confere: boolean } {
  const blocos: BlocoDespesa[] = (['administrativa', 'operacional'] as CategoriaDespesa[])
    .map((cat) => {
      const filhos = p.por_subcategoria
        .filter((s) => s.categoria === cat && s.valor > 0)
        .map((s) => ({ subcategoria: s.rotulo, valor: s.valor, qtd: s.qtd }))
        .sort((a, b) => b.valor - a.valor)
      return { categoria: cat, rotulo: ROTULO_CATEGORIA[cat], valor: r(filhos.reduce((t, f) => t + c(f.valor), 0)), filhos }
    })
    .filter((b) => b.filhos.length > 0)
  const total = r(blocos.reduce((t, b) => t + c(b.valor), 0))
  return { blocos, total, confere: c(total) === c(p.total) }
}

// ── Composição dos custos diretos ────────────────────────────────────────────

export type CategoriaCusto = 'mao-de-obra' | 'materiais' | 'outros'

export function composicaoCustos(s: Pick<ResumoFinanceiro, 'custo_mao_obra' | 'custo_materiais' | 'custo_outros_diretos' | 'custos_diretos'>): { partes: Array<{ chave: CategoriaCusto; rotulo: string; valor: number }>; confere: boolean } {
  const partes = [
    { chave: 'mao-de-obra' as const, rotulo: 'Mão de obra', valor: s.custo_mao_obra },
    { chave: 'materiais' as const, rotulo: 'Materiais', valor: s.custo_materiais },
    { chave: 'outros' as const, rotulo: 'Outros custos diretos', valor: s.custo_outros_diretos },
  ]
  return { partes, confere: partes.reduce((t, p) => t + c(p.valor), 0) === c(s.custos_diretos) }
}

// ── Pagamentos por status ────────────────────────────────────────────────────

export interface StatusPagamentos {
  pago: { valor: number; qtd: number }
  pendente: { valor: number; qtd: number }
  /** pagamentos de produção não têm vencimento na base: atraso não é calculado */
  atrasado: null
  total: number
  confere: boolean
}

export function pagamentosPorStatus(p: AnaliseFinanceira['pagamentos']): StatusPagamentos {
  const pago = p.historico.filter((h) => h.status === 'realizado')
  const pend = p.historico.filter((h) => h.status === 'pendente')
  const soma = (l: typeof pago) => l.reduce((t, h) => t + c(h.valor), 0)
  const total = soma(pago) + soma(pend)
  return {
    pago: { valor: r(soma(pago)), qtd: pago.length },
    pendente: { valor: r(soma(pend)), qtd: pend.length },
    atrasado: null,
    total: r(total),
    confere: soma(pago) === c(p.total_pago) && soma(pend) === c(p.total_pendente),
  }
}

// ── Evolução por obra ────────────────────────────────────────────────────────

/** Linhas para gráfico: uma por mês, uma coluna por obra (lucro bruto), mais o rótulo do mês. */
export function evolucaoPorObra(a: Pick<AnaliseFinanceira, 'mensal' | 'mensal_obras' | 'obras'>, campo: 'lucro_bruto' | 'receita_medida' | 'custos_diretos' = 'lucro_bruto'): {
  linhas: Array<Record<string, string | number>>
  obras: Array<{ obra_id: string; obra: string }>
  confere: boolean
} {
  const obras = a.obras.map((o) => ({ obra_id: o.obra_id, obra: o.obra }))
  let confere = true
  const linhas = a.mensal.map((m) => {
    const linha: Record<string, string | number> = { mes: m.mes, rotulo: m.parcial ? `${m.rotulo}*` : m.rotulo }
    let soma = 0
    for (const o of obras) {
      const v = a.mensal_obras.find((x) => x.mes === m.mes && x.obra_id === o.obra_id)?.[campo] ?? 0
      linha[o.obra_id] = v
      soma += c(v)
    }
    // com todas as obras do escopo listadas, a soma por mês fecha com a série da empresa
    if (obras.length === new Set(a.mensal_obras.map((x) => x.obra_id)).size && soma !== c(m[campo])) confere = false
    return linha
  })
  return { linhas, obras, confere }
}
