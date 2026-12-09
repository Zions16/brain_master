import type { NextRequest } from 'next/server'
import { abrirSessao } from '@/servidor/abrir-sessao'

/** Login por código de acesso FUN/ENG (modo api). */
export function POST(req: NextRequest) {
  return abrirSessao(req, '/auth/token-login')
}
