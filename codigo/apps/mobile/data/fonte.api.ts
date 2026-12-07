// Fonte de dados do modo `api` (EXPO_PUBLIC_DATA_MODE=api).
//
// Sprint 1: a estrutura existe, mas NENHUMA tela está ligada à API — todas as
// operações respondem NAO_IMPLEMENTADO (ver @brain-master/api-client). O token
// ficará no SecureStore (lib/token-seguro.ts) no módulo de autenticação.
import { criarClienteApi, criarRepositorioApi } from '@brain-master/api-client'
import type { FonteDados } from './fonte-tipos'

const cliente = criarClienteApi({
  // validada no bundle pelo metro.config.js
  baseUrl: process.env.EXPO_PUBLIC_API_URL ?? '',
})

export const fonte: FonteDados = {
  modo: 'api',
  repo: criarRepositorioApi(cliente),
  preparar: async () => {},
}
