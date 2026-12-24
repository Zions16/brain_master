// Extração de um boletim de medição contratual a partir de uma Aba.
// Só extrai e localiza (com a célula de origem de cada valor); cálculo e conferência ficam em validar.ts.
import type { Aba, Alerta, Celula, Confianca, ValorCelula } from '../tipos'
import { celulaEm, indicePorLinha, mesclaQueContem, normalizar, numeroDe, temConteudo } from '../aba'
import { numeroParaColuna } from '../referencias'

export const CAMPOS_ITEM = [
  'item',
  'descricao',
  'unidade',
  'preco_unitario',
  'quantidade_contratada',
  'valor_contratado',
  'qtd_acumulada_anterior',
  'qtd_periodo',
  'qtd_acumulada_atual',
  'saldo_fisico',
  'valor_acumulado_anterior',
  'valor_periodo',
  'valor_acumulado_atual',
  'saldo_financeiro',
] as const
export type CampoItem = (typeof CAMPOS_ITEM)[number]

/** Campos que o usuário informa; os demais o sistema calcula. */
export const CAMPOS_ENTRADA = ['preco_unitario', 'quantidade_contratada', 'qtd_acumulada_anterior', 'qtd_periodo'] as const
export const CAMPOS_CALCULADOS = [
  'valor_contratado',
  'qtd_acumulada_atual',
  'saldo_fisico',
  'valor_acumulado_anterior',
  'valor_periodo',
  'valor_acumulado_atual',
  'saldo_financeiro',
] as const
export type CampoCalculado = (typeof CAMPOS_CALCULADOS)[number]

export const ROTULOS_CAMPOS: Record<CampoItem, string> = {
  item: 'Item',
  descricao: 'Descrição do serviço',
  unidade: 'Unidade',
  preco_unitario: 'Preço unitário',
  quantidade_contratada: 'Quantidade contratada',
  valor_contratado: 'Valor contratado',
  qtd_acumulada_anterior: 'Quantidade acumulada anterior',
  qtd_periodo: 'Quantidade do período',
  qtd_acumulada_atual: 'Quantidade acumulada atual',
  saldo_fisico: 'Saldo físico',
  valor_acumulado_anterior: 'Valor acumulado anterior',
  valor_periodo: 'Valor do período',
  valor_acumulado_atual: 'Valor acumulado atual',
  saldo_financeiro: 'Saldo financeiro',
}

const ESSENCIAIS: CampoItem[] = ['descricao', 'unidade', 'preco_unitario', 'quantidade_contratada']

export interface ColunaMapeada {
  coluna: number
  letra: string
  rotulo: string
  grupo: string
  campo: CampoItem | null
  confianca: Confianca
}

export interface ValorOrigem {
  valor: ValorCelula
  ref: string
  formula?: string
  comentario?: string
  erro?: string
}

export type TipoLocal = 'bloco' | 'torre' | 'pavimento' | 'setor' | 'etapa' | 'casa' | 'grupo'

export interface LocalBoletim {
  nome: string
  tipo: TipoLocal
  linha: number
  ref: string
}

export interface ItemBoletim {
  linha: number
  local: string | null
  valores: Partial<Record<CampoItem, ValorOrigem>>
}

export type CampoCabecalho =
  | 'titulo'
  | 'numero_medicao'
  | 'valor_contrato'
  | 'pedido'
  | 'periodo'
  | 'data_medicao'
  | 'folha'
  | 'obra'
  | 'contratante'
  | 'contrato'

export interface ValorRotulado extends ValorOrigem {
  rotulo: string
}

export interface ComposicaoResumo {
  rotulo: string
  linha: number
  valor: ValorOrigem | null
  percentual: ValorOrigem | null
}

export interface ComposicaoPreco {
  descricao: string
  linha: number
  precoCheio: ValorOrigem | null
  precoMaoObra: ValorOrigem | null
}

