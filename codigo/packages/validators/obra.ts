import { z } from 'zod'

export const criarObraSchema = z.object({
  nome: z
    .string({ required_error: 'Nome é obrigatório' })
    .min(2, { message: 'Nome deve ter pelo menos 2 caracteres' })
    .max(150),
  endereco: z.string().max(300).optional(),
  cliente: z.string().max(150).optional(),
  cidade: z.string().trim().min(1).max(150).optional(),
  tipo: z.string().trim().min(1).max(100).optional(),
  periodicidade: z.enum(['semanal', 'quinzenal', 'mensal']).optional(),
  avanco_fisico: z.number().min(0).max(100).multipleOf(0.01).optional(),
  responsavel_id: z.string().uuid({ message: 'ID de responsável inválido' }).optional(),
  data_inicio: z.string().date().optional(),
  data_prev_fim: z.string().date().optional(),
  valor_contrato: z.number().positive({ message: 'Valor do contrato deve ser positivo' }).optional(),
  lucro_esperado: z.number().positive({ message: 'Lucro esperado deve ser positivo' }).optional(),
})

export const editarObraSchema = criarObraSchema.partial()

export const mudarStatusObraSchema = z.object({
  status: z.enum(['ativa', 'pausada', 'encerrada'], {
    required_error: 'Status é obrigatório',
    message: 'Status deve ser: ativa, pausada ou encerrada',
  }),
})

export const adicionarMembroSchema = z.object({
  usuario_id: z.string().uuid({ message: 'ID de usuário inválido' }),
})

export type CriarObraInput = z.infer<typeof criarObraSchema>
export type EditarObraInput = z.infer<typeof editarObraSchema>
export type MudarStatusObraInput = z.infer<typeof mudarStatusObraSchema>
export type AdicionarMembroInput = z.infer<typeof adicionarMembroSchema>
