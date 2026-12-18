// Repositório do modo `api`.
//
// Operações ainda não conectadas respondem NAO_IMPLEMENTADO.
// Os módulos da integração (ver PLANO_FINALIZACAO_BRAIN_MASTER.md, seção 5)
// substituem estas implementações uma a uma, usando `cliente`.
//
// Os controles da demonstração respondem MODO_DEMO_INDISPONIVEL: no modo
// `api` não existe base fictícia para restaurar nem assinatura simulada.
import {
  OPERACOES_DEMO,
  OPERACOES_REPOSITORIO,
  type RepositorioApp,
} from '@brain-master/contracts'
import { ApiError, type ClienteApi } from './cliente'

export function criarRepositorioApi(cliente: ClienteApi): RepositorioApp {
  const repo: Record<string, () => Promise<never>> = {}
  for (const operacao of OPERACOES_REPOSITORIO) {
    repo[operacao] = () =>
      Promise.reject(
        new ApiError(501, 'NAO_IMPLEMENTADO', `A operação "${operacao}" ainda não está ligada à API. Ela entra nos próximos módulos da integração.`),
      )
  }
  for (const operacao of OPERACOES_DEMO) {
    repo[operacao] = () =>
      Promise.reject(new ApiError(400, 'MODO_DEMO_INDISPONIVEL', 'Este recurso existe só na demonstração.'))
  }
  const integrado = repo as unknown as RepositorioApp
  integrado.contarPendencias = () => cliente.get<{ aprovacoes: number }>('/api/v1/medicoes/pendentes/contagem')
  return integrado
}