export interface BoletimExtraido {
  aba: string
  cabecalho: Partial<Record<CampoCabecalho, ValorRotulado>>
  linhasCabecalho: { inicio: number; fim: number }
  colunas: ColunaMapeada[]
  locais: LocalBoletim[]
  itens: ItemBoletim[]
  totais: { linha: number; rotulo: string; valores: Partial<Record<CampoItem, ValorOrigem>> } | null
  composicao: { resumo: ComposicaoResumo[]; precos: ComposicaoPreco[] }
  observacoes: { texto: string; ref: string }[]
  dadosNotaFiscal: ValorRotulado[]
  unidadesOferecidas: string[]
  alertas: Alerta[]
}

function valorOrigem(c: Celula): ValorOrigem {
  const v: ValorOrigem = { valor: c.valor, ref: c.ref }
  if (c.formula !== undefined) v.formula = c.formula
  if (c.comentario !== undefined) v.comentario = c.comentario
  if (c.erro !== undefined) v.erro = c.erro
  return v
}

// ─── Cabeçalho da tabela ─────────────────────────────────────────────────────

const PADRAO_GRUPO = /^(BLOCO|TORRE|PAVIMENTO|PAV|ANDAR|SETOR|ETAPA|CASA|LOTE|FASE)\b/

function tipoLocal(nome: string): TipoLocal {
  const n = normalizar(nome)
  if (/^BLOCO\b/.test(n)) return 'bloco'
  if (/^TORRE\b/.test(n)) return 'torre'
  if (/^(PAVIMENTO|PAV|ANDAR)\b/.test(n)) return 'pavimento'
  if (/^SETOR\b/.test(n)) return 'setor'
  if (/^(ETAPA|FASE)\b/.test(n)) return 'etapa'
  if (/^(CASA|LOTE)\b/.test(n)) return 'casa'
  return 'grupo'
}

function linhaTemTexto(linha: Celula[] | undefined): boolean {
  return !!linha?.some((c) => typeof c.valor === 'string' && c.valor.trim() !== '')
}

function localizarCabecalho(aba: Aba, porLinha: Map<number, Celula[]>): { inicio: number; fim: number; ancora: Celula } | null {
  let ancora: Celula | undefined
  for (const c of [...aba.celulas.values()].sort((a, b) => a.linha - b.linha || a.coluna - b.coluna)) {
    if (typeof c.valor === 'string' && /^(DISCRIMINACAO|DESCRICAO)\b/.test(normalizar(c.valor))) {
      ancora = c
      break
    }
  }
  if (!ancora) return null
  let inicio = ancora.linha
  for (let r = ancora.linha - 1; r >= Math.max(1, ancora.linha - 2); r--) {
    const linha = porLinha.get(r)
    if (!linhaTemTexto(linha) || linha?.some((c) => typeof c.valor === 'string' && c.valor.trim().endsWith(':'))) break
    inicio = r
  }
  let fim = ancora.linha
  for (let r = ancora.linha + 1; r <= ancora.linha + 3; r++) {
    const linha = porLinha.get(r) ?? []
    const temNumero = linha.some((c) => typeof c.valor === 'number')
    const temGrupo = linha.some((c) => typeof c.valor === 'string' && PADRAO_GRUPO.test(normalizar(c.valor)))
    if (temNumero || temGrupo || !linhaTemTexto(linha)) break
    fim = r
  }
  return { inicio, fim, ancora }
}

