// Sugestões de registros para a tela de revisão (ADR-011). NADA é gravado aqui.
// Hierarquia preservada: obra → contrato → local (bloco) → item; o boletim aponta para os itens.
// Destinos refletem o modelo proposto em docs/CENTRAL_IMPORTACAO_PROPOSTAS.md (seção 7).
import type { Confianca, Origem } from '../tipos'
import { centavos, textoCentavos } from '../decimal'
import type { BoletimExtraido, ValorOrigem } from './extrair'
import type { ResultadoValidacao } from './validar'

export type Destino =
  | 'obra'
  | 'cliente'
  | 'contrato'
  | 'contrato_composicao'
  | 'local'
  | 'contrato_item'
  | 'boletim_medicao'
  | 'boletim_item'

export type ValorRegistro = string | number | boolean | null

export interface RegistroSugerido {
  destino: Destino
  /** Chave natural (sem IDs): usada para associar a registros existentes e detectar duplicidade. */
  chave: string
  dados: Record<string, ValorRegistro>
  origem: Origem[]
  confianca: Confianca
  /** O que o usuário precisa resolver antes da aprovação. */
  pendencias: string[]
  /** Valores contratuais/financeiros exigem confirmação explícita na aprovação. */
  financeiro: boolean
}

function origemDe(aba: string, v: ValorOrigem | undefined): Origem[] {
  return v ? [{ aba, celula: v.ref, ...(v.formula ? { formula: v.formula } : {}) }] : []
}

function texto(v: ValorOrigem | undefined): string | null {
  if (!v || v.valor === null || v.valor === '') return null
  return v.valor instanceof Date ? v.valor.toISOString().slice(0, 10) : String(v.valor).trim()
}

function dinheiro(v: ValorOrigem | null | undefined): string | null {
  return v && typeof v.valor === 'number' ? textoCentavos(centavos(v.valor)) : null
}

