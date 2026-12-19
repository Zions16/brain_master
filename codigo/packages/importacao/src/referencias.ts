// Referências A1 e tradução de fórmulas compartilhadas do Excel (<f t="shared">).

export function colunaParaNumero(letras: string): number {
  let n = 0
  for (const ch of letras.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n
}

export function numeroParaColuna(n: number): string {
  let s = ''
  while (n > 0) {
    const r = (n - 1) % 26
    s = String.fromCharCode(65 + r) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

export function ref(linha: number, coluna: number): string {
  return `${numeroParaColuna(coluna)}${linha}`
}

export function decomporRef(r: string): { linha: number; coluna: number } {
  const m = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(r.trim())
  if (!m) throw new Error(`referência inválida: ${r}`)
  return { coluna: colunaParaNumero(m[1] ?? ''), linha: Number(m[2]) }
}

export function decomporIntervalo(intervalo: string): {
  linhaInicio: number
  colunaInicio: number
  linhaFim: number
  colunaFim: number
} {
  const [a, b] = intervalo.split(':')
  const ini = decomporRef(a ?? '')
  const fim = b ? decomporRef(b) : ini
  return {
    linhaInicio: Math.min(ini.linha, fim.linha),
    colunaInicio: Math.min(ini.coluna, fim.coluna),
    linhaFim: Math.max(ini.linha, fim.linha),
    colunaFim: Math.max(ini.coluna, fim.coluna),
  }
}

// Referência de célula dentro de uma fórmula: não pode estar colada a letra/dígito/ponto antes
// (evita LOG10, nomes definidos) nem ser seguida de "(" (função como ATAN2(...)).
const REF_EM_FORMULA = /(?<![A-Za-z0-9_.])(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![A-Za-z0-9_(])/g

/** Aplica `fn` a cada referência fora de literais de texto ("..."). */
export function mapearReferencias(
  formula: string,
  fn: (r: { colAbs: boolean; col: number; linAbs: boolean; lin: number }) => string,
): string {
  const partes = formula.split('"')
  return partes
    .map((parte, i) =>
      i % 2 === 1
        ? parte
        : parte.replace(REF_EM_FORMULA, (_m, ca: string, col: string, la: string, lin: string) =>
            fn({ colAbs: ca === '$', col: colunaParaNumero(col), linAbs: la === '$', lin: Number(lin) }),
          ),
    )
    .join('"')
}

/** Traduz a fórmula da célula mestre para outra célula (deslocamento relativo, respeitando $). */
export function traduzirFormula(formula: string, dLinhas: number, dColunas: number): string {
  return mapearReferencias(formula, ({ colAbs, col, linAbs, lin }) => {
    const c = colAbs ? col : col + dColunas
    const l = linAbs ? lin : lin + dLinhas
    if (c < 1 || l < 1) return '#REF!'
    return `${colAbs ? '$' : ''}${numeroParaColuna(c)}${linAbs ? '$' : ''}${l}`
  })
}

/** Referências (sem $) citadas na fórmula. */
export function referenciasDa(formula: string): { linha: number; coluna: number }[] {
  const lista: { linha: number; coluna: number }[] = []
  mapearReferencias(formula, ({ col, lin }) => {
    lista.push({ linha: lin, coluna: col })
    return ''
  })
  return lista
}