function decidirCampo(sub: string, grupo: string): { campo: CampoItem | null; confianca: Confianca } {
  const s = normalizar(sub)
  const g = normalizar(grupo)
  if (/^(ITEM|N|NO|COD|CODIGO)$|^ITEM\b/.test(s)) return { campo: 'item', confianca: 'alta' }
  if (/^(DISCRIMINACAO|DESCRICAO)\b|\bSERVICOS?$/.test(s)) return { campo: 'descricao', confianca: 'alta' }
  if (/^(UNID|UND|UN|UNIDADE)\b/.test(s)) return { campo: 'unidade', confianca: 'alta' }
  if (/^(PRECO|VALOR|VLR|P) UNIT/.test(s)) return { campo: 'preco_unitario', confianca: 'alta' }
  const etapaQuant = /ACUMUL|PERIODO|SALDO|MEDID|EXECUT/.test(s)
  if (/^(QTDE?|QUANT|QTD)/.test(s) && /CONTRAT/.test(`${s} ${g}`) && !etapaQuant) {
    return { campo: 'quantidade_contratada', confianca: /CONTRAT/.test(s) ? 'alta' : 'media' }
  }
  if (/^(PRECO|VALOR|VLR) TOTAL/.test(s) && !etapaQuant) return { campo: 'valor_contratado', confianca: 'alta' }

  const fisico = /\b(QUANT\w*|QTDE?|QTD)\b/.test(s) || (!/\bVALOR/.test(s) && /QUANTITATIVO|QUANTIDADE|FISIC/.test(g))
  const financeiro = !fisico && (/\bVALOR/.test(s) || /VALOR|R\$|FINANCEIR/.test(g))
  if (!fisico && !financeiro) return { campo: null, confianca: 'baixa' }
  const confianca: Confianca = /QUANT|QTD|VALOR/.test(s) ? 'alta' : 'media'
  if (/ANTERIOR/.test(s)) return { campo: fisico ? 'qtd_acumulada_anterior' : 'valor_acumulado_anterior', confianca }
  if (/ACUMUL\w* ATUAL|ACUMULADO$|ACUMULADA$/.test(s)) return { campo: fisico ? 'qtd_acumulada_atual' : 'valor_acumulado_atual', confianca }
  if (/PERIODO|MEDID|ESTA MEDICAO/.test(s)) return { campo: fisico ? 'qtd_periodo' : 'valor_periodo', confianca }
  if (/^SALDO\b/.test(s)) return { campo: fisico ? 'saldo_fisico' : 'saldo_financeiro', confianca }
  return { campo: null, confianca: 'baixa' }
}

function mapearColunas(aba: Aba, inicio: number, fim: number, alertas: Alerta[]): ColunaMapeada[] {
  const colunasComTexto = new Set<number>()
  for (const c of aba.celulas.values()) {
    if (c.linha < inicio || c.linha > fim || typeof c.valor !== 'string' || !c.valor.trim()) continue
    const m = mesclaQueContem(aba, c.linha, c.coluna)
    for (let col = m?.colunaInicio ?? c.coluna; col <= (m?.colunaFim ?? c.coluna); col++) colunasComTexto.add(col)
  }
  const resultado: ColunaMapeada[] = []
  const usados = new Map<CampoItem, string>()
  for (const col of [...colunasComTexto].sort((a, b) => a - b)) {
    const grupo: string[] = []
    const sub: string[] = []
    for (let r = inicio; r <= fim; r++) {
      const m = mesclaQueContem(aba, r, col)
      if (m && m.colunaFim > m.colunaInicio) {
        if (m.linhaInicio === r) {
          const t = celulaEm(aba, m.linhaInicio, m.colunaInicio)?.valor
          if (typeof t === 'string' && t.trim()) grupo.push(t.trim())
        }
        continue
      }
      const t = celulaEm(aba, r, col)?.valor
      if (typeof t === 'string' && t.trim()) sub.push(t.trim())
    }
    const rotulo = sub.join(' ')
    const rotuloGrupo = grupo.join(' ')
    if (!rotulo) continue // coluna coberta só pelo rótulo de grupo
    let { campo, confianca } = decidirCampo(rotulo, rotuloGrupo)
    const letra = numeroParaColuna(col)
    if (campo && usados.has(campo)) {
      alertas.push({
        codigo: 'COLUNA_NAO_RECONHECIDA',
        severidade: 'aviso',
        mensagem: `A coluna ${letra} ("${rotulo}") parece repetir "${ROTULOS_CAMPOS[campo]}", já lido da coluna ${usados.get(campo)}; foi ignorada.`,
        origem: [{ aba: aba.nome, celula: `${letra}${inicio}` }],
      })
      campo = null
      confianca = 'baixa'
    } else if (campo) usados.set(campo, letra)
    else {
      alertas.push({
        codigo: 'COLUNA_NAO_RECONHECIDA',
        severidade: 'info',
        mensagem: `A coluna ${letra} ("${rotulo}") não corresponde a um campo conhecido e não será importada.`,
        origem: [{ aba: aba.nome, celula: `${letra}${inicio}` }],
      })
    }
    resultado.push({ coluna: col, letra, rotulo, grupo: rotuloGrupo, campo, confianca })
  }
  for (const campo of ESSENCIAIS) {
    if (!usados.has(campo)) {
      alertas.push({
        codigo: 'CAMPO_ESSENCIAL_SEM_COLUNA',
        severidade: 'erro',
        mensagem: `Nenhuma coluna foi reconhecida como "${ROTULOS_CAMPOS[campo]}". Indique a coluna correta na revisão.`,
        origem: [{ aba: aba.nome }],
      })
    }
  }
  return resultado
}

