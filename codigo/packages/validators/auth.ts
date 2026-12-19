// packages/validators/auth.ts

import { z } from 'zod'

const emailSchema = z
  .string({ required_error: 'E-mail é obrigatório' })
  .trim()
  .toLowerCase()
  .email({ message: 'E-mail inválido' })
  .max(254)

/**
 * Senha NOVA (cadastro, convite, redefinição): 10 a 72 caracteres
 * (72 é o limite do bcrypt), com letras e números.
 */
export const senhaNovaSchema = z
  .string({ required_error: 'Senha é obrigatória' })
  .min(10, { message: 'A senha precisa ter pelo menos 10 caracteres' })
  .max(72, { message: 'A senha pode ter no máximo 72 caracteres' })
  .refine((s) => /[A-Za-z]/.test(s) && /[0-9]/.test(s), { message: 'Use letras e números na senha' })

export const loginSchema = z.object({
  email: emailSchema,
  // no login só se limita o tamanho: a regra de força vale para senhas novas
  senha: z.string({ required_error: 'Senha é obrigatória' }).min(1, { message: 'Senha é obrigatória' }).max(72),
  aparelho: z.string().trim().max(120).optional(),
})

export type LoginInput = z.infer<typeof loginSchema>

// Código de acesso de campo (S6): prefixo + 8 caracteres de um alfabeto sem
// ambiguidade (sem I, L, O, 0, 1). Aceita minúsculas e espaços nas pontas.
export const tokenLoginSchema = z.object({
  token: z
    .string({ required_error: 'Código de acesso é obrigatório' })
    .trim()
    .toUpperCase()
    .regex(/^(FUN|ENG)-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/, {
      message: 'Código inválido — formato esperado: FUN-XXXXXXXX ou ENG-XXXXXXXX',
    }),
  /** Identificação opcional do aparelho, para listar e encerrar sessões. */
  aparelho: z.string().trim().max(120).optional(),
})

export const renovarSessaoSchema = z.object({
  refresh_token: z.string({ required_error: 'refresh_token é obrigatório' }).min(40).max(200),
})

export type RenovarSessaoInput = z.infer<typeof renovarSessaoSchema>

export type TokenLoginInput = z.infer<typeof tokenLoginSchema>

export const cadastroSchema = z.object({
  nome_empresa: z
    .string({ required_error: 'Nome da empresa é obrigatório' })
    .trim()
    .min(2, { message: 'Nome da empresa deve ter pelo menos 2 caracteres' })
    .max(100),
  nome_gestor: z
    .string({ required_error: 'Seu nome é obrigatório' })
    .trim()
    .min(2, { message: 'Nome deve ter pelo menos 2 caracteres' })
    .max(100),
  email: emailSchema,
  senha: senhaNovaSchema,
})

export type CadastroInput = z.infer<typeof cadastroSchema>

export const recuperarSenhaSchema = z.object({ email: emailSchema })
export type RecuperarSenhaInput = z.infer<typeof recuperarSenhaSchema>

export const redefinirSenhaSchema = z.object({
  token: z.string({ required_error: 'Token é obrigatório' }).min(20).max(200),
  nova_senha: senhaNovaSchema,
})
export type RedefinirSenhaInput = z.infer<typeof redefinirSenhaSchema>
