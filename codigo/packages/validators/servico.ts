import { z } from 'zod'

// Texto decimal preserva todas as casas mesmo quando o valor não cabe em um Number.
const preco = z
  .union([z.string(), z.number().finite()])
  .transform(String)
  .refine(
    (v) => /^\d{1,10}(\.\d{1,10})?$/.test(v) && /[1-9]/.test(v),
    'Informe preço positivo com até 10 casas decimais'
  )

export const criarServicoSchema = z.object({
  nome: z
    .string({ required_error: 'Nome é obrigatório' })
    .min(2, { message: 'Nome deve ter pelo menos 2 caracteres' })
    .max(150),
  unidade_medida: z.enum(['M2', 'ML', 'M3', 'UN', 'KG', 'HORA', 'PECA'], {
    required_error: 'Unidade de medida é obrigatória',
    message: 'Unidade inválida. Use: M2, ML, M3, UN, KG, HORA ou PECA',
  }),
  tipo_cobranca: z
    .enum(['empreitada', 'diaria'], {
      message: "Tipo inválido. Use 'empreitada' ou 'diaria'",
    })
    .default('empreitada'),
  valor_pagamento: preco,
  valor_cobranca: preco.optional(),
})

export const editarServicoSchema = criarServicoSchema.partial().extend({
  motivo: z.string().trim().min(1).max(240).optional(),
})

export type CriarServicoInput = z.infer<typeof criarServicoSchema>
export type EditarServicoInput = z.infer<typeof editarServicoSchema>
