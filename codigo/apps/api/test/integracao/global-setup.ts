// Recria o banco local (migrations + seed de teste) antes da suíte.
// BM_SEM_RESET=1 pula o reset (útil para rodar um arquivo isolado de novo).
import { execFileSync } from 'child_process'
import { RAIZ_PROJETO, garantirSupabaseLocal, variaveisSupabaseLocal } from './supabase-local'

/**
 * Depois do `db reset`, o PostgREST responde 503 por alguns segundos enquanto
 * reconecta e recarrega o cache do esquema. Se a suíte começa nesse intervalo,
 * a proteção contra força bruta (lib/tentativas.ts) não consegue consultar o
 * banco e, por desenho, BLOQUEIA (fail closed → 429). Esperamos o banco
 * responder de forma estável antes do primeiro teste — o limite real de
 * tentativas continua valendo e sendo testado.
 */
async function esperarApiDoBanco(url: string, serviceKey: string): Promise<void> {
  const cabecalhos = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` }
  // tabelas da 1ª e da última migration: o cache do esquema precisa ter as duas
  const sondas = [`${url}/rest/v1/tentativa_acesso?select=id&limit=1`, `${url}/rest/v1/pagamento_medicao?select=medicao_id&limit=1`]
  const limite = Date.now() + 90_000
  let seguidas = 0
  while (Date.now() < limite) {
    const ok = await Promise.all(
      sondas.map((s) => fetch(s, { headers: cabecalhos }).then((r) => r.status === 200, () => false)),
    )
    seguidas = ok.every(Boolean) ? seguidas + 1 : 0
    if (seguidas >= 5) return
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('PostgREST local não ficou disponível 90 s depois do db reset')
}

export default async function setup() {
  const { url, serviceKey } = variaveisSupabaseLocal()
  garantirSupabaseLocal(url)
  if (process.env.BM_SEM_RESET !== '1') {
    execFileSync('supabase', ['db', 'reset', '--workdir', RAIZ_PROJETO], { stdio: 'ignore' })
  }
  await esperarApiDoBanco(url, serviceKey)
}
