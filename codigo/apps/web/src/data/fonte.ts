// Fonte de dados do modo `demo` (padrão).
//
// Dados fictícios guardados no sessionStorage do navegador. No build com
// NEXT_PUBLIC_DATA_MODE=api, o next.config.js troca este arquivo por
// `fonte.api.ts`, e nada de @brain-master/demo/fonte entra no bundle.
import { definirArmazenamentoDemo, definirSessaoDemo, demoRepository } from '@brain-master/demo/fonte'
import { useAuthStore } from '@/store/auth'
import type { FonteDados } from './fonte-tipos'

definirSessaoDemo(() => useAuthStore.getState().usuario)
definirArmazenamentoDemo({
  ler: (k) => (typeof window === 'undefined' ? null : window.sessionStorage.getItem(k)),
  gravar: (k, v) => {
    if (typeof window !== 'undefined') window.sessionStorage.setItem(k, v)
  },
  remover: (k) => {
    if (typeof window !== 'undefined') window.sessionStorage.removeItem(k)
  },
})

export const fonte: FonteDados = { modo: 'demo', repo: demoRepository }
