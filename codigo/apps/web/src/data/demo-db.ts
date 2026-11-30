// Armazenamento da base de demonstração no sessionStorage do navegador.
// Isolado do backend real: nada aqui chama a API, o Supabase ou o Stripe.
import { DEMO_DB_VERSION, gerarBaseDemo } from './seed'
import type { DemoDB } from './types'

const CHAVE = 'bm-demo-db'
let cache: DemoDB | null = null

export function carregarDB(): DemoDB {
  if (cache) return cache
  if (typeof window !== 'undefined') {
    try {
      const bruto = window.sessionStorage.getItem(CHAVE)
      if (bruto) {
        const parsed = JSON.parse(bruto) as DemoDB
        if (parsed.versao === DEMO_DB_VERSION) {
          cache = parsed
          return parsed
        }
      }
    } catch {
      // sessionStorage indisponível ou corrompido: regenera abaixo
      window.sessionStorage.removeItem(CHAVE)
    }
  }
  cache = gerarBaseDemo()
  salvarDB()
  return cache
}

export function salvarDB(): void {
  if (!cache || typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(CHAVE, JSON.stringify(cache))
  } catch {
    // cota excedida: a demo segue funcionando só em memória
  }
}

export function restaurarDB(): void {
  cache = gerarBaseDemo()
  salvarDB()
}
