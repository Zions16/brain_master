// Proteção contra força bruta no login por código (S6).
//
// As tentativas ficam no banco (tabela tentativa_acesso), então o limite vale
// entre várias instâncias da API — o rate limit do Fastify é só em memória.
// O IP não é gravado em claro: a chave é HMAC(CODIGO_ACESSO_SEGREDO, ip).
//
// Regra (regras/seguranca.md): 5 falhas em 15 minutos bloqueiam o IP até a
// janela passar.
import { createHmac } from 'crypto'
import { supabase } from './supabase'
import { config } from './config'

export const MAX_FALHAS = 5
export const JANELA_MINUTOS = 15

export function chaveDoIp(ip: string): string {
  return createHmac('sha256', config().codigoAcessoSegredo).update(`ip:${ip}`).digest('hex')
}

export async function estaBloqueado(chave: string): Promise<boolean> {
  const desde = new Date(Date.now() - JANELA_MINUTOS * 60 * 1000).toISOString()
  const { count, error } = await supabase
    .from('tentativa_acesso')
    .select('id', { count: 'exact', head: true })
    .eq('chave', chave)
    .eq('sucesso', false)
    .gte('criada_em', desde)
  // Falha ao consultar = fail closed (não libera tentativas sem controle).
  if (error) return true
  return (count ?? 0) >= MAX_FALHAS
}

export async function registrarTentativa(chave: string, sucesso: boolean): Promise<void> {
  await supabase.from('tentativa_acesso').insert({ chave, sucesso })
}
