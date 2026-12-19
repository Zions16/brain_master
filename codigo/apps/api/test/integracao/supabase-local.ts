// Lê URL e service key do Supabase LOCAL (nunca de staging/produção).
import { execFileSync } from 'child_process'
import path from 'path'

export const RAIZ_PROJETO = path.resolve(__dirname, '../../../../..')

export function variaveisSupabaseLocal(): { url: string; serviceKey: string; anonKey?: string } {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY) {
    return { url: process.env.SUPABASE_URL, serviceKey: process.env.SUPABASE_SERVICE_KEY, anonKey: process.env.SUPABASE_ANON_KEY }
  }
  const saida = execFileSync('supabase', ['status', '-o', 'env', '--workdir', RAIZ_PROJETO], { encoding: 'utf8' })
  const env: Record<string, string> = {}
  for (const linha of saida.split('\n')) {
    const m = linha.match(/^([A-Z_]+)="?([^"]*)"?$/)
    if (m) env[m[1]!] = m[2]!
  }
  if (!env.API_URL || !env.SERVICE_ROLE_KEY) {
    throw new Error('Supabase local não encontrado. Rode `supabase start` na raiz do projeto.')
  }
  return { url: env.API_URL, serviceKey: env.SERVICE_ROLE_KEY, anonKey: env.ANON_KEY }
}

/** Trava de segurança: os testes só rodam contra um Supabase local. */
export function garantirSupabaseLocal(url: string): void {
  const host = new URL(url).hostname
  if (!['127.0.0.1', 'localhost', '0.0.0.0', 'kong', 'supabase_kong_brain-master-local'].includes(host)) {
    throw new Error(`Testes de integração recusados: SUPABASE_URL não é local (${host}).`)
  }
}
