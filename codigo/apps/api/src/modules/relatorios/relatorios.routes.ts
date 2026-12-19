import { randomUUID } from 'node:crypto'
import { FastifyInstance } from 'fastify'
import { autenticar } from '../../middlewares/autenticar'
import { exigir } from '../../middlewares/autorizar'
import { handleFechamentoPeriodo } from './relatorios.controller'
import { supabase } from '../../lib/supabase'
import { instituicoes } from './instituicoes'
import { rotasFolha } from './folha'
import { z } from 'zod'

const competencia = z.string().regex(/^[1-9]\d{3}-(0[1-9]|1[0-2])$/)
const fechamento = z.object({
  mes: competencia,
  chave: z.string().uuid(),
  banco_ispb: z.string().refine(id => instituicoes.some(i => i.ispb === id)).optional(),
  previa: z.object({ total_bruto: z.string(), funcionarios: z.array(z.object({}).passthrough()).min(1) }).strict(),
}).strict()

export async function relatoriosRoutes(app: FastifyInstance) {
  app.addHook('preHandler', autenticar)
  rotasFolha(app)

  app.get('/folha/lotes', { preHandler: [exigir('pagamentos.ver')] }, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const filtros = z.object({
      mes: competencia.optional(),
      pagina: z.coerce.number().int().min(1).max(100000).default(1),
    }).strict().safeParse(req.query)
    if (!filtros.success) return reply.code(400).send({ code: 'FILTRO_INVALIDO' })
    const { mes, pagina } = filtros.data
    const inicio = (pagina - 1) * 25
    let consulta = supabase.from('folha_lote')
      .select('id,inicio,criado_em,banco_ispb,total_bruto:previa->>total_bruto')
      .eq('empresa_id', req.usuario.empresa_id)
    if (mes) consulta = consulta.eq('inicio', mes + '-01')
    const { data, error } = await consulta.order('criado_em', { ascending: false })
      .order('id', { ascending: false }).range(inicio, inicio + 25)
    if (error || !data) return reply.code(500).send({ code: 'FOLHA_INDISPONIVEL' })
    return { data: { lotes: data.slice(0, 25), pagina, tem_mais: data.length > 25 } }
  })

  app.get('/folha/instituicoes', { preHandler: [exigir('pagamentos.ver')] }, async () => ({
    data: instituicoes.map(i => ({ ...i, modalidades_homologadas: [] })),
  }))

  app.post('/folha/lotes', { preHandler: [exigir('pagamentos.gerenciar')] }, async (req, reply) => {
    const entrada = fechamento.safeParse(req.body)
    if (!entrada.success) return reply.code(400).send({ code: 'LOTE_INVALIDO', message: 'Confira o mês, a chave, o banco e a prévia.' })
    const { mes, chave, banco_ispb, previa } = entrada.data
    const { data, error } = await supabase.rpc('bm_fechar_folha', {
      p_empresa: req.usuario.empresa_id, p_autor: req.usuario.id, p_chave: chave,
      p_inicio: mes + '-01', p_banco: banco_ispb ?? null, p_previa: previa,
    })
    if (error?.code === '42501') return reply.code(403).send({ code: 'SEM_PERMISSAO' })
    if (error && ['P0001', '23505', '40001'].includes(error.code)) {
      return reply.code(409).send({ code: 'REVISAR_FOLHA', message: 'Atualize a prévia e confira o lote antes de continuar.' })
    }
    if (error || !data) return reply.code(500).send({ code: 'FOLHA_INDISPONIVEL' })
    return { data: { lote_id: data } }
  })

  app.get<{ Querystring: { mes?: string; preparar?: string } }>('/folha/previa', {
    preHandler: [exigir('pagamentos.ver')],
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store')
    const { mes } = request.query
    if (!competencia.safeParse(mes).success) {
      return reply.code(400).send({ statusCode: 400, code: 'REQUISICAO_INVALIDA', message: 'Informe o mês em AAAA-MM' })
    }
    const { data, error } = await supabase.rpc('bm_previa_folha_mensal', {
      p_empresa: request.usuario.empresa_id, p_inicio: mes + '-01',
    })
    if (error || !data) {
      return reply.code(500).send({ statusCode: 500, code: 'FOLHA_INDISPONIVEL', message: 'Não foi possível conferir a folha' })
    }
    if (request.query.preparar === '1') return { data: { mes, chave: randomUUID(), previa: data } }
    return { data: { mes, ...data } }
  })

  app.get('/fechamento', { preHandler: [exigir('relatorios.ver')], handler: handleFechamentoPeriodo })
}
