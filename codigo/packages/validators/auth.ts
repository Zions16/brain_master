// packages/validators/auth.ts

import { z } from 'zod'

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email é obrigatório' })
    .email({ message: 'Email inválido' })
    .toLowerCase(),
  senha: z
    .string({ required_error: 'Senha é obrigatória' })
    .min(8, { message: 'Senha deve ter pelo menos 8 caracteres' }),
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
    .min(2, { message: 'Nome da empresa deve ter pelo menos 2 caracteres' })
    .max(100),
  nome_gestor: z
    .string({ required_error: 'Seu nome é obrigatório' })
    .min(2, { message: 'Nome deve ter pelo menos 2 caracteres' })
    .max(100),
  email: z
    .string({ required_error: 'Email é obrigatório' })
    .email({ message: 'Email inválido' })
    .toLowerCase(),
  senha: z
    .string({ required_error: 'Senha é obrigatória' })
    .min(8, { message: 'Senha deve ter pelo menos 8 caracteres' }),
})

export type CadastroInput = z.infer<typeof cadastroSchema>
