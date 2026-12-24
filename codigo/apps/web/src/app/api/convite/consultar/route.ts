import type { NextRequest } from 'next/server'
import { chamarApi, respostaJson } from '@/servidor/bff'

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token') ?? ''
  return respostaJson(await chamarApi(req, 'GET', `/convites/consultar?token=${encodeURIComponent(token)}`))
}
