import type { NextRequest } from 'next/server'
import { abrirSessao } from '@/servidor/abrir-sessao'

/** Login por e-mail e senha (modo api). */
export function POST(req: NextRequest) {
  return abrirSessao(req, '/auth/login')
}
