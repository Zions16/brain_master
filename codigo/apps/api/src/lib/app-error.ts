// Erro padronizado da API.
//
// Corpo de resposta: { statusCode, code, message, error }
//   - `code`  código estável (contrato em @brain-master/contracts)
//   - `error` nome HTTP, mantido por compatibilidade com clientes antigos
//
// Os serviços antigos ainda lançam objetos `{ statusCode, message }`; eles
// continuam aceitos e recebem o código padrão do status (ver paraRespostaDeErro).
import type { FastifyReply } from 'fastify'
import { codigoPadraoParaStatus, ehCodigoErro, nomeHttp, type CodigoErro, type ErroApi } from '@brain-master/contracts'

export class AppError extends Error {
  readonly name = 'AppError'
  constructor(
    readonly statusCode: number,
    readonly code: CodigoErro,
    message: string,
  ) {
    super(message)
  }
}

interface ErroLegado {
  statusCode?: number
  message?: string
  code?: string
}

/** Converte qualquer erro lançado pelos serviços no corpo padrão. */
export function paraRespostaDeErro(err: unknown, padrao: CodigoErro = 'ERRO_INTERNO'): ErroApi {
  if (err instanceof AppError) {
    return { statusCode: err.statusCode, code: err.code, message: err.message, error: nomeHttp(err.statusCode) }
  }
  const e = (err && typeof err === 'object' ? err : {}) as ErroLegado
  const statusCode = typeof e.statusCode === 'number' && e.statusCode >= 400 && e.statusCode < 600 ? e.statusCode : 500
  const code = ehCodigoErro(e.code) ? e.code : statusCode === 500 ? padrao : codigoPadraoParaStatus(statusCode)
  // Nunca devolve detalhes internos em 5xx.
  const message = statusCode >= 500 ? 'Erro interno do servidor' : (e.message ?? 'Não foi possível concluir a operação')
  return { statusCode, code, message, error: nomeHttp(statusCode) }
}

export function enviarErro(reply: FastifyReply, err: unknown) {
  const corpo = paraRespostaDeErro(err)
  return reply.status(corpo.statusCode).send(corpo)
}

// Atalhos para os erros mais comuns ──────────────────────────────────────────
export const erros = {
  requisicaoInvalida: (message: string) => new AppError(400, 'REQUISICAO_INVALIDA', message),
  naoAutenticado: (code: CodigoErro, message: string) => new AppError(401, code, message),
  semPermissao: (message = 'Você não tem permissão para esta ação') => new AppError(403, 'SEM_PERMISSAO', message),
  obraNaoVinculada: () => new AppError(403, 'OBRA_NAO_VINCULADA', 'Você não está vinculado a esta obra'),
  registroDeOutroFuncionario: () =>
    new AppError(403, 'REGISTRO_DE_OUTRO_FUNCIONARIO', 'Você só pode consultar os seus próprios registros'),
  naoEncontrado: (message: string) => new AppError(404, 'NAO_ENCONTRADO', message),
  muitasTentativas: (message: string) => new AppError(429, 'MUITAS_TENTATIVAS', message),
}
