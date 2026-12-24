// Fonte de dados do modo `api` (NEXT_PUBLIC_DATA_MODE=api).
//
// Contagem de pendências e histórico da folha usam o cliente compartilhado.
// Sprint 2: a autenticação é real (lib/sessao.ts + BFF em src/app/api).
import {
  criarClienteApi,
  criarMedicoes,
  criarObras,
  criarServicos,
  criarEquipe,
  criarLeituraFolha,
  criarRepositorioApi,
} from '@brain-master/api-client'
import type { FonteDados } from './fonte-tipos'

// O navegador fala só com o BFF do próprio web (/api/proxy), que acrescenta o
// token do cookie httpOnly. A URL da API fica no servidor (API_URL).
const cliente = criarClienteApi({ baseUrl: '/api/proxy' })

export const fonte: FonteDados = {
  modo: 'api',
  repo: criarRepositorioApi(cliente),
  folha: criarLeituraFolha(cliente),
  medicoes: criarMedicoes(cliente),
  obras: criarObras(cliente),
  servicos: criarServicos(cliente),
  equipe: criarEquipe(cliente),
}
