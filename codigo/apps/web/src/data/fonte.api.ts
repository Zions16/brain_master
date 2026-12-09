// Fonte de dados do modo `api` (NEXT_PUBLIC_DATA_MODE=api).
//
// Sprint 1: a estrutura existe, mas NENHUMA tela está ligada à API — todas as
// operações de dados respondem NAO_IMPLEMENTADO (ver @brain-master/api-client).
// Sprint 2: a autenticação é real (lib/sessao.ts + BFF em src/app/api).
import { criarClienteApi, criarRepositorioApi } from '@brain-master/api-client'
import type { FonteDados } from './fonte-tipos'

// O navegador fala só com o BFF do próprio web (/api/proxy), que acrescenta o
// token do cookie httpOnly. A URL da API fica no servidor (API_URL).
const cliente = criarClienteApi({ baseUrl: '/api/proxy' })

export const fonte: FonteDados = { modo: 'api', repo: criarRepositorioApi(cliente) }
