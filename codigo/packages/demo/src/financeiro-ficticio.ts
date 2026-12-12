// Lançamentos financeiros FICTÍCIOS da demonstração: faturas ao cliente,
// custos de materiais e outros custos diretos por obra, despesas operacionais
// da empresa. Gerados de forma determinística a partir das medições da base
// fictícia (nada é guardado: corrigir ou aprovar uma medição na demo muda os
// números na hora). Nunca são misturados a dados reais: só a fonte do modo demo
// importa este arquivo.
import type { DespesaOperacional, EntradaAnalise, FaturaCliente } from './analise-financeira'
import { centavos, medicaoVigente } from './analise-financeira'
import { addDays, parseISODate, toISODate } from './dates'
import type { LancamentoCusto } from '@brain-master/contracts'
import type { DemoDB } from './types'

/** Participação fictícia de materiais e outros custos diretos sobre a receita medida da obra. */
const TAXAS: Record<string, { material: number; outros: number; outrosDescricao: string }> = {
  'obra-acacias': { material: 0.18, outros: 0.05, outrosDescricao: 'Locação de betoneira e andaimes' },
  'obra-mirante': { material: 0.21, outros: 0.07, outrosDescricao: 'Locação de grua e escoramento' },
  'obra-galpao': { material: 0.24, outros: 0.06, outrosDescricao: 'Locação de plataforma elevatória' },
  'obra-escola': { material: 0.15, outros: 0.05, outrosDescricao: 'Transporte de equipe e EPI' },
  'obra-serena': { material: 0.17, outros: 0.06, outrosDescricao: 'Locação de andaimes' },
  'obra-clinica': { material: 0.12, outros: 0.04, outrosDescricao: 'Caçamba e retirada de entulho' },
}
const TAXA_PADRAO = { material: 0.18, outros: 0.05, outrosDescricao: 'Outros custos diretos' }

/** Variação mês a mês, para os custos não serem uma fração fixa da receita. */
const VARIACAO = [1.06, 0.93, 1.02, 0.97, 1.09, 0.95]

/** Obra com fatura em atraso (cliente pausou a obra). */
const INADIMPLENTES = new Set(['obra-serena'])

const DESPESAS_MENSAIS: Array<{ dia: number; descricao: string; valor: number }> = [
  { dia: 5, descricao: 'Escritório, aluguel e administrativo', valor: 9800 },
  { dia: 10, descricao: 'Contabilidade e assessoria jurídica', valor: 3200 },
  { dia: 15, descricao: 'Veículos de apoio e combustível', valor: 4300 },
  { dia: 20, descricao: 'Sistemas, telefonia e internet', valor: 1150 },
]

const mesDe = (iso: string) => `${iso.slice(0, 7)}-01`
const diaDoMes = (mes: string, dia: number) => {
  const d = parseISODate(mes)
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  return toISODate(new Date(d.getFullYear(), d.getMonth(), Math.min(dia, ultimo)))
}
const proximoMes = (mes: string) => {
  const d = parseISODate(mes)
  return toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 1))
}

export function gerarFinanceiroFicticio(db: DemoDB, hoje: string): Pick<EntradaAnalise, 'custos' | 'despesas' | 'faturas'> {
  const vigentes = db.medicoes.filter(medicaoVigente)

  // receita medida por obra e mês (centavos)
  const porObraMes = new Map<string, Map<string, number>>()
  for (const m of vigentes) {
    const mapa = porObraMes.get(m.obra_id) ?? new Map<string, number>()
    const mes = mesDe(m.data)
    mapa.set(mes, (mapa.get(mes) ?? 0) + centavos(m.valor_cobranca_calculado))
    porObraMes.set(m.obra_id, mapa)
  }

  const mesAtual = mesDe(hoje)
  const custos: Omit<LancamentoCusto, 'obra'>[] = []
  const faturas: FaturaCliente[] = []

  porObraMes.forEach((meses, obraId) => {
    const taxa = TAXAS[obraId] ?? TAXA_PADRAO
    const material = db.materiais.find((x) => x.obra_id === obraId)?.nome
    const ordenados = Array.from(meses.keys()).sort()
    ordenados.forEach((mes, i) => {
      const receita = meses.get(mes) ?? 0
      const v = VARIACAO[i % VARIACAO.length]!
      const data = mes === mesAtual && diaDoMes(mes, 15) > hoje ? hoje : diaDoMes(mes, 15)
      custos.push({ id: `custo-${obraId}-${mes}-mat`, data, obra_id: obraId, categoria: 'material', descricao: material ? `Materiais (${material} e outros)` : 'Materiais de consumo', valor: Math.round(receita * taxa.material * v) / 100 })
      custos.push({ id: `custo-${obraId}-${mes}-out`, data, obra_id: obraId, categoria: 'outros', descricao: taxa.outrosDescricao, valor: Math.round(receita * taxa.outros * (2 - v)) / 100 })

      // fatura do mês medido: emitida no dia 5 do mês seguinte, recebida 28 dias depois
      if (mes >= mesAtual) return
      const emitida = diaDoMes(proximoMes(mes), 5)
      if (emitida > hoje) return
      const recebida = addDays(emitida, 28)
      const atrasada = INADIMPLENTES.has(obraId) && i === ordenados.length - 1
      faturas.push({ id: `fat-${obraId}-${mes}`, obra_id: obraId, competencia: mes, emitida_em: emitida, valor: receita / 100, recebida_em: !atrasada && recebida <= hoje ? recebida : undefined })
    })
  })

  // despesas operacionais desde o primeiro mês da base fictícia
  const primeiro = vigentes.reduce((min, m) => (m.data < min ? m.data : min), hoje)
  const despesas: DespesaOperacional[] = []
  for (let mes = mesDe(primeiro); mes <= mesAtual; mes = proximoMes(mes)) {
    for (const d of DESPESAS_MENSAIS) {
      const data = diaDoMes(mes, d.dia)
      if (data <= hoje) despesas.push({ id: `desp-${mes}-${d.dia}`, data, descricao: d.descricao, valor: d.valor })
    }
  }

  return { custos, despesas, faturas }
}
