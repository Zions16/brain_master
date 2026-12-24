import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { supabase } from '../../lib/supabase'
import { exigir } from '../../middlewares/autorizar'

const entrada = z
  .object({
    categoria: z.enum(['administrativa', 'operacional', 'material', 'outro', 'fatura', 'imposto']),
    descricao: z.string().trim().min(2).max(160),
    centavos: z.number().int().positive().max(999999999999),
    obra_id: z.string().uuid().nullable(),
    competencia: z.string().date(),
    vencimento: z.string().date(),
  })
  .strict()
  .refine((x) => x.obra_id || ['administrativa', 'operacional', 'imposto'].includes(x.categoria))

export function lancamentos(app: FastifyInstance) {
  const base = '/lancamentos'
  const gerir = { preHandler: [exigir('pagamentos.gerenciar')] }
  app.get('/caixa', { preHandler: [exigir('financeiro.ver')] }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const { data, error } = await supabase.rpc('bm_indicadores', {
      p_empresa: req.usuario.empresa_id,
    })
    if (error || !data) return reply.code(500).send({ message: 'Falha ao consultar caixa.' })
    const contratos = await supabase.rpc('bm_previsto_realizado', {
      p_empresa: req.usuario.empresa_id,
    })
    if (contratos.error)
      return reply.code(500).send({ message: 'Falha ao consultar os contratos.' })
    return { data: { ...data, contratos: contratos.data ?? [] } }
  })
  app.get(base, { preHandler: [exigir('financeiro.ver')] }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const { data, error } = await supabase.rpc('bm_lancamentos', {
      p_empresa: req.usuario.empresa_id,
    })
    if (error) return reply.code(500).send({ message: 'Falha ao consultar lançamentos.' })
    return { data }
  })
  app.post(base, gerir, async (req, reply) => {
    const x = entrada.safeParse(req.body)
    if (!x.success)
      return reply.code(400).send({ message: 'Confira descrição, valor, datas e obra.' })
    const { data, error } = await supabase
      .from('financeiro_lancamento')
      .insert({ ...x.data, autor: req.usuario.id, empresa_id: req.usuario.empresa_id })
      .select('id')
      .single()
    if (error?.code === 'P0001') return reply.code(400).send({ message: 'Obra inválida.' })
    if (error) return reply.code(500).send({ message: 'Falha ao registrar lançamento.' })
    return reply.code(201).send({ data })
  })
  app.patch<{ Params: { id: string } }>(base + '/:id', gerir, async (req, reply) => {
    const x = z.object({ baixa: z.string().date() }).strict().safeParse(req.body)
    if (!x.success || !z.string().uuid().safeParse(req.params.id))
      return reply.code(400).send({ message: 'Confira a data da baixa.' })
    const { data, error } = await supabase
      .from('financeiro_lancamento')
      .update({ baixa: x.data.baixa, baixado_por: req.usuario.id })
      .eq('empresa_id', req.usuario.empresa_id)
      .eq('id', req.params.id)
      .is('baixa', null)
      .select('id')
      .maybeSingle()
    if (error?.code === 'P0001')
      return reply.code(400).send({ message: 'A baixa não pode ser futura.' })
    if (error) return reply.code(500).send({ message: 'Falha ao registrar baixa.' })
    if (!data) return reply.code(409).send({ message: 'Conta indisponível ou já baixada.' })
    return { data }
  })
}
