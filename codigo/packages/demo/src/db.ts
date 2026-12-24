// Armazenamento da base de demonstração. Cada app injeta onde guardar:
// web = sessionStorage, mobile = AsyncStorage (pré-carregado em memória).
// Isolado do backend real: nada aqui chama a API, o Supabase ou o Stripe.
import { DEMO_DB_VERSION, gerarBaseDemo } from './seed'
import type { DemoDB } from './types'

/** Interface síncrona: o mobile pré-carrega o valor antes de abrir as telas. */
export interface ArmazenamentoDemo {
  ler(chave: string): string | null
  gravar(chave: string, valor: string): void
  remover(chave: string): void
}

export const CHAVE_DEMO_DB = 'bm-demo-db'

let armazenamento: ArmazenamentoDemo | null = null
let cache: DemoDB | null = null

export function definirArmazenamentoDemo(a: ArmazenamentoDemo | null): void {
  armazenamento = a
  cache = null
}

export function carregarDB(): DemoDB {
  if (cache) return cache
  if (armazenamento) {
    try {
      const bruto = armazenamento.ler(CHAVE_DEMO_DB)
      if (bruto) {
        const parsed = JSON.parse(bruto) as DemoDB
        if (parsed.versao === DEMO_DB_VERSION) {
          cache = parsed
          return parsed
        }
      }
    } catch {
      // armazenamento indisponível ou corrompido: regenera abaixo
      armazenamento.remover(CHAVE_DEMO_DB)
    }
  }
  cache = gerarBaseDemo()
  salvarDB()
  return cache
}

export function salvarDB(): void {
  if (!cache || !armazenamento) return
  try {
    armazenamento.gravar(CHAVE_DEMO_DB, JSON.stringify(cache))
  } catch {
    // cota excedida: a demo segue funcionando só em memória
  }
}

export function restaurarDB(): void {
  cache = gerarBaseDemo()
  salvarDB()
}
