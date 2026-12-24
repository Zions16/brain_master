import { z } from 'zod'

function documento(v: string) {
  if (/^(\d)\1+$/.test(v)) return false
  for (let n = v.length - 2; n < v.length; n++) {
    let soma = 0
    for (let i = 0; i < n; i++)
      soma += Number(v[i]) * (v.length === 11 ? n + 1 - i : 2 + ((n - i - 1) % 8))
    if ((soma % 11 < 2 ? 0 : 11 - (soma % 11)) !== Number(v[n])) return false
  }
  return true
}
export const pix = z.discriminatedUnion('tipo', [
  z
    .object({
      tipo: z.literal('CPF'),
      valor: z
        .string()
        .regex(/^\d{11}$/)
        .refine(documento),
    })
    .strict(),
  z
    .object({
      tipo: z.literal('CNPJ'),
      valor: z
        .string()
        .regex(/^\d{14}$/)
        .refine(documento),
    })
    .strict(),
  z.object({ tipo: z.literal('Telefone'), valor: z.string().regex(/^\+[1-9]\d{1,14}$/) }).strict(),
  z.object({ tipo: z.literal('E-mail'), valor: z.string().max(77).email().toLowerCase() }).strict(),
  z.object({ tipo: z.literal('Aleatória'), valor: z.string().uuid().toLowerCase() }).strict(),
])
