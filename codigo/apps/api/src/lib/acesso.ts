// Autorização por escopo (S4/S5) — a API é a autoridade final.
//
// A matriz (@brain-master/permissoes) diz QUEM pode fazer cada ação e em que
// ESCOPO. Este módulo confere o escopo contra o banco, porque a API usa a
// service_role (que ignora RLS):
//
//   empresa           o registro pertence à empresa do usuário (RN-030)
//   obras_vinculadas  a obra está em obra_usuario para o usuário (RN-031);
//                     o funcionário está alocado numa dessas obras
//   proprio           o registro é do próprio funcionário (RN-032)
//
// Registros de outra empresa respondem 404 (não revelam que existem).
import type { FastifyRequest } from 'fastify'
import { escopoDe, pode, type Acao } from '@brain-master/permissoes'
import type { UsuarioSession } from '@brain-master/shared/tipos'
import { supabase } from './supabase'
import { AppError, erros } from './app-error'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function ehUuid(valor: unknown): valor is string {
  return typeof valor === 'string' && UUID.test(valor)
}

function escopoObrigatorio(usuario: UsuarioSession, acao: Acao) {
  const escopo = escopoDe(usuario.perfil, acao)
  if (!escopo) throw erros.semPermissao()
  return escopo
}

/** IDs das obras às quais o usuário (engenheiro/compras) está vinculado. */
export async function obrasVinculadas(usuarioId: string, empresaId: string): Promise<string[]> {
  const { data, error } = await supabase
    .from('obra_usuario')
    .select('obra_id, obra:obra_id!inner(empresa_id)')
    .eq('usuario_id', usuarioId)
    .eq('obra.empresa_id', empresaId)
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao verificar obras vinculadas')
  return (data ?? []).map((l) => l.obra_id as string)
}

export function hojeRecife() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Recife' }).format(new Date())
}

async function obraDoFuncionario(funcionarioId: string, empresaId: string): Promise<string[] | null> {
  const { data, error } = await supabase
    .from('funcionario')
    .select('id, funcionario_obra(obra_id,inicio,fim)')
    .eq('id', funcionarioId)
    .eq('empresa_id', empresaId)
    .maybeSingle()
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao verificar funcionário')
  const hoje = hojeRecife()
  return data?.funcionario_obra.filter(v => v.inicio <= hoje && (!v.fim || v.fim >= hoje)).map(v => String(v.obra_id)) ?? null
}

/** Garante que o usuário pode executar `acao` na obra. */
export async function garantirAcessoObra(usuario: UsuarioSession, obraId: unknown, acao: Acao): Promise<void> {
  const escopo = escopoObrigatorio(usuario, acao)
  if (!ehUuid(obraId)) throw erros.naoEncontrado('Obra não encontrada')

  const { data: obra, error } = await supabase
    .from('obra')
    .select('id')
    .eq('id', obraId)
    .eq('empresa_id', usuario.empresa_id)
    .maybeSingle()
  if (error) throw new AppError(500, 'ERRO_INTERNO', 'Erro ao verificar obra')
  if (!obra) throw erros.naoEncontrado('Obra não encontrada')

  if (escopo === 'empresa') return

  if (escopo === 'obras_vinculadas') {
    const vinculadas = await obrasVinculadas(usuario.id, usuario.empresa_id)
    if (!vinculadas.includes(obraId)) throw erros.obraNaoVinculada()
    return
  }

  // proprio: o funcionário só acessa a obra em que está alocado
  const func = await obraDoFuncionario(usuario.id, usuario.empresa_id)
  if (!func?.includes(obraId)) throw erros.obraNaoVinculada()
}

/** Garante que o usuário pode executar `acao` sobre o funcionário. */
export async function garantirAcessoFuncionario(usuario: UsuarioSession, funcionarioId: unknown, acao: Acao): Promise<void> {
  const escopo = escopoObrigatorio(usuario, acao)
  if (!ehUuid(funcionarioId)) throw erros.naoEncontrado('Funcionário não encontrado')

  const func = await obraDoFuncionario(funcionarioId, usuario.empresa_id)
  if (!func) throw erros.naoEncontrado('Funcionário não encontrado')

  if (escopo === 'empresa') return

  if (escopo === 'proprio') {
    if (funcionarioId !== usuario.id) throw erros.registroDeOutroFuncionario()
    return
  }

  const vinculadas = await obrasVinculadas(usuario.id, usuario.empresa_id)
  if (!func.some(id => vinculadas.includes(id))) {
    throw new AppError(403, 'OBRA_NAO_VINCULADA', 'Este funcionário não está em uma obra vinculada a você')
  }
}

/**
 * Restrição de listagem de funcionários para o usuário:
 *   null         → sem restrição além da empresa
 *   string[]     → somente funcionários alocados nestas obras
 */
export async function obrasPermitidasParaListar(usuario: UsuarioSession, acao: Acao): Promise<string[] | null> {
  const escopo = escopoObrigatorio(usuario, acao)
  if (escopo === 'empresa') return null
  if (escopo === 'obras_vinculadas') return obrasVinculadas(usuario.id, usuario.empresa_id)
  const func = await obraDoFuncionario(usuario.id, usuario.empresa_id)
  return func ?? []
}

/** O perfil pode ver valores de cobrança, contrato e margem? */
export function podeVerFinanceiro(usuario: UsuarioSession): boolean {
  return pode(usuario.perfil, 'obras.ver_financeiro')
}

// ── preHandlers ──────────────────────────────────────────────────────────────

type ComParams = FastifyRequest<{ Params: Record<string, string> }>

export function exigirObra(acao: Acao, parametro = 'obraId') {
  return async (request: FastifyRequest) => {
    await garantirAcessoObra(request.usuario, (request as ComParams).params?.[parametro], acao)
  }
}

export function exigirFuncionario(acao: Acao, parametro = 'id') {
  return async (request: FastifyRequest) => {
    await garantirAcessoFuncionario(request.usuario, (request as ComParams).params?.[parametro], acao)
  }
}
