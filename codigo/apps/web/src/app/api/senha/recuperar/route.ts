import type { NextRequest } from 'next/server'
import { chamarApi, origemValida, proibidoPorOrigem, respostaJson } from '@/servidor/bff'

export async function POST(req: NextRequest) {
  if (!origemValida(req)) return proibidoPorOrigem()
  const corpo = await req.json().catch(() => ({}))
  return respostaJson(await chamarApi(req, 'POST', '/auth/senha/recuperar', { corpo }))
}
