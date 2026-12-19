import type { NextRequest } from 'next/server'
import { chamarApi, comSessao, responderComSessao } from '@/servidor/bff'

/** Perfil autenticado; renova o acesso pelo refresh do cookie se preciso. */
export async function GET(req: NextRequest) {
  const r = await comSessao(req, (token) => chamarApi(req, 'GET', '/auth/eu', { token }))
  return responderComSessao(r)
}
