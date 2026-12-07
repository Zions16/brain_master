// Fonte de dados do modo `api` (NEXT_PUBLIC_DATA_MODE=api).
//
// Sprint 1: a estrutura existe, mas NENHUMA tela está ligada à API — todas as
// operações respondem NAO_IMPLEMENTADO (ver @brain-master/api-client). A sessão
// real (cookie httpOnly via BFF) entra no módulo de autenticação.
import { criarClienteApi, criarRepositorioApi } from '@brain-master/api-client'
import type { FonteDados } from './fonte-tipos'

const cliente = criarClienteApi({
  // validada no build pelo next.config.js
  baseUrl: process.env.NEXT_PUBLIC_API_URL ?? '',
})

export const fonte: FonteDados = { modo: 'api', repo: criarRepositorioApi(cliente) }
