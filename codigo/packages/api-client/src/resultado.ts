import type { LancamentoFinanceiro, ResumoObra } from './obras'

type Parcela = Pick<ResumoObra, 'id' | 'total_cobranca_producao' | 'total_custo_producao'>
const centavos = (valor: number) => BigInt(Math.round(valor * 100))
export function resultadoObras(
  obras: Parcela[],
  itens: LancamentoFinanceiro[],
  folha: { dia: string; centavos: string }[] = []
) {
  const linhas = obras.map((o) => ({
    id: o.id,
    receita: centavos(o.total_cobranca_producao),
    mao: centavos(o.total_custo_producao),
    material: BigInt(0),
    outro: BigInt(0),
    administrativa: BigInt(0),
    operacional: BigInt(0),
    imposto: BigInt(0),
    fatura: BigInt(0),
  }))
  const porId = new Map(linhas.map((l) => [l.id, l]))
  const geral = { administrativa: BigInt(0), operacional: BigInt(0) }
  let impostos: bigint | null = null
  let impostoEmpresa = BigInt(0)
  let faturado = BigInt(0)
  const meses = new Map<
    string,
    {
      impostos: bigint
      folha: bigint
      entradas: bigint
      saidas: bigint
      emitido: bigint
      despesas: bigint
    }
  >()
  function mes(d: string) {
    const k = d.slice(0, 7)
    const linha = meses.get(k) ?? {
      impostos: BigInt(0),
      folha: BigInt(0),
      entradas: BigInt(0),
      saidas: BigInt(0),
      emitido: BigInt(0),
      despesas: BigInt(0),
    }
    meses.set(k, linha)
    return linha
  }
  let folhaPaga = BigInt(0)
  for (const p of folha) {
    const valor = BigInt(p.centavos)
    const linha = mes(p.dia)
    linha.folha += valor
    linha.saidas += valor
    folhaPaga += valor
  }
  let pagar = BigInt(0),
    receber = BigInt(0),
    recebido = BigInt(0),
    pago = BigInt(0)
  for (const x of itens) {
    const valor = BigInt(x.centavos)
    const obra = x.obra_id ? porId.get(x.obra_id) : null
    if (obra) obra[x.categoria] += valor
    else if (!x.obra_id && (x.categoria === 'administrativa' || x.categoria === 'operacional'))
      geral[x.categoria] += valor
    else if (!x.obra_id && x.categoria === 'imposto') impostoEmpresa += valor
    else continue
    if (x.categoria === 'fatura') {
      faturado += valor
      mes(x.competencia).emitido += valor
      if (x.baixa) mes(x.baixa).entradas += valor
      if (x.baixa) recebido += valor
      else receber += valor
    } else {
      if (x.categoria === 'imposto') {
        impostos = (impostos ?? BigInt(0)) + valor
        mes(x.competencia).impostos += valor
      } else mes(x.competencia).despesas += valor
      if (x.baixa) {
        pago += valor
        mes(x.baixa).saidas += valor
      } else pagar += valor
    }
  }
  const total = linhas.reduce((s, l) => s + l.receita, BigInt(0))
  for (const tipo of ['administrativa', 'operacional'] as const) {
    if (total <= BigInt(0)) break
    let saldo = geral[tipo]
    const partes = linhas
      .map((l) => {
        const produto = geral[tipo] * l.receita
        const parte = produto / total
        saldo -= parte
        l[tipo] += parte
        return { l, resto: produto % total }
      })
      .sort((a, b) =>
        a.resto === b.resto ? a.l.id.localeCompare(b.l.id) : a.resto > b.resto ? -1 : 1
      )
    for (const { l } of partes) {
      if (saldo <= BigInt(0)) break
      l[tipo]++
      saldo--
    }
  }
  return {
    impostos,
    impostoEmpresa,
    resultadoEmpresa:
      linhas.reduce(
        (s, l) => s + l.receita - l.mao - l.material - l.outro - l.administrativa - l.operacional,
        BigInt(0)
      ) - (total > BigInt(0) ? BigInt(0) : geral.administrativa + geral.operacional),
    folhaPaga,
    saidas: pago + folhaPaga,
    saldo: recebido - pago - folhaPaga,
    faturado,
    meses: Array.from(meses.entries()).sort(([a], [b]) => b.localeCompare(a)),
    pagar,
    receber,
    recebido,
    pago,
    semRateio: total > BigInt(0) ? BigInt(0) : geral.administrativa + geral.operacional,
    obras: linhas.map((l) => {
      const custo = l.mao + l.material + l.outro
      const bruto = l.receita - custo
      const margem =
        l.receita > BigInt(0)
          ? ((Number(bruto) * 100) / Number(l.receita)).toFixed(1).replace('.', ',') + '%'
          : '—'
      return { ...l, custo, bruto, margem, resultado: bruto - l.administrativa - l.operacional }
    }),
  }
}
export function moeda(n: bigint) {
  const valor = n < BigInt(0) ? -n : n
  return (
    (n < BigInt(0) ? '−' : '') +
    'R$ ' +
    String(valor / BigInt(100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') +
    ',' +
    String(valor % BigInt(100)).padStart(2, '0')
  )
}
