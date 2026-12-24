// Recalcula o boletim com as regras do Brain Master (Diretrizes, item 4; decisão D5) e confere a origem.
// As fórmulas da planilha NUNCA são usadas como regra: só como comparação (ADR-011).
//   valor contratado   = qtd contratada × preço            (centavos por linha; preço 10 casas, qtd 6)
//   acumulado atual    = acumulado anterior + período
//   saldo físico       = qtd contratada − acumulado atual
//   valores            = quantidade × preço                 (centavos por linha)
//   valor acumulado    = valor anterior + valor do período
//   saldo financeiro   = valor contratado − valor acumulado
import type { Alerta, Origem } from '../tipos'
import {
  abs,
  centavos,
  dec6,
  ehInteiro,
  formatarQuantidade,
  formatarReais,
  percentual,
  preco10,
  textoCentavos,
  textoDec6,
  textoPreco10,
  valorLinha,
  type Centavos,
  type Dec6,
  type Preco10,
} from '../decimal'
import { normalizarUnidade, UNIDADES_INTEIRAS, UNIDADES_DO_SISTEMA, type CodigoUnidade } from '../unidades'
import { decomporIntervalo, numeroParaColuna, referenciasDa, mapearReferencias } from '../referencias'
import {
  CAMPOS_CALCULADOS,
  ROTULOS_CAMPOS,
  type BoletimExtraido,
  type CampoCalculado,
  type ItemBoletim,
  type ValorOrigem,
} from './extrair'

export interface ItemCalculado {
  linha: number
  local: string | null
  codigo: string | null
  descricao: string
  unidade: { original: string; codigo: CodigoUnidade | null; cadastradaNoSistema: boolean }
  /** Entradas em texto (transporte sem float): preço com 10 casas, quantidades com 6. */
  precoUnitario: string | null
  quantidadeContratada: string | null
  qtdAcumuladaAnterior: string
  qtdPeriodo: string
  /** Calculados pelo sistema. */
  calculado: {
    valorContratado: string | null
    qtdAcumuladaAtual: string
    saldoFisico: string | null
    valorAcumuladoAnterior: string | null
    valorPeriodo: string | null
    valorAcumuladoAtual: string | null
    saldoFinanceiro: string | null
    percentualExecutado: number | null
  }
  origem: Origem[]
}

export interface Periodo {
  inicio: string | null
  fim: string | null
  anoInferido: boolean
}

export interface TotaisSistema {
  valorContratado: string
  valorAcumuladoAnterior: string
  valorPeriodo: string
  valorAcumuladoAtual: string
  saldoFinanceiro: string
  percentualExecutadoFinanceiro: number
}

export interface ResultadoValidacao {
  itens: ItemCalculado[]
  totais: TotaisSistema
  totaisOrigem: Partial<Record<keyof TotaisSistema, string>>
  periodo: Periodo
  dataMedicao: string | null
  alertas: Alerta[]
}

function o(aba: string, v: ValorOrigem | undefined): Origem[] {
  return v ? [{ aba, celula: v.ref, ...(v.formula ? { formula: v.formula } : {}) }] : []
}

function numeroOuNulo(v: ValorOrigem | undefined): number | null {
  return v && typeof v.valor === 'number' && Number.isFinite(v.valor) ? v.valor : null
}

function textoDe(v: ValorOrigem | undefined): string {
  if (!v || v.valor === null) return ''
  return v.valor instanceof Date ? v.valor.toISOString() : String(v.valor).trim()
}

