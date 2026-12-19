// Proxy autenticado para a API (modo api): o navegador chama /api/proxy/<rota>
// e o servidor do web acrescenta o token do cookie httpOnly. Renova o acesso
// automaticamente. Só rotas de /api/v1 da própria API.
import type { NextRequest } from 'next/server'
import { chamarApi, comSessao, origemValida, proibidoPorOrigem, responderComSessao } from '@/servidor/bff'

type Contexto = { params: { caminho: string[] } }

async function encaminhar(req: NextRequest, ctx: Contexto, metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE') {
  if (metodo !== 'GET' && !origemValida(req)) return proibidoPorOrigem()
  // remove um eventual prefixo api/v1 vindo do api-client e impede "subir" de pasta
  const partes = ctx.params.caminho.filter((p) => p !== '..' && p !== '.')
  const semPrefixo = partes[0] === 'api' && partes[1] === 'v1' ? partes.slice(2) : partes
  const caminho = '/' + semPrefixo.map(encodeURIComponent).join('/') + req.nextUrl.search
  const corpo = metodo === 'GET' || metodo === 'DELETE' ? undefined : await req.json().catch(() => undefined)
  const r = await comSessao(req, (token) => chamarApi(req, metodo, caminho, { corpo, token }))
  return responderComSessao(r)
}

export const GET = (req: NextRequest, ctx: Contexto) => encaminhar(req, ctx, 'GET')
export const POST = (req: NextRequest, ctx: Contexto) => encaminhar(req, ctx, 'POST')
export const PATCH = (req: NextRequest, ctx: Contexto) => encaminhar(req, ctx, 'PATCH')
export const DELETE = (req: NextRequest, ctx: Contexto) => encaminhar(req, ctx, 'DELETE')
