import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

// Porta de entrada das rotas (UX). A segurança real está na API: cada
// requisição é autenticada e autorizada lá. Aqui só se evita mostrar telas
// internas para quem claramente não tem sessão.
//
// demo — cookie `bm_token` da sessão simulada
// api  — cookies httpOnly da sessão real (bm_access ou bm_refresh)
const MODO_API = process.env.NEXT_PUBLIC_DATA_MODE === 'api'

/** Telas que não exigem sessão. */
const PUBLICAS = ['/login', '/cadastro', '/recuperar-senha', '/redefinir-senha', '/convite']
/** Com sessão aberta, estas mandam para o início. */
const SO_SEM_SESSAO = ['/login', '/cadastro']

function temSessao(request: NextRequest): boolean {
  if (MODO_API) return Boolean(request.cookies.get('bm_access')?.value || request.cookies.get('bm_refresh')?.value)
  return Boolean(request.cookies.get('bm_token')?.value)
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const comSessao = temSessao(request)
  const publica = PUBLICAS.some((p) => pathname.startsWith(p))

  if (!comSessao && !publica) {
    return NextResponse.redirect(new URL('/login', request.url))
  }
  if (comSessao && SO_SEM_SESSAO.some((p) => pathname.startsWith(p))) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api).*)'],
}