export function mapearBoletim(b: BoletimExtraido, v: ResultadoValidacao, nomeArquivo: string): RegistroSugerido[] {
  const aba = b.aba
  const cab = b.cabecalho
  const registros: RegistroSugerido[] = []
  const sugestaoObra = nomeArquivo.replace(/\.[^.]+$/, '').trim()

  registros.push({
    destino: 'obra',
    chave: 'obra',
    dados: { nome: texto(cab.obra), sugestao_nome: cab.obra ? null : sugestaoObra },
    origem: cab.obra ? origemDe(aba, cab.obra) : [],
    confianca: cab.obra ? 'alta' : 'baixa',
    pendencias: cab.obra ? [] : ['Escolher uma obra existente ou confirmar o nome da obra.'],
    financeiro: false,
  })
  registros.push({
    destino: 'cliente',
    chave: 'cliente',
    dados: { razao_social: texto(cab.contratante) },
    origem: origemDe(aba, cab.contratante),
    confianca: cab.contratante ? 'media' : 'baixa',
    pendencias: cab.contratante ? ['Confirmar se é um cliente já cadastrado (por CNPJ).'] : ['Escolher o cliente (contratante).'],
    financeiro: false,
  })

  const total = b.composicao.resumo.find((r) => /^TOTAL/i.test(r.rotulo.trim()))
  registros.push({
    destino: 'contrato',
    chave: `contrato|${texto(cab.contrato) ?? texto(cab.pedido) ?? 'sem-numero'}`,
    dados: {
      numero: texto(cab.contrato),
      numero_pedido: texto(cab.pedido),
      valor_global: dinheiro(total?.valor),
      valor_mao_obra_informado: dinheiro(cab.valor_contrato),
      valor_itens_calculado: v.totais.valorContratado,
    },
    origem: [...origemDe(aba, cab.valor_contrato), ...origemDe(aba, total?.valor ?? undefined)],
    confianca: 'media',
    pendencias: [
      ...(cab.contrato ? [] : ['A planilha não traz número de contrato: informar ou deixar em branco.']),
      ...(cab.pedido ? [] : ['Pedido não informado na planilha.']),
    ],
    financeiro: true,
  })

  for (const r of b.composicao.resumo) {
    registros.push({
      destino: 'contrato_composicao',
      chave: `composicao|${r.rotulo.trim().toUpperCase()}`,
      dados: {
        descricao: r.rotulo.trim(),
        valor: dinheiro(r.valor),
        percentual: r.percentual && typeof r.percentual.valor === 'number' ? r.percentual.valor : null,
      },
      origem: [...origemDe(aba, r.valor ?? undefined), ...origemDe(aba, r.percentual ?? undefined)],
      confianca: 'media',
      pendencias: ['Composição contratual: fica como informação do contrato, não vira custo nem preço de venda.'],
      financeiro: true,
    })
  }

  for (const local of b.locais) {
    registros.push({
      destino: 'local',
      chave: `local|${local.nome.toUpperCase()}`,
      dados: { nome: local.nome, tipo: local.tipo, ordem: b.locais.indexOf(local) + 1 },
      origem: [{ aba, celula: local.ref }],
      confianca: 'alta',
      pendencias: [],
      financeiro: false,
    })
  }

  for (const item of v.itens) {
    const chaveItem = `item|${(item.local ?? '').toUpperCase()}|${item.codigo ?? item.descricao.toUpperCase()}`
    const pendencias: string[] = []
    if (!item.unidade.codigo) pendencias.push(`Unidade "${item.unidade.original}" não reconhecida.`)
    else if (!item.unidade.cadastradaNoSistema) pendencias.push(`Cadastrar a unidade ${item.unidade.codigo} no sistema.`)
    registros.push({
      destino: 'contrato_item',
      chave: chaveItem,
      dados: {
        local: item.local,
        codigo_origem: item.codigo,
        descricao: item.descricao,
        unidade: item.unidade.codigo,
        unidade_original: item.unidade.original,
        quantidade_contratada: item.quantidadeContratada,
        preco_unitario: item.precoUnitario,
        valor_contratado: item.calculado.valorContratado,
      },
      origem: item.origem,
      confianca: item.unidade.codigo && item.precoUnitario && item.quantidadeContratada ? 'alta' : 'baixa',
      pendencias,
      financeiro: true,
    })
  }

  registros.push({
    destino: 'boletim_medicao',
    chave: `boletim|${texto(cab.numero_medicao) ?? '?'}|${v.periodo.inicio ?? '?'}|${v.periodo.fim ?? '?'}`,
    dados: {
      numero: texto(cab.numero_medicao),
      periodo_inicio: v.periodo.inicio,
      periodo_fim: v.periodo.fim,
      periodo_ano_inferido: v.periodo.anoInferido,
      data: v.dataMedicao,
      valor_periodo: v.totais.valorPeriodo,
      valor_acumulado: v.totais.valorAcumuladoAtual,
      saldo_financeiro: v.totais.saldoFinanceiro,
      dados_nf: b.dadosNotaFiscal.length ? JSON.stringify(b.dadosNotaFiscal.map((d) => ({ rotulo: d.rotulo, valor: texto(d) }))) : null,
    },
    origem: [...origemDe(aba, cab.numero_medicao), ...origemDe(aba, cab.periodo), ...origemDe(aba, cab.data_medicao)],
    confianca: v.periodo.anoInferido ? 'media' : 'alta',
    pendencias: [
      ...(v.periodo.anoInferido ? ['Confirmar o ano do período.'] : []),
      'O boletim entra como "rascunho": aprovação do cliente e faturamento são etapas separadas.',
    ],
    financeiro: true,
  })

  for (const item of v.itens) {
    if (item.qtdPeriodo === '0.000000' && item.qtdAcumuladaAnterior === '0.000000') continue
    registros.push({
      destino: 'boletim_item',
      chave: `boletim_item|${(item.local ?? '').toUpperCase()}|${item.codigo ?? item.descricao.toUpperCase()}`,
      dados: {
        local: item.local,
        codigo_origem: item.codigo,
        qtd_acumulada_anterior: item.qtdAcumuladaAnterior,
        qtd_periodo: item.qtdPeriodo,
        valor_periodo: item.calculado.valorPeriodo,
      },
      origem: item.origem,
      confianca: 'media',
      pendencias: [],
      financeiro: true,
    })
  }
  return registros
}
