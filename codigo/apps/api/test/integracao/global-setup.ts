// Recria o banco local (13 migrations + seed de teste) antes da suíte.
// BM_SEM_RESET=1 pula o reset (útil para rodar um arquivo isolado de novo).
import { execFileSync } from 'child_process'
import { RAIZ_PROJETO, garantirSupabaseLocal, variaveisSupabaseLocal } from './supabase-local'

export default function setup() {
  const { url } = variaveisSupabaseLocal()
  garantirSupabaseLocal(url)
  if (process.env.BM_SEM_RESET === '1') return
  execFileSync('supabase', ['db', 'reset', '--workdir', RAIZ_PROJETO], { stdio: 'ignore' })
}
