import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { exigir } from '../../middlewares/autorizar'
import { exigirFuncionario } from '../../lib/acesso'
import { supabase } from '../../lib/supabase'

const novo = z.object({ obra_id: z.string().uuid(), inicio: z.string().date() }).strict()
const fim = z.object({ fim: z.string().date(), motivo: z.string().trim().min(1).max(240) }).strict()
const acesso = { preHandler: [exigir('funcionarios.gerenciar'), exigirFuncionario('funcionarios.gerenciar')] }
const caminho = '/:id/alocacoes'
type Pessoa = { Params: { id: string } }

export function alocacoes(app: FastifyInstance) {
  app.get<Pessoa>(caminho, acesso, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const { data, error } = await supabase
      .from('funcionario_obra')
      .select('*')
      .eq('empresa_id', req.usuario.empresa_id)
      .eq('funcionario_id', req.params.id)
      .order('inicio', { ascending: false })
      .order('id')
    if (error) return reply.code(500).send({ code: 'HISTORICO_INDISPONIVEL' })
    return { data }
  })
  app.post<Pessoa>(caminho, acesso, async (req, reply) => {
    const body = novo.safeParse(req.body)
    if (!body.success)
      return reply.code(400).send({ code: 'ALOCACAO_INVALIDA', message: 'Confira a obra e a data de início.' })
    const { data, error } = await supabase
      .from('funcionario_obra')
      .insert({
        ...body.data,
        funcionario_id: req.params.id,
        empresa_id: req.usuario.empresa_id,
        criado_por: req.usuario.id,
      })
      .select()
      .single()
    if (error?.code === '23P01')
      return reply
        .code(409)
        .send({ code: 'PERIODO_SOBREPOSTO', message: 'Já existe um vínculo nessa obra durante o período informado.' })
    if (error?.code === '23503') return reply.code(404).send({ code: 'OBRA_NAO_ENCONTRADA' })
    if (error) return reply.code(500).send({ code: 'ALOCACAO_INDISPONIVEL' })
    return reply.code(201).send({ data })
  })
  app.patch<{ Params: { id: string; vinculo: string } }>(caminho + '/:vinculo', acesso, async (req, reply) => {
    const body = fim.safeParse(req.body)
    if (!body.success || !z.string().uuid().safeParse(req.params.vinculo).success)
      return reply.code(400).send({ code: 'ENCERRAMENTO_INVALIDO', message: 'Confira a data final e o motivo.' })
    const { data, error } = await supabase
      .from('funcionario_obra')
      .update({ ...body.data, encerrado_por: req.usuario.id })
      .eq('empresa_id', req.usuario.empresa_id)
      .eq('funcionario_id', req.params.id)
      .eq('id', req.params.vinculo)
      .select()
      .maybeSingle()
    if (error?.code === '23514')
      return reply
        .code(400)
        .send({ code: 'PERIODO_INVALIDO', message: 'O último dia não pode ser anterior ao início.' })
    if (error?.code === 'P0001')
      return reply
        .code(409)
        .send({
          code: 'ENCERRAMENTO_BLOQUEADO',
          message:
            error.message === 'MEDICAO_POSTERIOR'
              ? 'Há uma medição após a data escolhida. Confira o último dia de trabalho.'
              : 'Este vínculo já foi encerrado.',
        })
    if (error) return reply.code(500).send({ code: 'ALOCACAO_INDISPONIVEL' })
    if (!data) return reply.code(404).send({ code: 'ALOCACAO_NAO_ENCONTRADA' })
    return { data }
  })
}
