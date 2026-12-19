// packages/validators/importacao.ts — Central de Importação (2026-12-10)
import { z } from 'zod'

/** Limite por arquivo (o mesmo do pacote @brain-master/importacao e do banco). */
export const TAMANHO_MAXIMO_IMPORTACAO = 20 * 1024 * 1024
const MAXIMO_BASE64 = Math.ceil(TAMANHO_MAXIMO_IMPORTACAO / 3) * 4

/** Só o nome: sem barra (caminho) e sem caracteres de controle. */
function nomeDeArquivoSeguro(nome: string): boolean {
  for (const c of nome) {
    if (c === '/' || c === '\\' || c.charCodeAt(0) < 32) return false
  }
  return true
}

/**
 * Envio de um arquivo para ANÁLISE. Nada é gravado no núcleo contratual: o resultado
 * fica em revisão até um humano decidir. A empresa vem da sessão, nunca do corpo.
 */
export const enviarImportacaoSchema = z.object({
  nome: z
    .string({ required_error: 'Nome do arquivo é obrigatório' })
    .trim()
    .min(1)
    .max(255)
    .refine(nomeDeArquivoSeguro, 'Nome de arquivo inválido'),
  mime: z.string().trim().max(150).optional(),
  conteudo_base64: z
    .string({ required_error: 'Conteúdo do arquivo é obrigatório' })
    .min(4, 'Arquivo vazio')
    .max(MAXIMO_BASE64, 'Arquivo acima de 20 MB')
    .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'Conteúdo não está em base64')
    .refine((c) => c.length % 4 === 0, 'Conteúdo não está em base64'),
})
export type EnviarImportacaoInput = z.infer<typeof enviarImportacaoSchema>

export const descartarImportacaoSchema = z.object({
  motivo: z.string({ required_error: 'Informe o motivo do descarte' }).trim().min(3, 'Motivo muito curto').max(500),
})
export type DescartarImportacaoInput = z.infer<typeof descartarImportacaoSchema>
