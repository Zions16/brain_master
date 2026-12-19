// Códigos de acesso de campo (S6): FUN-XXXXXXXX (funcionário) e ENG-XXXXXXXX (engenheiro).
//
// - 8 caracteres de um alfabeto SEM ambiguidade (sem I, L, O, 0, 1):
//   31^8 ≈ 852 bilhões de combinações.
// - Gerados com crypto.randomInt (CSPRNG), nunca Math.random.
// - No banco fica só o HMAC-SHA256 com CODIGO_ACESSO_SEGREDO. O hash é
//   determinístico para permitir a busca; o segredo fica só na API, então quem
//   tiver apenas uma cópia do banco não consegue testar códigos offline.
// - O código em texto é mostrado uma única vez (criação/regeneração).
import { createHmac, randomInt } from 'crypto'
import { config } from './config'

export const ALFABETO_CODIGO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const TAMANHO_CODIGO = 8
export type PrefixoCodigo = 'FUN' | 'ENG'

const FORMATO = new RegExp(`^(FUN|ENG)-[${ALFABETO_CODIGO}]{${TAMANHO_CODIGO}}$`)

export function gerarCodigoAcesso(prefixo: PrefixoCodigo): string {
  let corpo = ''
  for (let i = 0; i < TAMANHO_CODIGO; i++) corpo += ALFABETO_CODIGO[randomInt(ALFABETO_CODIGO.length)]
  return `${prefixo}-${corpo}`
}

/** Maiúsculas e sem espaços: o trabalhador pode digitar em minúsculas. */
export function normalizarCodigo(codigo: string): string {
  return codigo.trim().toUpperCase()
}

export function formatoCodigoValido(codigo: string): boolean {
  return FORMATO.test(normalizarCodigo(codigo))
}

export function prefixoDoCodigo(codigo: string): PrefixoCodigo | null {
  const c = normalizarCodigo(codigo)
  if (c.startsWith('FUN-')) return 'FUN'
  if (c.startsWith('ENG-')) return 'ENG'
  return null
}

export function hashCodigoAcesso(codigo: string, segredo = config().codigoAcessoSegredo): string {
  return createHmac('sha256', segredo).update(normalizarCodigo(codigo)).digest('hex')
}

/** Novo código + hash, para gravar o hash e devolver o código uma única vez. */
export function novoCodigoAcesso(prefixo: PrefixoCodigo): { codigo: string; hash: string; geradoEm: string } {
  const codigo = gerarCodigoAcesso(prefixo)
  return { codigo, hash: hashCodigoAcesso(codigo), geradoEm: new Date().toISOString() }
}
