import type { NextRequest } from 'next/server'
import { abrirSessao } from '@/servidor/abrir-sessao'

/** Cadastro de empresa + gestor; já entra (modo api). */
export function POST(req: NextRequest) {
  return abrirSessao(req, '/auth/cadastro')
}