function dataIso(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/** Normaliza a fórmula para comparar entre linhas: referências à própria linha viram "#". */
function padraoFormula(formula: string, linha: number): string {
  return mapearReferencias(formula.replace(/\$/g, ''), ({ col, lin }) => `${numeroParaColuna(col)}${lin === linha ? '#' : lin}`)
}

const CAMPO_PARA_TOTAL: Partial<Record<CampoCalculado, keyof TotaisSistema>> = {
  valor_contratado: 'valorContratado',
  valor_acumulado_anterior: 'valorAcumuladoAnterior',
  valor_periodo: 'valorPeriodo',
  valor_acumulado_atual: 'valorAcumuladoAtual',
  saldo_financeiro: 'saldoFinanceiro',
}

const QUANTIDADES: ReadonlySet<CampoCalculado> = new Set(['qtd_acumulada_atual', 'saldo_fisico'])

export function validarBoletim(b: BoletimExtraido, nomeArquivo: string): ResultadoValidacao {
  const alertas: Alerta[] = []
  const aba = b.aba
  const linhasDeItens = new Set(b.itens.map((i) => i.linha))
  const calculadoPorLinha = new Map<number, Partial<Record<CampoCalculado, bigint>>>()

  const somar = { vc: 0n, vaa: 0n, vp: 0n, vac: 0n, sf: 0n }
  let primeiraMedicao = false
  const numeroMedicao = numeroOuNulo(b.cabecalho.numero_medicao)
  if (numeroMedicao === 1) primeiraMedicao = true

  // ── Itens ───────────────────────────────────────────────────────────────────
  const chaves = new Map<string, number>()
  const comentarios = new Map<string, string[]>()
  const fracionadas: { linha: number; ref: string; valor: string }[] = []
  const itens: ItemCalculado[] = b.itens.map((item: ItemBoletim) => {
    const v = item.valores
    const descricao = textoDe(v.descricao)
    const codigo = textoDe(v.item) || null
    const origemItem = [{ aba, linha: item.linha }]
    const unidade = normalizarUnidade(textoDe(v.unidade))

    const chave = `${item.local ?? ''}|${codigo ?? descricao}`
    if (chaves.has(chave)) {
      alertas.push({
        codigo: 'ITEM_DUPLICADO',
        severidade: 'aviso',
        mensagem: `O item ${codigo ?? descricao} aparece duas vezes${item.local ? ` em ${item.local}` : ''} (linhas ${chaves.get(chave)} e ${item.linha}).`,
        origem: origemItem,
      })
    } else chaves.set(chave, item.linha)

    if (!descricao) {
      alertas.push({ codigo: 'CAMPO_OBRIGATORIO_AUSENTE', severidade: 'erro', mensagem: `Linha ${item.linha}: item sem descrição.`, origem: origemItem })
    }
    if (!unidade.original) {
      alertas.push({ codigo: 'CAMPO_OBRIGATORIO_AUSENTE', severidade: 'erro', mensagem: `Linha ${item.linha}: item sem unidade.`, origem: o(aba, v.unidade).length ? o(aba, v.unidade) : origemItem })
    } else if (!unidade.codigo) {
      alertas.push({ codigo: 'UNIDADE_DESCONHECIDA', severidade: 'erro', mensagem: `Linha ${item.linha}: unidade "${unidade.original}" não reconhecida.`, origem: o(aba, v.unidade) })
    } else if (!unidade.cadastradaNoSistema) {
      alertas.push({
        codigo: 'UNIDADE_NAO_CADASTRADA',
        severidade: 'aviso',
        mensagem: `Linha ${item.linha}: a unidade "${unidade.original}" (${unidade.codigo}) ainda não existe no sistema.`,
        origem: o(aba, v.unidade),
      })
    }

    const numeroDaEntrada = (campo: 'preco_unitario' | 'quantidade_contratada' | 'qtd_acumulada_anterior' | 'qtd_periodo', obrigatorio: boolean): number | null => {
      const val = v[campo]
      if (val?.erro) {
        alertas.push({ codigo: 'VALOR_INVALIDO', severidade: 'erro', mensagem: `Linha ${item.linha}: ${ROTULOS_CAMPOS[campo]} com erro do Excel (${val.erro}).`, origem: o(aba, val) })
        return null
      }
      const n = numeroOuNulo(val)
      if (n === null) {
        if (val && typeof val.valor === 'string' && val.valor.trim() && !['-', '—'].includes(val.valor.trim())) {
          alertas.push({ codigo: 'VALOR_INVALIDO', severidade: 'erro', mensagem: `Linha ${item.linha}: ${ROTULOS_CAMPOS[campo]} não é um número ("${val.valor}").`, origem: o(aba, val) })
        } else if (obrigatorio) {
          alertas.push({ codigo: 'CAMPO_OBRIGATORIO_AUSENTE', severidade: 'erro', mensagem: `Linha ${item.linha}: falta ${ROTULOS_CAMPOS[campo].toLowerCase()}.`, origem: origemItem })
        }
        return obrigatorio ? null : 0
      }
      return n
    }
    const quantidade = (campo: 'quantidade_contratada' | 'qtd_acumulada_anterior' | 'qtd_periodo', obrigatorio: boolean): Dec6 | null => {
      const n = numeroDaEntrada(campo, obrigatorio)
      return n === null ? null : dec6(n)
    }
    const precoLido = numeroDaEntrada('preco_unitario', true)
    const p: Preco10 | null = precoLido === null ? null : preco10(precoLido)
    const qc = quantidade('quantidade_contratada', true)
    const qa = quantidade('qtd_acumulada_anterior', false) ?? 0n
    const qp = quantidade('qtd_periodo', false) ?? 0n

    if (primeiraMedicao && qa !== 0n) {
      alertas.push({
        codigo: 'ACUMULADO_ANTERIOR_NA_PRIMEIRA_MEDICAO',
        severidade: 'aviso',
        mensagem: `Linha ${item.linha}: a planilha é a 1ª medição, mas tem quantidade acumulada anterior.`,
        origem: o(aba, v.qtd_acumulada_anterior),
      })
    }
    if (unidade.codigo && UNIDADES_INTEIRAS.has(unidade.codigo)) {
      for (const [campo, q] of [['quantidade_contratada', qc], ['qtd_periodo', qp]] as const) {
        if (q !== null && !ehInteiro(q)) {
          fracionadas.push({ linha: item.linha, ref: v[campo]?.ref ?? '', valor: `${formatarQuantidade(q)} ${unidade.original}` })
        }
      }
    }

    // Fórmulas em campos de entrada
    if (v.qtd_periodo?.formula) {
      alertas.push({
        codigo: 'QUANTIDADE_ESTIMADA_POR_FORMULA',
        severidade: 'aviso',
        mensagem: `Linha ${item.linha}: a quantidade do período é calculada por fórmula (=${v.qtd_periodo.formula}), não medida. Confirme o valor.`,
        origem: o(aba, v.qtd_periodo),
      })
    }
    for (const campo of ['qtd_acumulada_anterior', 'qtd_periodo', 'quantidade_contratada', 'preco_unitario'] as const) {
      const f = v[campo]?.formula
      if (!f) continue
      const outrasLinhas = referenciasDa(f).filter((r) => r.linha !== item.linha && linhasDeItens.has(r.linha))
      if (outrasLinhas.length) {
        alertas.push({
          codigo: 'FORMULA_SUSPEITA',
          severidade: 'aviso',
          mensagem: `Linha ${item.linha}: ${ROTULOS_CAMPOS[campo].toLowerCase()} depende de outro item (=${f}). Provável erro de cópia.`,
          origem: o(aba, v[campo]),
        })
      }
    }
    for (const val of Object.values(v)) {
      if (val?.comentario) {
        const refs = comentarios.get(val.comentario) ?? []
        refs.push(val.ref)
        comentarios.set(val.comentario, refs)
      }
    }

    // Cálculo do sistema
    const qac = qa + qp
    const vc = qc !== null && p !== null ? valorLinha(qc, p) : null
    const vaa = p !== null ? valorLinha(qa, p) : null
    const vp = p !== null ? valorLinha(qp, p) : null
    const vac = vaa !== null && vp !== null ? vaa + vp : null
    const sfis = qc !== null ? qc - qac : null
    const sfin = vc !== null && vac !== null ? vc - vac : null

    if (sfis !== null && sfis < 0n) {
      alertas.push({
        codigo: 'MEDICAO_ACIMA_DO_CONTRATADO',
        severidade: 'erro',
        mensagem: `Linha ${item.linha}: o acumulado (${formatarQuantidade(qac)}) passa da quantidade contratada (${formatarQuantidade(qc ?? 0n)}).`,
        origem: origemItem,
      })
    }
    if (vc !== null) somar.vc += vc
    if (vaa !== null) somar.vaa += vaa
    if (vp !== null) somar.vp += vp
    if (vac !== null) somar.vac += vac
    if (sfin !== null) somar.sf += sfin

    const calc: Partial<Record<CampoCalculado, bigint>> = { qtd_acumulada_atual: qac }
    if (vc !== null) calc.valor_contratado = vc
    if (sfis !== null) calc.saldo_fisico = sfis
    if (vaa !== null) calc.valor_acumulado_anterior = vaa
    if (vp !== null) calc.valor_periodo = vp
    if (vac !== null) calc.valor_acumulado_atual = vac
    if (sfin !== null) calc.saldo_financeiro = sfin
    calculadoPorLinha.set(item.linha, calc)

    return {
      linha: item.linha,
      local: item.local,
      codigo,
      descricao,
      unidade,
      precoUnitario: p !== null ? textoPreco10(p) : null,
      quantidadeContratada: qc !== null ? textoDec6(qc) : null,
      qtdAcumuladaAnterior: textoDec6(qa),
      qtdPeriodo: textoDec6(qp),
      calculado: {
        valorContratado: vc !== null ? textoCentavos(vc) : null,
        qtdAcumuladaAtual: textoDec6(qac),
        saldoFisico: sfis !== null ? textoDec6(sfis) : null,
        valorAcumuladoAnterior: vaa !== null ? textoCentavos(vaa) : null,
        valorPeriodo: vp !== null ? textoCentavos(vp) : null,
        valorAcumuladoAtual: vac !== null ? textoCentavos(vac) : null,
        saldoFinanceiro: sfin !== null ? textoCentavos(sfin) : null,
        percentualExecutado: qc !== null && qc !== 0n ? percentual(qac, qc) : null,
      },
      origem: origemItem,
    }
  })

  for (const [texto, refs] of comentarios) {
    alertas.push({
      codigo: 'COMENTARIO_NA_ORIGEM',
      severidade: 'aviso',
      mensagem: `Comentário em ${refs.join(', ')}: "${texto.slice(0, 300)}". Confira se altera os valores dessas células.`,
      origem: refs.map((r) => ({ aba, celula: r })),
    })
  }
  if (fracionadas.length) {
    alertas.push({
      codigo: 'QUANTIDADE_FRACIONADA',
      severidade: 'aviso',
      mensagem: `${fracionadas.length} ${fracionadas.length === 1 ? 'item tem' : 'itens têm'} quantidade fracionada em unidade contada inteira (ex.: linha ${fracionadas[0]?.linha}: ${fracionadas[0]?.valor}). Confirme se a unidade está correta.`,
      origem: fracionadas.map((f) => ({ aba, celula: f.ref, linha: f.linha })),
      detalhes: { linhas: fracionadas.map((f) => f.linha).join(',') },
    })
  }

  agregarFormulasDeEntrada(b, alertas)
  conferirColunasCalculadas(b, calculadoPorLinha, alertas)

  const totais: TotaisSistema = {
    valorContratado: textoCentavos(somar.vc),
    valorAcumuladoAnterior: textoCentavos(somar.vaa),
    valorPeriodo: textoCentavos(somar.vp),
    valorAcumuladoAtual: textoCentavos(somar.vac),
    saldoFinanceiro: textoCentavos(somar.sf),
    percentualExecutadoFinanceiro: percentual(somar.vac, somar.vc),
  }
  const totaisOrigem = conferirTotais(b, calculadoPorLinha, somar, alertas)
  conferirCabecalho(b, somar.vc, alertas, nomeArquivo)
  conferirComposicao(b, alertas)
  const { periodo, dataMedicao } = conferirPeriodo(b, alertas)

  for (const obs of b.observacoes) {
    if (/%/.test(obs.texto)) {
      alertas.push({
        codigo: 'REGRA_EM_TEXTO_LIVRE',
        severidade: 'aviso',
        mensagem: `Observação com regra de rateio: "${obs.texto}". Ela NÃO é aplicada automaticamente; confirme se deve virar estrutura (blocos/setores).`,
        origem: [{ aba, celula: obs.ref }],
      })
    }
  }
  const fora = b.unidadesOferecidas.map((u) => normalizarUnidade(u)).filter((u) => !u.cadastradaNoSistema)
  if (fora.length) {
    alertas.push({
      codigo: 'UNIDADE_NAO_CADASTRADA',
      severidade: 'info',
      mensagem: `A lista de unidades da planilha inclui ${fora.map((u) => u.original).join(', ')}, que o sistema ainda não tem (hoje: ${UNIDADES_DO_SISTEMA.join(', ')}).`,
      origem: [{ aba }],
    })
  }

  return { itens, totais, totaisOrigem, periodo, dataMedicao, alertas }
}

function agregarFormulasDeEntrada(b: BoletimExtraido, alertas: Alerta[]): void {
  for (const campo of ['preco_unitario', 'quantidade_contratada'] as const) {
    const comFormula = b.itens.filter((i) => i.valores[campo]?.formula)
    if (!comFormula.length) continue
    const exemplo = comFormula[0]?.valores[campo]
    alertas.push({
      codigo: 'VALOR_DERIVADO_POR_FORMULA',
      severidade: 'info',
      mensagem: `${ROTULOS_CAMPOS[campo]}: ${comFormula.length} de ${b.itens.length} itens vêm de fórmula (ex.: ${exemplo?.ref} = ${exemplo?.formula}). Será importado o valor resultante, não a fórmula.`,
      origem: comFormula.map((i) => ({ aba: b.aba, celula: i.valores[campo]?.ref ?? '' })),
    })
  }
}

function conferirColunasCalculadas(
  b: BoletimExtraido,
  calculadoPorLinha: Map<number, Partial<Record<CampoCalculado, bigint>>>,
  alertas: Alerta[],
): void {
  for (const campo of CAMPOS_CALCULADOS) {
    const coluna = b.colunas.find((c) => c.campo === campo)
    if (!coluna) continue
    const padroes = new Map<string, number>()
    for (const item of b.itens) {
      const f = item.valores[campo]?.formula
      if (f) padroes.set(padraoFormula(f, item.linha), (padroes.get(padraoFormula(f, item.linha)) ?? 0) + 1)
    }
    const [padraoMaioria, qtd] = [...padroes.entries()].sort((a, b2) => b2[1] - a[1])[0] ?? ['', 0]
    const maioriaTemFormula = qtd > b.itens.length / 2
    const semCalculo: number[] = []

    for (const item of b.itens) {
      const val = item.valores[campo]
      const ref = `${coluna.letra}${item.linha}`
      if (!val || (val.valor === null && !val.formula)) {
        if (maioriaTemFormula) semCalculo.push(item.linha)
        continue
      }
      if (val.formula && maioriaTemFormula && padraoFormula(val.formula, item.linha) !== padraoMaioria) {
        alertas.push({
          codigo: 'FORMULA_FORA_DO_PADRAO',
          severidade: 'aviso',
          mensagem: `${ref}: fórmula =${val.formula} diferente das demais da coluna (${ROTULOS_CAMPOS[campo].toLowerCase()}).`,
          origem: [{ aba: b.aba, celula: ref, formula: val.formula }],
        })
      }
      const sistema = calculadoPorLinha.get(item.linha)?.[campo]
      if (sistema === undefined || typeof val.valor !== 'number') continue
      const ehQuantidade = QUANTIDADES.has(campo)
      const origem = ehQuantidade ? dec6(val.valor) : centavos(val.valor)
      // Dinheiro: exato ao centavo (com preço de 10 casas cada linha bate com a planilha). Quantidade: 1e-6.
      const tolerancia = ehQuantidade ? 1n : 0n
      if (abs(origem - sistema) > tolerancia) {
        alertas.push({
          codigo: 'DIVERGENCIA_DE_CALCULO',
          severidade: 'erro',
          mensagem: `${ref}: a planilha mostra ${ehQuantidade ? formatarQuantidade(origem) : formatarReais(origem)}; pela regra do sistema o valor é ${ehQuantidade ? formatarQuantidade(sistema) : formatarReais(sistema)}.`,
          origem: [{ aba: b.aba, celula: ref, ...(val.formula ? { formula: val.formula } : {}) }],
          detalhes: { campo, origem: ehQuantidade ? textoDec6(origem) : textoCentavos(origem), sistema: ehQuantidade ? textoDec6(sistema) : textoCentavos(sistema) },
        })
      }
    }
    if (semCalculo.length) {
      alertas.push({
        codigo: 'CALCULO_AUSENTE',
        severidade: 'aviso',
        mensagem: `Coluna ${coluna.letra} (${ROTULOS_CAMPOS[campo].toLowerCase()}): ${semCalculo.length === 1 ? '1 item' : `${semCalculo.length} itens`} sem fórmula nem valor (${semCalculo.length === 1 ? 'linha' : 'linhas'} ${semCalculo.join(', ')}). O sistema calcula; na planilha esses valores ficariam errados quando o item for medido.`,
        origem: semCalculo.map((l) => ({ aba: b.aba, celula: `${coluna.letra}${l}` })),
        detalhes: { campo, linhas: semCalculo.join(',') },
      })
    }
  }
}

function conferirTotais(
  b: BoletimExtraido,
  calculadoPorLinha: Map<number, Partial<Record<CampoCalculado, bigint>>>,
  somar: { vc: bigint; vaa: bigint; vp: bigint; vac: bigint; sf: bigint },
  alertas: Alerta[],
): Partial<Record<keyof TotaisSistema, string>> {
  const totaisOrigem: Partial<Record<keyof TotaisSistema, string>> = {}
  if (!b.totais) return totaisOrigem
  const somaPorCampo: Record<string, bigint> = {
    valor_contratado: somar.vc,
    valor_acumulado_anterior: somar.vaa,
    valor_periodo: somar.vp,
    valor_acumulado_atual: somar.vac,
    saldo_financeiro: somar.sf,
  }
  for (const [campo, chave] of Object.entries(CAMPO_PARA_TOTAL) as [CampoCalculado, keyof TotaisSistema][]) {
    const val = b.totais.valores[campo]
    if (!val) continue
    const ref = val.ref
    if (val.formula) {
      const m = /^SUM\(\$?([A-Z]+)\$?(\d+):\$?([A-Z]+)\$?(\d+)\)$/i.exec(val.formula.replace(/\s/g, ''))
      if (m) {
        const { linhaInicio, linhaFim } = decomporIntervalo(`${m[1]}${m[2]}:${m[3]}${m[4]}`)
        const fora = b.itens.filter((i) => i.linha < linhaInicio || i.linha > linhaFim)
        if (fora.length) {
          const impacto = fora.reduce((s, i) => s + (calculadoPorLinha.get(i.linha)?.[campo] ?? 0n), 0n)
          alertas.push({
            codigo: 'TOTAL_NAO_INCLUI_ITENS',
            severidade: impacto !== 0n ? 'erro' : 'aviso',
            mensagem:
              `${ref} (=${val.formula}) não soma ${fora.length === 1 ? 'a linha' : 'as linhas'} ${fora.map((i) => i.linha).join(', ')}` +
              (impacto !== 0n
                ? `: o total de ${ROTULOS_CAMPOS[campo].toLowerCase()} da planilha está ${formatarReais(abs(impacto))} ${impacto > 0n ? 'menor' : 'maior'} do que deveria.`
                : '. Hoje o efeito é zero, mas o total ficará errado quando esses itens forem medidos.'),
            origem: [{ aba: b.aba, celula: ref, formula: val.formula }],
            detalhes: { campo, impacto: textoCentavos(impacto) },
          })
        }
      }
    }
    if (typeof val.valor !== 'number') continue
    const origem = centavos(val.valor)
    totaisOrigem[chave] = textoCentavos(origem)
    const sistema = somaPorCampo[campo] ?? 0n
    // Até 1 centavo por item é diferença de arredondamento (a planilha soma valores sem arredondar);
    // acima disso é erro. Nos dois casos o alerta aparece: nada é igualado em silêncio.
    const tolerancia = BigInt(Math.max(1, b.itens.length))
    const diferenca = sistema - origem
    if (diferenca !== 0n && abs(diferenca) <= tolerancia) {
      alertas.push({
        codigo: 'DIFERENCA_DE_ARREDONDAMENTO',
        severidade: 'aviso',
        mensagem: `Total de ${ROTULOS_CAMPOS[campo].toLowerCase()}: planilha ${formatarReais(origem)}, sistema ${formatarReais(sistema)} (diferença de ${formatarReais(abs(diferenca))}). A planilha soma valores sem arredondar; o sistema soma os valores de cada linha arredondados a centavos, que são os que aparecem no documento. Vale o valor do sistema.`,
        origem: [{ aba: b.aba, celula: ref, ...(val.formula ? { formula: val.formula } : {}) }],
        detalhes: { campo, origem: textoCentavos(origem), sistema: textoCentavos(sistema), linhasSomadas: textoCentavos(somaDasLinhasDaPlanilha(b, campo)) },
      })
    }
    if (abs(diferenca) > tolerancia) {
      alertas.push({
        codigo: 'TOTAL_DIVERGENTE',
        severidade: 'erro',
        mensagem: `Total de ${ROTULOS_CAMPOS[campo].toLowerCase()}: planilha ${formatarReais(origem)}, sistema ${formatarReais(sistema)} (diferença de ${formatarReais(abs(sistema - origem))}).`,
        origem: [{ aba: b.aba, celula: ref, ...(val.formula ? { formula: val.formula } : {}) }],
        detalhes: { campo, origem: textoCentavos(origem), sistema: textoCentavos(sistema) },
      })
    }
  }
  return totaisOrigem
}

/** Soma dos valores que a própria planilha mostra em cada linha (cada um arredondado a centavos). */
function somaDasLinhasDaPlanilha(b: BoletimExtraido, campo: CampoCalculado): Centavos {
  return b.itens.reduce((s, i) => {
    const v = i.valores[campo]?.valor
    return typeof v === 'number' ? s + centavos(v) : s
  }, 0n)
}

function conferirCabecalho(b: BoletimExtraido, totalItens: Centavos, alertas: Alerta[], nomeArquivo: string): void {
  const cab = b.cabecalho
  const vcab = numeroOuNulo(cab.valor_contrato)
  if (vcab !== null) {
    const dif = centavos(vcab) - totalItens
    if (dif !== 0n) {
      alertas.push({
        codigo: 'VALOR_CONTRATO_DIVERGENTE',
        severidade: 'aviso',
        mensagem: `"${cab.valor_contrato?.rotulo.trim()}" (${cab.valor_contrato?.ref}) mostra ${formatarReais(centavos(vcab))}; a soma dos itens dá ${formatarReais(totalItens)} (diferença de ${formatarReais(abs(dif))}).`,
        origem: o(b.aba, cab.valor_contrato),
      })
    }
  }
  const sugestaoObra = nomeArquivo.replace(/\.[^.]+$/, '').trim()
  if (!cab.obra) {
    alertas.push({
      codigo: 'CAMPO_OBRIGATORIO_AUSENTE',
      severidade: 'erro',
      mensagem: `A planilha não identifica a obra. Escolha uma obra existente ou informe o nome (sugestão com confiança baixa, a partir do nome do arquivo: "${sugestaoObra}").`,
      origem: [{ aba: b.aba }],
      detalhes: { campo: 'obra', sugestao: sugestaoObra },
    })
  }
  if (!cab.contratante) {
    alertas.push({
      codigo: 'CAMPO_OBRIGATORIO_AUSENTE',
      severidade: 'erro',
      mensagem: 'A planilha não identifica o contratante (cliente). Escolha o cliente na revisão.',
      origem: [{ aba: b.aba }],
      detalhes: { campo: 'contratante' },
    })
  }
  if (!cab.numero_medicao) {
    alertas.push({ codigo: 'CAMPO_OBRIGATORIO_AUSENTE', severidade: 'erro', mensagem: 'Número da medição não encontrado.', origem: [{ aba: b.aba }], detalhes: { campo: 'numero_medicao' } })
  }
}

function conferirComposicao(b: BoletimExtraido, alertas: Alerta[]): void {
  const resumo = b.composicao.resumo
  const total = resumo.find((r) => /^TOTAL/i.test(r.rotulo.trim()))
  const totalValor = numeroOuNulo(total?.valor ?? undefined)
  if (!total || totalValor === null || totalValor === 0) return
  const componentes = resumo.filter((r) => r !== total)
  const soma = componentes.reduce((s, r) => s + centavos(numeroOuNulo(r.valor ?? undefined) ?? 0), 0n)
  if (abs(soma - centavos(totalValor)) > 1n) {
    alertas.push({
      codigo: 'VALOR_CONTRATO_DIVERGENTE',
      severidade: 'aviso',
      mensagem: `Composição do contrato: os componentes somam ${formatarReais(soma)}, o total informado é ${formatarReais(centavos(totalValor))}.`,
      origem: o(b.aba, total.valor ?? undefined),
    })
  }
  for (const r of componentes) {
    const pct = numeroOuNulo(r.percentual ?? undefined)
    const valor = numeroOuNulo(r.valor ?? undefined)
    if (pct === null || valor === null) continue
    const esperado = valor / totalValor
    if (Math.abs(pct - esperado) <= 0.0005) continue
    const par = componentes.find((x) => x !== r && Math.abs(((numeroOuNulo(x.valor ?? undefined) ?? 0) + valor) / totalValor - pct) <= 0.0005)
    alertas.push({
      codigo: 'PERCENTUAL_NAO_CONFERE',
      severidade: 'aviso',
      mensagem:
        `"${r.rotulo}" informa ${pctBr(pct)}, mas o valor corresponde a ${pctBr(esperado)} do total` +
        (par ? ` (${pctBr(pct)} é a soma de "${r.rotulo}" + "${par.rotulo}").` : '.'),
      origem: o(b.aba, r.percentual ?? undefined),
    })
  }
}

function pctBr(fracao: number): string {
  return `${(fracao * 100).toFixed(2).replace('.', ',')}%`
}

function conferirPeriodo(b: BoletimExtraido, alertas: Alerta[]): { periodo: Periodo; dataMedicao: string | null } {
  const dataCel = b.cabecalho.data_medicao
  const data = dataCel?.valor instanceof Date ? dataCel.valor : null
  const periodo: Periodo = { inicio: null, fim: null, anoInferido: false }
  const texto = textoDe(b.cabecalho.periodo)
  const m = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s*(?:-|a|até|ate)\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i.exec(texto)
  if (m) {
    const ano = (a: string | undefined): number | null => (a ? (a.length === 2 ? 2000 + Number(a) : Number(a)) : null)
    let anoFim = ano(m[6]) ?? ano(m[3])
    let anoIni = ano(m[3]) ?? anoFim
    if (anoFim === null) {
      if (data) {
        anoFim = data.getUTCFullYear()
        anoIni = Number(m[2]) > Number(m[5]) ? anoFim - 1 : anoFim
        periodo.anoInferido = true
        alertas.push({
          codigo: 'PERIODO_SEM_ANO',
          severidade: 'aviso',
          mensagem: `O período "${texto}" não tem ano; usei ${anoFim}, da data da medição. Confirme.`,
          origem: o(b.aba, b.cabecalho.periodo),
        })
      } else {
        alertas.push({ codigo: 'PERIODO_SEM_ANO', severidade: 'erro', mensagem: `O período "${texto}" não tem ano e não há data da medição. Informe o período.`, origem: o(b.aba, b.cabecalho.periodo) })
      }
    }
    if (anoFim !== null && anoIni !== null) {
      const iso = (a: number, mes: string | undefined, dia: string | undefined) => `${a}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
      periodo.inicio = iso(anoIni, m[2], m[1])
      periodo.fim = iso(anoFim, m[5], m[4])
    }
  } else if (texto) {
    alertas.push({ codigo: 'PERIODO_SEM_ANO', severidade: 'erro', mensagem: `Não consegui ler o período "${texto}". Informe início e fim.`, origem: o(b.aba, b.cabecalho.periodo) })
  }
  const dataMedicao = data ? dataIso(data) : null
  if (dataMedicao && periodo.inicio && periodo.fim) {
    if (dataMedicao < periodo.inicio) {
      alertas.push({ codigo: 'DATA_MEDICAO_INCOERENTE', severidade: 'aviso', mensagem: `A data da medição (${dataMedicao}) é anterior ao início do período (${periodo.inicio}).`, origem: o(b.aba, dataCel) })
    } else if (dataMedicao < periodo.fim) {
      alertas.push({
        codigo: 'DATA_MEDICAO_INCOERENTE',
        severidade: 'aviso',
        mensagem: `A data da medição (${dataMedicao}) é anterior ao fim do período (${periodo.fim}). Confirme a competência.`,
        origem: o(b.aba, dataCel),
      })
    }
  }
  return { periodo, dataMedicao }
}
