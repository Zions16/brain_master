// Modo de dados das interfaces (web e mobile).
//
//   demo — dados fictícios guardados no próprio aparelho/navegador
//   api  — dados reais pela API do Brain Master
//
// A escolha é feita no BUILD (NEXT_PUBLIC_DATA_MODE / EXPO_PUBLIC_DATA_MODE).
// Os dois modos nunca convivem no mesmo build: no modo `api`, o código da
// demonstração não entra no bundle (ver next.config.js e metro.config.js).

export type ModoDados = 'demo' | 'api'

export const MODO_DADOS_PADRAO: ModoDados = 'demo'

/**
 * Lê o modo a partir do valor da variável de ambiente.
 * Ausente → `demo` (comportamento atual). Valor desconhecido → erro, para não
 * cair silenciosamente no modo errado.
 */
export function lerModoDados(valor: string | undefined | null): ModoDados {
  const v = (valor ?? '').trim().toLowerCase()
  if (v === '') return MODO_DADOS_PADRAO
  if (v === 'demo' || v === 'api') return v
  throw new Error(`DATA_MODE inválido: "${valor}". Use "demo" ou "api".`)
}
