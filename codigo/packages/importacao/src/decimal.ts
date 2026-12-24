// Aritmética decimal exata para valores de contrato (decisão D1 de precisão, revisada em 2026-12-10):
//   - preço unitário: 10 casas decimais  (Preco10)
//   - quantidade:      6 casas decimais  (Dec6)
//   - dinheiro:        centavos          (Centavos), exibido com 2 casas
// Regra de arredondamento (única):
//   - valor de cada linha = quantidade × preço, calculado exato (16 casas) e arredondado UMA vez
//     a centavos, meio para longe do zero (ROUND_HALF_UP em módulo);
//   - totais = soma dos valores de linha JÁ arredondados (o total bate com o que cada linha mostra);
//   - nenhum valor intermediário é arredondado antes disso.
// Nada de ponto flutuante nos cálculos: tudo em BigInt escalado.

export const CASAS = 6n
export const CASAS_PRECO = 10n
const ESCALA = 10n ** CASAS // 1e6
/** quantidade (1e6) × preço (1e10) = 1e16; para centavos (1e2) divide por 1e14. */
const DIVISOR_VALOR_LINHA = 10n ** (CASAS + CASAS_PRECO - 2n)

/** Inteiro escalado por 1e6 (6 casas) — quantidades. */
export type Dec6 = bigint
/** Inteiro escalado por 1e10 (10 casas) — preço unitário. Tipo marcado: não se mistura com Dec6. */
export type Preco10 = bigint & { readonly __escala: 'preco10' }
/** Inteiro em centavos. */
export type Centavos = bigint

function dividirArredondando(numerador: bigint, divisor: bigint): bigint {
  const negativo = numerador < 0n !== divisor < 0n
  const n = numerador < 0n ? -numerador : numerador
  const d = divisor < 0n ? -divisor : divisor
  const q = (n * 2n + d) / (d * 2n)
  return negativo ? -q : q
}

/** Converte texto decimal ("16.8760885984", "-3", "1e-7") para um inteiro escalado com `casas` casas. */
function textoParaEscalado(texto: string, casas: bigint): bigint {
  const m = /^([-+]?)(\d*)(?:\.(\d*))?(?:[eE]([-+]?\d+))?$/.exec(texto.trim())
  if (!m || (m[2] === '' && (m[3] ?? '') === '')) throw new Error(`número inválido: ${texto}`)
  const sinal = m[1] === '-' ? -1n : 1n
  const digitos = (m[2] ?? '') + (m[3] ?? '')
  const expoente = BigInt(m[4] ?? '0') - BigInt((m[3] ?? '').length)
  // valor = digitos × 10^expoente; queremos valor × 10^casas
  const ajuste = expoente + casas
  const base = BigInt(digitos === '' ? '0' : digitos)
  const resultado = ajuste >= 0n ? base * 10n ** ajuste : dividirArredondando(base, 10n ** -ajuste)
  return sinal * resultado
}

/** Número (ex.: valor em cache de uma célula) para 6 casas. Usa a representação mais curta do número. */
export function dec6(valor: number | string): Dec6 {
  if (typeof valor === 'number' && !Number.isFinite(valor)) throw new Error(`número inválido: ${valor}`)
  return textoParaEscalado(String(valor), CASAS)
}

/** Preço unitário com 10 casas. */
export function preco10(valor: number | string): Preco10 {
  if (typeof valor === 'number' && !Number.isFinite(valor)) throw new Error(`número inválido: ${valor}`)
  return textoParaEscalado(String(valor), CASAS_PRECO) as Preco10
}

export function centavos(valor: number | string): Centavos {
  if (typeof valor === 'number' && !Number.isFinite(valor)) throw new Error(`número inválido: ${valor}`)
  return textoParaEscalado(String(valor), 2n)
}

/** quantidade (6 casas) × preço (10 casas) → centavos, arredondado uma única vez. */
export function valorLinha(quantidade: Dec6, preco: Preco10): Centavos {
  return dividirArredondando(quantidade * preco, DIVISOR_VALOR_LINHA)
}

/** a ÷ b × 100 com 2 casas (percentual), a e b na mesma escala. */
export function percentual(a: bigint, b: bigint): number {
  if (b === 0n) return 0
  return Number(dividirArredondando(a * 10000n, b)) / 100
}

function formatar(valor: bigint, casas: bigint): string {
  const negativo = valor < 0n
  const abs = negativo ? -valor : valor
  const escala = 10n ** casas
  const inteiro = abs / escala
  const fracao = (abs % escala).toString().padStart(Number(casas), '0')
  return `${negativo ? '-' : ''}${inteiro}.${fracao}`
}

/** "16.876089" — formato de transporte (string, nunca float). */
export function textoDec6(valor: Dec6): string {
  return formatar(valor, CASAS)
}

/** "21.0951106092" — formato de transporte do preço. */
export function textoPreco10(valor: Preco10): string {
  return formatar(valor, CASAS_PRECO)
}

/** "73734.00" */
export function textoCentavos(valor: Centavos): string {
  return formatar(valor, 2n)
}

function milhares(inteiro: string): string {
  return inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** "R$ 1.346.765,04" — só para mensagens ao usuário. */
export function formatarReais(valor: Centavos): string {
  const [inteiro = '0', fracao = '00'] = textoCentavos(abs(valor)).split('.')
  return `${valor < 0n ? '-' : ''}R$ ${milhares(inteiro)},${fracao}`
}

/** "1.180,35" (sem zeros à direita) — só para mensagens ao usuário. */
export function formatarQuantidade(valor: Dec6): string {
  const [inteiro = '0', fracao = ''] = textoDec6(abs(valor)).split('.')
  const f = fracao.replace(/0+$/, '')
  return `${valor < 0n ? '-' : ''}${milhares(inteiro)}${f ? `,${f}` : ''}`
}

export function dec6ParaCentavos(valor: Dec6): Centavos {
  return dividirArredondando(valor, 10n ** (CASAS - 2n))
}

export function ehInteiro(valor: Dec6): boolean {
  return valor % ESCALA === 0n
}

export function abs(valor: bigint): bigint {
  return valor < 0n ? -valor : valor
}
