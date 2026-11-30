'use client'
// Sessão de DEMONSTRAÇÃO. Não é autenticação: nenhuma credencial é verificada.
// O cookie `bm_token` só existe para satisfazer o middleware de rotas, que
// continua ativo e inalterado. O valor `demo` é recusado pela API real.
import { useAuthStore } from '@/store/auth'
import { USUARIO_DEMO } from './perfis'
import type { Perfil } from '@/data/types'

const EMPRESA_DEMO = 'emp-vale-norte'

export function entrarComoPerfil(perfil: Perfil, override?: { id: string; nome: string }) {
  const u = override ?? USUARIO_DEMO[perfil]
  document.cookie = 'bm_token=demo; path=/; max-age=86400; samesite=lax'
  useAuthStore.getState().setAuth({ id: u.id, nome: u.nome, perfil, empresa_id: EMPRESA_DEMO })
}

export function sair() {
  document.cookie = 'bm_token=; path=/; max-age=0'
  useAuthStore.getState().clearAuth()
}
