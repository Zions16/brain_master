// packages/validators/medicao.ts
// Schemas Zod compartilhados entre API e frontend

import { z } from 'zod'

export const criarMedicaoSchema = z.object({
  funcionario_id: z.string().uuid({ message: 'ID de funcionário inválido' }),
  servico_id: z.string().uuid({ message: 'ID de serviço inválido' }),
  quantidade: z
    .number({ required_error: 'Quantidade é obrigatória' })
    .positive({ message: 'Quantidade deve ser maior que zero' })
    .max(99999, { message: 'Quantidade muito alta — verifique o valor' })
    .refine((q) => Number(q.toFixed(6)) === q, 'Use até seis casas decimais'),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'Data inválida — use YYYY-MM-DD' }).optional(),
  observacao: z.string().max(500).optional(),
  emergencia: z.boolean().optional().default(false),
})

export const corrigirMedicaoSchema = z.object({
  quantidade: z
    .number({ required_error: 'Nova quantidade é obrigatória' })
    .positive({ message: 'Quantidade deve ser maior que zero' })
    .max(99999)
    .refine((q) => Number(q.toFixed(6)) === q, 'Use até seis casas decimais'),
  motivo: z
    .string({ required_error: 'Motivo é obrigatório' })
    .trim()
    .min(10, { message: 'Descreva o motivo com pelo menos 10 caracteres' })
    .max(500),
})

export const cancelarMedicaoSchema = z.object({
  motivo: z
    .string({ required_error: 'Motivo é obrigatório' })
    .trim()
    .min(10, { message: 'Descreva o motivo com pelo menos 10 caracteres' })
    .max(500),
})

export const aprovarMedicaoSchema = z.object({
  observacao_gestor: z.string().max(500).optional(),
})

export type CriarMedicaoInput = z.infer<typeof criarMedicaoSchema>
export type CorrigirMedicaoInput = z.infer<typeof corrigirMedicaoSchema>
export type CancelarMedicaoInput = z.infer<typeof cancelarMedicaoSchema>
export type AprovarMedicaoInput = z.infer<typeof aprovarMedicaoSchema>
