// packages/validators/usuario.ts — usuários, empresa e convites (Sprint 2)
import { z } from 'zod'
import { senhaNovaSchema } from './auth'

/** Perfis que entram por e-mail e senha (convite). ENGENHEIRO e FUNCIONARIO usam código. */
export const perfilConvidavelSchema = z.enum(['GESTOR', 'FINANCEIRO', 'COMPRAS'], {
  errorMap: () => ({ message: 'Perfil inválido para convite (use GESTOR, FINANCEIRO ou COMPRAS)' }),
})

export const criarConviteSchema = z.object({
  email: z.string().trim().toLowerCase().email({ message: 'E-mail inválido' }).max(254),
  perfil: perfilConvidavelSchema,
  nome: z.string().trim().min(2).max(100).optional(),
})
export type CriarConviteInput = z.infer<typeof criarConviteSchema>

export const aceitarConviteSchema = z.object({
  token: z.string({ required_error: 'Token é obrigatório' }).min(20).max(200),
  nome: z.string({ required_error: 'Nome é obrigatório' }).trim().min(2).max(100),
  senha: senhaNovaSchema,
})
export type AceitarConviteInput = z.infer<typeof aceitarConviteSchema>

/**
 * Edição de usuário pelo gestor. Campos desconhecidos (ex.: empresa_id, id)
 * são DESCARTADOS pelo zod — a empresa nunca vem do cliente.
 */
export const editarUsuarioSchema = z
  .object({
    nome: z.string().trim().min(2).max(100).optional(),
    perfil: perfilConvidavelSchema.optional(),
    ativo: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nada para alterar' })
export type EditarUsuarioInput = z.infer<typeof editarUsuarioSchema>

export const editarEmpresaSchema = z
  .object({
    nome: z.string().trim().min(2).max(100).optional(),
    cnpj: z
      .string()
      .trim()
      .transform((c) => c.replace(/\D/g, ''))
      .refine((c) => c.length === 14, { message: 'CNPJ deve ter 14 dígitos' })
      .nullable()
      .optional(),
    gestor_responsavel_id: z.string().uuid({ message: 'Gestor responsável inválido' }).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'Nada para alterar' })
export type EditarEmpresaInput = z.infer<typeof editarEmpresaSchema>
