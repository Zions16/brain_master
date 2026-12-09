// Variáveis da API para os testes de integração. Roda antes de cada arquivo,
// ANTES de qualquer import da API (lib/supabase lê o ambiente na importação).
import { randomBytes } from 'crypto'
import { garantirSupabaseLocal, variaveisSupabaseLocal } from './supabase-local'
import { SEGREDO_CODIGO_TESTE } from './dados'

const { url, serviceKey, anonKey } = variaveisSupabaseLocal()
garantirSupabaseLocal(url)

process.env.NODE_ENV = 'test'
process.env.SUPABASE_URL = url
process.env.SUPABASE_SERVICE_KEY = serviceKey
if (anonKey) process.env.SUPABASE_ANON_KEY = anonKey
// JWT_SECRET aleatório por execução; o segredo dos códigos é o do seed de teste.
process.env.JWT_SECRET = randomBytes(32).toString('hex')
process.env.CODIGO_ACESSO_SEGREDO = SEGREDO_CODIGO_TESTE
// segredo do BFF do web (repasse do IP do cliente)
process.env.BFF_SEGREDO = 'bff-teste-local-3f9a1c7e5b2d8f4a6c0e9b1d7f3a5c2e'
