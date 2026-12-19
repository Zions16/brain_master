// BFF (backend-for-frontend) do web — roda SÓ no servidor do Next (route handlers).
//
// A sessão do navegador vive em dois cookies httpOnly (o JavaScript da página
// não os lê — protege contra roubo de token por XSS):
//   bm_access   access token da API (1 h), enviado a todas as rotas
//   bm_refresh  refresh token (30 dias). path=/ para o middleware enxergar a
//               sessão depois que o access (1 h) expira; continua httpOnly
// SameSite=Lax + checagem de Origin nos POST protegem contra CSRF.
// Nenhum token é guardado em localStorage/sessionStorage.
import { NextResponse, type NextRequest } from 'next/server'
import type { SessaoEmitida } from '@brain-master/contracts'

export const COOKIE_ACCESS = 'bm_access'
export const COOKIE_REFRESH = 'bm_refresh'
const SESSAO_DIAS = 30

function urlDaApi(): string {
  const url = process.env.API_URL ?? process.env.NEXT_PUBLIC_API_URL
  if (!url) throw new Error('API_URL não configurada no servidor do web')
  return url.replace(/\/+$/, '')
}

const producao = process.env.NODE_ENV === 'production'

/** IP do navegador, para o limite de tentativas da API valer por usuário. */
function ipDoNavegador(req: NextRequest): string | null {
  const encaminhado = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return encaminhado || req.ip || null
}

export interface RespostaApi {
  status: number
  corpo: { data?: unknown; code?: string; message?: string; statusCode?: number } | null
}

/** Chama a API do Brain Master a partir do servidor do web. */
export async function chamarApi(
  req: NextRequest,
  metodo: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  caminho: string,
  opcoes: { corpo?: unknown; token?: string | null } = {},
): Promise<RespostaApi> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (opcoes.corpo !== undefined) headers['Content-Type'] = 'application/json'
  if (opcoes.token) headers.Authorization = `Bearer ${opcoes.token}`
  const segredo = process.env.BFF_SEGREDO
  const ip = ipDoNavegador(req)
  if (segredo && ip) {
    headers['x-bm-bff'] = segredo
    headers['x-bm-ip-cliente'] = ip
  }

  try {
    const r = await fetch(`${urlDaApi()}/api/v1${caminho}`, {
      method: metodo,
      headers,
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    })
    const texto = await r.text()
    return { status: r.status, corpo: texto ? (JSON.parse(texto) as RespostaApi['corpo']) : null }
  } catch {
    return { status: 503, corpo: { statusCode: 503, code: 'API_INDISPONIVEL', message: 'Não foi possível falar com o servidor. Tente de novo.' } }
  }
}

export function gravarSessao(res: NextResponse, sessao: SessaoEmitida): void {
  res.cookies.set(COOKIE_ACCESS, sessao.access_token, {
    httpOnly: true,
    secure: producao,
    sameSite: 'lax',
    path: '/',
    maxAge: sessao.expires_in,
  })
  res.cookies.set(COOKIE_REFRESH, sessao.refresh_token, {
    httpOnly: true,
    secure: producao,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSAO_DIAS * 24 * 60 * 60,
  })
}

export function limparSessao(res: NextResponse): void {
  res.cookies.set(COOKIE_ACCESS, '', { httpOnly: true, secure: producao, sameSite: 'lax', path: '/', maxAge: 0 })
  res.cookies.set(COOKIE_REFRESH, '', { httpOnly: true, secure: producao, sameSite: 'lax', path: '/', maxAge: 0 })
}

/** CSRF: POST/PATCH/DELETE só da própria origem. */
export function origemValida(req: NextRequest): boolean {
  const origem = req.headers.get('origin')
  return origem !== null && origem === req.nextUrl.origin
}

export function respostaJson(r: RespostaApi): NextResponse {
  if (r.status === 204) return new NextResponse(null, { status: 204 })
  return NextResponse.json(r.corpo ?? {}, { status: r.status })
}

export function proibidoPorOrigem(): NextResponse {
  return NextResponse.json({ statusCode: 403, code: 'SEM_PERMISSAO', message: 'Origem não permitida' }, { status: 403 })
}

const CODIGOS_DE_SESSAO_ENCERRADA = new Set(['SESSAO_REVOGADA', 'TOKEN_INVALIDO', 'TOKEN_AUSENTE', 'CONTA_INATIVA', 'EMPRESA_INATIVA'])

/**
 * Executa uma chamada autenticada; se o access expirou (ou não há access mas
 * há refresh), renova uma vez com o refresh do cookie e repete.
 * Devolve a resposta e, se renovou, a sessão nova (para gravar nos cookies).
 */
export async function comSessao(
  req: NextRequest,
  executar: (token: string | null) => Promise<RespostaApi>,
): Promise<{ resposta: RespostaApi; sessaoNova?: SessaoEmitida; encerrar?: boolean }> {
  const access = req.cookies.get(COOKIE_ACCESS)?.value ?? null
  const refresh = req.cookies.get(COOKIE_REFRESH)?.value ?? null

  let resposta = access ? await executar(access) : null
  const precisaRenovar = !resposta || (resposta.status === 401 && resposta.corpo?.code === 'TOKEN_EXPIRADO')
  if (!precisaRenovar) {
    const encerrar = resposta!.status === 401 && CODIGOS_DE_SESSAO_ENCERRADA.has(resposta!.corpo?.code ?? '')
    return { resposta: resposta!, encerrar }
  }
  if (!refresh) {
    return { resposta: resposta ?? { status: 401, corpo: { statusCode: 401, code: 'TOKEN_AUSENTE', message: 'Entre para continuar' } }, encerrar: true }
  }

  const renovada = await chamarApi(req, 'POST', '/auth/sessao/renovar', { corpo: { refresh_token: refresh } })
  if (renovada.status !== 200) return { resposta: renovada, encerrar: renovada.status === 401 || renovada.status === 403 }
  const sessaoNova = renovada.corpo!.data as SessaoEmitida
  resposta = await executar(sessaoNova.access_token)
  return { resposta, sessaoNova }
}

/** Responde aplicando cookies novos (renovação) ou limpando (sessão encerrada). */
export function responderComSessao(r: { resposta: RespostaApi; sessaoNova?: SessaoEmitida; encerrar?: boolean }): NextResponse {
  const res = respostaJson(r.resposta)
  if (r.sessaoNova) gravarSessao(res, r.sessaoNova)
  if (r.encerrar) limparSessao(res)
  return res
}