// ─── Campos rotulados (cabeçalho do documento, dados de NF) ───────────────────

const ROTULOS_CABECALHO: { campo: CampoCabecalho; padrao: RegExp }[] = [
  { campo: 'data_medicao', padrao: /^DATA (DA )?MEDICAO\b|^DATA$/ },
  { campo: 'numero_medicao', padrao: /^(MEDICAO|BOLETIM|BM)( NO| N)?$/ },
  { campo: 'valor_contrato', padrao: /^VALOR (DO |DE )?CONTRATO\b/ },
  { campo: 'pedido', padrao: /^PEDIDO/ },
  { campo: 'periodo', padrao: /^PERIODO\b/ },
  { campo: 'folha', padrao: /^FOLHA\b/ },
  { campo: 'obra', padrao: /^(OBRA|EMPREENDIMENTO)\b/ },
  { campo: 'contratante', padrao: /^(CONTRATANTE|CLIENTE)\b/ },
  { campo: 'contrato', padrao: /^CONTRATO( NO| N)?$/ },
]

/** Primeira célula com conteúdo à direita do rótulo, na mesma linha, fora da mescla do rótulo. */
function valorADireita(aba: Aba, linhaCelulas: Celula[], rotulo: Celula): Celula | null {
  const m = mesclaQueContem(aba, rotulo.linha, rotulo.coluna)
  const apos = m ? m.colunaFim : rotulo.coluna
  for (const c of linhaCelulas) {
    if (c.coluna <= apos) continue
    if (typeof c.valor === 'string' && c.valor.trim().endsWith(':')) return null
    if (temConteudo(c) || c.formula !== undefined) return c
  }
  return null
}

function semValor(c: Celula | null): boolean {
  if (!c) return true
  if (typeof c.valor === 'string') return ['', '-', '--', '—'].includes(c.valor.trim())
  return c.valor === null && c.formula === undefined
}

function lerCabecalhoDocumento(aba: Aba, porLinha: Map<number, Celula[]>, ate: number): BoletimExtraido['cabecalho'] {
  const cab: BoletimExtraido['cabecalho'] = {}
  for (let r = 1; r < ate; r++) {
    const linha = porLinha.get(r) ?? []
    for (const c of linha) {
      if (typeof c.valor !== 'string') continue
      const n = normalizar(c.valor)
      if (!cab.titulo && /\b(PLANILHA|BOLETIM)\b|\bMEDICAO DE SERVICOS\b/.test(n) && !c.valor.trim().endsWith(':')) {
        cab.titulo = { ...valorOrigem(c), rotulo: 'Título' }
        continue
      }
      const regra = ROTULOS_CABECALHO.find((x) => x.padrao.test(n))
      if (!regra || cab[regra.campo]) continue
      const alvo = valorADireita(aba, linha, c)
      if (semValor(alvo) || !alvo) continue
      cab[regra.campo] = { ...valorOrigem(alvo), rotulo: c.valor.trim().replace(/:$/, '') }
    }
  }
  return cab
}

// ─── Extração ────────────────────────────────────────────────────────────────

