// Ponto único de acesso a dados da interface.
//
// Entrega 1 (atual): repositório de demonstração de @brain-master/demo, o mesmo
// usado pelo app mobile. Entrega 2: criar `api-repository.ts` com as MESMAS
// assinaturas usando `src/lib/api.ts` e trocar a linha `repo` abaixo.
import { definirArmazenamentoDemo, definirSessaoDemo, demoRepository } from '@brain-master/demo'
import { useAuthStore } from '@/store/auth'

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

export const repo = demoRepository
export const MODO_DEMONSTRACAO = true

export { DemoError } from '@brain-master/demo'
export type { MedicaoView, ObraResumo, Repository } from '@brain-master/demo'
