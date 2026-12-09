// Proteção contra força bruta (S6 + Sprint 2).
//
// As tentativas ficam no banco (tabela tentativa_acesso), então o limite vale
// entre várias instâncias da API — o rate limit do Fastify é só em memória.
// Nenhum dado é gravado em claro: a chave é HMAC(CODIGO_ACESSO_SEGREDO, tipo:valor).
//
// Regras (regras/seguranca.md: bloquear após 5 falhas):
//   - código FUN/ENG:   5 falhas por IP em 15 min
//   - e-mail e senha:   5 falhas por (e-mail + IP) e 20 falhas por IP em 15 min
import { createHmac } from 'crypto'
import { supabase } from './supabase'
import { config } from './config'

export const MAX_FALHAS = 5
export const MAX_FALHAS_POR_IP_LOGIN = 20
export const JANELA_MINUTOS = 15

export function chaveDe(tipo: string, valor: string): string {
  return createHmac('sha256', config().codigoAcessoSegredo).update(`${tipo}:${valor}`).digest('hex')
}

/** Mantido por compatibilidade (login por código). */
export function chaveDoIp(ip: string): string {
  return chaveDe('ip', ip)
}

export async function falhasRecentes(chave: string): Promise<number> {
  const desde = new Date(Date.now() - JANELA_MINUTOS * 60 * 1000).toISOString()
  const { count, error } = await supabase
    .from('tentativa_acesso')
    .select('id', { count: 'exact', head: true })
    .eq('chave', chave)
    .eq('sucesso', false)
    .gte('criada_em', desde)
  // Falha ao consultar = fail closed (não libera tentativas sem controle).
  if (error) return Number.POSITIVE_INFINITY
  return count ?? 0
}

export async function estaBloqueado(chave: string, limite = MAX_FALHAS): Promise<boolean> {
  return (await falhasRecentes(chave)) >= limite
}

export async function registrarTentativa(chave: string, sucesso: boolean): Promise<void> {
  await supabase.from('tentativa_acesso').insert({ chave, sucesso })
}