export function extrairBoletim(aba: Aba): BoletimExtraido {
  const alertas: Alerta[] = []
  const porLinha = indicePorLinha(aba)
  const vazio: BoletimExtraido = {
    aba: aba.nome,
    cabecalho: {},
    linhasCabecalho: { inicio: 0, fim: 0 },
    colunas: [],
    locais: [],
    itens: [],
    totais: null,
    composicao: { resumo: [], precos: [] },
    observacoes: [],
    dadosNotaFiscal: [],
    unidadesOferecidas: [...new Set(aba.validacoes.flatMap((v) => v.opcoes))],
    alertas,
  }
  const cab = localizarCabecalho(aba, porLinha)
  if (!cab) {
    alertas.push({
      codigo: 'CABECALHO_NAO_ENCONTRADO',
      severidade: 'erro',
      mensagem: 'Não encontrei a linha de cabeçalho da tabela (coluna de discriminação/descrição dos serviços).',
      origem: [{ aba: aba.nome }],
    })
    return vazio
  }
  const colunas = mapearColunas(aba, cab.inicio, cab.fim, alertas)
  const colunaDe = new Map<CampoItem, number>()
  for (const c of colunas) if (c.campo) colunaDe.set(c.campo, c.coluna)

  const resultado: BoletimExtraido = {
    ...vazio,
    cabecalho: lerCabecalhoDocumento(aba, porLinha, cab.inicio),
    linhasCabecalho: { inicio: cab.inicio, fim: cab.fim },
    colunas,
  }

  const colDescricao = colunaDe.get('descricao') ?? cab.ancora.coluna
  const colItem = colunaDe.get('item')
  const primeiraColuna = Math.min(...colunas.map((c) => c.coluna), colDescricao)
  let localAtual: string | null = null
  let linhaTotais = 0

  for (let r = cab.fim + 1; r <= aba.maxLinha; r++) {
    const linha = porLinha.get(r) ?? []
    const rotuloInicial = linha.find((c) => c.coluna <= colDescricao && typeof c.valor === 'string' && c.valor.trim())
    if (rotuloInicial && /^TOTA(L|IS)\b/.test(normalizar(String(rotuloInicial.valor)))) {
      const valores: Partial<Record<CampoItem, ValorOrigem>> = {}
      for (const col of colunas) {
        const cel = col.campo ? celulaEm(aba, r, col.coluna) : undefined
        if (col.campo && cel && (cel.formula !== undefined || numeroDe(cel) !== null)) valores[col.campo] = valorOrigem(cel)
      }
      resultado.totais = { linha: r, rotulo: String(rotuloInicial.valor).trim(), valores }
      linhaTotais = r
      break
    }

    const descricaoCel = celulaEm(aba, r, colDescricao)
    const descricao = typeof descricaoCel?.valor === 'string' ? descricaoCel.valor.trim() : ''
    const itemCel = colItem ? celulaEm(aba, r, colItem) : undefined
    const temItem = itemCel !== undefined && temConteudo(itemCel)
    const unidadeCel = colunaDe.has('unidade') ? celulaEm(aba, r, colunaDe.get('unidade') ?? 0) : undefined
    const temUnidade = unidadeCel !== undefined && temConteudo(unidadeCel)
    const entradaComNumero = (['preco_unitario', 'quantidade_contratada', 'qtd_acumulada_anterior', 'qtd_periodo'] as const).some(
      (campo) => {
        const col = colunaDe.get(campo)
        const n = col ? numeroDe(celulaEm(aba, r, col)) : null
        return n !== null && n !== 0
      },
    )

    if (!descricao && !temItem) {
      if (entradaComNumero) {
        alertas.push({
          codigo: 'LINHA_NAO_RECONHECIDA',
          severidade: 'aviso',
          mensagem: `A linha ${r} tem valores mas não tem descrição nem número de item; não foi importada.`,
          origem: [{ aba: aba.nome, linha: r }],
        })
      }
      continue
    }
    if (descricao && !temItem && !temUnidade && !entradaComNumero) {
      localAtual = descricao
      resultado.locais.push({ nome: descricao, tipo: tipoLocal(descricao), linha: r, ref: descricaoCel?.ref ?? '' })
      continue
    }
    const valores: Partial<Record<CampoItem, ValorOrigem>> = {}
    for (const col of colunas) {
      if (!col.campo) continue
      const cel = celulaEm(aba, r, col.coluna)
      if (cel && (cel.valor !== null || cel.formula !== undefined || cel.erro !== undefined || cel.comentario)) {
        valores[col.campo] = valorOrigem(cel)
      }
    }
    resultado.itens.push({ linha: r, local: localAtual, valores })
  }

  if (linhaTotais) lerRodape(aba, porLinha, linhaTotais, primeiraColuna, colDescricao, resultado)
  return resultado
}

