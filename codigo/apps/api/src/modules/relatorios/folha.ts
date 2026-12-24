import { pix } from './pix'
import { proteger } from './cofre'
import { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { exigir } from '../../middlewares/autorizar'
import { supabase } from '../../lib/supabase'
import { instituicoes } from './instituicoes'

const id = z.string().uuid()
const conta = z.object({
  pix: pix.optional(),
  funcionario_id: id.nullable(),
  banco_ispb: z.string().refine(v => instituicoes.some(i => i.ispb === v)),
  agencia: z.string().regex(/^\d{1,8}$/),
  numero: z.string().regex(/^\d{4,20}$/),
  digito: z.string().regex(/^[0-9X]$/),
  tipo: z.enum(['corrente', 'poupanca']),
}).strict()
const revisao = z.object({
  origem: id,
  itens: z.array(z.object({
    funcionario_id: id, conta_id: id,
    desconto: z.string().regex(/^(0|[1-9]\d{0,11})\.\d{2}$/),
    adiantamento: z.string().regex(/^(0|[1-9]\d{0,11})\.\d{2}$/).optional(),
    motivo: z.string().trim().min(1).max(240).optional(),
  }).strict().refine(i => !i.adiantamento || Number(i.adiantamento.replace('.', '')) <= Number(i.desconto.replace('.', '')))
    .refine(i => i.desconto === '0.00' || Boolean(i.motivo))).min(1),
}).strict()
const campos = 'id,funcionario_id,banco_ispb,tipo,final_conta,pix_tipo'
const ver = { preHandler: [exigir('pagamentos.ver')] }
const gerir = { preHandler: [exigir('pagamentos.gerenciar')] }

export function rotasFolha(app: FastifyInstance) {
  app.post<{ Params: { lote: string } }>('/folha/lotes/:lote/simulacao', gerir, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const input = z.object({
      aprovado_em: z.string().datetime({offset:true}),
      retorno: z.object({
        referencia:id, funcionario_id:id, liquido:z.string().regex(/^\d{1,15}\.\d{2}$/),
        estado:z.enum(['aceito','rejeitado']),
      }).strict().optional(),
    }).strict().safeParse(req.body)
    if (!input.success || !id.safeParse(req.params.lote).success) return reply.code(400).send({code:'SIMULACAO_INVALIDA'})
    const {data,error}=await supabase.rpc('bm_simular_folha',{
      p_empresa:req.usuario.empresa_id,p_autor:req.usuario.id,p_lote:req.params.lote,
      p_aprovado:input.data.aprovado_em,p_retorno:input.data.retorno??null,
    })
    if (error?.code==='42501') return reply.code(403).send({code:'SEM_PERMISSAO'})
    if (error?.code==='P0001') return reply.code(409).send({code:'SIMULACAO_DIVERGENTE'})
    if (error || !data) return reply.code(503).send({code:'SIMULACAO_INDISPONIVEL'})
    return {data}
  })
  app.get<{ Params: { lote: string } }>('/folha/lotes/:lote', ver, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    if (!id.safeParse(req.params.lote).success) return reply.code(400).send({ code: 'LOTE_INVALIDO' })
    const { data, error } = await supabase.from('folha_lote')
      .select('inicio,fim,periodicidade,banco_ispb,previa,aprovacao:folha_aprovacao(criado_em,resumo),reversoes:folha_reversao(id,criado_em,motivo,aprovado_em,autor,aprovado_por)')
      .eq('empresa_id', req.usuario.empresa_id).eq('id', req.params.lote).maybeSingle()
    if (error) return reply.code(500).send({ code: 'FOLHA_INDISPONIVEL' })
    if (!data) return reply.code(404).send({ code: 'LOTE_NAO_ENCONTRADO' })
    const aprovacao = Array.isArray(data.aprovacao) ? data.aprovacao[0] ?? null : data.aprovacao
    if (!aprovacao) return { data: { ...data, aprovacao } }
    const sim = await supabase.from('folha_simulacao').select('itens')
      .eq('empresa_id',req.usuario.empresa_id).eq('lote_id',req.params.lote).eq('aprovado_em',aprovacao.criado_em).maybeSingle()
    if (sim.error) return reply.code(500).send({code:'FOLHA_INDISPONIVEL'})
    return { data: { ...data, aprovacao, simulacao:sim.data?.itens ?? null } }
  })
  app.get<{ Params: { lote: string } }>('/folha/lotes/:lote/aprovacao', ver, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    if (!id.safeParse(req.params.lote).success) return reply.code(400).send({ code: 'LOTE_INVALIDO' })
    const { data, error } = await supabase.from('folha_aprovacao').select('autor,criado_em,resumo')
      .eq('empresa_id', req.usuario.empresa_id).eq('lote_id', req.params.lote).maybeSingle()
    if (error) return reply.code(500).send({ code: 'FOLHA_INDISPONIVEL' })
    if (!data) return reply.code(404).send({ code: 'APROVACAO_NAO_ENCONTRADA' })
    return { data }
  })
  app.post<{ Params: { lote: string } }>('/folha/lotes/:lote/reverter', gerir, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const input = z.object({
      aprovado_em: z.string().datetime({ offset: true }),
      motivo: z.string().trim().min(10).max(240),
    }).strict().safeParse(req.body)
    if (!input.success || !id.safeParse(req.params.lote).success) return reply.code(400).send({ code: 'REVERSAO_INVALIDA' })
    const { data, error } = await supabase.rpc('bm_reverter_folha', {
      p_empresa: req.usuario.empresa_id, p_autor: req.usuario.id, p_lote: req.params.lote,
      p_aprovado_em: input.data.aprovado_em, p_motivo: input.data.motivo,
    })
    if (error?.code === '42501') return reply.code(403).send({ code: 'SEM_PERMISSAO' })
    if (error?.code === 'P0001') return reply.code(409).send({ code: 'REVERSAO_INDISPONIVEL', message: 'A aprovação mudou ou há pagamentos que não estão pendentes.' })
    if (error || !data) return reply.code(500).send({ code: 'FOLHA_INDISPONIVEL' })
    return { data: { id: data } }
  })
  app.get('/folha/contas', ver, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const { data, error } = await supabase.from('folha_conta').select(campos)
      .eq('empresa_id', req.usuario.empresa_id).order('criado_em', { ascending: false })
    if (error) return reply.code(500).send({ code: 'CONTAS_INDISPONIVEIS' })
    return { data }
  })
  app.post('/folha/contas', gerir, async (req, reply) => {
    reply.header('Cache-Control', 'no-store')
    const input = conta.safeParse(req.body)
    if (!input.success) return reply.code(400).send({ code: 'CONTA_INVALIDA' })
    const { agencia, numero, digito, funcionario_id, banco_ispb, tipo } = input.data
    let chavePix
    let cofre
    try {
      cofre = proteger(JSON.stringify([req.usuario.empresa_id, funcionario_id, banco_ispb, tipo]), JSON.stringify([agencia, numero, digito]))
      if (input.data.pix) {
        const { tipo: pix_tipo, valor } = input.data.pix
        const chave = proteger(JSON.stringify(['pix', req.usuario.empresa_id, pix_tipo]), valor)
        chavePix = { pix_tipo, pix_protegido: chave.protegido, pix_indice: chave.indice_conta }
      }
    } catch {
      return reply.code(503).send({ code: 'COFRE_INDISPONIVEL' })
    }
    const { data, error } = await supabase.from('folha_conta').insert({
      ...cofre, ...chavePix, funcionario_id, banco_ispb, tipo, final_conta: numero.slice(-2), empresa_id: req.usuario.empresa_id, autor: req.usuario.id,
    }).select(campos).single()
    if (error?.code === '23505') return reply.code(409).send({ code: 'CONTA_DUPLICADA' })
    if (error?.code === '23503' || error?.code === 'P0001') return reply.code(400).send({ code: 'CONTA_INVALIDA' })
    if (error) return reply.code(500).send({ code: 'CONTA_INDISPONIVEL' })
    return reply.code(201).send({ data })
  })
  for (const acao of ['conferir', 'aprovar']) {
    app.post<{ Params: { lote: string } }>('/folha/lotes/:lote/' + acao, gerir, async (req, reply) => {
      reply.header('Cache-Control', 'no-store')
      const schema = acao === 'aprovar' ? revisao.extend({ confirmacao: z.record(z.unknown()) }) : revisao
      const input = schema.safeParse(req.body)
      if (!id.safeParse(req.params.lote).success || !input.success) return reply.code(400).send({ code: 'REVISAO_INVALIDA' })
      const { data, error } = await supabase.rpc('bm_conferir_lote', {
        p_empresa: req.usuario.empresa_id, p_autor: req.usuario.id, p_lote: req.params.lote,
        p_origem: input.data.origem, p_itens: input.data.itens,
        p_confirmacao: 'confirmacao' in input.data ? input.data.confirmacao : null,
      })
      if (error?.code === '42501') return reply.code(403).send({ code: 'SEM_PERMISSAO' })
      if (error?.code === 'P0001') return reply.code(409).send({ code: 'REVISAR_LOTE' })
      if (error || !data) return reply.code(500).send({ code: 'FOLHA_INDISPONIVEL' })
      return { data }
    })
  }
}
