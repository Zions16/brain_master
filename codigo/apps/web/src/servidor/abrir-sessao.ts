// Abre sessão pelo BFF: chama a API e grava os tokens SÓ nos cookies httpOnly.
// O corpo devolvido ao navegador traz apenas o usuário (sem tokens).
import { NextResponse, type NextRequest } from 'next/server'
import type { SessaoEmitida } from '@brain-master/contracts'
import { chamarApi, gravarSessao, origemValida, proibidoPorOrigem, respostaJson } from './bff'

export async function abrirSessao(req: NextRequest, caminhoApi: string): Promise<NextResponse> {
  if (!origemValida(req)) return proibidoPorOrigem()
  const corpo = await req.json().catch(() => ({}))
  const r = await chamarApi(req, 'POST', caminhoApi, { corpo })
  if (r.status !== 200 && r.status !== 201) return respostaJson(r)
  const sessao = r.corpo!.data as SessaoEmitida
  const res = NextResponse.json({ data: { usuario: sessao.usuario } }, { status: r.status })
  gravarSessao(res, sessao)
  return res
}
