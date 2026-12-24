import type { NextRequest } from 'next/server'
import { abrirSessao } from '@/servidor/abrir-sessao'

/** Aceita um convite e já entra (modo api). */
export function POST(req: NextRequest) {
  return abrirSessao(req, '/convites/aceitar')
}
