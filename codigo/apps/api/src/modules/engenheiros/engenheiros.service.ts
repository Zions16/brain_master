import { randomUUID } from 'crypto'
import { createClient } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import { config } from '../../lib/config'
import { novoCodigoAcesso } from '../../lib/codigo-acesso'
import { revogarSessoesDe } from '../../lib/sessao'

let authAdminClient: ReturnType<typeof createClient> | null = null
function clienteAdmin() {
  if (!authAdminClient) {
    const c = config()
    authAdminClient = createClient(c.supabaseUrl, c.supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  }
  return authAdminClient
}

/** O código de acesso NUNCA é devolvido em listagens — só a data em que foi gerado. */
export interface EngenheiroRow {
  id: string
  nome: string
  perfil: string
  codigo_acesso_gerado_em: string | null
  created_at: string
}

/** Resposta de criação/regeneração: o código em texto aparece só aqui, uma vez. */
export interface EngenheiroComCodigo extends EngenheiroRow {
  codigo_acesso: string
}

const COLUNAS = 'id, nome, perfil, codigo_acesso_gerado_em, created_at'

export async function listarEngenheiros(empresaId: string): Promise<EngenheiroRow[]> {
  const { data, error } = await supabase
    .from('usuario')
    .select(COLUNAS)
    .eq('empresa_id', empresaId)
    .eq('perfil', 'ENGENHEIRO')
    .order('nome', { ascending: true })

  if (error) throw { statusCode: 500, message: 'Erro ao listar engenheiros' }
  return (data ?? []) as EngenheiroRow[]
}

export async function criarEngenheiro(nome: string, empresaId: string): Promise<EngenheiroComCodigo> {
  const { codigo, hash, geradoEm } = novoCodigoAcesso('ENG')
  // E-mail interno aleatório — nunca usado para login, só satisfaz o Supabase Auth.
  // Não contém o código de acesso.
  const emailInterno = `eng-${randomUUID()}@eng.brainmaster.internal`

  const { data: authData, error: authError } = await clienteAdmin().auth.admin.createUser({
    email: emailInterno,
    password: randomUUID(),
    email_confirm: true,
  })

  if (authError || !authData.user) {
    throw { statusCode: 500, message: 'Erro ao criar conta do engenheiro' }
  }

  const { data, error } = await supabase
    .from('usuario')
    .insert({
      id: authData.user.id,
      empresa_id: empresaId,
      nome: nome.trim(),
      perfil: 'ENGENHEIRO',
      codigo_acesso_hash: hash,
      codigo_acesso_gerado_em: geradoEm,
    })
    .select(COLUNAS)
    .single()

  if (error || !data) {
    await clienteAdmin().auth.admin.deleteUser(authData.user.id)
    throw { statusCode: 500, message: 'Erro ao cadastrar engenheiro' }
  }

  return { ...(data as EngenheiroRow), codigo_acesso: codigo }
}

export async function regenerarToken(id: string, empresaId: string): Promise<EngenheiroComCodigo> {
  const { data: existe, error: errBusca } = await supabase
    .from('usuario')
    .select('id')
    .eq('id', id)
    .eq('empresa_id', empresaId)
    .eq('perfil', 'ENGENHEIRO')
    .eq('ativo', true)
    .maybeSingle()

  if (errBusca || !existe) throw { statusCode: 404, message: 'Engenheiro não encontrado' }

  const { codigo, hash, geradoEm } = novoCodigoAcesso('ENG')

  const { data, error } = await supabase
    .from('usuario')
    .update({ codigo_acesso_hash: hash, codigo_acesso_gerado_em: geradoEm })
    .eq('id', id)
    .eq('empresa_id', empresaId)
    .eq('perfil', 'ENGENHEIRO')
    .eq('ativo', true)
    .select(COLUNAS)
    .single()

  if (error || !data) throw { statusCode: 500, message: 'Erro ao regenerar código' }

  // O código antigo deixa de valer e as sessões abertas com ele são encerradas.
  await revogarSessoesDe({ tipo: 'usuario', id }, 'código regenerado')

  return { ...(data as EngenheiroRow), codigo_acesso: codigo }
}

/** Revoga o código (sem gerar outro): o engenheiro não entra mais até o gestor regenerar. */
export async function revogarCodigo(id: string, empresaId: string): Promise<void> {
  const { data, error } = await supabase
    .from('usuario')
    .update({ codigo_acesso_hash: null, codigo_acesso_gerado_em: null })
    .eq('id', id)
    .eq('empresa_id', empresaId)
    .eq('perfil', 'ENGENHEIRO')
    .select('id')
  if (error) throw { statusCode: 500, message: 'Erro ao revogar o código' }
  if (!data || data.length === 0) throw { statusCode: 404, message: 'Engenheiro não encontrado' }
  await revogarSessoesDe({ tipo: 'usuario', id }, 'código revogado')
}
