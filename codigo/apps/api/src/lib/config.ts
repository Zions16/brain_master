// Configuração da API, validada na inicialização (S3).
//
// Regra: sem segredo, a API NÃO sobe. Não existe valor padrão para JWT_SECRET
// nem para CODIGO_ACESSO_SEGREDO.
//
// Única exceção: NODE_ENV=test **explícito** (vitest). Nesse caso, um segredo
// ausente vira um valor ALEATÓRIO por processo — nunca uma constante conhecida.
import { randomBytes } from 'crypto'

export const SEGREDO_TESTE_DO_SEED = 'teste-local-codigo-acesso-NAO-USAR-EM-PRODUCAO-9f3c'

/** Valores que já apareceram no código ou nos exemplos e nunca podem ser usados. */
const SEGREDOS_PROIBIDOS = new Set([
  'brain-master-dev-secret',
  'troque-por-string-aleatoria-longa',
  'troque-por-uma-string-aleatoria',
  'secret',
  'changeme',
])

export interface ConfigApi {
  ambiente: string
  ehTeste: boolean
  jwtSecret: string
  codigoAcessoSegredo: string
  supabaseUrl: string
  supabaseServiceKey: string
  /** Número de proxies confiáveis à frente da API (para obter o IP real). */
  trustProxy: number | boolean
  /** Segredo do BFF do web (repasse do IP do cliente). Opcional. */
  bffSegredo: string | null
}

export class ErroConfiguracao extends Error {
  readonly name = 'ErroConfiguracao'
}

/** Quantos bytes de material o valor tem (hex e base64 são decodificados). */
export function bytesDoSegredo(valor: string): number {
  if (/^[0-9a-f]+$/i.test(valor) && valor.length % 2 === 0) return valor.length / 2
  if (/^[A-Za-z0-9+/_-]+={0,2}$/.test(valor) && valor.length >= 44) {
    return Buffer.from(valor.replace(/-/g, '+').replace(/_/g, '/'), 'base64').length
  }
  return Buffer.byteLength(valor, 'utf8')
}

/**
 * Valida um segredo: >= 32 bytes, não está na lista de proibidos e tem
 * variedade mínima de caracteres (barra "aaaa…" ou "1234…" repetidos).
 * Nunca inclui o valor na mensagem de erro.
 */
export function validarSegredo(nome: string, valor: string | undefined, opcoes: { ehTeste: boolean }): string {
  if (valor === undefined || valor.trim() === '') {
    if (opcoes.ehTeste) return randomBytes(32).toString('hex')
    throw new ErroConfiguracao(`${nome} não definido. Gere um com: openssl rand -hex 32`)
  }
  const v = valor.trim()
  if (SEGREDOS_PROIBIDOS.has(v.toLowerCase())) {
    throw new ErroConfiguracao(`${nome} usa um valor conhecido/de exemplo. Gere um novo com: openssl rand -hex 32`)
  }
  if (!opcoes.ehTeste && v === SEGREDO_TESTE_DO_SEED) {
    throw new ErroConfiguracao(`${nome} é o segredo de TESTE do seed local; não pode ser usado fora de NODE_ENV=test.`)
  }
  if (bytesDoSegredo(v) < 32) {
    throw new ErroConfiguracao(`${nome} precisa de pelo menos 32 bytes de entropia (ex.: openssl rand -hex 32).`)
  }
  if (new Set(v).size < 10) {
    throw new ErroConfiguracao(`${nome} tem pouca variedade de caracteres. Gere um com: openssl rand -hex 32`)
  }
  return v
}

function lerTrustProxy(valor: string | undefined): number | boolean {
  if (!valor) return false
  if (valor === 'true') return true
  const n = Number(valor)
  if (Number.isInteger(n) && n >= 0) return n
  throw new ErroConfiguracao('TRUST_PROXY deve ser "true" ou o número de proxies à frente da API (ex.: 1).')
}

export function carregarConfig(env: NodeJS.ProcessEnv = process.env): ConfigApi {
  const ambiente = env.NODE_ENV ?? 'development'
  const ehTeste = ambiente === 'test'

  const jwtSecret = validarSegredo('JWT_SECRET', env.JWT_SECRET, { ehTeste })
  const codigoAcessoSegredo = validarSegredo('CODIGO_ACESSO_SEGREDO', env.CODIGO_ACESSO_SEGREDO, { ehTeste })
  if (jwtSecret === codigoAcessoSegredo) {
    throw new ErroConfiguracao('JWT_SECRET e CODIGO_ACESSO_SEGREDO precisam ser diferentes.')
  }

  const supabaseUrl = env.SUPABASE_URL ?? ''
  const supabaseServiceKey = env.SUPABASE_SERVICE_KEY ?? ''
  if (!/^https?:\/\//.test(supabaseUrl) || !supabaseServiceKey) {
    throw new ErroConfiguracao('SUPABASE_URL e SUPABASE_SERVICE_KEY são obrigatórios.')
  }

  return {
    ambiente,
    ehTeste,
    jwtSecret,
    codigoAcessoSegredo,
    supabaseUrl,
    supabaseServiceKey,
    trustProxy: lerTrustProxy(env.TRUST_PROXY),
    bffSegredo: env.BFF_SEGREDO ? validarSegredo('BFF_SEGREDO', env.BFF_SEGREDO, { ehTeste }) : null,
  }
}

let configAtual: ConfigApi | null = null

/** Config carregada uma vez por processo (lança se inválida). */
export function config(): ConfigApi {
  if (!configAtual) configAtual = carregarConfig()
  return configAtual
}

/** Só para testes: força recarregar do process.env. */
export function redefinirConfigParaTestes(): void {
  configAtual = null
}