// ─── Rodapé: observações, dados para NF e composição do contrato ──────────────

function lerRodape(
  aba: Aba,
  porLinha: Map<number, Celula[]>,
  linhaTotais: number,
  primeiraColuna: number,
  colDescricao: number,
  resultado: BoletimExtraido,
): void {
  let linhaPrecos = 0
  for (let r = linhaTotais + 1; r <= aba.maxLinha; r++) {
    const linha = porLinha.get(r) ?? []
    for (const c of linha) {
      if (typeof c.valor !== 'string' || !c.valor.trim()) continue
      const n = normalizar(c.valor)

      if (/^OBSERVAC(AO|OES)\b/.test(n)) {
        for (let rr = r + 1; rr <= r + 3; rr++) {
          const alvo = celulaEm(aba, rr, c.coluna)
          if (alvo && typeof alvo.valor === 'string' && alvo.valor.trim()) {
            for (const parte of alvo.valor.split(/\s{3,}|\n+/).map((s) => s.trim()).filter(Boolean)) {
              resultado.observacoes.push({ texto: parte, ref: alvo.ref })
            }
            break
          }
        }
      } else if (/^DADOS .*\b(NF|NOTA FISCAL)\b/.test(n)) {
        for (let rr = r + 1; rr <= r + 15; rr++) {
          const rotulo = celulaEm(aba, rr, c.coluna)
          if (!rotulo || typeof rotulo.valor !== 'string' || !rotulo.valor.trim().endsWith(':')) continue
          const alvo = valorADireita(aba, porLinha.get(rr) ?? [], rotulo)
          // Fórmula apontando para célula vazia vale 0: não é um dado informado.
          const vazioPorFormula = alvo?.formula !== undefined && (alvo.valor === 0 || alvo.valor === '')
          if (alvo && !semValor(alvo) && !vazioPorFormula) resultado.dadosNotaFiscal.push({ ...valorOrigem(alvo), rotulo: rotulo.valor.trim().replace(/:$/, '') })
        }
      } else if (/%\s*MAO DE OBRA|PRECO CHEIO|COMPOSICAO/.test(n)) {
        linhaPrecos = r
      } else if (c.coluna <= colDescricao && c.coluna >= primeiraColuna) {
        const numeros = linha.filter((x) => x.coluna > c.coluna && (numeroDe(x) !== null || x.formula !== undefined))
        if (numeros.length === 0) continue
        if (/^(MAT\w*RIAL|MAO DE OBRA|TOTAL( DO)? CONTRATO|EQUIPAMENTO)/.test(n) && !linhaPrecos) {
          const valor = numeros.find((x) => !x.ehPercentual)
          const pct = numeros.find((x) => x.ehPercentual)
          resultado.composicao.resumo.push({
            rotulo: c.valor.trim(),
            linha: r,
            valor: valor ? valorOrigem(valor) : null,
            percentual: pct ? valorOrigem(pct) : null,
          })
        } else if (linhaPrecos && r > linhaPrecos) {
          resultado.composicao.precos.push({
            descricao: c.valor.trim(),
            linha: r,
            precoCheio: numeros[0] ? valorOrigem(numeros[0]) : null,
            precoMaoObra: numeros[1] ? valorOrigem(numeros[1]) : null,
          })
        }
      }
    }
  }
}
