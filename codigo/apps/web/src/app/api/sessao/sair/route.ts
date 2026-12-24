import { NextResponse, type NextRequest } from 'next/server'
import { COOKIE_ACCESS, chamarApi, limparSessao, origemValida, proibidoPorOrigem } from '@/servidor/bff'

/** Encerra a sessão na API (revoga) e apaga os cookies. */
export async function POST(req: NextRequest) {
  if (!origemValida(req)) return proibidoPorOrigem()
  const access = req.cookies.get(COOKIE_ACCESS)?.value
  if (access) await chamarApi(req, 'POST', '/auth/logout', { token: access })
  const res = new NextResponse(null, { status: 204 })
  limparSessao(res)
  return res
}
