'use client'
// Sessão do web nos dois modos de dados (ADR-007/010).
//
// demo — sessão simulada (lib/sessao-demo): nenhuma credencial é verificada.
// api  — sessão real pelo BFF (/api/sessao/*). Os tokens ficam em cookies
//        httpOnly que o JavaScript não lê; aqui só circula o perfil público.
import type { Perfil } from '@brain-master/shared/tipos'
import { MODO_DEMONSTRACAO } from '@/data'
import { useAuthStore } from '@/store/auth'
import * as demo from './sessao-demo'

export class ErroSessao extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export interface PerfilApi {
  id: string
  nome: string
  email: string | null
  perfil: Perfil
  empresa: { id: string; nome: string; status: string }
  permissoes: string[]
}

/** Perfil completo do servidor (modo api). null no modo demo ou sem sessão. */
export async function obterPerfilCompleto(): Promise<PerfilApi | null> {
  if (MODO_DEMONSTRACAO) return null
  return bff<PerfilApi>('/api/sessao/eu', 'GET').catch(() => null)
}

async function bff<T>(caminho: string, metodo: 'GET' | 'POST', corpo?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(caminho, {
      method: metodo,
      headers: corpo !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
      credentials: 'same-origin',
      cache: 'no-store',
    })
  } catch {
    throw new ErroSessao('Não foi possível conectar. Verifique a internet e tente de novo.', 'API_INDISPONIVEL', 0)
  }
  if (r.status === 204) return undefined as T
  const json = (await r.json().catch(() => ({}))) as { data?: T; code?: string; message?: string }
  if (!r.ok) throw new ErroSessao(json.message ?? 'Não foi possível concluir.', json.code ?? 'ERRO_INTERNO', r.status)
  return json.data as T
}

/** Carrega o perfil autenticado (modo api) e guarda só os dados públicos. */
export async function carregarPerfil(): Promise<Perfil | null> {
  if (MODO_DEMONSTRACAO) return useAuthStore.getState().usuario?.perfil ?? null
  try {
    const p = await bff<PerfilApi>('/api/sessao/eu', 'GET')
    useAuthStore.getState().setAuth({ id: p.id, nome: p.nome, perfil: p.perfil, empresa_id: p.empresa.id })
    return p.perfil
  } catch {
    useAuthStore.getState().clearAuth()
    return null
  }
}

async function aposEntrar(): Promise<Perfil> {
  const perfil = await carregarPerfil()
  if (!perfil) throw new ErroSessao('Não foi possível carregar o seu perfil.', 'ERRO_INTERNO', 500)
  return perfil
}

export async function entrarComEmail(email: string, senha: string): Promise<Perfil> {
  if (MODO_DEMONSTRACAO) {
    demo.entrarComoPerfil('GESTOR')
    return 'GESTOR'
  }
  await bff('/api/sessao/entrar', 'POST', { email, senha })
  return aposEntrar()
}

export async function entrarComCodigo(codigo: string): Promise<Perfil> {
  if (MODO_DEMONSTRACAO) {
    const perfil: Perfil = codigo.startsWith('ENG-') ? 'ENGENHEIRO' : 'FUNCIONARIO'
    demo.entrarComoPerfil(perfil)
    return perfil
  }
  await bff('/api/sessao/codigo', 'POST', { token: codigo })
  return aposEntrar()
}

export async function cadastrar(dados: { nome_empresa: string; nome_gestor: string; email: string; senha: string }): Promise<Perfil> {
  if (MODO_DEMONSTRACAO) {
    demo.entrarComoPerfil('GESTOR', { id: 'u-gestor', nome: dados.nome_gestor })
    return 'GESTOR'
  }
  await bff('/api/sessao/cadastro', 'POST', dados)
  return aposEntrar()
}

export async function aceitarConvite(dados: { token: string; nome: string; senha: string }): Promise<Perfil> {
  await bff('/api/convite/aceitar', 'POST', dados)
  return aposEntrar()
}

export async function consultarConvite(token: string) {
  return bff<{ empresa: string; email: string; nome: string | null; perfil: string; expira_em: string }>(
    `/api/convite/consultar?token=${encodeURIComponent(token)}`,
    'GET',
  )
}

export async function recuperarSenha(email: string): Promise<string> {
  const r = await bff<{ mensagem: string }>('/api/senha/recuperar', 'POST', { email })
  return r.mensagem
}

export async function redefinirSenha(token: string, novaSenha: string): Promise<void> {
  await bff('/api/senha/redefinir', 'POST', { token, nova_senha: novaSenha })
}

export async function sair(): Promise<void> {
  if (MODO_DEMONSTRACAO) {
    demo.sair()
    return
  }
  await bff('/api/sessao/sair', 'POST').catch(() => undefined)
  useAuthStore.getState().clearAuth()
}
