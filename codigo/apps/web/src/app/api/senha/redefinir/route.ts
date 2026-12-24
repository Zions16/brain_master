import type { NextRequest } from 'next/server'
import { chamarApi, limparSessao, origemValida, proibidoPorOrigem, respostaJson } from '@/servidor/bff'

/** Redefine a senha; as sessões da conta são encerradas pela API. */
export async function POST(req: NextRequest) {
  if (!origemValida(req)) return proibidoPorOrigem()
  const corpo = await req.json().catch(() => ({}))
  const res = respostaJson(await chamarApi(req, 'POST', '/auth/senha/redefinir', { corpo }))
  limparSessao(res)
  return res
}
