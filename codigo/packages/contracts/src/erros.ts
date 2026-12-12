// Formato único de erro da API do Brain Master.
//
//   { "statusCode": 403, "code": "OBRA_NAO_VINCULADA", "message": "..." }
//
// `error` (nome HTTP, ex.: "Forbidden") continua sendo enviado por
// compatibilidade com clientes antigos; os clientes novos devem usar `code`.

export const CODIGOS_ERRO = [
  // genéricos (derivados do status HTTP)
  'REQUISICAO_INVALIDA',
  'NAO_AUTENTICADO',
  'SEM_PERMISSAO',
  'NAO_ENCONTRADO',
  'CONFLITO',
  'MUITAS_TENTATIVAS',
  'ERRO_INTERNO',
  'SERVICO_INDISPONIVEL',
  // autenticação e sessão
  'TOKEN_AUSENTE',
  'TOKEN_INVALIDO',
  'TOKEN_EXPIRADO',
  'SESSAO_REVOGADA',
  'CREDENCIAIS_INVALIDAS',
  'CODIGO_ACESSO_INVALIDO',
  'CONTA_INATIVA',
  'EMPRESA_INATIVA',
  'TOKEN_RECUPERACAO_INVALIDO',
  // usuários, empresa e convites
  'EMAIL_JA_CADASTRADO',
  'CONVITE_INVALIDO',
  'CONVITE_EXPIRADO',
  'ALTERACAO_PROPRIA_NAO_PERMITIDA',
  // autorização e escopo
  'EMPRESA_DIFERENTE',
  'OBRA_NAO_VINCULADA',
  'REGISTRO_DE_OUTRO_FUNCIONARIO',
  // regras de negócio
  'REGRA_IMUTABILIDADE',
  'MEDICOES_JA_PAGAS',
  'MEDICAO_JA_PAGA',
  'MEDICAO_SUBSTITUIDA',
  // central de importação
  'ARQUIVO_RECUSADO',
  'ARQUIVO_JA_ENVIADO',
  'IMPORTACAO_JA_DECIDIDA',
  // clientes (api-client)
  'TEMPO_ESGOTADO',
  'API_INDISPONIVEL',
  'RESPOSTA_INVALIDA',
  'NAO_IMPLEMENTADO',
  'MODO_DEMO_INDISPONIVEL',
] as const

export type CodigoErro = (typeof CODIGOS_ERRO)[number]

/** Corpo de toda resposta de erro da API. */
export interface ErroApi {
  statusCode: number
  code: CodigoErro
  message: string
  /** Nome HTTP do status (compatibilidade). */
  error?: string
}

/** Código padrão para um status HTTP, quando a API não informa um específico. */
export function codigoPadraoParaStatus(status: number): CodigoErro {
  if (status === 400 || status === 422) return 'REQUISICAO_INVALIDA'
  if (status === 401) return 'NAO_AUTENTICADO'
  if (status === 403) return 'SEM_PERMISSAO'
  if (status === 404) return 'NAO_ENCONTRADO'
  if (status === 409) return 'CONFLITO'
  if (status === 429) return 'MUITAS_TENTATIVAS'
  if (status === 503) return 'SERVICO_INDISPONIVEL'
  return 'ERRO_INTERNO'
}

const NOMES_HTTP: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  402: 'Payment Required',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
}

export function nomeHttp(status: number): string {
  return NOMES_HTTP[status] ?? (status >= 500 ? 'Internal Server Error' : 'Error')
}

export function ehCodigoErro(valor: unknown): valor is CodigoErro {
  return typeof valor === 'string' && (CODIGOS_ERRO as readonly string[]).includes(valor)
}
