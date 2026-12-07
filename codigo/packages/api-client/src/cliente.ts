// Cliente HTTP da API do Brain Master, compartilhado por web e mobile.
//
// - `fetch` puro (sem axios, sem React): roda no Next, no React Native e no Node.
// - Base URL, token e reação a 401 são injetados por cada app.
// - Erros sempre viram `ApiError` com `code` (contrato em @brain-master/contracts).
// - Timeout por requisição e mensagens claras de indisponibilidade.
// - Renovação de sessão: se `renovarSessao` for informado, um 401 com
//   TOKEN_EXPIRADO tenta renovar uma única vez e repete a requisição.
import {
  codigoPadraoParaStatus,
  ehCodigoErro,
  type CodigoErro,
  type ErroApi,
} from '@brain-master/contracts'

export class ApiError extends Error implements ErroApi {
  readonly name = 'ApiError'
  constructor(
    readonly statusCode: number,
    readonly code: CodigoErro,
    message: string,
    readonly detalhes?: unknown,
  ) {
    super(message)
  }
}

export type MetodoHttp = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

export interface OpcoesCliente {
  /** Ex.: https://api.brainmaster.com.br — sem barra no fim. */
  baseUrl: string
  /** Token de acesso atual (ou null). Chamado a cada requisição. */
  obterToken?: () => string | null | Promise<string | null>
  /** Tenta renovar a sessão; deve devolver true se conseguiu. Chamado no máx. 1x por requisição. */
  renovarSessao?: () => Promise<boolean>
  /** Chamado quando a API responde 401 e não há como renovar (ex.: ir para o login). */
  aoNaoAutenticado?: (erro: ApiError) => void
  /** Tempo máximo por requisição, em ms. Padrão: 15 000. */
  timeoutMs?: number
  /** Implementação de fetch (testes ou ambientes sem fetch global). */
  fetch?: typeof fetch
}

export interface OpcoesRequisicao {
  query?: Record<string, string | number | boolean | undefined | null>
  corpo?: unknown
  sinal?: AbortSignal
  timeoutMs?: number
}

export interface ClienteApi {
  requisitar<T>(metodo: MetodoHttp, caminho: string, opcoes?: OpcoesRequisicao): Promise<T>
  get<T>(caminho: string, opcoes?: OpcoesRequisicao): Promise<T>
  post<T>(caminho: string, corpo?: unknown, opcoes?: OpcoesRequisicao): Promise<T>
  patch<T>(caminho: string, corpo?: unknown, opcoes?: OpcoesRequisicao): Promise<T>
  delete<T>(caminho: string, opcoes?: OpcoesRequisicao): Promise<T>
}

const TIMEOUT_PADRAO_MS = 15_000

function montarUrl(base: string, caminho: string, query?: OpcoesRequisicao['query']): string {
  const url = `${base.replace(/\/+$/, '')}/${caminho.replace(/^\/+/, '')}`
  if (!query) return url
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null) params.append(k, String(v))
  }
  const qs = params.toString()
  return qs ? `${url}?${qs}` : url
}

async function lerCorpo(resposta: Response): Promise<unknown> {
  if (resposta.status === 204) return undefined
  const texto = await resposta.text()
  if (!texto) return undefined
  try {
    return JSON.parse(texto)
  } catch {
    return texto
  }
}

function erroDaResposta(status: number, corpo: unknown): ApiError {
  const c = (corpo && typeof corpo === 'object' ? corpo : {}) as Partial<ErroApi>
  const code = ehCodigoErro(c.code) ? c.code : codigoPadraoParaStatus(status)
  const message =
    typeof c.message === 'string' && c.message
      ? c.message
      : status >= 500
        ? 'O servidor não conseguiu concluir a operação. Tente novamente.'
        : 'Não foi possível concluir a operação.'
  return new ApiError(status, code, message, corpo)
}

export function criarClienteApi(opcoes: OpcoesCliente): ClienteApi {
  if (!opcoes.baseUrl) throw new Error('api-client: baseUrl é obrigatória')
  const fetchDisponivel = opcoes.fetch ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : undefined)
  if (!fetchDisponivel) throw new Error('api-client: fetch não está disponível neste ambiente')
  const fetchImpl: typeof fetch = fetchDisponivel

  async function executar<T>(metodo: MetodoHttp, caminho: string, o: OpcoesRequisicao, jaRenovou: boolean): Promise<T> {
    const controle = new AbortController()
    const limite = o.timeoutMs ?? opcoes.timeoutMs ?? TIMEOUT_PADRAO_MS
    let esgotou = false
    const timer = setTimeout(() => {
      esgotou = true
      controle.abort()
    }, limite)
    const aoAbortarExterno = () => controle.abort()
    o.sinal?.addEventListener('abort', aoAbortarExterno, { once: true })

    const headers: Record<string, string> = { Accept: 'application/json' }
    const token = opcoes.obterToken ? await opcoes.obterToken() : null
    if (token) headers.Authorization = `Bearer ${token}`
    let body: string | undefined
    if (o.corpo !== undefined) {
      headers['Content-Type'] = 'application/json'
      body = JSON.stringify(o.corpo)
    }

    let resposta: Response
    try {
      resposta = await fetchImpl(montarUrl(opcoes.baseUrl, caminho, o.query), {
        method: metodo,
        headers,
        body,
        signal: controle.signal,
      })
    } catch (e) {
      if (esgotou) {
        throw new ApiError(0, 'TEMPO_ESGOTADO', `A API não respondeu em ${Math.round(limite / 1000)} s. Verifique a conexão e tente de novo.`)
      }
      if (o.sinal?.aborted) throw e
      throw new ApiError(0, 'API_INDISPONIVEL', 'Não foi possível falar com o servidor. Verifique a conexão com a internet.', e)
    } finally {
      clearTimeout(timer)
      o.sinal?.removeEventListener('abort', aoAbortarExterno)
    }

    const corpo = await lerCorpo(resposta)

    if (resposta.ok) {
      // A API envolve sucessos em { data: ... }
      if (corpo && typeof corpo === 'object' && 'data' in (corpo as Record<string, unknown>)) {
        return (corpo as { data: T }).data
      }
      return corpo as T
    }

    const erro = erroDaResposta(resposta.status, corpo)
    if (resposta.status === 502 || resposta.status === 503 || resposta.status === 504) {
      throw new ApiError(resposta.status, 'SERVICO_INDISPONIVEL', 'O serviço está temporariamente indisponível. Tente novamente em instantes.', corpo)
    }
    if (resposta.status === 401) {
      if (!jaRenovou && erro.code === 'TOKEN_EXPIRADO' && opcoes.renovarSessao) {
        const renovou = await opcoes.renovarSessao().catch(() => false)
        if (renovou) return executar<T>(metodo, caminho, o, true)
      }
      opcoes.aoNaoAutenticado?.(erro)
    }
    throw erro
  }

  const requisitar = <T>(metodo: MetodoHttp, caminho: string, o: OpcoesRequisicao = {}) => executar<T>(metodo, caminho, o, false)

  return {
    requisitar,
    get: (c, o) => requisitar('GET', c, o),
    post: (c, corpo, o) => requisitar('POST', c, { ...o, corpo }),
    patch: (c, corpo, o) => requisitar('PATCH', c, { ...o, corpo }),
    delete: (c, o) => requisitar('DELETE', c, o),
  }
}
