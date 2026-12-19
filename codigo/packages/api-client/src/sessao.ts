// Gerenciador de sessão do cliente (ADR-010), compartilhado por mobile e testes.
//
// - access token: SÓ em memória (some ao fechar o app; volta pela renovação);
// - refresh token: no armazenamento injetado pelo app (SecureStore no mobile).
//   Nunca em localStorage/AsyncStorage;
// - renovação com uma única chamada em voo (várias requisições com 401
//   simultâneo esperam a mesma renovação — evita "reuso" de refresh);
// - qualquer falha definitiva de sessão limpa tudo e avisa o app.
//
// O web NÃO usa este módulo no navegador: lá a sessão fica em cookies
// httpOnly geridos pelo servidor do Next (BFF), fora do alcance de JavaScript.
import type { PerfilAutenticado, SessaoEmitida, UsuarioDaSessao } from '@brain-master/contracts'
import { ApiError, criarClienteApi, type ClienteApi } from './cliente'

export const PREFIXO_API = '/api/v1'

export interface ArmazenamentoSessao {
  lerRefresh(): Promise<string | null>
  gravarRefresh(token: string): Promise<void>
  apagarRefresh(): Promise<void>
}

export interface OpcoesGestorSessao {
  baseUrl: string
  armazenamento: ArmazenamentoSessao
  /** Identificação do aparelho, para o usuário reconhecer as sessões. */
  aparelho?: string
  /** Chamado quando a sessão acaba sem o usuário pedir (revogada, expirada). */
  aoEncerrar?: (motivo: ApiError) => void
  fetch?: typeof fetch
  timeoutMs?: number
}

export interface GestorSessao {
  /** Cliente HTTP autenticado (token e renovação automáticos). */
  readonly cliente: ClienteApi
  entrarComEmail(email: string, senha: string): Promise<UsuarioDaSessao>
  entrarComCodigo(codigo: string): Promise<UsuarioDaSessao>
  cadastrar(dados: { nome_empresa: string; nome_gestor: string; email: string; senha: string }): Promise<UsuarioDaSessao>
  aceitarConvite(dados: { token: string; nome: string; senha: string }): Promise<UsuarioDaSessao>
  /** Reabre a sessão a partir do refresh guardado. false = precisa entrar de novo. */
  restaurar(): Promise<boolean>
  renovar(): Promise<boolean>
  eu(): Promise<PerfilAutenticado>
  sair(): Promise<void>
  recuperarSenha(email: string): Promise<void>
  redefinirSenha(token: string, novaSenha: string): Promise<void>
  temSessao(): boolean
}

const ENCERRAM_SESSAO = new Set(['SESSAO_REVOGADA', 'TOKEN_INVALIDO', 'TOKEN_EXPIRADO', 'CONTA_INATIVA', 'EMPRESA_INATIVA'])

export function criarGestorSessao(opcoes: OpcoesGestorSessao): GestorSessao {
  let access: string | null = null
  let renovacaoEmVoo: Promise<boolean> | null = null

  const publico = criarClienteApi({ baseUrl: opcoes.baseUrl, fetch: opcoes.fetch, timeoutMs: opcoes.timeoutMs })

  async function limpar() {
    access = null
    await opcoes.armazenamento.apagarRefresh()
  }

  async function aplicar(sessao: SessaoEmitida): Promise<UsuarioDaSessao> {
    access = sessao.access_token
    await opcoes.armazenamento.gravarRefresh(sessao.refresh_token)
    return sessao.usuario
  }

  async function executarRenovacao(): Promise<boolean> {
    const refresh = await opcoes.armazenamento.lerRefresh()
    if (!refresh) return false
    try {
      await aplicar(await publico.post<SessaoEmitida>(`${PREFIXO_API}/auth/sessao/renovar`, { refresh_token: refresh }))
      return true
    } catch (e) {
      if (e instanceof ApiError && (e.statusCode === 401 || e.statusCode === 403)) {
        await limpar()
        if (ENCERRAM_SESSAO.has(e.code)) opcoes.aoEncerrar?.(e)
      }
      // sem rede: mantém o refresh para tentar de novo depois
      return false
    }
  }

  function renovar(): Promise<boolean> {
    if (!renovacaoEmVoo) {
      renovacaoEmVoo = executarRenovacao().finally(() => {
        renovacaoEmVoo = null
      })
    }
    return renovacaoEmVoo
  }

  const cliente = criarClienteApi({
    baseUrl: opcoes.baseUrl,
    fetch: opcoes.fetch,
    timeoutMs: opcoes.timeoutMs,
    obterToken: () => access,
    renovarSessao: renovar,
    aoNaoAutenticado: (erro) => {
      if (ENCERRAM_SESSAO.has(erro.code)) {
        void limpar()
        opcoes.aoEncerrar?.(erro)
      }
    },
  })

  return {
    cliente,
    entrarComEmail: async (email, senha) =>
      aplicar(await publico.post<SessaoEmitida>(`${PREFIXO_API}/auth/login`, { email, senha, aparelho: opcoes.aparelho })),
    entrarComCodigo: async (codigo) =>
      aplicar(await publico.post<SessaoEmitida>(`${PREFIXO_API}/auth/token-login`, { token: codigo, aparelho: opcoes.aparelho })),
    cadastrar: async (dados) => aplicar(await publico.post<SessaoEmitida>(`${PREFIXO_API}/auth/cadastro`, dados)),
    aceitarConvite: async (dados) => aplicar(await publico.post<SessaoEmitida>(`${PREFIXO_API}/convites/aceitar`, dados)),
    restaurar: async () => (access ? true : renovar()),
    renovar,
    eu: () => cliente.get<PerfilAutenticado>(`${PREFIXO_API}/auth/eu`),
    sair: async () => {
      if (access) await cliente.post(`${PREFIXO_API}/auth/logout`).catch(() => undefined)
      await limpar()
    },
    recuperarSenha: async (email) => {
      await publico.post(`${PREFIXO_API}/auth/senha/recuperar`, { email })
    },
    redefinirSenha: async (token, novaSenha) => {
      await publico.post(`${PREFIXO_API}/auth/senha/redefinir`, { token, nova_senha: novaSenha })
    },
    temSessao: () => access !== null,
  }
}
